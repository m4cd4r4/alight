// Beginner-shaped accuracy evaluation for the microphone mode (src/mic).
// Methodology, results and sources: docs/mic/ACCURACY.md.
//
//   npm run mic:eval:beginner                      # full matrix, both sources + Bach
//   npm run mic:eval:beginner -- --quick           # small smoke subset
//   npm run mic:eval:beginner -- --seed 7 --source splendid --workers 8 --json out.json
//   npm run mic:eval:beginner -- --edge            # the edge-case matrix (beginner/edge.ts)
//   npm run mic:eval:beginner -- --only chord,mistake --source splendid   # some sections only
// Sources: splendid (tuning), freepats and vcsl (held out); default all three.
//
// Every trial is rendered from real piano samples through a simulated room and
// phone-like microphone (scripts/mic/beginner/room.ts) and analysed by the same
// computeChroma + createMatcher calls the browser makes. Deterministic: one
// seed drives the whole matrix (printed in the header).
//
// Parameter sweeps: MIC_CHROMA_OPTS / MIC_MATCH_OPTS take JSON overrides of
// the DSP defaults (used while tuning; the published numbers use defaults).

import { availableParallelism } from "node:os";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { computeChroma } from "../../src/mic/chroma.ts";
import { createMatcher, pitchClassIndex } from "../../src/mic/match.ts";
import { voiceSong } from "../../src/music/voicing.ts";
import { ensureBach, fixtureHashes, BACH } from "./fixtures.ts";
import { HOP, N, ROOM_S, runTrial, SR, type LessonNoteScore, type SegmentScore, type Trial, type TrialResult, type Tuning } from "./beginner/engine.ts";
import { buildMatrix } from "./beginner/matrix.ts";
import { buildEdgeMatrix } from "./beginner/edge.ts";
import { CONDITIONS, createRoom, BEGINNER_CONDITIONS } from "./beginner/room.ts";
import { decodeMono, loadSource, type PianoSource } from "./beginner/sources.ts";
import { ms, prop, quantile, rate, table } from "./beginner/stats.ts";

const here = path.dirname(fileURLToPath(import.meta.url));

function tuningFromEnv(): Tuning {
  return { chroma: JSON.parse(process.env.MIC_CHROMA_OPTS || "{}"), match: JSON.parse(process.env.MIC_MATCH_OPTS || "{}") };
}

// ---- worker ----------------------------------------------------------------

if (!isMainThread) {
  const { trials, tuning } = workerData as { trials: Trial[]; tuning: Tuning };
  const sources = new Map<string, PianoSource>();
  const get = async (id: string) => {
    let s = sources.get(id);
    if (!s) {
      s = (await loadSource(id, SR)) ?? undefined;
      if (!s) throw new Error(`source ${id} unavailable`);
      sources.set(id, s);
    }
    return s;
  };
  for (const t of trials) {
    const res = runTrial(t, await get(t.source), tuning);
    parentPort!.postMessage({ id: t.id, res });
  }
  parentPort!.postMessage({ done: true });
} else {
  await main();
}

