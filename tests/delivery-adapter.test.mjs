import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { runSelectedDeliveryAdapter } from "../scripts/delivery-adapter.mjs";
import { runSelectedStatus } from "../scripts/role-admission.mjs";

const script = fileURLToPath(
  new URL("../scripts/delivery-adapter.mjs", import.meta.url),
);
const { version: deliveryKitVersion } = JSON.parse(
  readFileSync(
    new URL(
      "../node_modules/@andornaut/delivery-kit/package.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const techId = "00000000-0000-0000-0000-000000000001";
const artId = "00000000-0000-0000-0000-000000000002";

function fixture(t, appPath = "../sample") {
  const dir = mkdtempSync(join(tmpdir(), "delivery-composition-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const root = join(dir, "coordinator");
  const repo = join(root, appPath);
  const registryDir = join(root, ".coordination-kit");
  mkdirSync(registryDir, { recursive: true });
  mkdirSync(repo, { recursive: true });
  const config = {
    schema: 1,
    timezone: "America/Toronto",
    wakeMinutes: [30],
    kits: {},
    sharedRoles: [],
    apps: {
      sample: {
        name: "Sample",
        path: appPath,
        roles: ["sample/tech", "sample/art"],
      },
    },
    appStateRoot: "var",
    appStateDir: "games",
    permissions: {
      "sample/tech": {
        workspace: [],
        apps: {
          sample: ["delivery:operate", "review:deliver", "events:ingest"],
        },
      },
    },
  };
  const registry = {
    schema: 1,
    revision: 1,
    updatedAt: "2026-12-12T00:00:00Z",
    harness: "codex",
    host: { nativeProjectId: "fixture", root: "." },
    roles: {
      "sample/tech": {
        ownership: "active",
        worktree: "../sample",
        conversations: { codex: techId },
      },
      "sample/art": {
        ownership: "active",
        worktree: "../sample",
        harness: "claude",
        conversations: { claude: artId },
      },
    },
    operations: { sample: { busOwner: "sample/tech" } },
    transfers: [],
  };
  const configFile = join(repo, "delivery-kit.json");
  const reports = {
    scheduledTicks: true,
    recipient: "sample/tech",
    workerParents: ["sample/art"],
  };
  const write = () => {
    writeFileSync(join(root, "coordination-kit.json"), JSON.stringify(config));
    writeFileSync(join(registryDir, "registry.json"), JSON.stringify(registry));
    writeFileSync(
      configFile,
      JSON.stringify({
        schema: 1,
        git: {},
        schedule: {},
        gate: {},
        resources: {},
        ci: {},
        deploy: {},
        reports,
      }),
    );
  };
  write();
  const run = (args, identity = {}) => {
    const {
      CODEX_THREAD_ID: _codex,
      CLAUDE_CODE_SESSION_ID: _claude,
      ...env
    } = process.env;
    return spawnSync(process.execPath, [script, "--root", root, ...args], {
      encoding: "utf8",
      env: { ...env, ...identity },
    });
  };
  return { root, repo, configFile, config, registry, reports, write, run };
}

function json(result) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test("selected forwarding cannot start in an unenrolled workspace", async (t) => {
  const { root } = fixture(t);
  await assert.rejects(
    runSelectedDeliveryAdapter(root, {}, ["--version", "--json"], () => {
      assert.fail("an unenrolled owner received a response");
    }),
    /requires App Coordinator admission/,
  );
});

test("selected review reads require admission and refuse mutations", async (t) => {
  const { root } = fixture(t);
  const reply = () => assert.fail("an unenrolled owner received a response");
  for (const args of [
    ["review", "show", "--app", "sample"],
    ["msg", "status", techId],
  ]) {
    await assert.rejects(
      runSelectedStatus(root, {}, args, reply),
      /requires App Coordinator admission/,
    );
  }
  for (const args of [
    ["review", "deliver", "--app", "sample"],
    ["msg", "done", techId],
  ]) {
    await assert.rejects(
      runSelectedStatus(root, {}, args, reply),
      /Unsupported selected status or review read/,
    );
  }
});

test("an adapter with a mismatched admission build cannot reach the workspace", (t) => {
  const { root, run } = fixture(t);
  writeFileSync(
    join(root, ".coordination-kit", "app-coordinator-admission.json"),
    JSON.stringify({ schema: 1, buildSha256: "0".repeat(64) }),
  );
  const result = run(["workspace", "--json"]);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /role admission build pin mismatch/);
});

test("the adapter preserves sibling app paths, existing bus paths and report role checks", (t) => {
  const { root, repo, configFile, registry, reports, write, run } = fixture(t);
  const result = json(run(["workspace", "--json"]));
  assert.deepEqual(result, {
    schema: 1,
    timezone: "America/Toronto",
    wakeMinutes: [30],
    apps: {
      sample: {
        name: "Sample",
        repo,
        configFile,
        busDir: join(root, "var/games/sample/bus"),
      },
    },
  });
  const check = ["check-config", "--app", "sample"];
  assert.deepEqual(json(run(check)), {
    schema: 1,
    appId: "sample",
    problems: [],
  });
  reports.recipient = "sample/unknown";
  write();
  assert.match(json(run(check)).problems[0], /sample\/unknown/);
  reports.recipient = "sample/tech";
  registry.roles["sample/art"].conversations.claude = null;
  write();
  assert.match(
    json(run(check)).problems[0],
    /workerParents\/0.*canonical conversation UUID/,
  );
  registry.roles["sample/art"].conversations.claude = "legacy-conversation";
  write();
  assert.match(json(run(check)).problems[0], /registry\.json is invalid/);
});

test("the adapter authorizes only the active bound bus owner", (t) => {
  const { config, registry, write, run } = fixture(t);
  const authorize = ["authorize", "--app", "sample"];
  const supervise = [...authorize, "--supervise"];
  const operator = { CODEX_THREAD_ID: techId };
  assert.deepEqual(json(run(supervise, operator)), {
    schema: 1,
    appId: "sample",
    role: "sample/tech",
  });
  const refuse = (identity) => {
    const result = run(authorize, identity);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /active (?:operator|bus owner)/);
  };
  for (const identity of [
    {},
    { CLAUDE_CODE_SESSION_ID: artId },
    { ...operator, CLAUDE_CODE_SESSION_ID: artId },
  ]) {
    refuse(identity);
  }
  if (deliveryKitVersion.startsWith("11.2.")) {
    config.permissions["sample/tech"].apps.sample = ["delivery:operate"];
    write();
    assert.equal(run(authorize, operator).status, 0);
    assert.match(
      run(supervise, operator).stderr,
      /review:deliver and events:ingest/,
    );
  } else {
    delete config.permissions;
    write();
    assert.equal(json(run(supervise, operator)).role, "sample/tech");
  }
  registry.roles["sample/tech"].phase = "held";
  write();
  refuse(operator);
});

test("one repository and one custom role can use the adapter without a coordinator role", (t) => {
  const { root, repo, config, registry, reports, write, run } = fixture(t, ".");
  config.apps.sample.roles = ["maintainer"];
  config.wakeMinutes = [];
  delete config.appStateRoot;
  delete config.appStateDir;
  config.permissions.maintainer = config.permissions["sample/tech"];
  delete config.permissions["sample/tech"];
  registry.roles = { maintainer: registry.roles["sample/tech"] };
  registry.roles.maintainer.worktree = ".";
  registry.operations.sample.busOwner = "maintainer";
  reports.recipient = "maintainer";
  reports.workerParents = [];
  reports.scheduledTicks = false;
  write();

  const projection = json(run(["workspace", "--json"]));
  assert.deepEqual(projection.wakeMinutes, []);
  assert.equal(projection.apps.sample.repo, repo);
  assert.equal(
    projection.apps.sample.busDir,
    join(root, ".coordination-kit/apps/sample/bus"),
  );
  assert.deepEqual(json(run(["check-config", "--app", "sample"])).problems, []);
  assert.equal(
    json(
      run(["authorize", "--app", "sample", "--supervise"], {
        CODEX_THREAD_ID: techId,
      }),
    ).role,
    "maintainer",
  );
});

test("the adapter forwards only the selected Coordination Kit protocol", (t) => {
  const { root, run } = fixture(t);
  const dist = join(root, "node_modules/@andornaut/coordination-kit/dist");
  mkdirSync(dist, { recursive: true });
  writeFileSync(
    join(dist, "cli.js"),
    "console.log(JSON.stringify({cwd: process.cwd(), args: process.argv.slice(2)})); process.exitCode = 7;",
  );
  for (const args of [
    ["--version", "--json"],
    [
      "review",
      "deliver",
      "--app",
      "sample",
      "--slot",
      "2026-11-01T01:30:00-04:00",
    ],
    ["events", "ingest", "--app", "sample"],
  ]) {
    const result = run(args);
    assert.equal(result.status, 7);
    assert.deepEqual(JSON.parse(result.stdout), {
      cwd: root,
      args: ["--root", root, ...args],
    });
  }
  for (const args of [
    ["events", "ingest", "--app", "sample", "--native-id", techId],
    ["msg", "done", "sample"],
  ]) {
    const result = run(args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /unsupported adapter command/);
  }
});
