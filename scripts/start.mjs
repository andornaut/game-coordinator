#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import {
  loadLayout,
  readRegistry,
  resolveConversation,
  resolveHarness,
} from "@andornaut/coordination-kit/build/registry";
import { withLauncherRegistry } from "./role-admission.mjs";
import { resolveSessionRole } from "./session-plan.mjs";
import { main as sessions } from "./sessions.mjs";

export const NATIVE_ENV = {
  claude: "CLAUDE_CODE_SESSION_ID",
  codex: "CODEX_THREAD_ID",
};
const ENVIRON_KEYS = [...Object.values(NATIVE_ENV), "SSH_AUTH_SOCK"];
const CHANNEL = "server:delivery-kit-monitor";
const OPTION = "1. I am using this for local development";

export function sshAuthSock(uid = process.getuid()) {
  return `/run/user/${uid}/gcr/ssh`;
}

export function parseStartArgs(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      harness: { type: "string" },
      role: { type: "string", multiple: true },
      "force-rebind": { type: "boolean" },
      root: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.harness && !Object.hasOwn(NATIVE_ENV, values.harness))
    throw new Error("--harness must be claude or codex");
  return {
    harness: values.harness,
    roles: values.role ?? [],
    forceRebind: values["force-rebind"] ?? false,
    root: values.root,
    help: values.help ?? false,
  };
}

export const usage = [
  "Usage: npm start -- [--role ROLE]... [--harness claude|codex] [--force-rebind]",
  "",
  "Resume registered roles and reconcile delivery runners managed by this workspace.",
  "  --role ROLE      Limit roles, and runners to games whose operator is selected. Repeatable.",
  "  --harness NAME   Assert every selected role's registry harness; refuse on any difference.",
  "  --force-rebind   Stop a busy runner whose operator identity is stale, then start it.",
  "  --root PATH      Coordinator checkout. Defaults to the current directory.",
].join("\n");