// ---- main ------------------------------------------------------------------

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main(): Promise<void> {
  const quick = process.argv.includes("--quick");
  const seed = Number(arg("--seed") ?? 20261104);
  const sourceArg = arg("--source") ?? "all";
  const workers = Number(arg("--workers") ?? Math.max(1, availableParallelism() - 2));
  const jsonOut = arg("--json");
  const noBach = process.argv.includes("--no-bach");
  const tuning = tuningFromEnv();

  const wanted = sourceArg === "all" ? ["splendid", "freepats", "vcsl"] : sourceArg.split(",");
  const available: string[] = [];
  const labels: Record<string, string> = {};
  const layerNotes: Record<string, Record<string, string>> = {};
  for (const id of wanted) {
    const s = await loadSource(id, SR);
    if (!s) {
      console.log(`> source ${id} unavailable (${id === "splendid" ? "run `npm run fetch:samples`" : "needs ffmpeg + 7-Zip + network"}); skipped`);
      continue;
    }
    available.push(id);
    labels[id] = s.label;
    layerNotes[id] = s.layers;
  }
  const edge = process.argv.includes("--edge");
  // --only chord,mistake: run just the trials of these sections (same trials and
  // seeds as the full matrix, so numbers match the full run's rows). For tuning loops.
  // "lesson" selects the closed-loop lesson trials.
  const only = arg("--only")?.split(",");
  const built = edge ? buildEdgeMatrix({ seed, quick, sources: available }) : buildMatrix({ seed, quick, sources: available });
  const trials = only
    ? built.filter((t) => (t.kind === "lesson" ? only.includes("lesson") : t.segments.some((s) => only.includes(s.tag.section))))
    : built;
  if (only) console.log(`> --only ${only.join(",")}: ${trials.length} of ${built.length} trials; rows outside these sections are empty`);
  const t0 = Date.now();
  console.log(`# Alight mic mode: beginner evaluation${edge ? ", edge cases" : ""}${quick ? " (--quick)" : ""}\n`);
  console.log(`- seed: ${seed}`);
  console.log(`- command: node scripts/mic/beginner-eval.ts ${process.argv.slice(2).join(" ")}`.trim());
  console.log(`- trials: ${trials.length} (${available.map((s) => `${s}: ${trials.filter((t) => t.source === s).length}`).join(", ")}), workers: ${workers}`);
  console.log(`- DSP overrides: chroma ${JSON.stringify(tuning.chroma)}, match ${JSON.stringify(tuning.match)}`);
  console.log(`- fixtures: ${JSON.stringify(fixtureHashes())}`);

  const results = await runAll(trials, workers, tuning);
  const segs: SegmentScore[] = [];
  const lessons: LessonNoteScore[] = [];
  for (const r of results) {
    if (r.kind === "open") segs.push(...r.segments);
    else lessons.push(...r.notes);
  }
  console.log(`- run time: ${((Date.now() - t0) / 1000).toFixed(0)} s\n`);

  const report: Record<string, unknown> = { seed, quick, tuning, sources: available };
  for (const src of available) {
    const role = src === "splendid" ? "TUNING source (the DSP was tuned on this; not an independent result)" : "HELD-OUT source (never used for tuning)";
    console.log(`\n## ${labels[src]}: ${role}\n`);
    console.log(`Layers: soft = ${layerNotes[src].soft}; medium = ${layerNotes[src].medium}; loud = ${layerNotes[src].loud}.\n`);
    if (edge) {
      report[src] = printEdge(segs.filter((s) => s.source === src));
      continue;
    }
    report[src] = printSource(segs.filter((s) => s.source === src), lessons.filter((l) => l.source === src), quick);
  }
  if (!noBach && !edge) {
    try {
      report.bach = await printBach(tuning);
    } catch (err) {
      console.log(`\n(Bach check skipped: ${(err as Error).message})`);
    }
  }
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report));
}

async function runAll(trials: Trial[], workers: number, tuning: Tuning): Promise<TrialResult[]> {
  // Spread the expensive kinds evenly: deal trials round-robin.
  const buckets: Trial[][] = Array.from({ length: workers }, () => []);
  trials.forEach((t, i) => buckets[i % workers].push(t));
  const out: TrialResult[] = new Array(trials.length);
  const byId = new Map(trials.map((t, i) => [t.id, i]));
  let done = 0;
  let last = Date.now();
  await Promise.all(
    buckets
      .filter((b) => b.length)
      .map(
        (b) =>
          new Promise<void>((resolve, reject) => {
            const w = new Worker(fileURLToPath(import.meta.url), { workerData: { trials: b, tuning } });
            w.on("message", (m: { id?: number; res?: TrialResult; done?: boolean }) => {
              if (m.done) return;
              out[byId.get(m.id!)!] = m.res!;
              done++;
              if (Date.now() - last > 15000) {
                last = Date.now();
                process.stderr.write(`  ${done}/${trials.length} trials\n`);
              }
            });
            w.on("error", reject);
            w.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`worker exit ${code}`))));
          }),
      ),
  );
  return out;
}

// ---- aggregation -------------------------------------------------------------

