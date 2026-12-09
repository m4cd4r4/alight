// Public, licence-verified audio fixtures for the beginner mic evaluation
// (scripts/mic/beginner-eval.ts). Downloaded at test time into the gitignored
// .cache/mic-fixtures/ folder; no audio is ever committed. Licences, checked
// on each source's own page, are recorded in docs/mic/ACCURACY.md.
//
//   node scripts/mic/fixtures.ts     # download + extract everything (idempotent)
//
// Needs: network on first run, ffmpeg on PATH (decodes FLAC/Ogg), and 7-Zip
// (`7z` on PATH, or the default Windows install path) for the Freepats .7z.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const CACHE_DIR = path.join(root, ".cache", "mic-fixtures");

export const FREEPATS = {
  name: "FreePats Upright Piano KW (version 2022-02-21, SFZ+FLAC)",
  page: "https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html",
  url: "https://freepats.zenvoid.org/Piano/UprightPianoKW/UprightPianoKW-SFZ+FLAC-20220221.7z",
  dir: path.join(CACHE_DIR, "freepats-upright-kw"),
};

export const BACH = {
  name: "Kimiko Ishizaka, Bach, Well-Tempered Clavier Book 1, Prelude No. 1 in C major, BWV 846",
  page: "https://commons.wikimedia.org/wiki/File:Kimiko_Ishizaka_-_Bach_-_Well-Tempered_Clavier,_Book_1_-_01_Prelude_No._1_in_C_major,_BWV_846.ogg",
  url: "https://upload.wikimedia.org/wikipedia/commons/b/b6/Kimiko_Ishizaka_-_Bach_-_Well-Tempered_Clavier%2C_Book_1_-_01_Prelude_No._1_in_C_major%2C_BWV_846.ogg",
  file: path.join(CACHE_DIR, "bach-bwv846-ishizaka.ogg"),
};

/**
 * Second held-out piano: the Yamaha upright ("Upright Piano, Yamaha") from the
 * Versilian Community Sample Library (VCSL), CC0 1.0. Pinned to one commit so
 * the bytes never change; only the sustain samples the evaluation needs are
 * fetched (round-robin 1, three velocity layers). File names are one octave
 * LOWER than scientific pitch: "Upright1_Sus_C3" sounds at 262 Hz (C4), checked
 * with scripts/mic/check-pitch.ts. The files used cover C2..G6 (scientific).
 */
export const VCSL = {
  name: "VCSL Upright Piano, Yamaha (Versilian Community Sample Library)",
  page: "https://github.com/sgossner/VCSL",
  commit: "c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e",
  folder: "Chordophones/Zithers/Upright Piano, Yamaha/Sustains",
  dir: path.join(CACHE_DIR, "vcsl-upright-yamaha"),
  /** As named in the files (one octave below scientific pitch). */
  notes: ["C1", "G1", "C2", "G2", "C3", "G3", "C4", "G4", "C5", "G5"],
  layers: ["vl1", "vl2", "vl3"],
};

/** File names of the VCSL samples used. */
export function vcslFiles(): string[] {
  const out: string[] = [];
  for (const n of VCSL.notes) for (const l of VCSL.layers) out.push(`Upright1_Sus_${n}_${l}_rr1.wav`);
  return out;
}

const rawUrl = (p: string) => `https://raw.githubusercontent.com/sgossner/VCSL/${VCSL.commit}/${p.split("/").map(encodeURIComponent).join("/")}`;

/** Directory of the VCSL Yamaha upright samples (downloads on first use). Writes a sha256 manifest. */
export async function ensureVcsl(log = console.log): Promise<string> {
  const marker = path.join(VCSL.dir, ".complete");
  if (!existsSync(marker)) {
    mkdirSync(VCSL.dir, { recursive: true });
    const lines: string[] = [];
    for (const f of ["LICENSE", ...vcslFiles()]) {
      const dest = path.join(VCSL.dir, f);
      if (!existsSync(dest)) {
        const url = rawUrl(f === "LICENSE" ? "LICENSE" : `${VCSL.folder}/${f}`);
        log(`downloading ${url}`);
        await download(url, dest);
      }
      lines.push(`${sha256(dest)}  ${f}`);
    }
    writeFileSync(path.join(VCSL.dir, "SHA256SUMS"), lines.join("\n") + "\n");
    writeFileSync(marker, `sha256 ${createHash("sha256").update(lines.join("\n") + "\n").digest("hex")}\n`);
  }
  return VCSL.dir;
}

