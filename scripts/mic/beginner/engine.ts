// Runs one evaluation trial through the REAL mic DSP (computeChroma +
// createMatcher, the same calls src/mic/useMicInput.ts makes each 50 ms) and
// scores what a child would see on the keys.
//
// Frame clock: like the browser's AnalyserNode (fftSize 8192, read every
// 50 ms), frame k analyses the latest 8192 samples ending at N + k*HOP. The
// first 1.5 s of every trial is room only, so the matcher's 1 s room
// calibration finishes before the first strike.

import { Note } from "tonal";
import { computeChroma, type ChromaOptions } from "../../../src/mic/chroma.ts";
import { createMatcher, pitchClassIndex, SINGLE_NOTE, type MatchConfig, type MatchResult } from "../../../src/mic/match.ts";
import { rng } from "../../../src/mic/synth.ts";
import { MIC_REST_MS } from "../../../src/lessons/course/walk.ts";
import { createRoom, CONDITIONS, type RoomSim } from "./room.ts";
import type { Layer, PianoSource } from "./sources.ts";

export const SR = 48000;
export const N = 8192;
export const HOP = 2400;
export const ROOM_S = 1.5;

export interface StrikeSpec {
  midi: number;
  /** Seconds from trial start. */
  t: number;
  layer: Layer;
  gainDb: number;
  /** Damper time in seconds, or null (rings: sustain pedal). */
  release: number | null;
  /** When the finger lets go (seconds); with the pedal down the note keeps ringing after it. */
  keyUp?: number;
}

export interface SegmentSpec {
  from: number;
  to: number;
  /** The notes the app lights (the matcher's target). */
  target: string[];
  /** Labels for aggregation. */
  tag: SegmentTag;
}

export interface SegmentTag {
  section: string;
  label: string;
  mistake?: string;
  pedal?: boolean;
  voicing?: string;
  bass?: boolean;
}

export interface OpenTrial {
  kind: "open";
  id: number;
  source: string;
  cond: string;
  seed: number;
  detune: number;
  humHz: number;
  duration: number;
  strikes: StrikeSpec[];
  segments: SegmentSpec[];
  /** Room-noise level changes, [seconds, gain] (edge cases only; see room.ts createRoom). */
  noiseSteps?: [number, number][];
}

export interface LessonTrial {
  kind: "lesson";
  id: number;
  source: string;
  cond: string;
  seed: number;
  detune: number;
  humHz: number;
  label: string;
  notes: string[];
}

export type Trial = OpenTrial | LessonTrial;

export interface Tuning {
  chroma: ChromaOptions;
  match: Partial<MatchConfig>;
}

// ---- results ---------------------------------------------------------------

export interface NoteScore {
  /** Seconds from strike to first green; null = never green in the segment. */
  latency: number | null;
  judged: number;
  green: number;
  /** on->off->on changes within the judged window. */
  toggles: number;
  drops: number;
  judgedSeconds: number;
  tailToggles: number;
  tailSeconds: number;
}

export interface SegmentScore {
  tag: SegmentTag;
  source: string;
  cond: string;
  played: NoteScore[];
  /** One per wrong (struck, not target) class. */
  wrong: { caught: boolean; redFrames: number; frames: number }[];
  /** One per target class not struck at all. */
  missing: { anyGreen: boolean; greenFrames: number; frames: number; /** Semitones above the lowest struck note's class (7 = the fifth). */ aboveBass: number; /** The lowest struck note is the target's bass key. */ bassStruck: boolean }[];
  frames: number;
  falseRedFrames: number;
  falseRedAny: boolean;
  /** Correct plays only: complete (all target classes green, no red) within 1 s of the last strike. */
  complete: boolean | null;
  completeFrames: number;
  completeJudged: number;
  /**
   * Key level (the keys a child sees), one per target note NAME (e.g. both C3
   * and C4 of a C chord with its bass): whether that exact key was struck,
   * whether its note name was struck in another octave only, and when it went
   * green. The note-name metrics above cannot see the octave.
   */
  keys: { note: string; struck: boolean; otherOctave: boolean; latency: number | null; greenFrames: number; frames: number }[];
  /** Each strike in the segment: a target class, a repeat of a class already struck in it, and whether a strike (onset) of its class was reported within 0.4 s. */
  strikes: { pc: number; target: boolean; repeat: boolean; onset: boolean }[];
  /** Frames before the first strike in the segment (after calibration): any red, any onset, any green. */
  idle: { frames: number; red: number; onsets: number; green: number };
}

