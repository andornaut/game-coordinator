import { execFileSync } from "node:child_process";
import { lstatSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";

const limitBytes = 1_000_000_000;
const root = fileURLToPath(new URL("../var/handoffs", import.meta.url));

function storageRows() {
  try {
    if (!lstatSync(root).isDirectory()) {
      throw new Error("var/handoffs must be a directory");
    }
  } catch (error) {
    if (error.code === "ENOENT") return [{ directory: "", allocatedBytes: 0 }];
    throw error;
  }

  const output = execFileSync(
    "du",
    [
      "--one-file-system",
      "--block-size=1",
      "--max-depth=2",
      "--null",
      "--",
      root,
    ],
    { encoding: "utf8" },
  );
  return output
    .split("\0")
    .filter(Boolean)
    .map((line) => {
      const tab = line.indexOf("\t");
      return {
        directory: relative(root, line.slice(tab + 1)),
        allocatedBytes: Number(line.slice(0, tab)),
      };
    });
}

const rows = storageRows();
const { allocatedBytes } = rows.find(({ directory }) => directory === "");
const owners = rows
  .filter(({ directory }) =>
    /^(?:(?:app|game)-coordinator|(?:games|kits)\/[^/]+)$/.test(directory),
  )
  .sort((left, right) => right.allocatedBytes - left.allocatedBytes);

const overBytes = Math.max(0, allocatedBytes - limitBytes);
console.log(
  JSON.stringify({ allocatedBytes, limitBytes, overBytes, owners }, null, 2),
);
if (overBytes > 0) process.exitCode = 1;
