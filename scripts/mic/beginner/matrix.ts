// The beginner test matrix: exactly what Alight asks a beginner to play, how a
// beginner really plays it, and the mistakes a beginner really makes. Pure
// data, built from one seeded RNG, so the same seed gives the same trials.
//
// Chords: the nine most common chords in the built-in library after the
// Beginner simplification (G 234, C 204, D 118, F 56, Am 47, A 35, Dm 22,
// Em 19, E 18 uses across 95 songs; together 97% of all chord uses).
// Voicings: the target is always what the keyboard lights in Beginner voicing
// (src/music/voicing.ts: one left-hand bass note at or below C3 + a right-hand
// triad in F3..B4). The player strikes the right-hand triad in root position or
// first inversion, with or without the left-hand bass note.
// Lessons: every part at the learner's pace, in each lesson the microphone can
// check (src/lessons/course/), played closed-loop (see engine.ts runLesson).

import { Chord, Note } from "tonal";
import { LESSONS } from "../../../src/lessons/course/content.ts";
import { canHear } from "../../../src/lessons/course/walk.ts";
import { voiceSong } from "../../../src/music/voicing.ts";
import { rng } from "../../../src/mic/synth.ts";
import { CONDITIONS } from "./room.ts";
import type { Layer } from "./sources.ts";
import { ROOM_S, type LessonTrial, type OpenTrial, type SegmentTag, type StrikeSpec, type Trial } from "./engine.ts";

export const BEGINNER_CHORDS = ["C", "G", "D", "F", "Am", "A", "Dm", "Em", "E"];

/** Four-chord progressions as library songs use them (voiced by the app's own engine). */
export const PROGRESSIONS = [
  ["C", "F", "G", "C"],
  ["G", "C", "D", "G"],
  ["C", "Am", "F", "G"],
  ["Am", "Dm", "E", "Am"],
  ["D", "G", "A", "D"],
  ["C", "G", "Am", "F"],
];

/** Wrong-chord confusions: neighbours in I-IV-V-vi a child mixes up. */
const WRONG_CHORD: Record<string, string> = { C: "F", G: "C", D: "G", F: "C", Am: "C", A: "D", Dm: "G", Em: "G", E: "A" };

export const SINGLE_WHITE = ["C3", "D3", "E3", "F3", "G3", "A3", "B3", "C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"];
/** Black keys in the lesson windows (unit ranges C3..D5; explore steps ask for any black key). */
export const SINGLE_BLACK = ["C#3", "D#3", "F#3", "C#4", "D#4", "F#4", "G#4", "A#4"];

const midi = (n: string) => Note.midi(n)!;
const name = (m: number) => Note.fromMidiSharps(m);

export interface ChordVoicing {
  chord: string;
  voicing: "root" | "1st inv" | "app" | "full";
  bass: number;
  right: number[];
  /** What the keyboard lights: bass + the app's right hand. */
  target: string[];
}

/** RH triad of `chord`, rotated `inv` times, centred nearest D4 (C3..E5; C major 1st inversion is E4 G4 C5). */
function rightTriad(chord: string, inv: number): number[] {
  const chromas = Chord.get(chord).notes.slice(0, 3).map((n) => Note.chroma(n)!);
  const rot = [...chromas.slice(inv), ...chromas.slice(0, inv)];
  let best: number[] = [];
  let bestScore = Infinity;
  for (let base = 48; base <= 74; base++) {
    if (base % 12 !== rot[0]) continue;
    const out = [base];
    for (let i = 1; i < 3; i++) {
      let m = out[i - 1] + 1;
      while (m % 12 !== rot[i]) m++;
      out.push(m);
    }
    if (out[2] > 76) continue;
    const score = Math.abs((out[0] + out[2]) / 2 - 62);
    if (score < bestScore) {
      bestScore = score;
      best = out;
    }
  }
  return best;
}

