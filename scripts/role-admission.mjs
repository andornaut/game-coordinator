import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as coordination from "@andornaut/coordination-kit/build/shared";

const source = dirname(dirname(fileURLToPath(import.meta.url)));
const launcherFiles = [
  "roles.json",
  "scripts/delivery-adapter.mjs",
  "scripts/role-admission.mjs",
  "scripts/role-catalog.mjs",
  "scripts/role-tools.mjs",
  "scripts/session-plan.mjs",
  "scripts/sessions.mjs",
  "scripts/start.mjs",
];

export function coordinatorBuildSha256() {
  const hash = createHash("sha256");
  for (const file of launcherFiles) {
    const bytes = readFileSync(join(source, file));
    hash.update(`${file}\0${bytes.length}\0`).update(bytes);
  }
  return hash.digest("hex");
}

export async function withCoordinatorAdmission(root, run) {
  const path = join(
    root,
    ".coordination-kit",
    "app-coordinator-admission.json",
  );
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return run(false);
  if (!stat.isFile() || stat.nlink !== 1 || realpathSync(path) !== path)
    throw new Error("Invalid App Coordinator role admission pin file");

  const pin = JSON.parse(readFileSync(path, "utf8"));
  if (pin?.schema !== 1 || pin.buildSha256 !== coordinatorBuildSha256())
    throw new Error("App Coordinator role admission build pin mismatch");

  const admit = coordination.withRoleAdmissionV1;
  if (typeof admit !== "function")
    throw new Error(
      "Installed Coordination Kit does not support role admission",
    );

  return admit(
    {
      directory: pin.directory,
      epoch: pin.epoch,
      openSha256: pin.openSha256,
      buildSha256: pin.buildSha256,
      consumer: "appCoordinator",
    },
    () => run(true),
  );
}
