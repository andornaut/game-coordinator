#!/usr/bin/env node
// Preserve the adapter path held by existing residents during kit updates.
import { realpathSync } from "node:fs";
import { isAbsolute } from "node:path";
import { withCoordinatorAdmission } from "./role-admission.mjs";

try {
  const [, , rootFlag, root] = process.argv;
  if (rootFlag !== "--root" || !root || !isAbsolute(root))
    throw new Error("--root must name an absolute coordinator workspace");
  await withCoordinatorAdmission(
    realpathSync(root),
    () =>
      import("../node_modules/@andornaut/delivery-kit/adapters/coordination-kit.mjs"),
  );
} catch (error) {
  process.stderr.write(`delivery-adapter: ${error.message}\n`);
  process.exitCode = 1;
}
