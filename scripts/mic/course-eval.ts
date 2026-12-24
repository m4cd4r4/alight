// How well the microphone checks the course's single-note lessons. Plays them
// through the same piano samples, room and DSP as beginner-eval.ts, by the
// rules PartView uses, and compares what the mic reported with what was played.
//
//   node scripts/mic/course-eval.ts [--what pace,beat] [--source splendid,vcsl] [--seed 1,2]
//     [--lesson g-position,count-in-three] [--speed 1.25] [--rest 360] [--match targetOn=0.4,attackPos=0.3] [--workers 8]
//
// "pace": the app waits for each note. The player strikes it when asked, and
// one time in four strikes a neighbour first.
// "beat": timed parts (not the ones where the app plays along). A "good" player
// is within 40 ms of every beat; "gaps" leaves out about three notes in ten, and
// must not be called steady.

import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { noteName } from "../../src/hero/keys.ts";
import { LESSONS } from "../../src/lessons/course/content.ts";
import { judgeRun, targetAt, type Press } from "../../src/lessons/course/timing.ts";
import type { BeatPart, PacePart, Part } from "../../src/lessons/course/types.ts";
import { MIC_REST_MS, asHeard, canHear, canTime } from "../../src/lessons/course/walk.ts";
import { computeChroma } from "../../src/mic/chroma.ts";
import { createMatcher, pitchClassIndex, SINGLE_NOTE, type MatchConfig } from "../../src/mic/match.ts";
import { rng } from "../../src/mic/synth.ts";
import { HOP, N, ROOM_S, SR } from "./beginner/engine.ts";
import { BEGINNER_CONDITIONS, CONDITIONS, createRoom } from "./beginner/room.ts";
import { loadSource, LAYERS, type PianoSource } from "./beginner/sources.ts";
import { prop, table } from "./beginner/stats.ts";

type Player = "good" | "gaps" | "pace";
interface Job {
  lesson: string;
  part: string;
  source: string;
  cond: string;
  player: Player;
  seed: number;
  /** The lesson's speed control: 0.75, 1 or 1.25. */
  speed: number;
  match: Partial<MatchConfig>;
  restMs: number;
}
interface PaceResult extends Job {
  /** Notes, and those taken at the first strike. */
  notes: number;
  first: number;
  /** Notes taken before they were played. */
  early: number;
  /** Neighbours struck, those taken as the note asked for, and those answered as another note. */
  wrong: number;
  wrongTaken: number;
  wrongSaid: number;
  /** Right strikes answered as another note. */
  flash: number;
}
interface Result extends Job {
  /** Notes played on the beat, by whether they repeat the key before: [counted from the mic, played]. */
  fresh: [number, number];
  repeat: [number, number];
  steadyMic: boolean;
  steadyKeys: boolean;
}

const arg = (name: string) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
const only = arg("--lesson")?.split(",");

/** The lessons the microphone can check, or the ones named. */
const heardParts = LESSONS.filter((l) => (only ? only.includes(l.id) : true) && l.parts.every((p) => canHear(p.targets))).flatMap((l) => l.parts.map((part) => ({ lesson: l.id, part })));
const beatParts = heardParts.filter((p): p is { lesson: string; part: BeatPart } => p.part.kind === "beat" && !p.part.backing && canTime(p.part.targets));
const paceParts = heardParts.filter((p): p is { lesson: string; part: PacePart } => p.part.kind === "pace");
const find = <T extends Part>(list: readonly { lesson: string; part: T }[], job: Job): T => list.find((p) => p.lesson === job.lesson && p.part.id === job.part)!.part;

const listen = (out: Float32Array, end: number, matcher: ReturnType<typeof createMatcher>, midi: number): string[] => {
  const name = noteName(midi);
  const frame = computeChroma(out.subarray(end - N, end), SR, { targetPitchClasses: [pitchClassIndex(name)], targetMidis: [midi] });
  return matcher.push(frame.chroma, [name], frame).onsets;
};

function room(job: Job, r: () => number, seconds: number) {
  const cond = CONDITIONS[job.cond];
  const hum = cond.hum === "either" ? (r() < 0.5 ? 50 : 60) : cond.hum;
  return { sim: createRoom(cond, seconds, SR, job.seed, hum), detune: cond.detune[0] + (cond.detune[1] - cond.detune[0]) * r() };
}

