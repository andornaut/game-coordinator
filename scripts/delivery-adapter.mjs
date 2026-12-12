#!/usr/bin/env node
// Preserve the adapter path held by existing residents during kit updates.
import { realpathSync } from "node:fs";
import { isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { withCoordinatorAdmission } from "./role-admission.mjs";

const deliveryKitPackage = new URL(
  "../node_modules/@andornaut/delivery-kit/",
  import.meta.url,
);

function coordinatorRoot(root) {
  if (!root || !isAbsolute(root))
    throw new Error("--root must name an absolute coordinator workspace");
  return realpathSync(root);
}

/** The trusted owner supplies current custody and independent CK pins in-process. */
export async function runSelectedDeliveryAdapter(root, owner, argv, reply) {
  const workspace = coordinatorRoot(root);
  return withCoordinatorAdmission(workspace, async (enrolled) => {
    if (!enrolled || !owner)
      throw new Error(
        "Selected delivery requires App Coordinator admission and an owner provider",
      );
    const { runDeliverySuccessor } =
      await import("../node_modules/@andornaut/delivery-kit/dist/role-admission.js");
    return runDeliverySuccessor(
      workspace,
      fileURLToPath(deliveryKitPackage),
      owner,
      argv,
      reply,
    );
  });
}

if (import.meta.main) {
  try {
    const [, , rootFlag, root, command] = process.argv;
    const workspace = coordinatorRoot(rootFlag === "--root" ? root : null);
    await withCoordinatorAdmission(workspace, async (enrolled) => {
      if (enrolled && ["--version", "review", "events"].includes(command))
        throw new Error(
          "Selected delivery requires an in-process owner provider",
        );
      return import("../node_modules/@andornaut/delivery-kit/adapters/coordination-kit.mjs");
    });
  } catch (error) {
    process.stderr.write(`delivery-adapter: ${error.message}\n`);
    process.exitCode = 1;
  }
}