interface Agg {
  notes: number;
  lit: number;
  green: number;
  judged: number;
  toggles: number;
  seconds: number;
  drops: number;
  tailToggles: number;
  tailSeconds: number;
  lat: number[];
  segs: number;
  falseRedSegs: number;
  falseRedFrames: number;
  frames: number;
  completeN: number;
  completeK: number;
  completeFrames: number;
  completeJudged: number;
  wrongN: number;
  wrongK: number;
  wrongRed: number;
  wrongFrames: number;
  missN: number;
  missK: number;
  missGreen: number;
  missFrames: number;
}

function agg(segs: SegmentScore[]): Agg {
  const a: Agg = { notes: 0, lit: 0, green: 0, judged: 0, toggles: 0, seconds: 0, drops: 0, tailToggles: 0, tailSeconds: 0, lat: [], segs: 0, falseRedSegs: 0, falseRedFrames: 0, frames: 0, completeN: 0, completeK: 0, completeFrames: 0, completeJudged: 0, wrongN: 0, wrongK: 0, wrongRed: 0, wrongFrames: 0, missN: 0, missK: 0, missGreen: 0, missFrames: 0 };
  for (const s of segs) {
    a.segs++;
    if (s.falseRedAny) a.falseRedSegs++;
    a.falseRedFrames += s.falseRedFrames;
    a.frames += s.frames;
    if (s.complete != null) {
      a.completeN++;
      if (s.complete) a.completeK++;
      a.completeFrames += s.completeFrames;
      a.completeJudged += s.completeJudged;
    }
    for (const p of s.played) {
      a.notes++;
      if (p.latency != null && p.latency <= 1.0) a.lit++;
      if (p.latency != null) a.lat.push(p.latency);
      a.green += p.green;
      a.judged += p.judged;
      a.toggles += p.toggles;
      a.drops += p.drops > 0 ? 1 : 0;
      a.seconds += p.judgedSeconds;
      a.tailToggles += p.tailToggles;
      a.tailSeconds += p.tailSeconds;
    }
    for (const w of s.wrong) {
      a.wrongN++;
      if (w.caught) a.wrongK++;
      a.wrongRed += w.redFrames;
      a.wrongFrames += w.frames;
    }
    for (const m of s.missing) {
      a.missN++;
      if (m.anyGreen) a.missK++;
      a.missGreen += m.greenFrames;
      a.missFrames += m.frames;
    }
  }
  return a;
}

function perSec(k: number, s: number): string {
  return s > 0 ? (k / s).toFixed(2) : "-";
}

function correctRows(groups: [string, SegmentScore[]][]): string {
  return table(
    ["Group", "Note lit green within 1 s", "Chord complete within 1 s", "Any false red in the trial", "False red frames", "Green while held (frames)", "Time to green median / p90 (ms)", "Flicker (toggles/s held)", "Notes with a green dropout", "Fading-tail toggles/s"],
    groups.map(([name, ss]) => {
      const a = agg(ss);
      return [
        name,
        prop(a.lit, a.notes),
        a.completeN ? prop(a.completeK, a.completeN) : "-",
        prop(a.falseRedSegs, a.segs),
        rate(a.falseRedFrames, a.frames),
        rate(a.green, a.judged),
        `${ms(quantile(a.lat, 0.5))} / ${ms(quantile(a.lat, 0.9))}`,
        perSec(a.toggles, a.seconds),
        prop(a.drops, a.notes),
        perSec(a.tailToggles, a.tailSeconds),
      ];
    }),
  );
}

function mistakeRows(groups: [string, SegmentScore[]][]): string {
  return table(
    ["Mistake", "Wrong note shown red within 1 s", "Missing note falsely green", "Correct notes still lit within 1 s", "Red on a note nobody played"],
    groups.map(([name, ss]) => {
      const a = agg(ss);
      return [name, a.wrongN ? prop(a.wrongK, a.wrongN) : "-", a.missN ? prop(a.missK, a.missN) : "-", a.notes ? prop(a.lit, a.notes) : "-", prop(a.falseRedSegs, a.segs)];
    }),
  );
}