export interface LessonNoteScore {
  label: string;
  source: string;
  cond: string;
  note: string;
  advanced: boolean;
  attempts: number;
  /** Strike -> correct onset, first accepted attempt, seconds. */
  latency: number | null;
  wrongFlashes: number;
}

export type TrialResult = { kind: "open"; segments: SegmentScore[] } | { kind: "lesson"; notes: LessonNoteScore[] };

// ---- helpers ---------------------------------------------------------------

const pcOf = (n: string) => pitchClassIndex(n);
const dbToGain = (db: number) => Math.pow(10, db / 20);

interface Frame {
  t: number;
  green: number; // bitmask of target classes judged heard
  red: number; // bitmask of extra classes
  complete: boolean;
  onsets: number;
  /** The exact target note names judged heard (key level). */
  heardKeys: string[];
  calibrating: boolean;
}

function maskOfHeard(r: MatchResult): number {
  let m = 0;
  for (const n of r.heard) m |= 1 << pcOf(n);
  return m;
}

function maskOfNames(names: readonly string[]): number {
  let m = 0;
  for (const n of names) {
    const pc = pcOf(n);
    if (pc >= 0) m |= 1 << pc;
  }
  return m;
}

function noteDetune(base: number, r: () => number, cond: string): number {
  // An out-of-tune piano is not uniformly out: +-3 cents per string on top.
  return base + (CONDITIONS[cond].detune[0] !== CONDITIONS[cond].detune[1] ? (r() * 2 - 1) * 3 : 0);
}

function analyse(sim: RoomSim, end: number, matcher: ReturnType<typeof createMatcher>, target: string[], tuning: Tuning): MatchResult {
  sim.advance(end);
  const pcs = target.map(pcOf).filter((p) => p >= 0);
  const midis = target.map((n) => Note.midi(n)).filter((m): m is number => m != null);
  const frame = computeChroma(sim.out.subarray(end - N, end), SR, { targetPitchClasses: pcs, targetMidis: midis, ...tuning.chroma });
  return matcher.push(frame.chroma, target, frame);
}

// ---- open-loop trials (chords, mistakes, progressions, single notes) --------

export function runOpen(trial: OpenTrial, source: PianoSource, tuning: Tuning): SegmentScore[] {
  const cond = CONDITIONS[trial.cond];
  const sim = createRoom(cond, trial.duration, SR, trial.seed, trial.humHz, trial.noiseSteps);
  const r = rng(trial.seed ^ 0x5bd1e995);
  for (const s of trial.strikes) {
    const pcm = source.note(s.midi, s.layer, noteDetune(trial.detune, r, trial.cond));
    sim.strike(pcm, Math.round(s.t * SR), dbToGain(s.gainDb), s.release == null ? -1 : Math.round(s.release * SR));
  }
  const matcher = createMatcher(tuning.match);
  const frames: Frame[] = [];
  for (let end = N; end <= sim.length; end += HOP) {
    const t = end / SR;
    const seg = trial.segments.find((g) => t >= g.from && t < g.to) ?? trial.segments[0];
    const res = analyse(sim, end, matcher, t < trial.segments[0].from ? trial.segments[0].target : seg.target, tuning);
    frames.push({ t, green: maskOfHeard(res), red: maskOfNames(res.extra), complete: res.complete, onsets: maskOfNames(res.onsets), heardKeys: [...res.heard], calibrating: res.calibrating });
  }
  return trial.segments.map((seg) => scoreSegment(trial, seg, frames));
}

