import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  assertHarness,
  classifyPane,
  confirmChannelPrompts,
  main,
  operatorMismatch,
  planRunner,
  readOperatorEnv,
  reconcileRunner,
  runnerEnv,
  selectRoles,
} from "../scripts/start.mjs";

const claudeId = "12345678-1234-1234-1234-123456789abc";
const codexId = "abcdefab-1234-1234-1234-123456789abc";
const socket = "/run/user/1000/gcr/ssh";
const registry = {
  revision: 3,
  harness: "claude",
  host: { root: "." },
  roles: {
    "game-coordinator": {
      worktree: ".",
      conversations: { claude: "c0000000-0000-0000-0000-000000000000" },
    },
    "game/tech": {
      worktree: "../game/.worktrees/tech",
      conversations: { claude: claudeId, codex: codexId },
    },
    "game/art": {
      worktree: "../game/.worktrees/art",
      harness: "codex",
      conversations: { claude: claudeId, codex: codexId },
    },
  },
  operations: { game: { busOwner: "game/tech" } },
};
const expected = {
  role: "game/tech",
  harness: "claude",
  id: claudeId,
  socket,
};
const goodEnv = { CLAUDE_CODE_SESSION_ID: claudeId, SSH_AUTH_SOCK: socket };
const running = (fields = {}) => ({
  status: "running",
  runner_lock_held: true,
  loop_lock_held: true,
  idle: true,
  identity: { pid: 4242 },
  coordinator_cli: { supported: true },
  ...fields,
});
const stopped = {
  status: "not running",
  runner_lock_held: false,
  loop_lock_held: false,
  identity: null,
};
const dialog = (option = "❯ 1. I am using this for local development") =>
  [
    " WARNING: Loading development channels",
    "",
    " --dangerously-load-development-channels is for local channel development only.",
    "",
    " Channels: server:delivery-kit-monitor",
    "",
    ` ${option}`,
    "   2. Exit",
    "",
    " Enter to confirm · Esc to cancel",
  ].join("\n");

test("roles default to every registered role and reject unknown names", () => {
  assert.deepEqual(selectRoles(registry, []), [
    "game-coordinator",
    "game/art",
    "game/tech",
  ]);
  assert.deepEqual(selectRoles(registry, ["game/tech", "game/tech"]), [
    "game/tech",
  ]);
  assert.deepEqual(
    selectRoles(registry, ["app-coordinator", "game-coordinator"]),
    ["game-coordinator"],
  );
  assert.throws(() => selectRoles(registry, ["nope"]), /nope/);
});

test("harness option only asserts the registry and names game-handoff on refusal", () => {
  assert.doesNotThrow(() =>
    assertHarness(registry, undefined, ["game/art", "game/tech"]),
  );
  assert.doesNotThrow(() =>
    assertHarness(registry, "claude", ["game-coordinator", "game/tech"]),
  );
  assert.throws(
    () => assertHarness(registry, "claude", ["game/art", "game/tech"]),
    (error) =>
      /game\/art \(codex\)/.test(error.message) &&
      !/game\/tech/.test(error.message) &&
      /game-handoff/.test(error.message),
  );
});

test("operator environ read keeps only operator and socket variables", (t) => {
  const proc = mkdtempSync(join(tmpdir(), "start-proc-"));
  t.after(() => rmSync(proc, { recursive: true, force: true }));
  mkdirSync(join(proc, "77"));
  writeFileSync(
    join(proc, "77", "environ"),
    [
      "API_TOKEN=secret",
      `CLAUDE_CODE_SESSION_ID=${claudeId}`,
      `SSH_AUTH_SOCK=${socket}`,
      "EMPTY=",
      "",
    ].join("\0"),
  );
  assert.deepEqual(readOperatorEnv(77, proc), goodEnv);
  assert.equal(readOperatorEnv(78, proc), null);
});

test("operator mismatch compares the effective binding and socket without values", () => {
  assert.deepEqual(operatorMismatch(expected, goodEnv), []);
  assert.deepEqual(
    operatorMismatch(expected, { ...goodEnv, CODEX_THREAD_ID: codexId }),
    [],
  );
  const reasons = operatorMismatch(expected, {
    CLAUDE_CODE_SESSION_ID: "other",
    SSH_AUTH_SOCK: "/tmp/agent",
  });
  assert.equal(reasons.length, 2);
  assert.match(reasons[0], /CLAUDE_CODE_SESSION_ID .*game\/tech/);
  assert.ok(reasons.every((reason) => !/other|\/tmp\/agent/.test(reason)));
  assert.deepEqual(
    operatorMismatch({ ...expected, harness: "codex", id: codexId }, goodEnv),
    ["CODEX_THREAD_ID is not game/tech's codex conversation"],
  );
  assert.equal(operatorMismatch(expected, null), null);
});