/** The app waits for each note, as PartView does. */
function runPace(job: Job, source: PianoSource): PaceResult {
  const { targets } = find(paceParts, job);
  const r = rng(job.seed);
  const { sim, detune } = room(job, r, ROOM_S + 1 + targets.length * 3.5);
  const matcher = createMatcher(job.match);
  const out: PaceResult = { ...job, notes: 0, first: 0, early: 0, wrong: 0, wrongTaken: 0, wrongSaid: 0, flash: 0 };
  let handle = -1;
  let i = 0;
  /** What was struck for this note so far. */
  let struck: "none" | "wrong" | "right" = "none";
  let tries = 0;
  let said = false;
  let strikeAt = ROOM_S + 0.3;
  let restUntil = 0;
  let last = -1;
  const next = (t: number) => {
    i++;
    struck = "none";
    tries = 0;
    said = false;
    // A quick beginner to a slow one, after the last note was taken.
    strikeAt = t + 0.3 + 0.6 * r();
  };
  for (let end = N; end <= sim.length && i < targets.length; end += HOP) {
    const t = end / SR;
    const asked = targets[i].notes[0];
    if (t + HOP / SR >= strikeAt) {
      let midi = asked;
      if (struck === "none" && r() < 0.25) {
        do midi = asked + Math.round(r() * 10 - 5);
        while (midi === asked || (midi === last && r() < 0.7));
        struck = "wrong";
        out.wrong++;
      } else {
        struck = "right";
        tries++;
      }
      const at = Math.round(Math.max(strikeAt, t) * SR);
      // Legato to another key; a repeated key comes up first.
      if (handle >= 0) sim.release(handle, at + Math.round((midi === last ? -0.08 - 0.1 * r() : 0.03) * SR));
      handle = sim.strike(source.note(midi, LAYERS[Math.floor(r() * 3)], detune), at, 10 ** ((-4 * r()) / 20), -1);
      last = midi;
      strikeAt = t + 1.2;
      if (tries > 3) next(t);
    }
    sim.advance(end);
    const onsets = listen(sim.out, end, matcher, asked);
    if (t < restUntil) continue;
    for (const o of onsets) {
      if (pitchClassIndex(o) !== asked % 12) {
        if (struck === "wrong" && !said) {
          out.wrongSaid++;
          said = true;
        } else if (struck === "right") out.flash++;
        continue;
      }
      out.notes++;
      if (struck === "none") out.early++;
      else if (struck === "wrong") out.wrongTaken++;
      else if (tries === 1) out.first++;
      restUntil = t + job.restMs / 1000;
      next(t);
      break;
    }
  }
  return out;
}

function runBeat(job: Job, source: PianoSource): Result {
  const part = find(beatParts, job);
  const { targets } = part;
  const r = rng(job.seed);
  const beatMs = 60000 / (part.bpm * job.speed);
  const zero = ROOM_S * 1000 + 200;
  const { sim, detune } = room(job, r, (zero + part.beats * beatMs + 800) / 1000);
  const at = (ms: number) => Math.round(((zero + ms) / 1000) * SR);
  const lag = 60 * r();
  const real: (Press | null)[] = targets.map((t) =>
    job.player === "gaps" && r() < 0.3 ? null : { midi: t.notes[0], time: t.start * beatMs + lag + (r() * 2 - 1) * 40 },
  );
  real.forEach((p, i) => {
    if (!p) return;
    // Legato to the next key; a repeated key comes up first.
    const next = targets[i + 1];
    const until = (targets[i].start + targets[i].len) * beatMs + lag;
    const off = next && next.notes[0] === p.midi ? until - 80 - 100 * r() : until + 30;
    sim.strike(source.note(p.midi, LAYERS[Math.floor(r() * 3)], detune), at(p.time), 10 ** ((-4 * r()) / 20), at(off));
  });

  const matcher = createMatcher(job.match);
  const heard: Press[] = [];
  for (let end = N; end <= sim.length; end += HOP) {
    sim.advance(end);
    const time = (end / SR) * 1000 - zero;
    const i = targetAt(targets, time / beatMs);
    for (const o of listen(sim.out, end, matcher, targets[i].notes[0])) heard.push({ midi: asHeard(targets, i, 60 + pitchClassIndex(o)), time });
  }

  const mic = judgeRun(targets, heard, beatMs);
  const keys = judgeRun(targets, real.filter((p) => p !== null), beatMs);
  const fresh: [number, number] = [0, 0];
  const repeat: [number, number] = [0, 0];
  targets.forEach((t, i) => {
    if (!keys.hits[i]) return;
    const to = i > 0 && targets[i - 1].notes[0] === t.notes[0] ? repeat : fresh;
    to[1]++;
    if (mic.hits[i]) to[0]++;
  });
  return { ...job, fresh, repeat, steadyMic: mic.steady, steadyKeys: keys.steady };
}