function readDeliveryStartup(root, apps, readFile) {
  const file = resolve(root, "app-coordinator.json");
  let metadata;
  try {
    metadata = JSON.parse(readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    if (error instanceof SyntaxError) throw new Error(`${file}: invalid JSON`);
    throw error;
  }
  const startup = metadata?.deliveryStartup;
  if (!startup || typeof startup !== "object" || Array.isArray(startup))
    throw new Error(`${file}: deliveryStartup must be an object`);
  for (const [app, mode] of Object.entries(startup)) {
    if (!Object.hasOwn(apps, app))
      throw new Error(`${file}: unknown app in deliveryStartup: ${app}`);
    if (mode !== "coordinator" && mode !== "external")
      throw new Error(
        `${file}: deliveryStartup.${app} must be coordinator or external`,
      );
  }
  return startup;
}

export function selectRoles(registry, requested) {
  if (!requested.length) return Object.keys(registry.roles).sort();
  return [
    ...new Set(requested.map((role) => resolveSessionRole(registry, role))),
  ].sort();
}

export function assertHarness(registry, harness, roles) {
  if (!harness) return;
  const others = roles.filter(
    (role) => resolveHarness(registry, role) !== harness,
  );
  if (others.length)
    throw new Error(
      `Registry harness differs from --harness ${harness} for ${others
        .map((role) => `${role} (${resolveHarness(registry, role)})`)
        .join(
          ", ",
        )}. Move roles between harnesses with the game-handoff skill.`,
    );
}

export function operatorFor(registry, game) {
  const role = registry.operations?.[game]?.busOwner;
  if (!role) return { role: null, reason: "No registered busOwner" };
  const harness = resolveHarness(registry, role);
  const id = resolveConversation(registry, role);
  if (!id)
    return { role, harness, reason: `${role} has no ${harness} conversation` };
  return { role, harness, id };
}

// Reads only the operator and agent socket variables; environ can hold secrets.
export function readOperatorEnv(pid, proc = "/proc") {
  let raw;
  try {
    raw = readFileSync(`${proc}/${pid}/environ`);
  } catch {
    return null;
  }
  const values = {};
  for (const entry of raw.toString().split("\0")) {
    const index = entry.indexOf("=");
    const key = entry.slice(0, index);
    if (index > 0 && ENVIRON_KEYS.includes(key))
      values[key] = entry.slice(index + 1);
  }
  return values;
}

// Compares the effective harness's operator variable and the agent socket.
// Reasons name variables only, never their values. Null means the environment is unreadable.
export function operatorMismatch(expected, env) {
  if (!env) return null;
  const key = NATIVE_ENV[expected.harness];
  return [
    ...(env[key] === expected.id
      ? []
      : [`${key} is not ${expected.role}'s ${expected.harness} conversation`]),
    ...(env.SSH_AUTH_SOCK === expected.socket
      ? []
      : [`SSH_AUTH_SOCK is not ${expected.socket}`]),
  ];
}

export function runnerEnv(base, root, expected) {
  const env = {
    ...base,
    DELIVERY_KIT_ROOT: root,
    SSH_AUTH_SOCK: expected.socket,
  };
  for (const key of Object.values(NATIVE_ENV)) delete env[key];
  env[NATIVE_ENV[expected.harness]] = expected.id;
  return env;
}

export function runnerRunning(status) {
  return status.runner_lock_held === true || status.loop_lock_held === true;
}

export function planRunner(forceRebind, status, mismatch) {
  if (!runnerRunning(status)) return { action: "start" };
  if (!Number.isSafeInteger(status.identity?.pid))
    return {
      action: "blocked",
      reason: "Runner holds a lock without a current identity PID",
    };
  if (!mismatch)
    return { action: "blocked", reason: "Runner environment is unreadable" };
  if (!mismatch.length) return { action: "keep" };
  if (status.idle === true) return { action: "restart" };
  if (forceRebind) return { action: "rebind" };
  return {
    action: "blocked",
    reason: `Busy runner has a stale operator binding (${mismatch.join("; ")})`,
  };
}

export function verifyStarted(status) {
  const problems = [];
  if (status.status !== "running") problems.push(`status is ${status.status}`);
  if (status.runner_lock_held !== true)
    problems.push("runner lock is not held");
  if (status.coordinator_cli?.supported !== true)
    problems.push("coordinator CLI is not supported");
  return problems;
}

// Classifies captured pane text; only the exact development channel dialog is confirmable.
export function classifyPane(text) {
  const lines = text.split("\n").map((line) => line.trim());
  if (lines.some((line) => line.includes("Loading development channels"))) {
    const highlighted = lines.some((line) => line === `❯ ${OPTION}`);
    const channels = lines.filter((line) => line.startsWith("Channels:"));
    const exactChannel =
      channels.length === 1 && channels[0] === `Channels: ${CHANNEL}`;
    const pointers = lines.filter((line) => line.includes("❯")).length;
    const draft = lines.some((line) => /^[│|]?\s*>\s*\S/.test(line));
    return highlighted && exactChannel && pointers === 1 && !draft
      ? "channels"
      : "other-prompt";
  }
  if (/trust (?:this folder|the files)|Do you trust/i.test(text))
    return "trust";
  if (lines.some((line) => /^❯\s*\d+\.\s/.test(line))) return "other-prompt";
  return "none";
}

const PROMPT_REASONS = {
  trust: "Directory-trust prompt is waiting for the user",
  "other-prompt": "An unrecognized prompt is waiting for the user",
};

function promptStep(ports, item) {
  let text;
  try {
    text = ports.tmux(["capture-pane", "-p", "-t", item.pane]);
  } catch {
    return { ...item, done: true, blocked: "Launched pane is unavailable" };
  }
  const kind = classifyPane(text);
  if (item.confirmed)
    return kind === "channels"
      ? item
      : { ...item, done: true, result: "channel prompt confirmed" };
  if (kind === "channels") {
    ports.tmux(["send-keys", "-t", item.pane, "Enter"]);
    return { ...item, confirmed: true };
  }
  if (PROMPT_REASONS[kind])
    return { ...item, done: true, blocked: PROMPT_REASONS[kind] };
  return item;
}

export async function confirmChannelPrompts(ports, timeoutMs, items) {
  const deadline = ports.now() + timeoutMs;
  let pending = items.map((item) => ({ ...item }));
  const finished = [];
  while (pending.length) {
    pending = pending.map((item) => promptStep(ports, item));
    finished.push(...pending.filter((item) => item.done));
    pending = pending.filter((item) => !item.done);
    if (!pending.length) break;
    if (ports.now() >= deadline) {
      for (const item of pending)
        finished.push({
          ...item,
          blocked: item.confirmed
            ? "Channel prompt still shown after confirmation"
            : "Channel prompt not observed before the timeout",
        });
      break;
    }
    await ports.sleep(1000);
  }
  return finished;
}

export async function resumeRole(ports, root, role, owner, revision) {
  const captured = [];
  try {
    await ports.sessions(
      { output: (text) => captured.push(text) },
      ["resume", "--role", role, "--root", root],
      owner,
      revision,
    );
  } catch (error) {
    return { role, state: "blocked", reason: error.message };
  }
  const slot = JSON.parse(captured.join("\n")).slots[0];
  return {
    role,
    harness: slot.harness,
    state: slot.observedState ?? slot.state,
    action: slot.action,
    pane: slot.pane,
  };
}

function dkJson(ports, game, args, env) {
  const result = ports.dk(game, args, env);
  if (result.status !== 0)
    throw new Error(
      `delivery-kit ${args.slice(0, 2).join(" ")} failed: ${result.stderr.trim()}`,
    );
  return JSON.parse(result.stdout);
}

function runnerStatus(ports, root, game) {
  return dkJson(ports, game, ["status", "--app", game], {
    ...ports.env,
    DELIVERY_KIT_ROOT: root,
  });
}

async function waitForExit(ports, root, game, pid) {
  const deadline = ports.now() + 150000;
  for (;;) {
    const status = runnerStatus(ports, root, game);
    if (!ports.pidAlive(pid) && !runnerRunning(status)) return;
    if (ports.now() >= deadline)
      throw new Error(`Runner PID ${pid} did not exit within 150 s`);
    await ports.sleep(1000);
  }
}

function startRunner(ports, root, game, expected) {
  const env = runnerEnv(ports.env, root, expected);
  const started = dkJson(ports, game, ["runner", "start", "--app", game], env);
  const status = runnerStatus(ports, root, game);
  const problems = verifyStarted(status);
  const pid = status.identity?.pid ?? started.pid;
  problems.push(
    ...(operatorMismatch(expected, ports.readEnv(pid)) ?? [
      "operator environment is unreadable",
    ]),
  );
  if (problems.length)
    throw new Error(
      `Started runner failed verification: ${problems.join("; ")}`,
    );
  return pid;
}

async function applyRunnerPlan(ports, root, game, expected, status, step) {
  const env = runnerEnv(ports.env, root, expected);
  if (step.action === "restart")
    dkJson(
      ports,
      game,
      ["runner", "stop", "--app", game, "--timeout", "120"],
      env,
    );
  if (step.action === "rebind") {
    const pid = status.identity.pid;
    const fresh = runnerStatus(ports, root, game);
    if (!runnerRunning(fresh) || fresh.identity?.pid !== pid)
      throw new Error(
        `Runner identity changed from PID ${pid}; rerun npm start`,
      );
    ports.kill(pid, "SIGTERM");
    await waitForExit(ports, root, game, pid);
  }
  return startRunner(ports, root, game, expected);
}

const DONE = { start: "started", restart: "restarted", rebind: "rebound" };

export async function reconcileRunner(
  ports,
  root,
  registry,
  forceRebind,
  game,
) {
  const operator = operatorFor(registry, game);
  if (operator.reason)
    return { game, action: "blocked", reason: operator.reason };
  const expected = { ...operator, socket: ports.socket };
  try {
    const status = runnerStatus(ports, root, game);
    const pid = status.identity?.pid ?? null;
    const mismatch =
      runnerRunning(status) && Number.isSafeInteger(pid)
        ? operatorMismatch(expected, ports.readEnv(pid))
        : [];
    const step = planRunner(forceRebind, status, mismatch);
    if (step.action === "keep")
      return { game, pid, operator: "ok", action: "kept" };
    if (step.action === "blocked")
      return {
        game,
        pid,
        operator: mismatch?.length ? "stale" : "unknown",
        action: "blocked",
        reason: step.reason,
        ...(mismatch?.length ? { rerun: "npm start -- --force-rebind" } : {}),
      };
    const started = await applyRunnerPlan(
      ports,
      root,
      game,
      expected,
      status,
      step,
    );
    return { game, pid: started, operator: "ok", action: DONE[step.action] };
  } catch (error) {
    return { game, action: "blocked", reason: error.message };
  }
}

export function formatReport(roles, runners) {
  const lines = roles.map((r) =>
    [
      `role ${r.role}`,
      r.harness ?? "-",
      r.state,
      r.action ?? "-",
      ...(r.prompt ? [r.prompt] : []),
      ...(r.reason ? [`blocked: ${r.reason}`] : []),
    ].join("  "),
  );
  for (const r of runners)
    lines.push(
      [
        `runner ${r.game}`,
        `pid ${r.pid ?? "-"}`,
        `operator ${r.operator ?? "unknown"}`,
        r.action,
        ...(r.reason ? [`blocked: ${r.reason}`] : []),
        ...(r.rerun ? [`rerun: ${r.rerun}`] : []),
      ].join("  "),
    );
  return lines.join("\n");
}

function mergePrompts(roles, prompts) {
  return roles.map((role) => {
    const prompt = prompts.find((item) => item.role === role.role);
    if (!prompt) return role;
    return prompt.blocked
      ? { ...role, state: "blocked", reason: prompt.blocked }
      : { ...role, prompt: prompt.result };
  });
}

function defaultPorts() {
  return {
    loadLayout,
    readFile: readFileSync,
    readRegistry,
    sessions,
    tmux: (args) => {
      const result = spawnSync("tmux", args, { encoding: "utf8" });
      if (result.status !== 0) throw new Error(result.stderr.trim());
      return result.stdout;
    },
    readEnv: (pid) => readOperatorEnv(pid),
    pidAlive: (pid) => {
      try {
        process.kill(pid, 0);
        return true;
      } catch (error) {
        return error.code === "EPERM";
      }
    },
    kill: (pid, signal) => process.kill(pid, signal),
    sleep: (ms) => delay(ms),
    now: () => Date.now(),
    env: process.env,
    socket: sshAuthSock(),
    output: console.log,
  };
}

// Each game runs its own installed Delivery Kit CLI.
function installedDk(layout) {
  return (game, args, env) =>
    spawnSync(
      process.execPath,
      [
        resolve(
          layout.root,
          layout.config.games[game].path,
          "node_modules/@andornaut/delivery-kit/dist/cli.js",
        ),
        ...args,
      ],
      {
        env,
        encoding: "utf8",
        timeout: 300000,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
}

export async function main(
  overrides = {},
  argv = process.argv.slice(2),
  owner,
) {
  const ports = { ...defaultPorts(), ...overrides };
  const options = parseStartArgs(argv);
  if (options.help) {
    ports.output(usage);
    return 0;
  }
  const root = realpathSync(options.root ?? process.cwd());
  const layout = ports.loadLayout(root);
  return withLauncherRegistry(
    root,
    owner,
    () => ports.readRegistry(layout),
    (access) => startWorkspace(ports, root, options, layout, access, owner),
  );
}

async function startWorkspace(ports, root, options, layout, access, owner) {
  const registry = await access.read();
  const roles = selectRoles(registry, options.roles);
  assertHarness(registry, options.harness, roles);
  const apps = layout.config.games;
  const deliveryStartup = readDeliveryStartup(root, apps, ports.readFile);
  const games = Object.keys(apps)
    .sort()
    .filter(
      (app) =>
        deliveryStartup[app] !== "external" &&
        roles.includes(registry.operations?.[app]?.busOwner),
    );
  const resumed = [];
  for (const role of roles)
    resumed.push(await resumeRole(ports, root, role, owner, registry.revision));
  const launched = resumed.filter(
    (r) => r.action === "resume-requested" && r.harness === "claude" && r.pane,
  );
  const prompts = await confirmChannelPrompts(ports, 60000, launched);
  const runnerPorts = { dk: installedDk(layout), ...ports };
  const runners = [];
  for (const game of games) {
    if (access.selected) {
      runners.push({
        game,
        action: "blocked",
        reason:
          "Selected delivery startup requires the admitted runner owner path",
      });
      continue;
    }
    runners.push(
      await reconcileRunner(
        runnerPorts,
        root,
        registry,
        options.forceRebind,
        game,
      ),
    );
  }
  const report = mergePrompts(resumed, prompts);
  ports.output(formatReport(report, runners));
  const blocked =
    report.some((r) => r.state === "blocked") ||
    runners.some((r) => r.action === "blocked");
  return blocked ? 1 : 0;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