/** Missing target names (all chord mistakes pooled) by where they sit relative to the struck bass. */
function printMissingBreakdown(mistakes: SegmentScore[]): Record<string, [number, number]> {
  const all = mistakes.flatMap((s) => s.missing);
  const groups: [string, typeof all][] = [
    ["Missing fifth, bass key struck (on the bass's 3rd partial)", all.filter((m) => m.bassStruck && m.aboveBass === 7)],
    ["Missing third, bass key struck (near its 5th partial)", all.filter((m) => m.bassStruck && (m.aboveBass === 3 || m.aboveBass === 4))],
    ["Other missing names, bass key struck", all.filter((m) => m.bassStruck && ![3, 4, 7].includes(m.aboveBass))],
    ["Missing names, RH only (no bass)", all.filter((m) => !m.bassStruck)],
    ["All missing names", all],
  ];
  console.log("\nMissing note falsely green, by where the missing name sits (all chord mistakes pooled):\n");
  console.log(table(["Missing name", "Falsely green (any frame)", "Green frames"], groups.map(([k, v]) => [k, prop(v.filter((m) => m.anyGreen).length, v.length), rate(v.reduce((a, m) => a + m.greenFrames, 0), v.reduce((a, m) => a + m.frames, 0))])));
  return Object.fromEntries(groups.map(([k, v]) => [k, [v.filter((m) => m.anyGreen).length, v.length] as [number, number]]));
}

interface KeyAgg {
  struckN: number;
  struckLit: number;
  otherN: number;
  otherGreen: number;
  otherGreenFrames: number;
  otherFrames: number;
  /** Segments with at least one key falsely green from another octave, of segments with such a key. */
  segsWithOther: number;
  segsOtherGreen: number;
}

function keyAgg(segs: SegmentScore[]): KeyAgg {
  const a: KeyAgg = { struckN: 0, struckLit: 0, otherN: 0, otherGreen: 0, otherGreenFrames: 0, otherFrames: 0, segsWithOther: 0, segsOtherGreen: 0 };
  for (const s of segs) {
    let has = false;
    let any = false;
    for (const k of s.keys ?? []) {
      if (k.struck) {
        a.struckN++;
        if (k.latency != null && k.latency <= 1) a.struckLit++;
      } else if (k.otherOctave) {
        has = true;
        a.otherN++;
        if (k.greenFrames > 0) {
          a.otherGreen++;
          any = true;
        }
        a.otherGreenFrames += k.greenFrames;
        a.otherFrames += k.frames;
      }
    }
    if (has) a.segsWithOther++;
    if (any) a.segsOtherGreen++;
  }
  return a;
}

function keyRows(groups: [string, SegmentScore[]][]): string {
  return table(
    ["Group", "Struck keys lit green within 1 s", "Keys NOT struck (name struck in another octave) green in any frame", "Those keys, green frames", "Trials with such a false green"],
    groups.map(([name, ss]) => {
      const a = keyAgg(ss);
      return [name, prop(a.struckLit, a.struckN), a.otherN ? prop(a.otherGreen, a.otherN) : "-", rate(a.otherGreenFrames, a.otherFrames), a.segsWithOther ? prop(a.segsOtherGreen, a.segsWithOther) : "-"];
    }),
  );
}