// Wikimedia asks automated clients for a descriptive User-Agent.
const UA = "alight-mic-eval/1.0 (https://github.com/m4cd4r4/alight)";

async function download(url: string, dest: string): Promise<void> {
  mkdirSync(path.dirname(dest), { recursive: true });
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
      return;
    } catch (err) {
      if (attempt === 3) throw err;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

function sha256(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function sevenZip(): string | null {
  const candidates = ["7z", "7za", "C:/Program Files/7-Zip/7z.exe", "C:/Program Files (x86)/7-Zip/7z.exe"];
  for (const c of candidates) {
    try {
      const r = spawnSync(c, ["i"], { encoding: "utf8" });
      if (r.status === 0) return c;
    } catch {
      /* try next */
    }
  }
  return null;
}

function findFile(dir: string, pred: (f: string) => boolean): string | null {
  for (const e of readdirSync(dir)) {
    const p = path.join(dir, e);
    if (statSync(p).isDirectory()) {
      const hit = findFile(p, pred);
      if (hit) return hit;
    } else if (pred(e)) return p;
  }
  return null;
}

/** Path of the extracted Upright Piano KW .sfz (downloads + extracts on first use). */
export async function ensureFreepats(log = console.log): Promise<string> {
  const marker = path.join(FREEPATS.dir, ".complete");
  if (!existsSync(marker)) {
    const archive = path.join(CACHE_DIR, "UprightPianoKW-SFZ+FLAC-20220221.7z");
    if (!existsSync(archive)) {
      log(`downloading ${FREEPATS.url}`);
      await download(FREEPATS.url, archive);
    }
    const z = sevenZip();
    if (!z) throw new Error("7-Zip not found: install it (7z on PATH) to extract the Freepats archive");
    mkdirSync(FREEPATS.dir, { recursive: true });
    const r = spawnSync(z, ["x", "-y", `-o${FREEPATS.dir}`, archive], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(`7z failed: ${r.stderr || r.stdout}`);
    writeFileSync(marker, `sha256 ${sha256(archive)}\n`);
  }
  const sfz = findFile(FREEPATS.dir, (f) => f.toLowerCase().endsWith(".sfz"));
  if (!sfz) throw new Error(`no .sfz under ${FREEPATS.dir}`);
  return sfz;
}

/** Path of the Bach recording (downloads on first use). */
export async function ensureBach(log = console.log): Promise<string> {
  if (!existsSync(BACH.file)) {
    log(`downloading ${BACH.url}`);
    await download(BACH.url, BACH.file);
  }
  return BACH.file;
}

export function fixtureHashes(): Record<string, string> {
  const out: Record<string, string> = {};
  const marker = path.join(FREEPATS.dir, ".complete");
  if (existsSync(marker)) out.freepatsArchive = readFileSync(marker, "utf8").trim().replace(/^sha256 /, "");
  if (existsSync(BACH.file)) out.bachOgg = sha256(BACH.file);
  const vm = path.join(VCSL.dir, ".complete");
  if (existsSync(vm)) out.vcslManifest = readFileSync(vm, "utf8").trim().replace(/^sha256 /, "");
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const sfz = await ensureFreepats();
  const ogg = await ensureBach();
  const vcsl = await ensureVcsl();
  console.log(`vcsl dir: ${vcsl}`);
  console.log(`freepats sfz: ${sfz}`);
  console.log(`bach ogg: ${ogg}`);
  console.log(JSON.stringify(fixtureHashes(), null, 2));
}