test("runner environment sets one operator variable and the agent socket", () => {
  const env = runnerEnv(
    { PATH: "/bin", CLAUDE_CODE_SESSION_ID: "caller", CODEX_THREAD_ID: "x" },
    "/root",
    { ...expected, harness: "codex", id: codexId },
  );
  assert.deepEqual(env, {
    PATH: "/bin",
    DELIVERY_KIT_ROOT: "/root",
    SSH_AUTH_SOCK: socket,
    CODEX_THREAD_ID: codexId,
  });
});

test("runner plan per state", () => {
  assert.deepEqual(planRunner(false, stopped, []), { action: "start" });
  assert.deepEqual(planRunner(false, running(), []), { action: "keep" });
  assert.deepEqual(planRunner(false, running(), ["x"]), { action: "restart" });
  assert.deepEqual(planRunner(true, running({ idle: false }), ["x"]), {
    action: "rebind",
  });
  assert.equal(
    planRunner(false, running({ idle: false }), ["x"]).action,
    "blocked",
  );
  assert.equal(planRunner(false, running(), null).action, "blocked");
  assert.equal(
    planRunner(true, running({ identity: null }), ["x"]).action,
    "blocked",
  );
});

test("only the exact highlighted channel dialog is confirmable", () => {
  assert.equal(classifyPane(dialog()), "channels");
  assert.equal(
    classifyPane(dialog("  1. I am using this for local development")),
    "other-prompt",
  );
  assert.equal(
    classifyPane(dialog().replace("delivery-kit-monitor", "other")),
    "other-prompt",
  );
  assert.equal(classifyPane(`${dialog()}\n> draft text`), "other-prompt");
  assert.equal(
    classifyPane("Do you trust the files in this folder?\n❯ 1. Yes\n  2. No"),
    "trust",
  );
  assert.equal(
    classifyPane(
      "WARNING: Claude Code running in Bypass Permissions mode\n❯ 1. No, exit\n  2. Yes, I accept",
    ),
    "other-prompt",
  );
  assert.equal(classifyPane("Welcome back\n"), "none");
});

function fakeClock() {
  let now = 0;
  return { now: () => now, sleep: async (ms) => void (now += ms) };
}

test("channel confirmation sends one Enter and never answers other prompts", async () => {
  const sent = [];
  const screens = {
    "%1": [dialog(), dialog(), "Welcome back"],
    "%2": ["Do you trust the files in this folder?\n❯ 1. Yes"],
    "%3": ["loading"],
  };
  const tmux = (args) => {
    if (args[0] === "send-keys") return void sent.push(args);
    const queue = screens[args.at(-1)];
    return queue.length > 1 ? queue.shift() : queue[0];
  };
  const results = await confirmChannelPrompts({ tmux, ...fakeClock() }, 5000, [
    { role: "a", pane: "%1" },
    { role: "b", pane: "%2" },
    { role: "c", pane: "%3" },
  ]);
  assert.deepEqual(sent, [["send-keys", "-t", "%1", "Enter"]]);
  const byRole = Object.fromEntries(results.map((r) => [r.role, r]));
  assert.equal(byRole.a.result, "channel prompt confirmed");
  assert.match(byRole.b.blocked, /Directory-trust/);
  assert.match(byRole.c.blocked, /not observed/);
});

function runnerPorts(statuses, env = goodEnv) {
  const calls = [];
  return {
    calls,
    env: { PATH: "/bin", CLAUDE_CODE_SESSION_ID: "caller" },
    socket,
    readEnv: () => env,
    pidAlive: () => false,
    kill: (...args) => calls.push(["kill", ...args]),
    ...fakeClock(),
    dk: (game, args, childEnv) => {
      calls.push([args.slice(0, 2).join(" "), childEnv]);
      if (args[0] === "status")
        return { status: 0, stdout: JSON.stringify(statuses.shift()) };
      if (args[1] === "start")
        return { status: 0, stdout: JSON.stringify({ pid: 5151 }) };
      return { status: 0, stdout: "{}" };
    },
  };
}

test("a missing runner starts with the registry operator and is verified", async () => {
  const ports = runnerPorts([stopped, running({ identity: { pid: 5151 } })]);
  const result = await reconcileRunner(ports, "/root", registry, false, "game");
  assert.deepEqual(result, {
    game: "game",
    pid: 5151,
    operator: "ok",
    action: "started",
  });
  const [, startEnv] = ports.calls.find(([name]) => name === "runner start");
  assert.equal(startEnv.CLAUDE_CODE_SESSION_ID, claudeId);
  assert.equal(startEnv.CODEX_THREAD_ID, undefined);
  assert.equal(startEnv.SSH_AUTH_SOCK, socket);
  assert.equal(startEnv.DELIVERY_KIT_ROOT, "/root");
});

test("a matching runner is kept without lifecycle calls", async () => {
  const ports = runnerPorts([running({ idle: false })]);
  const result = await reconcileRunner(ports, "/root", registry, false, "game");
  assert.equal(result.action, "kept");
  assert.deepEqual(
    ports.calls.map(([name]) => name),
    ["status --app"],
  );
});

