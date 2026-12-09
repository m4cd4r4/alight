// Local chord recognition: run chord-service/recognise.py instead of sending the
// audio to the VPS. Enabled with ALIGHT_LOCAL_CHORDS=1; see docs/local-chords/PLAN.md.

import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const SERVICE_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "chord-service");

/** The venv's python (setup.ps1 / setup.sh make it), or ALIGHT_LOCAL_PYTHON. */
export function localPython(env = process.env, exists = existsSync) {
  if (env.ALIGHT_LOCAL_PYTHON) return env.ALIGHT_LOCAL_PYTHON;
  for (const rel of [".venv/Scripts/python.exe", ".venv/bin/python"]) {
    const p = join(SERVICE_DIR, rel);
    if (exists(p)) return p;
  }
  throw new Error("The local chord service is not set up. Run chord-service/setup.ps1 first.");
}

/** Parse recognise.py's stdout (one JSON object). Throws a readable error on failure. */
export function parseLocal(stdout) {
  let body;
  try {
    body = JSON.parse(stdout.trim().split("\n").pop() ?? "");
  } catch {
    throw new Error("The local chord service returned nothing readable.");
  }
  if (!body || body.success === false) throw new Error("The local chord service could not read that audio.");
  return body;
}

/** Recognise the chords in one audio file, on this machine. */
export async function recogniseLocal(audioPath, chordDict = "full") {
  const { stdout } = await run(localPython(), [join(SERVICE_DIR, "recognise.py"), audioPath, chordDict], {
    timeout: 600_000,
    maxBuffer: 50_000_000,
  });
  return parseLocal(stdout);
}