function printKeyLevel(by: (pred: (s: SegmentScore) => boolean) => SegmentScore[]): Record<string, KeyAgg> {
  console.log("\n### Key level (which key goes green, not just which note name)\n");
  console.log("A key counts as struck only if that exact key was played. In Beginner voicing the bass note and the right hand share the root's name (C3 and C4 in C), so a right hand played alone has a bass key whose name was struck an octave or more away.\n");
  const groups: [string, SegmentScore[]][] = [
    ["Correct chords, RH + LH bass", by((s) => s.tag.section === "chord" && !s.tag.mistake && s.tag.bass === true)],
    ["Correct chords, RH only (bass key not played)", by((s) => s.tag.section === "chord" && !s.tag.mistake && s.tag.bass === false)],
    ["Single notes (lessons), correct", by((s) => s.tag.section === "single")],
    ["Progressions, keys let go", by((s) => s.tag.section === "progression")],
    ["Progressions, pedal held", by((s) => s.tag.section === "progression (pedal)")],
    ["Mistakes, all (chords)", by((s) => s.tag.section === "mistake")],
  ];
  console.log(keyRows(groups));
  // Which keys: the bass key, the right-hand key with the bass's name, the other RH keys.
  const role = (s: SegmentScore, pred: (note: string, bass: string) => boolean): SegmentScore => {
    const bass = s.keys.reduce((a, b) => (midiOf(b.note) < midiOf(a.note) ? b : a)).note;
    return { ...s, keys: s.keys.filter((k) => pred(k.note, bass)) };
  };
  const pcOfName = (n: string) => midiOf(n) % 12;
  const correctBass = groups[0][1].filter((s) => s.keys.length);
  const roles: [string, SegmentScore[]][] = [
    ["Correct chords + bass: the bass key", correctBass.map((s) => role(s, (n, b) => n === b))],
    ["Correct chords + bass: RH key with the bass's name", correctBass.map((s) => role(s, (n, b) => n !== b && pcOfName(n) === pcOfName(b)))],
    ["Correct chords + bass: other RH keys", correctBass.map((s) => role(s, (n, b) => pcOfName(n) !== pcOfName(b)))],
  ];
  console.log("\nCorrect chords with the bass, by key:\n");
  console.log(keyRows(roles));
  return Object.fromEntries([...groups, ...roles].map(([k, v]) => [k, keyAgg(v)]));
}

function midiOf(n: string): number {
  const m = /^([A-G])(#|b)?(-?\d+)$/.exec(n);
  if (!m) return 999;
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as "C"];
  return 12 * (Number(m[3]) + 1) + base + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
}

function edgeGroups(): [string, string[]][] {
  return [
  ["Very soft (pp) single notes", ["edge pp single"]],
  ["Very soft (pp) chords", ["edge pp chord"]],
  ["Staccato single notes (100-200 ms)", ["edge staccato single"]],
  ["Staccato chords (100-200 ms)", ["edge staccato chord"]],
  ["Same chord struck 4 times, 0.4-0.8 s apart", ["edge repeat"]],
  ["Fast changes, 200-400 ms per chord (per chord)", ["edge fast"]],
  ["Long silence (10-15 s) after calibration, then a chord", ["edge long silence"]],
  ["TV comes on 2.5 s in (calibrated in a quiet room)", ["edge noise on"]],
  ["TV goes off 2.5 s in (calibrated with the TV on)", ["edge noise off"]],
  ["Struck during calibration: that chord", ["edge precal 1"]],
  ["Struck during calibration: same chord again at 3 s", ["edge precal 2"]],
  ["Struck during calibration: the next chord at 5.5 s", ["edge precal 3"]],
  ["Wrong octave: single note an octave off", ["edge wrong octave single"]],
  ["Wrong octave: chord with the RH an octave up", ["edge wrong octave chord"]],
  ["Bass + RH, RH root replaced by its semitone neighbour", ["edge root swap"]],
  ["Bass + RH, RH root left out", ["edge root missing"]],
  ];
}