function scoreSegment(trial: OpenTrial, seg: SegmentSpec, frames: Frame[]): SegmentScore {
  const inSeg = frames.filter((f) => f.t >= seg.from && f.t < seg.to);
  const struck = trial.strikes.filter((s) => s.t >= seg.from && s.t < seg.to);
  const everStruck = trial.strikes.filter((s) => s.t < seg.to);
  const targetMask = maskOfNames(seg.target);
  let struckMask = 0;
  for (const s of struck) struckMask |= 1 << s.midi % 12;
  let everMask = 0;
  for (const s of everStruck) everMask |= 1 << s.midi % 12;
  const lastStrike = struck.length ? Math.max(...struck.map((s) => s.t)) : seg.from;
  const firstStrike = struck.length ? Math.min(...struck.map((s) => s.t)) : seg.from;

  const played: NoteScore[] = [];
  const wrong: SegmentScore["wrong"] = [];
  for (let pc = 0; pc < 12; pc++) {
    const bit = 1 << pc;
    if (!(struckMask & bit)) continue;
    const mine = struck.filter((s) => s.midi % 12 === pc);
    const strikeT = Math.min(...mine.map((s) => s.t));
    const rels = mine.map((s) => s.keyUp ?? s.release ?? Infinity);
    const rel = Math.max(...rels);
    const holdEnd = Math.min(seg.to, rel);
    if (targetMask & bit) {
      const after = inSeg.filter((f) => f.t >= strikeT);
      const first = after.find((f) => f.green & bit);
      const judged = inSeg.filter((f) => f.t >= lastStrike + 0.3 && f.t <= holdEnd);
      let toggles = 0;
      let drops = 0;
      let started = false;
      let prev = false;
      for (const f of judged) {
        const g = (f.green & bit) !== 0;
        if (started && g !== prev) {
          toggles++;
          if (!g) drops++;
        }
        if (g) started = true;
        prev = g;
      }
      // Fading tail: pedal held after the keys are let go.
      const pedalled = mine.every((s) => s.release == null);
      const tail = rel === Infinity || !pedalled ? [] : inSeg.filter((f) => f.t > rel);
      let tailToggles = 0;
      for (let i = 1; i < tail.length; i++) if (((tail[i].green ^ tail[i - 1].green) & bit) !== 0) tailToggles++;
      played.push({
        latency: first ? Math.max(0, first.t - strikeT) : null,
        judged: judged.length,
        green: judged.filter((f) => f.green & bit).length,
        toggles,
        drops,
        judgedSeconds: (judged.length * HOP) / SR,
        tailToggles,
        tailSeconds: (tail.length * HOP) / SR,
      });
    } else {
      const win = inSeg.filter((f) => f.t >= strikeT && f.t <= strikeT + 1.0);
      const judged = inSeg.filter((f) => f.t >= lastStrike + 0.3 && f.t <= holdEnd);
      wrong.push({
        caught: win.some((f) => f.red & bit),
        redFrames: judged.filter((f) => f.red & bit).length,
        frames: judged.length,
      });
    }
  }
  const missing: SegmentScore["missing"] = [];
  // The lowest struck note and whether it is the target's bass key (for the
  // "missing fifth over the bass" breakdown: a bass C3's 3rd partial is G4).
  const lowestStruck = struck.length ? struck.reduce((a, b) => (b.midi < a.midi ? b : a)) : null;
  const lowestStruckPc = lowestStruck ? lowestStruck.midi % 12 : -1;
  const targetMidis = seg.target.map((n) => Note.midi(n) ?? 999);
  const bassStruck = !!lowestStruck && lowestStruck.midi === Math.min(...targetMidis) && lowestStruck.midi < 52;
  for (let pc = 0; pc < 12; pc++) {
    const bit = 1 << pc;
    if (!(targetMask & bit) || everMask & bit) continue;
    const win = inSeg.filter((f) => f.t >= firstStrike);
    missing.push({ anyGreen: win.some((f) => f.green & bit), greenFrames: win.filter((f) => f.green & bit).length, frames: win.length, aboveBass: lowestStruckPc >= 0 ? (pc - lowestStruckPc + 12) % 12 : -1, bassStruck: bassStruck });
  }
  let falseRedFrames = 0;
  for (const f of inSeg) if (f.red & ~struckMask) falseRedFrames++;
  let complete: boolean | null = null;
  let completeFrames = 0;
  let completeJudged = 0;
  if (wrong.length === 0 && missing.length === 0 && struck.length) {
    complete = inSeg.some((f) => f.t >= lastStrike && f.t <= lastStrike + 1.0 && f.complete);
    const holdEnd = Math.min(seg.to, Math.max(...struck.map((s) => s.keyUp ?? s.release ?? Infinity)));
    const judged = inSeg.filter((f) => f.t >= lastStrike + 0.3 && f.t <= holdEnd);
    completeJudged = judged.length;
    completeFrames = judged.filter((f) => f.complete).length;
  }
  // Key level.
  const struckMidis = new Set(struck.map((s) => s.midi));
  const everMidis = new Set(everStruck.map((s) => s.midi));
  const keys: SegmentScore["keys"] = [];
  for (const note of new Set(seg.target)) {
    const m = Note.midi(note);
    if (m == null) continue;
    const pc = m % 12;
    const isStruck = struckMidis.has(m);
    const otherOctave = !everMidis.has(m) && (everMask & (1 << pc)) !== 0;
    const mine = struck.filter((s) => s.midi === m);
    const from = mine.length ? Math.min(...mine.map((s) => s.t)) : firstStrike;
    const win = inSeg.filter((f) => f.t >= from);
    const first = win.find((f) => f.heardKeys.includes(note));
    keys.push({ note, struck: isStruck, otherOctave, latency: first ? Math.max(0, first.t - from) : null, greenFrames: win.filter((f) => f.heardKeys.includes(note)).length, frames: win.length });
  }
  // Strike events.
  const strikes: SegmentScore["strikes"] = [];
  const lastOf = new Map<number, number>();
  for (const s of [...struck].sort((a, b) => a.t - b.t)) {
    const pc = s.midi % 12;
    const bit = 1 << pc;
    // One event per class per chord strike (a bass and RH note of one class
    // strike within a roll of each other, about 0.2 s at most).
    const prev = lastOf.get(pc);
    if (prev != null && s.t - prev < 0.25) continue;
    const repeat = prev != null;
    lastOf.set(pc, s.t);
    strikes.push({ pc, target: (targetMask & bit) !== 0, repeat, onset: inSeg.some((f) => f.t >= s.t && f.t <= s.t + 0.4 && (f.onsets & bit) !== 0) });
  }
  const idleFrames = inSeg.filter((f) => !f.calibrating && f.t < firstStrike);
  const idle = {
    frames: idleFrames.length,
    red: idleFrames.filter((f) => f.red).length,
    onsets: idleFrames.filter((f) => f.onsets).length,
    green: idleFrames.filter((f) => f.green).length,
  };
  return {
    keys,
    strikes,
    idle,
    tag: seg.tag,
    source: trial.source,
    cond: trial.cond,
    played,
    wrong,
    missing,
    frames: inSeg.length,
    falseRedFrames,
    falseRedAny: falseRedFrames > 0,
    complete,
    completeFrames,
    completeJudged,
  };
}