test("a busy stale runner is left alone without --force-rebind", async () => {
  const ports = runnerPorts([running({ idle: false })], {
    ...goodEnv,
    SSH_AUTH_SOCK: undefined,
  });
  const result = await reconcileRunner(ports, "/root", registry, false, "game");
  assert.equal(result.action, "blocked");
  assert.equal(result.rerun, "npm start -- --force-rebind");
  assert.deepEqual(
    ports.calls.map(([name]) => name),
    ["status --app"],
  );
});

test("an idle stale runner is stopped through delivery-kit, then started", async () => {
  let reads = 0;
  const ports = runnerPorts([running(), running({ identity: { pid: 5151 } })]);
  ports.readEnv = () => (reads++ ? goodEnv : {});
  const result = await reconcileRunner(ports, "/root", registry, false, "game");
  assert.equal(result.action, "restarted");
  assert.deepEqual(
    ports.calls.map(([name]) => name),
    ["status --app", "runner stop", "runner start", "status --app"],
  );
});

test("--force-rebind signals only the verified busy runner PID", async () => {
  let reads = 0;
  const ports = runnerPorts([
    running({ idle: false }),
    running({ idle: false }),
    stopped,
    running({ identity: { pid: 5151 } }),
  ]);
  ports.readEnv = () => (reads++ ? goodEnv : {});
  const result = await reconcileRunner(ports, "/root", registry, true, "game");
  assert.equal(result.action, "rebound");
  assert.deepEqual(
    ports.calls.map(([name, value]) =>
      name === "kill" ? [name, value] : name,
    ),
    [
      "status --app",
      "status --app",
      ["kill", 4242],
      "status --app",
      "runner start",
      "status --app",
    ],
  );
});

test("a start that fails verification is reported as blocked", async () => {
  const ports = runnerPorts([
    stopped,
    running({ coordinator_cli: { supported: false } }),
  ]);
  const result = await reconcileRunner(ports, "/root", registry, false, "game");
  assert.equal(result.action, "blocked");
  assert.match(result.reason, /coordinator CLI/);
});

test("start refuses a harness mismatch before touching sessions or runners", async () => {
  const touched = [];
  const ports = {
    loadLayout: () => ({ root: "/", config: { games: { game: {} } } }),
    readRegistry: () => registry,
    sessions: () => touched.push("sessions"),
    dk: () => touched.push("dk"),
  };
  await assert.rejects(
    main(ports, ["--root", "/", "--harness", "claude"]),
    /game-handoff/,
  );
  assert.deepEqual(touched, []);
});

test("start reports one line per role and runner and exits nonzero when blocked", async () => {
  const lines = [];
  const ports = {
    ...runnerPorts([running()]),
    loadLayout: () => ({ root: "/", config: { games: { game: {} } } }),
    readRegistry: () => registry,
    tmux: () => dialog(),
    output: (text) => lines.push(...text.split("\n")),
    sessions: async ({ output }, args) => {
      const role = args[2];
      assert.deepEqual(args, ["resume", "--role", role, "--root", "/"]);
      if (role === "game/art")
        throw new Error(
          "game/art: Live pane identity is ambiguous; preserve it",
        );
      output(
        JSON.stringify({
          slots: [
            {
              role,
              harness: "claude",
              state: "live",
              observedState: "live",
              action: "preserved",
              pane: "%1",
            },
          ],
        }),
      );
    },
  };
  const code = await main(ports, ["--root", "/"]);
  assert.equal(code, 1);
  assert.deepEqual(lines, [
    "role game-coordinator  claude  live  preserved",
    "role game/art  -  blocked  -  blocked: game/art: Live pane identity is ambiguous; preserve it",
    "role game/tech  claude  live  preserved",
    "runner game  pid 4242  operator ok  kept",
  ]);
  lines.length = 0;
  const externalDelivery = [
    "--root",
    "/",
    "--role",
    "game/tech",
    "--force-rebind",
  ];
  const externalDeliveryCode = await main(
    {
      ...ports,
      readFile(file) {
        assert.equal(file, "/app-coordinator.json");
        return JSON.stringify({ deliveryStartup: { game: "external" } });
      },
      dk: () => assert.fail("startup contacted an externally managed runner"),
    },
    externalDelivery,
  );
  assert.equal(externalDeliveryCode, 0);
  assert.deepEqual(lines, ["role game/tech  claude  live  preserved"]);
  await assert.rejects(
    main(
      {
        ...ports,
        readFile: () =>
          JSON.stringify({ deliveryStartup: { gaem: "external" } }),
        sessions: () =>
          assert.fail("startup resumed a role with invalid metadata"),
      },
      externalDelivery,
    ),
    /unknown app in deliveryStartup: gaem/,
  );
});
