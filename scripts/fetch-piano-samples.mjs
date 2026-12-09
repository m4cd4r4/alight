// Vendors the SplendidGrandPiano ogg and m4a samples into public/samples/ so the app
// serves its own audio (no runtime dependency on smplr's CDN). Runs automatically before
// `npm run dev`, `npm run alight` and `npm run build` (the pre* scripts in package.json),
// so a fresh clone has piano sound on first run. Files already on disk are skipped.
//
// Flags:
//   --if-missing   exit at once when the `.complete` markers show a full download, and on a
//                  network failure warn instead of failing (dev starts offline, silent).
//                  Without the flag the manifest is fetched on every run (the build path).
//
// Source: github.com/smpldsnds/sfzinstruments-splendid-grand-piano (the host
// smplr's SplendidGrandPiano uses by default). Sample names contain '#' (e.g.
// "FF A#2"); a '#' in a static URL path is a fragment delimiter that some hosts
// (incl. vite preview) mishandle, breaking every black-key sample. So we save
// files with '#' replaced by 's' ("FF As2.ogg") and rewrite the request in a
// custom smplr storage (see src/audio/engine.ts) - host-agnostic.
//
// public/samples/ is gitignored. To keep the repo free of a build-time network
// dependency entirely, you can instead commit the files (drop the gitignore
// line and `git add public/samples`).