function printEdge(segs: SegmentScore[]): Record<string, unknown> {
  const pick = (secs: string[]) => segs.filter((s) => secs.includes(s.tag.section));
  const groups: [string, SegmentScore[]][] = edgeGroups().map(([k, secs]) => [k, pick(secs)]).filter(([, v]) => (v as SegmentScore[]).length > 0) as [string, SegmentScore[]][];
  console.log("### Edge cases\n");
  console.log("Same engine and scoring as the main matrix (all beginner listening conditions pooled, except the TV on/off rows, which use the TV noise model at 0.3 m). 'Note lit within 1 s' is limited to the chord's own time, so for fast changes it means lit before the next chord.\n");
  const correct = groups.filter(([k]) => !k.startsWith("Wrong octave") && !k.startsWith("Bass + RH"));
  console.log(correctRows(correct));
  console.log("\nStrikes and the silence before them (a strike is one chord or note struck; 'reported' = the mic's onset event that a lesson accepts, within 0.4 s):\n");
  const rows = correct.map(([name, ss]) => {
    const st = ss.flatMap((s) => s.strikes);
    const first = st.filter((x) => x.target && !x.repeat);
    const rep = st.filter((x) => x.target && x.repeat);
    const idleSegs = ss.filter((s) => s.idle.frames > 0);
    const any = (f: (s: SegmentScore) => boolean) => (idleSegs.length ? prop(idleSegs.filter(f).length, idleSegs.length) : "-");
    return [
      name,
      prop(first.filter((x) => x.onset).length, first.length),
      rep.length ? prop(rep.filter((x) => x.onset).length, rep.length) : "-",
      any((s) => s.idle.red > 0),
      any((s) => s.idle.onsets > 0),
      any((s) => s.idle.green > 0),
    ];
  });
  console.log(table(["Group", "First strike of a target name reported", "Re-strike of a target name reported", "Before the strike: trials with any red", "... any strike reported", "... any green"], rows));
  const keyGroups = groups;
  console.log("\nKey level (see the main run's key-level table for the definitions):\n");
  console.log(keyRows(keyGroups));
  return {
    groups: Object.fromEntries(groups.map(([k, v]) => [k, agg(v)])),
    keys: Object.fromEntries(keyGroups.map(([k, v]) => [k, keyAgg(v)])),
    strikes: Object.fromEntries(correct.map(([k, v]) => [k, v.flatMap((s) => s.strikes)])),
    idle: Object.fromEntries(correct.map(([k, v]) => [k, v.map((s) => s.idle)])),
  };
}

