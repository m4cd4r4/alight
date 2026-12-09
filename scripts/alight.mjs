// `npm run alight`: the whole app on this machine, one command.
// Starts the local helper (chord recognition, YouTube search and download) and the
// Vite dev server, which forwards /api/* to the helper and skips the password gate.
// Ctrl+C stops both. Needs no VPS and no Vercel; see docs/local-chords/INSTALL.md.

import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = { ...process.env, ALIGHT_LOCAL_CHORDS: "1", VITE_ALIGHT_LOCAL: "1" };
const node = process.execPath;

const children = [
  spawn(node, [join(root, "scripts", "local-helper.mjs")], { cwd: root, env, stdio: "inherit" }),
  spawn(node, [join(root, "node_modules", "vite", "bin", "vite.js")], { cwd: root, env, stdio: "inherit" }),
];

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const c of children) if (c.exitCode === null) c.kill();
  setTimeout(() => process.exit(code), 500).unref();
}

for (const c of children) {
  c.on("exit", (code) => {
    if (!stopping) console.error("\nA part of Alight stopped (exit " + code + "). Stopping the rest.");
    stop(code ?? 1);
  });
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