// ---- closed-loop lesson runner ---------------------------------------------

/**
 * Plays a lesson's notes the way a child follows the lit key: strike, wait for
 * the app to accept it (a correct mic onset, as PartView does), then after a
 * reaction time strike the next one. No acceptance within 1.6 s = strike the
 * same key again (up to 3 tries), then the note counts as failed and the
 * runner moves on (as a child tapping the screen would).
 */
export function runLesson(trial: LessonTrial, source: PianoSource, tuning: Tuning): LessonNoteScore[] {
  const cond = CONDITIONS[trial.cond];
  const seconds = ROOM_S + trial.notes.length * 5.5 + 2;
  const sim = createRoom(cond, seconds, SR, trial.seed, trial.humHz);
  const r = rng(trial.seed ^ 0x2545f491);
  const matcher = createMatcher({ ...SINGLE_NOTE, ...tuning.match });
  const LOCK_S = MIC_REST_MS / 1000;
  const out: LessonNoteScore[] = [];

  let idx = 0;
  let attempts = 0;
  let strikeT = ROOM_S + 0.2 + 0.3 * r();
  let firstStrikeT = strikeT;
  let lockUntil = 0;
  let wrongFlashes = 0;
  let prevHandle = -1;
  let pendingStrike = true;
  const layers: Layer[] = ["soft", "medium", "loud"];
  const strikeNow = (note: string, at: number, retry: boolean) => {
    const midi = Note.midi(note)!;
    const layer = layers[Math.floor(r() * 3)];
    const gain = dbToGain(-4 * r());
    const pcm = source.note(midi, layer, noteDetune(trial.detune, r, trial.cond));
    // The previous key is let go as this one goes down (a beginner's legato;
    // for a repeated key, or a second try at the same key, it comes up first).
    const same = retry || (idx > 0 && trial.notes[idx - 1] === note);
    if (prevHandle >= 0) sim.release(prevHandle, Math.round((at - (same ? 0.08 + 0.1 * r() : -0.03)) * SR));
    prevHandle = sim.strike(pcm, Math.round(at * SR), gain, -1);
  };

  for (let end = N; end <= sim.length && idx < trial.notes.length; end += HOP) {
    const t = end / SR;
    if (pendingStrike && t + HOP / SR >= strikeT) {
      // Schedule the strike inside the next hop (the sim is processed to t).
      strikeNow(trial.notes[idx], Math.max(strikeT, t), attempts > 0);
      pendingStrike = false;
      attempts++;
    }
    const locked = t < lockUntil;
    const target = [trial.notes[idx]];
    const res = analyse(sim, end, matcher, target, tuning);
    if (res.calibrating) continue;
    const tpc = pcOf(trial.notes[idx]);
    let accepted = false;
    if (!locked) {
      for (const o of res.onsets) {
        if (pitchClassIndex(o) === tpc && attempts > 0) accepted = true;
        else wrongFlashes++;
      }
    }
    if (accepted) {
      out.push({ label: trial.label, source: trial.source, cond: trial.cond, note: trial.notes[idx], advanced: true, attempts, latency: t - firstStrikeT, wrongFlashes });
      idx++;
      attempts = 0;
      wrongFlashes = 0;
      lockUntil = t + LOCK_S;
      strikeT = t + 0.4 + 0.5 * r();
      firstStrikeT = strikeT;
      pendingStrike = true;
      continue;
    }
    if (!pendingStrike && t - strikeT > 1.6) {
      if (attempts >= 3) {
        out.push({ label: trial.label, source: trial.source, cond: trial.cond, note: trial.notes[idx], advanced: false, attempts, latency: null, wrongFlashes });
        idx++;
        attempts = 0;
        wrongFlashes = 0;
        strikeT = t + 0.4 + 0.5 * r();
        firstStrikeT = strikeT;
      } else {
        strikeT = t + 0.1;
      }
      pendingStrike = true;
    }
  }
  return out;
}

export function runTrial(trial: Trial, source: PianoSource, tuning: Tuning): TrialResult {
  return trial.kind === "open" ? { kind: "open", segments: runOpen(trial, source, tuning) } : { kind: "lesson", notes: runLesson(trial, source, tuning) };
}