function printSource(segs: SegmentScore[], lessons: LessonNoteScore[], quick: boolean): Record<string, unknown> {
  const by = (pred: (s: SegmentScore) => boolean) => segs.filter(pred);
  const conds = quick ? ["quiet", "tv"] : BEGINNER_CONDITIONS;
  const chordCorrect = by((s) => s.tag.section === "chord" && !s.tag.mistake);
  const out: Record<string, unknown> = {};

  console.log("### Beginner-shaped headline\n");
  console.log("Block chords (9 chords, Beginner voicing as lit; right-hand root position or 1st inversion, with or without the left-hand bass note), played correctly, all beginner listening conditions pooled:\n");
  const head: [string, SegmentScore[]][] = [
    ["All beginner chords, correct", chordCorrect],
    ["Single notes (lessons), correct", by((s) => s.tag.section === "single")],
    ["Progressions, keys let go", by((s) => s.tag.section === "progression")],
    ["Progressions, pedal held (previous chord rings)", by((s) => s.tag.section === "progression (pedal)")],
  ];
  console.log(correctRows(head));
  out.headline = Object.fromEntries(head.map(([k, v]) => [k, agg(v)]));

  const mistakes = by((s) => s.tag.section === "mistake");
  console.log("\nBeginner mistakes, same scoring path (all beginner conditions pooled):\n");
  const mk: [string, SegmentScore[]][] = [...new Set(mistakes.map((s) => s.tag.mistake!))].map((m) => [m, mistakes.filter((s) => s.tag.mistake === m)]);
  mk.push(["Single note: neighbouring key struck instead", by((s) => s.tag.section === "single mistake")]);
  console.log(mistakeRows(mk));
  out.mistakes = Object.fromEntries(mk.map(([k, v]) => [k, agg(v)]));
  out.missingBreakdown = printMissingBreakdown(mistakes);

  // Lessons
  const lk = lessons.length;
  const first = lessons.filter((l) => l.advanced && l.attempts === 1).length;
  const adv = lessons.filter((l) => l.advanced).length;
  const flashNotes = lessons.filter((l) => l.wrongFlashes > 0).length;
  const lat = lessons.filter((l) => l.advanced && l.attempts === 1).map((l) => l.latency!);
  console.log("\nLessons, closed loop (every part at the learner's pace, in each lesson the microphone can check; the child plays the next note only after the app accepts the current one):\n");
  console.log(
    table(
      ["Condition", "Accepted on the first strike", "Accepted within 3 strikes", "Notes with a false 'wrong' flash", "Strike to accepted, median / p90 (ms)"],
      [...conds.map((c) => {
        const ls = lessons.filter((l) => l.cond === c);
        const la = ls.filter((l) => l.advanced && l.attempts === 1).map((l) => l.latency!);
        return [CONDITIONS[c].label, prop(ls.filter((l) => l.advanced && l.attempts === 1).length, ls.length), prop(ls.filter((l) => l.advanced).length, ls.length), prop(ls.filter((l) => l.wrongFlashes > 0).length, ls.length), `${ms(quantile(la, 0.5))} / ${ms(quantile(la, 0.9))}`];
      }), ["All", prop(first, lk), prop(adv, lk), prop(flashNotes, lk), `${ms(quantile(lat, 0.5))} / ${ms(quantile(lat, 0.9))}`]],
    ),
  );
  out.lessons = { notes: lk, firstStrike: first, within3: adv, flashNotes };

  console.log("\nBy listening condition (correct block chords):\n");
  const byCond: [string, SegmentScore[]][] = conds.map((c) => [CONDITIONS[c].label, chordCorrect.filter((s) => s.cond === c)]);
  console.log(correctRows(byCond));
  console.log("\nBy listening condition (mistakes pooled: semitone, whole tone, fifth away, missing, extra, wrong chord):\n");
  console.log(mistakeRows(conds.map((c) => [CONDITIONS[c].label, mistakes.filter((s) => s.cond === c)])));
  out.byCond = Object.fromEntries(byCond.map(([k, v]) => [k, agg(v)]));

  console.log("\nBy chord (correct, all beginner conditions):\n");
  const chords = [...new Set(chordCorrect.map((s) => s.tag.label))];
  console.log(correctRows(chords.map((c) => [c, chordCorrect.filter((s) => s.tag.label === c)])));
  console.log("\nBy voicing and bass note (correct, all beginner conditions):\n");
  const vg: [string, SegmentScore[]][] = [];
  for (const v of ["root", "1st inv"]) for (const b of [false, true]) vg.push([`RH ${v}${b ? " + LH bass" : ", RH only"}`, chordCorrect.filter((s) => s.tag.voicing === v && s.tag.bass === b)]);
  console.log(correctRows(vg));
  console.log("\nBy dynamic and sustain (correct block chords):\n");
  console.log(correctRows([["Keys let go (damped)", chordCorrect.filter((s) => !s.tag.pedal)], ["Pedal held (fading tail)", chordCorrect.filter((s) => s.tag.pedal)]]));
  out.keys = printKeyLevel(by);

  console.log("\n### Hard cases (not beginner-shaped; reported separately)\n");
  const hard: [string, SegmentScore[]][] = [
    ["Low single notes C2-B2 (below the lessons), beginner conditions", by((s) => s.tag.section === "low single")],
    ["Low single notes C2-B2, mains hum only", by((s) => s.tag.section === "low single" && s.cond === "hum")],
    ["Dense 4-7 note voicings and Full-voicing sevenths", by((s) => s.tag.section === "dense")],
    ["Beginner chords, worst room (TV + 2 m + hum + out of tune)", by((s) => s.tag.section === "worst chord")],
    ["Single notes, worst room", by((s) => s.tag.section === "worst single")],
  ];
  console.log(correctRows(hard));
  const wm = by((s) => s.tag.section === "worst mistake");
  if (wm.length) {
    console.log("\nMistakes in the worst room:\n");
    console.log(mistakeRows([...new Set(wm.map((s) => s.tag.mistake!))].map((m) => [m, wm.filter((s) => s.tag.mistake === m)])));
  }
  if (!quick) {
    console.log("\nDense voicings by case:\n");
    const dense = by((s) => s.tag.section === "dense");
    console.log(correctRows([...new Set(dense.map((s) => s.tag.label))].map((l) => [l, dense.filter((s) => s.tag.label === l)])));
    console.log("\nLow single notes by note (all beginner conditions):\n");
    const low = by((s) => s.tag.section === "low single");
    console.log(correctRows([...new Set(low.map((s) => s.tag.label))].map((l) => [l, low.filter((s) => s.tag.label === l)])));
  }
  out.hard = Object.fromEntries(hard.map(([k, v]) => [k, agg(v)]));
  return out;
}

// ---- Bach: a real performance, out of sample ---------------------------------