export function beginnerVoicings(chord: string): ChordVoicing[] {
  const step = voiceSong([chord], "beginner")[0];
  const bass = midi(step.left[0].note);
  const appRight = step.right.map((n) => midi(n.note));
  const target = [step.left[0].note, ...step.right.map((n) => n.note)];
  const out: ChordVoicing[] = [{ chord, voicing: "root", bass, right: appRight, target }];
  const inv = rightTriad(chord, 1);
  out.push({ chord, voicing: "1st inv", bass, right: inv, target: [step.left[0].note, ...inv.map(name)] });
  return out;
}

// ---- realism ----------------------------------------------------------------

export interface Realism {
  layer: Layer;
  spread: "together" | "rolled";
  hold: number;
  pedal: boolean;
}

function drawRealism(r: () => number): Realism {
  return {
    layer: (["soft", "medium", "loud"] as Layer[])[Math.floor(r() * 3)],
    spread: r() < 0.5 ? "together" : "rolled",
    hold: 0.5 + 2.5 * r(),
    pedal: r() < 0.5,
  };
}

/**
 * Strikes for one chord: not simultaneous (each note 0-60 ms late, or rolled
 * bottom-up 30-70 ms apart), each finger's loudness -6..+1 dB around the
 * layer, held `hold` seconds then damped, or left ringing with the pedal.
 */
function chordStrikes(notes: number[], t0: number, re: Realism, r: () => number): StrikeSpec[] {
  const sorted = [...notes].sort((a, b) => a - b);
  let roll = 0;
  return sorted.map((m, i) => {
    let t: number;
    if (re.spread === "rolled") {
      if (i > 0) roll += 0.03 + 0.04 * r();
      t = t0 + roll;
    } else t = t0 + 0.06 * r();
    return { midi: m, t, layer: re.layer, gainDb: -6 + 7 * r(), release: re.pedal ? null : t0 + re.hold, keyUp: t0 + re.hold };
  });
}

function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---- mistakes ---------------------------------------------------------------

export type Mistake = "semitone" | "whole tone" | "fifth away" | "missing note" | "extra note" | "wrong chord";
export const MISTAKES: Mistake[] = ["semitone", "whole tone", "fifth away", "missing note", "extra note", "wrong chord"];

/** Apply one mistake to the struck notes. Returns null if it cannot be planted cleanly. */
function plantMistake(v: ChordVoicing, played: number[], m: Mistake, r: () => number, withBass: boolean): number[] | null {
  const targetPcs = new Set(v.target.map((n) => midi(n) % 12));
  const rh = played.filter((x) => x !== v.bass || !withBass);
  const pickRh = () => rh[Math.floor(r() * rh.length)];
  const replaceWith = (step: number): number[] | null => {
    const order = shuffle(rh, r);
    for (const note of order) {
      // The replaced note's class must vanish (not doubled by the bass) so a
      // "missing" class really is missing.
      const others = played.filter((x) => x !== note);
      if (others.some((x) => x % 12 === note % 12)) continue;
      for (const dir of r() < 0.5 ? [1, -1] : [-1, 1]) {
        const w = note + dir * step;
        if (!targetPcs.has(w % 12)) return [...others, w];
      }
    }
    return null;
  };
  switch (m) {
    case "semitone":
      return replaceWith(1);
    case "whole tone":
      return replaceWith(2);
    case "fifth away":
      return replaceWith(7);
    case "missing note": {
      const order = shuffle(rh, r);
      for (const note of order) {
        const others = played.filter((x) => x !== note);
        if (!others.some((x) => x % 12 === note % 12)) return others;
      }
      return null;
    }
    case "extra note": {
      // A finger catching the neighbouring key as well.
      for (let tries = 0; tries < 10; tries++) {
        const base = pickRh();
        const w = base + (r() < 0.5 ? 1 : -1) * (r() < 0.6 ? 1 : 2);
        if (!targetPcs.has(w % 12) && !played.includes(w)) return [...played, w];
      }
      return null;
    }
    case "wrong chord": {
      const other = beginnerVoicings(WRONG_CHORD[v.chord]).find((x) => x.voicing === v.voicing)!;
      return withBass ? [other.bass, ...other.right] : other.right;
    }
  }
}

// ---- builder ----------------------------------------------------------------

export interface MatrixOptions {
  seed: number;
  quick: boolean;
  sources: string[];
}