if (isMainThread) {
  const seeds = (arg("--seed") ?? "1").split(",").map(Number);
  const speed = Number(arg("--speed") ?? 1);
  const workers = Number(arg("--workers") ?? Math.max(1, Math.min(8, availableParallelism() - 2)));
  const what = (arg("--what") ?? "pace,beat").split(",");
  const restMs = Number(arg("--rest") ?? MIC_REST_MS);
  const over = Object.fromEntries((arg("--match") ?? "").split(",").filter(Boolean).map((x) => [x.split("=")[0], Number(x.split("=")[1])]));
  const match: Partial<MatchConfig> = { ...SINGLE_NOTE, ...over };
  const jobs: Job[] = [];
  for (const source of (arg("--source") ?? "splendid,vcsl").split(",")) {
    for (const cond of BEGINNER_CONDITIONS) {
      const add = (list: readonly { lesson: string; part: Part }[], player: Player) => {
        for (const p of list) for (const seed of seeds) jobs.push({ lesson: p.lesson, part: p.part.id, source, cond, player, speed, match, restMs, seed: seed * 100003 + jobs.length });
      };
      if (what.includes("pace")) add(paceParts, "pace");
      if (what.includes("beat")) {
        add(beatParts, "good");
        add(beatParts, "gaps");
      }
    }
  }
  const t0 = Date.now();
  const run = (mine: Job[]) =>
    new Promise<(Result | PaceResult)[]>((ok, fail) => {
      const worker = new Worker(fileURLToPath(import.meta.url), { workerData: mine });
      worker.once("message", ok);
      worker.once("error", fail);
    });
  const every = (await Promise.all(Array.from({ length: workers }, (_, w) => run(jobs.filter((_, i) => i % workers === w))))).flat();
  console.log(`${every.length} runs, seed ${seeds.join(",")}, speed ${speed}, ${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
  const show = <T extends Job>(all: T[], head: string[], cells: (rs: T[]) => string[]) => {
    if (all.length === 0) return;
    const by = (k: "source" | "cond" | "lesson") => [...new Set(all.map((x) => x[k]))].map((v) => [v, ...cells(all.filter((x) => x[k] === v))]);
    console.log(table(["", ...head], [["All", ...cells(all)], ...by("source"), ...by("cond"), ...by("lesson")]) + "\n");
  };
  show(
    every.filter((x): x is PaceResult => x.player === "pace"),
    ["Note taken at the first strike", "Note taken before it was played", "Neighbour taken as right", "Neighbour answered", "Right note answered as another"],
    (rs) => {
      const sum = (k: "notes" | "first" | "early" | "wrong" | "wrongTaken" | "wrongSaid" | "flash") => rs.reduce((n, x) => n + x[k], 0);
      const right = sum("notes") - sum("early") - sum("wrongTaken");
      return [prop(sum("first"), right), prop(sum("early"), sum("notes")), prop(sum("wrongTaken"), sum("wrong")), prop(sum("wrongSaid"), sum("wrong")), prop(Math.min(sum("flash"), right), right)];
    },
  );
  show(
    every.filter((x): x is Result => x.player !== "pace"),
    ["New note counted", "Repeated note counted", "Good run called steady", "Run with gaps called steady"],
    (rs) => {
      const good = rs.filter((x) => x.player === "good");
      const gaps = rs.filter((x) => x.player === "gaps" && !x.steadyKeys);
      const sum = (k: "fresh" | "repeat", j: 0 | 1) => good.reduce((n, x) => n + x[k][j], 0);
      return [
        prop(sum("fresh", 0), sum("fresh", 1)),
        prop(sum("repeat", 0), sum("repeat", 1)),
        prop(good.filter((x) => x.steadyMic).length, good.length),
        prop(gaps.filter((x) => x.steadyMic).length, gaps.length),
      ];
    },
  );
} else {
  const sources = new Map<string, PianoSource>();
  const out: (Result | PaceResult)[] = [];
  for (const job of workerData as Job[]) {
    if (!sources.has(job.source)) {
      const s = await loadSource(job.source, SR);
      if (!s) throw new Error(`source ${job.source} unavailable`);
      sources.set(job.source, s);
    }
    out.push(job.player === "pace" ? runPace(job, sources.get(job.source)!) : runBeat(job, sources.get(job.source)!));
  }
  parentPort!.postMessage(out);
}