interface Bar {
  bar: number;
  from: number;
  to: number;
  symbol: string;
  score: string;
  notes: string[];
}

async function printBach(tuning: Tuning): Promise<Record<string, unknown>> {
  const meta = JSON.parse(readFileSync(path.join(here, "beginner", "bach-bwv846.json"), "utf8")) as { seconds: number; bars: Bar[] };
  const file = await ensureBach(() => {});
  const rec = decodeMono(file, SR, meta.seconds);
  // Level: loudest 300 ms window at RMS 0.1, like a medium chord from the samples.
  const w = Math.round(0.3 * SR);
  let best = 0;
  for (let i = 0; i + w <= rec.length; i += w) {
    let sq = 0;
    for (let j = i; j < i + w; j++) sq += rec[j] * rec[j];
    best = Math.max(best, Math.sqrt(sq / w));
  }
  for (let i = 0; i < rec.length; i++) rec[i] *= 0.1 / best;
  const steps = voiceSong(meta.bars.map((b) => b.symbol), "beginner");
  const targets = steps.map((s) => [...s.left, ...s.right].map((n) => n.note));

  console.log(`\n## Out-of-sample check: a real performance\n`);
  console.log(`${BACH.name} (CC0), first ${meta.seconds} s, bars 1-9. The app's target per bar is the Beginner triad of the chord it shows; bar times come from chord recognition, not hand annotation (first 0.5 s of each bar skipped).\n`);
  const rows: string[][] = [];
  const out: Record<string, unknown> = {};
  for (const condId of ["raw", "quiet", "tv"]) {
    const cond = CONDITIONS[condId];
    const sim = createRoom(cond, ROOM_S + meta.seconds + 0.2, SR, 4242, 0);
    sim.strike(rec, Math.round(ROOM_S * SR), 1, -1);
    const m = createMatcher(tuning.match);
    let tGreen = 0;
    let tJudged = 0;
    let trueRed = 0;
    let falseRed = 0;
    let frames = 0;
    let barsFalseRed = 0;
    const barFalse = new Set<number>();
    for (let end = N; end <= sim.length; end += HOP) {
      const t = end / SR - ROOM_S;
      const bi = meta.bars.findIndex((b) => t >= b.from && t < b.to);
      const target = bi >= 0 ? targets[bi] : targets[0];
      sim.advance(end);
      const pcs = target.map(pitchClassIndex);
      const fr = computeChroma(sim.out.subarray(end - N, end), SR, { targetPitchClasses: pcs, ...tuning.chroma });
      const res = m.push(fr.chroma, target, fr);
      if (bi < 0 || t < meta.bars[bi].from + 0.5) continue;
      const bar = meta.bars[bi];
      const playedPcs = new Set(bar.notes.map(pitchClassIndex));
      const nearPcs = new Set([...(meta.bars[bi - 1]?.notes ?? []), ...bar.notes, ...(meta.bars[bi + 1]?.notes ?? [])].map(pitchClassIndex));
      frames++;
      for (const n of new Set(target.map(pitchClassIndex))) {
        if (!playedPcs.has(n)) continue;
        tJudged++;
        if ([...res.heard].some((h) => pitchClassIndex(h) === n)) tGreen++;
      }
      let tr = false;
      let falseRedNow = false;
      for (const e of res.extra) {
        const pc = pitchClassIndex(e);
        if (playedPcs.has(pc)) tr = true;
        else if (!nearPcs.has(pc)) falseRedNow = true;
      }
      if (tr) trueRed++;
      if (falseRedNow) {
        falseRed++;
        barFalse.add(bi);
      }
    }
    barsFalseRed = barFalse.size;
    rows.push([cond.label, rate(tGreen, tJudged), rate(trueRed, frames), rate(falseRed, frames), prop(barsFalseRed, meta.bars.length)]);
    out[condId] = { tGreen, tJudged, trueRed, falseRed, frames, barsFalseRed };
  }
  console.log(
    table(
      ["Condition", "Target notes the bar plays, green (frames)", "Red on a note the bar plays outside the triad (frames)", "Red on a note not in this or a neighbouring bar (frames)", "Bars with any such false red"],
      rows,
    ),
  );
  return out;
}