function humFor(cond: string, r: () => number): number {
  const h = CONDITIONS[cond].hum;
  return h === "either" ? (r() < 0.5 ? 50 : 60) : h;
}

function detuneFor(cond: string, r: () => number): number {
  const [lo, hi] = CONDITIONS[cond].detune;
  return lo + (hi - lo) * r();
}

export function buildMatrix(opts: MatrixOptions): Trial[] {
  const r = rng(opts.seed);
  const trials: Trial[] = [];
  let id = 0;
  const conds = opts.quick ? ["quiet", "tv"] : ["quiet", "tv", "far", "hum", "detune"];
  const chords = opts.quick ? ["C", "G", "F", "Am"] : BEGINNER_CHORDS;
  const mistakes: Mistake[] = opts.quick ? ["semitone", "missing note", "wrong chord"] : MISTAKES;

  const open = (source: string, cond: string, strikes: StrikeSpec[], segments: OpenTrial["segments"], duration: number) => {
    trials.push({ kind: "open", id: id++, source, cond, seed: Math.floor(r() * 2 ** 31), detune: detuneFor(cond, r), humHz: humFor(cond, r), duration, strikes, segments });
  };

  /** One chord trial: room, then the chord at a random phase against the 50 ms frame clock. */
  const chordTrial = (source: string, cond: string, v: ChordVoicing, played: number[], tag: SegmentTag, re: Realism) => {
    const t0 = ROOM_S + 0.2 + 0.05 * r();
    const strikes = chordStrikes(played, t0, re, r);
    const end = t0 + re.hold + (re.pedal ? 1.5 : 0.8);
    open(source, cond, strikes, [{ from: ROOM_S, to: end, target: v.target, tag: { ...tag, pedal: re.pedal } }], end + 0.05);
  };

  for (const source of opts.sources) {
    const allConds = opts.quick ? conds : [...conds, "worst"];
    for (const cond of allConds) {
      const hard = cond === "worst";
      // 1-2. Block chords, correct and with one mistake.
      for (const chord of chords) {
        for (const v of beginnerVoicings(chord)) {
          if (opts.quick && v.voicing !== "root") continue;
          for (const withBass of [false, true]) {
            const played = withBass ? [v.bass, ...v.right] : [...v.right];
            const base: SegmentTag = { section: hard ? "worst chord" : "chord", label: chord, voicing: v.voicing, bass: withBass };
            const correctReps = opts.quick ? 1 : 2;
            for (let k = 0; k < correctReps; k++) chordTrial(source, cond, v, played, base, drawRealism(r));
            for (const m of mistakes) {
              if (hard && !["semitone", "missing note"].includes(m)) continue;
              const bad = plantMistake(v, played, m, r, withBass);
              if (!bad) continue;
              chordTrial(source, cond, v, bad, { ...base, section: hard ? "worst mistake" : "mistake", mistake: m }, drawRealism(r));
            }
          }
        }
      }
      if (hard) {
        for (const n of [...SINGLE_WHITE, ...SINGLE_BLACK]) singleTrial(source, cond, n, "worst single");
        continue;
      }
      // 3. Progressions in the app's own Beginner voicing, pedal held or not,
      // with hesitation (the child starts late after the target moves on).
      const progs = opts.quick ? PROGRESSIONS.slice(0, 2) : PROGRESSIONS;
      for (const prog of progs) {
        for (const pedal of [false, true]) {
          const steps = voiceSong(prog, "beginner");
          const strikes: StrikeSpec[] = [];
          const segments: OpenTrial["segments"] = [];
          let t = ROOM_S + 0.2;
          const layer = (["soft", "medium", "loud"] as Layer[])[Math.floor(r() * 3)];
          for (let i = 0; i < steps.length; i++) {
            const dur = 1.2 + 1.3 * r();
            const hesitate = r() < 0.5 ? 0.15 + 0.45 * r() : 0.06 * r();
            const notes = [midi(steps[i].left[0].note), ...steps[i].right.map((n) => midi(n.note))];
            const re: Realism = { layer, spread: r() < 0.5 ? "together" : "rolled", hold: dur - hesitate - 0.05, pedal };
            strikes.push(...chordStrikes(notes, t + hesitate, re, r));
            segments.push({ from: t, to: t + dur, target: [steps[i].left[0].note, ...steps[i].right.map((n) => n.note)], tag: { section: pedal ? "progression (pedal)" : "progression", label: prog.join("-"), pedal } });
            t += dur;
          }
          open(source, cond, strikes, segments, t + 0.05);
        }
      }
      // 4. Lesson single notes, one at a time, correct and a neighbouring key.
      const singles = opts.quick ? ["C4", "E4", "G4", "C3", "F#4"] : [...SINGLE_WHITE, ...SINGLE_BLACK];
      for (const n of singles) {
        singleTrial(source, cond, n, "single");
        if (!opts.quick) singleTrial(source, cond, n, "single");
        for (const step of opts.quick ? [1] : [1, 2]) {
          const dir = r() < 0.5 ? 1 : -1;
          singleTrial(source, cond, n, "single mistake", name(midi(n) + dir * step), step === 1 ? "semitone" : "whole tone");
        }
      }
      // Low single notes (hard: C2-B2, below what the lessons ask for).
      if (!opts.quick) for (let m = 36; m < 48; m++) singleTrial(source, cond, name(m), "low single");
      // Dense voicings (hard: 5-7 notes, Full voicing sevenths).
      if (!opts.quick) {
        for (const notes of DENSE) {
          const v: ChordVoicing = { chord: notes.label, voicing: "full", bass: 0, right: notes.notes.map(midi), target: notes.notes };
          for (let k = 0; k < 2; k++) chordTrial(source, cond, v, v.right, { section: "dense", label: notes.label }, drawRealism(r));
        }
      }
      // 5. Lessons, closed loop: every part at the learner's pace.
      const heard = LESSONS.filter((l) => l.parts.every((p) => canHear(p.targets)));
      for (const lesson of opts.quick ? heard.slice(1, 2) : heard) {
        const notes = lesson.parts.filter((p) => p.kind === "pace").flatMap((p) => p.targets.map((t) => name(t.notes[0])));
        const lt: LessonTrial = { kind: "lesson", id: id++, source, cond, seed: Math.floor(r() * 2 ** 31), detune: detuneFor(cond, r), humHz: humFor(cond, r), label: `Lesson ${lesson.n}: ${lesson.title}`, notes };
        trials.push(lt);
      }
    }
  }
  return trials;

  function singleTrial(source: string, cond: string, target: string, section: string, playedNote = target, mistake?: string) {
    const re = drawRealism(r);
    const t0 = ROOM_S + 0.2 + 0.05 * r();
    const strikes: StrikeSpec[] = [{ midi: midi(playedNote), t: t0, layer: re.layer, gainDb: -3 * r(), release: re.pedal ? null : t0 + re.hold, keyUp: t0 + re.hold }];
    const end = t0 + re.hold + (re.pedal ? 1.5 : 0.8);
    open(source, cond, strikes, [{ from: ROOM_S, to: end, target: [target], tag: { section, label: target, mistake, pedal: re.pedal } }], end + 0.05);
  }
}

/** Hard cases kept from the first evaluation (scripts/mic/eval.ts) plus Full-voicing sevenths. */
const DENSE: { label: string; notes: string[] }[] = [
  { label: "C7 full (C2 C3 G3 A#3 E4 G4 C5)", notes: ["C2", "C3", "G3", "A#3", "E4", "G4", "C5"] },
  { label: "Cmaj9 (C3 E3 G3 B3 D4)", notes: ["C3", "E3", "G3", "B3", "D4"] },
  { label: "low triad C2 E2 G2", notes: ["C2", "E2", "G2"] },
  { label: "G7 + bass (G2 G3 B3 D4 F4)", notes: ["G2", "G3", "B3", "D4", "F4"] },
  { label: "Dm7 + bass (D3 F3 A3 C4)", notes: ["D3", "F3", "A3", "C4"] },
  { label: "Am7 + bass (A2 G3 C4 E4)", notes: ["A2", "G3", "C4", "E4"] },
];
