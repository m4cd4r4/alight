// Builds the public-only bundle (VITE_PUBLIC_ONLY=1) into a temp folder outside the repo
// and fails if any built JS still contains a full-only marker: an /api route the hosted
// site must never call, the gate header, or the local helper's address. The unit tests
// only check that files import features.ts; this checks the artefact the hosted site ships.
//
//   npm run check:public-bundle
//
// Exit 0 = clean, 1 = a marker found (or the build failed).

import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const FORBIDDEN = ["/api/analyze", "/api/youtube-search", "/api/gate-verify", "127.0.0.1:8474", "x-alight-gate"];

/** Markers from `FORBIDDEN` that appear in `text`. */
export function markersIn(text) {
  return FORBIDDEN.filter((m) => text.includes(m));
}

function jsFiles(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...jsFiles(p));
    else if (/\.(js|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
}

function main() {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const outDir = mkdtempSync(join(tmpdir(), "alight-public-bundle-"));
  try {
    const vite = join(root, "node_modules", "vite", "bin", "vite.js");
    const build = spawnSync(process.execPath, [vite, "build", "--outDir", outDir, "--emptyOutDir"], {
      cwd: root,
      env: { ...process.env, VITE_PUBLIC_ONLY: "1" },
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
    });
    if (build.status !== 0) {
      console.error(build.stdout, build.stderr);
      console.error("check-public-bundle: the public-only build failed");
      return 1;
    }
    const files = jsFiles(outDir);
    if (files.length === 0) {
      console.error("check-public-bundle: the build produced no JS, so there is nothing to check");
      return 1;
    }
    let bad = 0;
    for (const f of files) {
      for (const m of markersIn(readFileSync(f, "utf8"))) {
        console.error(`FOUND ${m} in ${f.slice(outDir.length + 1)}`);
        bad++;
      }
    }
    if (bad > 0) {
      console.error(`check-public-bundle: ${bad} full-only marker(s) in the public-only bundle`);
      return 1;
    }
    console.log(`check-public-bundle: ok, ${files.length} JS file(s) free of ${FORBIDDEN.length} full-only markers`);
    return 0;
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main();
