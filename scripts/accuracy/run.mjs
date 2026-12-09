// Chord accuracy eval: runs every song in songs.json through the real local helper
// (fresh temp cache, spare port) and the app's own chord mapping, then scores the
// opening chords against the recorded truth.
//
//   node scripts/accuracy/run.mjs [--out docs/accuracy/baseline.md] [--only "let it be"]
//
// Needs the same tools as the helper (yt-dlp, ffmpeg, ssh/scp to the VPS).
// Truth entries with "verified": false are recalled, not checked against a source.

import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { toOpeningResult } from "../../src/youtube/title-chords.ts";
import { opening, scoreSong, summarise } from "./score.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const PORT = 8480;
const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const outFile = flag("--out");
const only = flag("--only")?.toLowerCase();

const songs = JSON.parse(await readFile(join(here, "songs.json"), "utf8")).filter(
  (s) => !only || s.query.toLowerCase().includes(only),
);

const dir = await mkdtemp(join(tmpdir(), "alight-eval-"));
const helper = spawn(process.execPath, [join(here, "..", "local-helper.mjs")], {
  env: { ...process.env, ALIGHT_HELPER_PORT: String(PORT), ALIGHT_CLIP_SECONDS: "40", ALIGHT_HELPER_CACHE: join(dir, "cache.json") },
  stdio: ["ignore", "pipe", "inherit"],
});
await new Promise((resolve, reject) => {
  helper.stdout.on("data", (d) => String(d).includes("Alight helper on") && resolve());
  helper.on("exit", () => reject(new Error("helper exited early")));
});

const rows = [];
try {
  for (const song of songs) {
    const started = Date.now();
    const row = { ...song, got: [], title: "", score: null, error: "" };
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/opening`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: song.query }),
        signal: AbortSignal.timeout(300_000),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `http ${res.status}`);
      const mapped = toOpeningResult(song.query, data.title, data.chords);
      if (!mapped.ok) throw new Error(mapped.error);
      row.title = data.title;
      row.got = mapped.song.chords;
      row.score = scoreSong(song.truth, row.got);
    } catch (err) {
      row.error = String(err.message || err).slice(0, 120);
    }
    rows.push(row);
    const s = row.score;
    console.log(
      `${((Date.now() - started) / 1000).toFixed(0).padStart(3)}s  ${song.query.padEnd(30)} ` +
        (s ? `${s.exact ? "EXACT" : s.shift !== null ? `shape+${s.shift}` : `${s.prefix}/${s.of}`}${!s.exact && s.foundAt !== null ? ` (found at #${s.foundAt + 1})` : ""}  ${row.got.slice(0, 6).join(" ")}` : `FAILED ${row.error}`),
    );
  }
} finally {
  helper.kill();
  await rm(dir, { recursive: true, force: true }).catch(() => {});
}

const sum = summarise(rows);
const unverified = rows.filter((r) => r.verified === false).length;
console.log("\n", JSON.stringify(sum), `unverified truth: ${unverified}/${rows.length}`);

if (outFile) {
  const fmt = (xs) => xs.map((t) => (t.minor ? `${"C C# D D# E F F# G G# A A# B".split(" ")[t.pc]}m` : "C C# D D# E F F# G G# A A# B".split(" ")[t.pc])).join(" ");
  const lines = [
    `# Chord accuracy: ${new Date().toISOString().slice(0, 10)}`,
    "",
    `Songs ${sum.songs}, failed ${sum.failed}, exact first-${4} match ${sum.exact}, opening found anywhere in the 40s clip ${sum.foundInClip}, first chord right ${sum.firstChord}, right shape wrong key ${sum.wrongKeyRightShape}, mean prefix ${sum.meanPrefix}. Truth unverified for ${unverified} of ${rows.length}.`,
    "",
    "| Song | Video picked | Truth | Got | Result |",
    "|---|---|---|---|---|",
    ...rows.map((r) => {
      const s = r.score;
      const base = !s ? `failed: ${r.error}` : s.exact ? "exact" : s.shift !== null ? `right shape, ${s.shift} semitones off` : `${s.prefix}/${s.of} lead`;
      const result = s && !s.exact && s.foundAt !== null ? `${base}; opening found at chord ${s.foundAt + 1}` : base;
      return `| ${r.query}${r.verified === false ? " *" : ""} | ${r.title.replace(/\|/g, "/")} | ${fmt(opening(r.truth))} | ${fmt(opening(r.got))} | ${result} |`;
    }),
    "",
    "`*` truth recalled, not yet checked against a source.",
    "",
  ];
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, lines.join("\n"));
  console.log("wrote", outFile);
}