import { mkdir, writeFile, readdir, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "https://smpldsnds.github.io/sfzinstruments-splendid-grand-piano/samples";
// Both formats are vendored: Chrome/Firefox get ogg, but Safari/iOS cannot decode
// Ogg Vorbis and must be served m4a (engine.ts picks per-browser). Shipping only
// ogg left the grand piano silent on every Safari.
const FORMATS = ["ogg", "m4a"];
const CONCURRENCY = 8;
const RETRIES = 3;

const IF_MISSING = process.argv.includes("--if-missing");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public", "samples");
const marker = path.join(outDir, ".complete");

// '#' is unsafe in a static URL path; store as 's' and rewrite at load time.
const safeName = (name) => name.replace(/#/g, "s");

async function fetchBuffer(url) {
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (attempt === RETRIES) throw err;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
}

// True when both markers exist and the piano marker names every format (an ogg-only
// download from an older version has no "m4a" in it, so it is fetched again).
function fullyVendored() {
  if (!existsSync(marker)) return false;
  if (!readFileSync(marker, "utf8").includes(FORMATS.join("+"))) return false;
  return process.env.ALIGHT_SKIP_INSTRUMENTS ? true : existsSync(sfMarker);
}

async function run() {
  if (IF_MISSING && fullyVendored()) {
    console.log("[samples] already vendored - skipping");
    return false;
  }
  await mkdir(outDir, { recursive: true });

  console.log("[samples] fetching manifest...");
  const res = await fetch(`${BASE}/files.json`);
  if (!res.ok) throw new Error(`files.json: HTTP ${res.status}`);
  const names = JSON.parse(await res.text());
  if (!Array.isArray(names) || names.length === 0) throw new Error("empty/invalid files.json");
  // Names come from a third-party manifest and become file names on disk:
  // accept plain sample names only (letters, digits, space, #, -, _), so no
  // slash or dot can steer a write outside the samples folder.
  const bad = names.filter((n) => typeof n !== "string" || !/^[A-Za-z0-9 #_-]+$/.test(n));
  if (bad.length > 0) throw new Error(`files.json: ${bad.length} unexpected sample name(s)`);

  // One job per (sample, format), skipping any already on disk so a run that
  // already vendored ogg only downloads the missing m4a (the marker no longer
  // short-circuits, or an ogg-only cache would never gain the Safari format).
  const present = new Set(existsSync(outDir) ? await readdir(outDir) : []);
  const jobs = [];
  for (const fmt of FORMATS) {
    for (const name of names) {
      const file = `${safeName(name)}.${fmt}`;
      if (!present.has(file)) jobs.push({ name, fmt, file });
    }
  }
  const total = names.length * FORMATS.length;
  console.log(`[samples] ${names.length} samples x ${FORMATS.length} formats = ${total}, ${jobs.length} to download`);

  let done = 0;
  const queue = [...jobs];
  async function worker() {
    while (queue.length) {
      const { name, fmt, file } = queue.shift();
      const buf = await fetchBuffer(`${BASE}/${encodeURIComponent(name)}.${fmt}`);
      await writeFile(path.join(outDir, file), buf);
      done++;
      if (done % 60 === 0 || done === jobs.length) console.log(`[samples] ${done}/${jobs.length}`);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // Sanity-check each format is complete so a truncated set fails the build loudly.
  const all = await readdir(outDir);
  let bytes = 0;
  for (const fmt of FORMATS) {
    const files = all.filter((f) => f.endsWith(`.${fmt}`));
    if (files.length < names.length) throw new Error(`only ${files.length}/${names.length} ${fmt} samples written`);
    for (const f of files) bytes += (await stat(path.join(outDir, f))).size;
  }
  await writeFile(marker, `${names.length} samples x ${FORMATS.join("+")}, ${(bytes / 1e6).toFixed(1)} MB\n`);
  console.log(`[samples] done: ${names.length} x ${FORMATS.join("+")}, ${(bytes / 1e6).toFixed(1)} MB`);
  return true;
}

// ---- Alternate instruments: self-hosted gleitz soundfonts (one .js each) ----
// Curated General MIDI set, vendored under public/samples/sf so the app serves
// them itself (zero runtime CDN). Keep this list in sync with the soundfont rows
// in src/audio/instruments.ts. Skippable for fast iteration: ALIGHT_SKIP_INSTRUMENTS=1.

const SF_BASE = "https://gleitz.github.io/midi-js-soundfonts/MusyngKite";
const SF_FORMAT = "mp3"; // mp3 plays everywhere (ogg fails on Safari)
const SF_NAMES = [
  "electric_piano_1",
  "acoustic_guitar_nylon",
  "acoustic_guitar_steel",
  "string_ensemble_1",
  "drawbar_organ",
  "marimba",
];
const sfDir = path.join(outDir, "sf");
const sfMarker = path.join(sfDir, ".complete");

async function vendorSoundfonts() {
  if (process.env.ALIGHT_SKIP_INSTRUMENTS) {
    console.log("[soundfonts] ALIGHT_SKIP_INSTRUMENTS set - skipping");
    return;
  }
  if (existsSync(sfMarker)) {
    console.log("[soundfonts] already vendored (.complete present) - skipping");
    return;
  }
  await mkdir(sfDir, { recursive: true });
  const present = new Set(existsSync(sfDir) ? await readdir(sfDir) : []);
  const todo = SF_NAMES.filter((n) => !present.has(`${n}-${SF_FORMAT}.js`));
  console.log(`[soundfonts] ${SF_NAMES.length} instruments, ${todo.length} to download`);

  for (const name of todo) {
    const buf = await fetchBuffer(`${SF_BASE}/${name}-${SF_FORMAT}.js`);
    await writeFile(path.join(sfDir, `${name}-${SF_FORMAT}.js`), buf);
    console.log(`[soundfonts] ${name}`);
  }

  const files = (await readdir(sfDir)).filter((f) => f.endsWith(".js"));
  if (files.length < SF_NAMES.length) throw new Error(`only ${files.length}/${SF_NAMES.length} soundfonts written`);
  let bytes = 0;
  for (const f of files) bytes += (await stat(path.join(sfDir, f))).size;
  await writeFile(sfMarker, `${files.length} soundfonts, ${(bytes / 1e6).toFixed(1)} MB\n`);
  console.log(`[soundfonts] done: ${files.length} files, ${(bytes / 1e6).toFixed(1)} MB`);
}

run()
  .then((fetched) => (fetched === false ? undefined : vendorSoundfonts()))
  .catch((err) => {
    if (IF_MISSING) {
      console.warn(`[samples] could not fetch piano samples (${err.message}). The app starts without sound; run "npm run fetch:samples" when online.`);
      return;
    }
    console.error("[samples] FAILED:", err.message);
    process.exit(1);
  });
