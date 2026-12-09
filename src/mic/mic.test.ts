// Mic chroma pipeline: FFT, chroma, matcher, key mapping, and the hook (with a
// mocked getUserMedia + AudioContext). Audio here is synthesised piano-like
// tones (src/mic/synth.ts); scripts/mic/eval.ts runs the full accuracy table,
// including the real Splendid Grand samples.

import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { Note } from "tonal";
import { amplitudeSpectrum, attackPosition, computeChroma, fft, PITCH_CLASSES } from "./chroma.ts";
import { createMatcher, keyForPitchClass, pitchClassIndex, toPlayedNotes, type FrameInfo, type MatchConfig, type MatchResult } from "./match.ts";
import { addHum, addNote, addWhiteNoise } from "./synth.ts";
import { loadSampleRenderer } from "../../scripts/mic/samples.ts";

const SR = 48000;
const N = 8192;
const HOP = 2400; // 50 ms
const ROOM = Math.round(1.2 * SR);

// ---- FFT --------------------------------------------------------------------

test("fft matches a naive DFT", () => {
  const n = 64;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = Math.sin(i * 0.7) + 0.3 * Math.cos(i * 2.1) + (i % 5) * 0.01;
  const xr = Float64Array.from(re);
  fft(re, im);
  for (const k of [0, 1, 7, 31, 63]) {
    let sr = 0;
    let si = 0;
    for (let t = 0; t < n; t++) {
      sr += xr[t] * Math.cos((-2 * Math.PI * k * t) / n);
      si += xr[t] * Math.sin((-2 * Math.PI * k * t) / n);
    }
    assert.ok(Math.abs(re[k] - sr) < 1e-9 && Math.abs(im[k] - si) < 1e-9, `bin ${k}`);
  }
});

test("amplitudeSpectrum reads a sine's amplitude at its bin", () => {
  const f = (100 * SR) / N; // exactly bin 100
  const frame = new Float32Array(N);
  for (let i = 0; i < N; i++) frame[i] = 0.5 * Math.sin((2 * Math.PI * f * i) / SR);
  const mag = amplitudeSpectrum(frame);
  assert.ok(Math.abs(mag[100] - 0.5) < 0.01, `got ${mag[100]}`);
});

test("fft rejects a non power-of-two size", () => {
  assert.throws(() => fft(new Float64Array(100), new Float64Array(100)));
});

// ---- chroma -----------------------------------------------------------------

function tone(notes: string[], opts: { detune?: number; noise?: boolean } = {}): Float32Array {
  const sig = new Float32Array(SR);
  for (const n of notes) addNote(sig, SR, Note.midi(n)!, 0, { detuneCents: opts.detune ?? 0 });
  if (opts.noise) {
    addWhiteNoise(sig, 0.006, 3);
    addHum(sig, SR, 0.01);
  }
  return sig.subarray(4800, 4800 + N);
}

const topClasses = (chroma: Float32Array, k: number) =>
  [...chroma].map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]).slice(0, k).filter(([v]) => v > 0).map(([, i]) => PITCH_CLASSES[i]);

test("computeChroma: a single C4 is C, and its overtones (G, E) do not read as notes", () => {
  const { chroma } = computeChroma(tone(["C4"]), SR);
  const max = Math.max(...chroma);
  assert.equal(PITCH_CLASSES[chroma.indexOf(max)], "C");
  assert.ok(chroma[7] < 0.2 * max, `G at ${chroma[7] / max}`);
  assert.ok(chroma[4] < 0.2 * max, `E at ${chroma[4] / max}`);
});

test("computeChroma: C major's three classes are its top three", () => {
  const { chroma } = computeChroma(tone(["C4", "E4", "G4"]), SR);
  assert.deepEqual(topClasses(chroma, 3).sort(), ["C", "E", "G"]);
});

test("computeChroma: digital silence is all zeros", () => {
  const { chroma, notes } = computeChroma(new Float32Array(N), SR);
  assert.equal(notes.length, 0);
  assert.ok(chroma.every((v) => v === 0));
});

// ---- matcher over a frame stream ------------------------------------------------

interface Run {
  /** Results for frames 150-1000 ms after the onset. */
  steady: MatchResult[];
  all: MatchResult[];
}

type Render = (out: Float32Array, midi: number, start: number, detune: number) => void;
const synth: Render = (out, midi, start, detune) => addNote(out, SR, midi, start, { detuneCents: detune });

function run(
  played: string[],
  target: string[],
  opts: { detune?: number; noise?: boolean; seconds?: number; render?: Render; match?: Partial<MatchConfig> } = {},
): Run {
  const total = ROOM + Math.round((opts.seconds ?? 1.6) * SR);
  const sig = new Float32Array(total);
  const render = opts.render ?? synth;
  for (const n of played) render(sig, Note.midi(n)!, ROOM, opts.detune ?? 0);
  addWhiteNoise(sig, 2e-4, 99);
  if (opts.noise) {
    addWhiteNoise(sig, 0.006, 7);
    addHum(sig, SR, 0.01);
  }
  const m = createMatcher(opts.match);
  const pcs = target.map(pitchClassIndex);
  const midis = target.map((n) => Note.midi(n)!);
  const all: MatchResult[] = [];
  const steady: MatchResult[] = [];
  for (let s = 0; s + N <= total; s += HOP) {
    // Pass the whole frame (its attack, rms and notes) and the target keys, as useMicInput does.
    const frame = computeChroma(sig.subarray(s, s + N), SR, { targetPitchClasses: pcs, targetMidis: midis });
    const r = m.push(frame.chroma, target, frame);
    all.push(r);
    const endMs = ((s + N - ROOM) / SR) * 1000;
    if (endMs >= 150 && endMs <= 1000) steady.push(r);
  }
  return { steady, all };
}

/** Fraction of steady frames in which every target note is heard and nothing is extra. */
const cleanRate = (r: Run, target: string[]) =>
  r.steady.filter((x) => target.every((t) => x.heard.has(t)) && x.extra.length === 0).length / r.steady.length;

test("matcher calibrates for ~1 s before judging anything", () => {
  const m = createMatcher();
  const loud = new Float32Array(12).fill(1);
  for (let i = 0; i < 19; i++) assert.equal(m.push(loud, ["C4"]).calibrating, true);
  assert.equal(m.push(loud, ["C4"]).calibrating, false);
});

test("matcher: room noise + mains hum alone never lights a key", () => {
  const r = run([], ["C4", "E4", "G4"], { noise: true });
  assert.ok(r.all.every((x) => x.heard.size === 0 && x.extra.length === 0));
});

const CHORDS: Record<string, string[]> = {
  "C major": ["C4", "E4", "G4"],
  "G major": ["G3", "B3", "D4"],
  "A minor": ["A3", "C4", "E4"],
  C7: ["C4", "E4", "G4", "A#4"],
};

for (const [name, notes] of Object.entries(CHORDS)) {
  for (const cond of [{}, { noise: true }, { detune: 30 }, { detune: -30, noise: true }]) {
    const label = `${name}${"noise" in cond ? " + noise/hum" : ""}${"detune" in cond ? ` ${cond.detune}c` : ""}`;
    test(`matcher: ${label} - every chord tone heard, no extras`, () => {
      const r = run(notes, notes, cond);
      assert.ok(cleanRate(r, notes) >= 0.95, `clean in ${(cleanRate(r, notes) * 100).toFixed(0)}% of frames`);
    });
  }
}

test("matcher: single notes C2-C6 are heard with no overtone extras (all clean, every 3rd noisy)", () => {
  const failures: string[] = [];
  for (let midi = 36; midi <= 84; midi++) {
    const n = Note.fromMidiSharps(midi);
    for (const noise of midi % 3 === 0 ? [false, true] : [false]) {
      const r = run([n], [n], { noise, seconds: 1.1 });
      const rate = cleanRate(r, [n]);
      if (rate < 0.9) failures.push(`${n}${noise ? "+noise" : ""}:${(rate * 100).toFixed(0)}%`);
    }
  }
  assert.deepEqual(failures, []);
});

test("matcher: a wrong note is flagged as an extra pitch class", () => {
  const r = run(["C4", "E4", "G4", "F#4"], ["C4", "E4", "G4"]);
  const flagged = r.steady.filter((x) => x.extra.includes("F#")).length / r.steady.length;
  assert.ok(flagged >= 0.9, `F# flagged in ${(flagged * 100).toFixed(0)}% of frames`);
  assert.ok(r.steady.every((x) => x.extra.every((e) => e === "F#")), "only F# is extra");
});

test("matcher: a substituted note is red and the missing one is not green", () => {
  const r = run(["C4", "E4", "A4"], ["C4", "E4", "G4"]);
  const last = r.steady[r.steady.length - 1];
  assert.deepEqual(last.extra, ["A"]);
  assert.equal(last.heard.has("G4"), false);
  assert.equal(last.complete, false);
});

test("matcher: right class in another octave counts", () => {
  const r = run(["C3", "E5", "G3"], ["C4", "E4", "G4"]);
  assert.ok(cleanRate(r, ["C4", "E4", "G4"]) >= 0.95);
});

test("matcher: overtones of a held bass C3 are not extras", () => {
  const r = run(["C3"], ["C3"]);
  assert.ok(r.steady.every((x) => x.extra.length === 0));
});

test("matcher: hysteresis - a decaying held note does not flicker", () => {
  const r = run(["E4"], ["E4"], { seconds: 2.5 });
  const after = r.all.slice(r.all.findIndex((x) => x.heard.has("E4")));
  let flips = 0;
  for (let i = 1; i < after.length; i++) if (after[i].heard.has("E4") !== after[i - 1].heard.has("E4")) flips++;
  assert.ok(flips <= 1, `${flips} on/off flips`);
});

test("matcher: one strike is one onset; a re-strike is another", () => {
  const total = ROOM + Math.round(1.6 * SR);
  const sig = new Float32Array(total);
  addNote(sig, SR, 64, ROOM);
  addNote(sig, SR, 64, ROOM + Math.round(0.8 * SR), {}, 2);
  addWhiteNoise(sig, 2e-4, 5);
  const m = createMatcher();
  let onsets = 0;
  for (let s = 0; s + N <= total; s += HOP) {
    const r = m.push(computeChroma(sig.subarray(s, s + N), SR, { targetPitchClasses: [4] }).chroma, ["E4"]);
    onsets += r.onsets.filter((o) => o === "E").length;
  }
  assert.equal(onsets, 2);
});

test("matcher: a note still ringing when the target moves on is not red", () => {
  // C4 struck for target C4, then the target becomes D4 while C4 rings.
  const total = ROOM + Math.round(1.5 * SR);
  const sig = new Float32Array(total);
  addNote(sig, SR, 60, ROOM);
  addWhiteNoise(sig, 2e-4, 5);
  const m = createMatcher();
  let red = 0;
  for (let s = 0, f = 0; s + N <= total; s += HOP, f++) {
    const endMs = ((s + N - ROOM) / SR) * 1000;
    const target = endMs > 400 ? ["D4"] : ["C4"];
    const r = m.push(computeChroma(sig.subarray(s, s + N), SR).chroma, target);
    if (endMs > 400 && r.extra.length) red++;
  }
  assert.equal(red, 0);
});

// ---- beginner tuning (docs/mic/ACCURACY.md) ----------------------------------

test("attackPosition: a strike late in the frame is found there; a steady tone has none", () => {
  const frame = new Float32Array(N);
  addWhiteNoise(frame, 1e-4, 3);
  const late = Float32Array.from(frame);
  addNote(late, SR, 60, Math.round(0.8 * N));
  const pos = attackPosition(late);
  assert.ok(pos > 0.75 && pos < 0.9, `strike at ${pos}`);
  const steady = new Float32Array(SR);
  addNote(steady, SR, 60, 0);
  assert.equal(attackPosition(steady.subarray(SR / 2, SR / 2 + N)), 0);
  assert.equal(computeChroma(late, SR).attack, pos);
});

/** Push `frames` copies of a chroma vector (with frame info) and return the last result. */
function pushN(m: ReturnType<typeof createMatcher>, chroma: number[], target: string[], frames: number, info: FrameInfo = {}): MatchResult {
  let r!: MatchResult;
  for (let i = 0; i < frames; i++) r = m.push(chroma, target, info);
  return r;
}
const chromaOf = (vals: Record<number, number>) => Array.from({ length: 12 }, (_, i) => vals[i] ?? 0);

test("matcher: in a frame with a strike late in the window, no class may rise (the strike's smear)", () => {
  const m = createMatcher({ attackPos: 0.3, attackTargetOn: 2, confirmFrames: 1 });
  pushN(m, chromaOf({}), ["C4"], 20, { rms: 1e-3 });
  // Strike frame: C plus smeared C# and B, all new.
  const r1 = m.push(chromaOf({ 0: 1, 1: 0.8, 11: 0.7 }), ["C4"], { attack: 0.9, rms: 0.05 });
  assert.equal(r1.heard.size, 0);
  assert.deepEqual(r1.extra, []);
  assert.deepEqual(r1.onsets, []);
  // Next, clean frame: C alone. Green, and nothing red.
  const r2 = m.push(chromaOf({ 0: 1 }), ["C4"], { attack: 0, rms: 0.05 });
  assert.ok(r2.heard.has("C4"));
  assert.deepEqual(r2.extra, []);
  assert.deepEqual(r2.onsets, ["C"]);
});

test("matcher: attackTargetOn lets a strong target rise in a strike frame, never a non-target", () => {
  const m = createMatcher({ attackPos: 0.3, attackTargetOn: 0.6, confirmFrames: 1 });
  pushN(m, chromaOf({}), ["C4"], 20, { rms: 1e-3 });
  const r = m.push(chromaOf({ 0: 1, 1: 0.9 }), ["C4"], { attack: 0.9, rms: 0.05 });
  assert.ok(r.heard.has("C4"));
  assert.deepEqual(r.extra, []);
});

test("matcher: the room floor is shared, so a class silent during calibration cannot light on room-level noise", () => {
  const room = [chromaOf({ 0: 0.004, 3: 0.004, 6: 0.004, 9: 0.004, 11: 0.004 }), chromaOf({ 2: 0.004, 5: 0.004, 8: 0.004 })];
  const withFloor = createMatcher({ roomFloorRank: 4, confirmFrames: 1 });
  const without = createMatcher({ roomFloorRank: 0, confirmFrames: 1 });
  for (let i = 0; i < 20; i++) {
    withFloor.push(room[i % 2], ["C4"]);
    without.push(room[i % 2], ["C4"]);
  }
  // E (class 4) was silent during the listen; a room-level blip in E.
  const blip = chromaOf({ 4: 0.006 });
  let redWith = 0;
  let redWithout = 0;
  for (let i = 0; i < 3; i++) {
    redWith += withFloor.push(blip, ["C4"]).extra.length;
    redWithout += without.push(blip, ["C4"]).extra.length;
  }
  assert.equal(redWith, 0);
  assert.ok(redWithout > 0, "the per-class floor alone lets it through (what the shared floor fixes)");
});

test("matcher: a frame at room level cannot turn a key on (silenceRatio)", () => {
  const m = createMatcher({ silenceRatio: 2, confirmFrames: 1 });
  pushN(m, chromaOf({}), ["C4"], 20, { rms: 0.001 });
  const quiet = m.push(chromaOf({ 2: 0.01 }), ["C4"], { rms: 0.0015 });
  assert.deepEqual(quiet.extra, []);
  assert.deepEqual(quiet.onsets, []);
  const loud = pushN(m, chromaOf({ 0: 0.05 }), ["C4"], 2, { rms: 0.05 });
  assert.ok(loud.heard.has("C4"), "a real note above the room still lights");
});

test("matcher: a note already sounding fades out normally through room-level frames", () => {
  const m = createMatcher({ silenceRatio: 2, confirmFrames: 1 });
  pushN(m, chromaOf({}), ["C4"], 20, { rms: 0.001 });
  pushN(m, chromaOf({ 0: 0.05 }), ["C4"], 3, { rms: 0.05 });
  const fading = m.push(chromaOf({ 0: 0.04 }), ["C4"], { rms: 0.0015 });
  assert.ok(fading.heard.has("C4"));
});

test("matcher: a wrong note must hold confirmFrames before it shows red or counts as a strike", () => {
  const m = createMatcher({ confirmFrames: 2 });
  pushN(m, chromaOf({}), ["C4"], 20);
  pushN(m, chromaOf({ 0: 1 }), ["C4"], 4);
  // One-frame blip of F#: never red, never an onset.
  const blip = m.push(chromaOf({ 0: 1, 6: 0.9 }), ["C4"]);
  assert.deepEqual(blip.extra, []);
  assert.deepEqual(blip.onsets, []);
  const gone = pushN(m, chromaOf({ 0: 1 }), ["C4"], 4);
  assert.deepEqual(gone.extra, []);
  // A real wrong note: reported one frame later.
  const m2 = createMatcher({ confirmFrames: 2 });
  pushN(m2, chromaOf({}), ["C4"], 20);
  pushN(m2, chromaOf({ 0: 1 }), ["C4"], 4);
  const first = m2.push(chromaOf({ 0: 1, 6: 1 }), ["C4"]);
  assert.deepEqual(first.onsets, []);
  const second = m2.push(chromaOf({ 0: 1, 6: 1 }), ["C4"]);
  assert.deepEqual(second.onsets, ["F#"]);
  // Red once the smoothed level has been on for confirmFrames frames.
  const third = m2.push(chromaOf({ 0: 1, 6: 1 }), ["C4"]);
  assert.deepEqual(third.extra, ["F#"]);
});

test("matcher: a target note keeps green further down its fade (targetOffRatio)", () => {
  const sticky = createMatcher({ targetOffRatio: 0.35 });
  const plain = createMatcher({ targetOffRatio: 0.55 });
  for (const m of [sticky, plain]) {
    pushN(m, chromaOf({}), ["C4", "G4"], 20);
    pushN(m, chromaOf({ 0: 1, 7: 0.5 }), ["C4", "G4"], 4);
  }
  // G falls to 5% of C: below 0.12 x 0.55 = 6.6%, above 0.12 x 0.35 = 4.2%.
  assert.ok(pushN(sticky, chromaOf({ 0: 1, 7: 0.05 }), ["C4", "G4"], 4).heard.has("G4"));
  assert.ok(!pushN(plain, chromaOf({ 0: 1, 7: 0.05 }), ["C4", "G4"], 4).heard.has("G4"));
});

test("computeChroma: subOctaveBelow discounts the odd partials of a low note heard an octave up", () => {
  // C2 with a very weak fundamental (as through a small mic): its 2nd
  // partial reads as C3, and its 3rd/5th partials (G3, E4) look like notes.
  const sig = new Float32Array(SR);
  addNote(sig, SR, 36, 0, { amp: 0.3 });
  const frame = sig.subarray(4800, 4800 + N);
  const off = computeChroma(frame, SR, { targetPitchClasses: [0], subOctaveBelow: 0 });
  const on = computeChroma(frame, SR, { targetPitchClasses: [0] }); // default: below C4
  const rel = (c: Float32Array, pc: number) => c[pc] / Math.max(...c);
  for (const pc of [4, 7]) assert.ok(rel(on.chroma, pc) <= rel(off.chroma, pc) + 1e-9, `class ${pc}`);
  assert.ok(rel(on.chroma, 4) < 0.4 && rel(on.chroma, 7) < 0.4, `E ${rel(on.chroma, 4).toFixed(2)} G ${rel(on.chroma, 7).toFixed(2)}`);
});

// ---- calibration and room changes (docs/mic/ACCURACY.md, "Edge cases") ----------

const C_MAJ = ["C4", "E4", "G4"];
const ROOMY = chromaOf({ 0: 2e-4, 3: 2e-4, 6: 3e-4, 9: 2e-4, 11: 2e-4 });

test("matcher: a chord struck while the room calibration is still listening still lights", () => {
  const m = createMatcher();
  pushN(m, ROOMY, C_MAJ, 3, { rms: 1e-3 });
  // Strike 150 ms after the mic opened; the chord then rings and fades.
  let lit = 0;
  for (let i = 0; i < 40; i++) {
    const g = Math.pow(0.97, i);
    const r = m.push(chromaOf({ 0: g, 4: 0.7 * g, 7: 0.7 * g }), C_MAJ, { rms: 0.1 * g, attack: i === 0 ? 0.8 : 0 });
    if (i >= 3 && C_MAJ.every((n) => r.heard.has(n))) lit++;
  }
  assert.ok(lit >= 25, `chord fully lit in ${lit}/37 frames`);
});

test("matcher: after a strike during calibration, the same chord struck again later lights", () => {
  const m = createMatcher();
  pushN(m, ROOMY, C_MAJ, 3, { rms: 1e-3 });
  for (let i = 0; i < 40; i++) m.push(chromaOf({ 0: 0.9 ** i, 4: 0.6 * 0.9 ** i, 7: 0.6 * 0.9 ** i }), C_MAJ, { rms: 0.1 * 0.9 ** i });
  pushN(m, ROOMY, C_MAJ, 10, { rms: 1e-3 });
  const r = pushN(m, chromaOf({ 0: 1, 4: 0.7, 7: 0.7 }), C_MAJ, 4, { rms: 0.1 });
  assert.deepEqual([...r.heard].sort(), ["C4", "E4", "G4"]);
});

/** A TV-like room: several weak pitched classes that wander frame to frame, steady overall level. */
function tvFrame(i: number): number[] {
  const v: Record<number, number> = {};
  for (let k = 0; k < 4; k++) v[(i * 5 + k * 3) % 12] = 0.004 * (1 + ((i * 7 + k) % 3) * 0.3);
  return chromaOf(v);
}

test("matcher: room noise that starts after calibration shows no red and reports no wrong-note strike", () => {
  const m = createMatcher();
  pushN(m, ROOMY, C_MAJ, 20, { rms: 1e-3 });
  let red = 0;
  let wrongOnsets = 0;
  for (let i = 0; i < 80; i++) {
    const r = m.push(tvFrame(i), C_MAJ, { rms: 0.012 });
    red += r.extra.length;
    wrongOnsets += r.onsets.filter((n) => !["C", "E", "G"].includes(n)).length;
  }
  assert.equal(red, 0, "red keys from the TV");
  assert.equal(wrongOnsets, 0, "wrong-note strikes reported from the TV");
});

test("matcher: room noise that starts after calibration reports no target-note strike", { todo: "known limit: gating target onsets too (strikeGateTargets 1) cost VCSL 6.8 points of lesson first-strike acceptance (docs/mic/ACCURACY.md, Room changes)" }, () => {
  const m = createMatcher();
  pushN(m, ROOMY, C_MAJ, 20, { rms: 1e-3 });
  let onsets = 0;
  for (let i = 0; i < 80; i++) onsets += m.push(tvFrame(i), C_MAJ, { rms: 0.012 }).onsets.length;
  assert.equal(onsets, 0, "strikes reported from the TV");
});

test("matcher: with strikeGateTargets 1, room noise reports no strike at all", () => {
  const m = createMatcher({ strikeGateTargets: 1 });
  pushN(m, ROOMY, C_MAJ, 20, { rms: 1e-3 });
  let onsets = 0;
  for (let i = 0; i < 80; i++) onsets += m.push(tvFrame(i), C_MAJ, { rms: 0.012 }).onsets.length;
  assert.equal(onsets, 0, "strikes reported from the TV");
});

test("matcher: with the TV on, a real wrong note struck later is still red and reported", () => {
  const m = createMatcher();
  pushN(m, ROOMY, C_MAJ, 20, { rms: 1e-3 });
  for (let i = 0; i < 60; i++) m.push(tvFrame(i), C_MAJ, { rms: 0.012 });
  let red = false;
  let onset = false;
  for (let i = 0; i < 8; i++) {
    const t = tvFrame(60 + i);
    t[0] = 1;
    t[4] = 0.7;
    t[6] = 0.8; // F# struck with the chord
    const r = m.push(t, C_MAJ, { rms: 0.12, attack: i === 0 ? 0.7 : 0 });
    if (r.extra.includes("F#")) red = true;
    if (r.onsets.includes("F#")) onset = true;
  }
  assert.ok(red && onset, `red ${red}, onset ${onset}`);
});

// ---- key level: a name the target has in two octaves (docs/mic/ACCURACY.md) ----

const det = (...midis: number[]) => midis.map((m, i) => ({ midi: m, pitchClass: m % 12, salience: 1 - i * 0.1 }));
const F_CHORD = ["F2", "A3", "C4", "F4"];

test("matcher (key level): a bass F2 alone does not light the right-hand F4 key", () => {
  const m = createMatcher();
  pushN(m, chromaOf({}), F_CHORD, 20, { rms: 1e-3 });
  // F, A and C sound; the only F detected is the bass F2 (F#4 was played for F4).
  const r = pushN(m, chromaOf({ 5: 1, 9: 0.6, 0: 0.6, 6: 0.7 }), F_CHORD, 6, { rms: 0.05, notes: det(41, 57, 60, 66) });
  assert.ok(r.heard.has("F2"), "the bass key is green");
  assert.ok(r.heard.has("A3") && r.heard.has("C4"));
  assert.equal(r.heard.has("F4"), false, "F4 was not played, so its key stays dark");
});

test("matcher (key level): F4 detected as well lights both F keys", () => {
  const m = createMatcher();
  pushN(m, chromaOf({}), F_CHORD, 20, { rms: 1e-3 });
  const r = pushN(m, chromaOf({ 5: 1, 9: 0.6, 0: 0.6 }), F_CHORD, 6, { rms: 0.05, notes: det(41, 57, 60, 65) });
  assert.deepEqual([...r.heard].sort(), ["A3", "C4", "F2", "F4"]);
});

test("matcher (key level): right hand alone does not light the bass key of the same name", () => {
  const m = createMatcher();
  const C = ["C3", "C4", "E4", "G4"];
  pushN(m, chromaOf({}), C, 20, { rms: 1e-3 });
  const r = pushN(m, chromaOf({ 0: 1, 4: 0.7, 7: 0.7 }), C, 6, { rms: 0.05, notes: det(60, 64, 67) });
  assert.deepEqual([...r.heard].sort(), ["C4", "E4", "G4"]);
});

test("matcher (key level): a low note heard an octave up still counts for the bass key, not the RH key two octaves up", () => {
  // F2's fundamental is weak through a small mic, so it can read as F3:
  // nearer the bass F2 (12) than... equidistant from F2 and F4 goes to the bass.
  const m = createMatcher();
  pushN(m, chromaOf({}), F_CHORD, 20, { rms: 1e-3 });
  const r = pushN(m, chromaOf({ 5: 1, 9: 0.6, 0: 0.6 }), F_CHORD, 6, { rms: 0.05, notes: det(53, 57, 60) });
  assert.ok(r.heard.has("F2"));
  assert.equal(r.heard.has("F4"), false);
});

test("matcher (key level): a name the target has only once still counts in any octave", () => {
  const m = createMatcher();
  pushN(m, chromaOf({}), ["C4", "E4", "G4"], 20, { rms: 1e-3 });
  const r = pushN(m, chromaOf({ 0: 1, 4: 0.7, 7: 0.7 }), ["C4", "E4", "G4"], 6, { rms: 0.05, notes: det(48, 76, 55) });
  assert.deepEqual([...r.heard].sort(), ["C4", "E4", "G4"]);
});

test("matcher (key level): without detected notes (chroma only) both keys of the name light, as before", () => {
  const m = createMatcher();
  pushN(m, chromaOf({}), F_CHORD, 20, { rms: 1e-3 });
  const r = pushN(m, chromaOf({ 5: 1, 9: 0.6, 0: 0.6 }), F_CHORD, 6, { rms: 0.05 });
  assert.ok(r.heard.has("F2") && r.heard.has("F4"));
});

// ---- real piano samples (skipped when not vendored / no ffmpeg) -------------

const real = loadSampleRenderer(SR);
const skipReal = real ? false : "needs `npm run fetch:samples` and ffmpeg on PATH";

test("real samples: C, G, Am and C7 - chord tones heard in most frames, no false red", { skip: skipReal }, () => {
  for (const [name, notes] of Object.entries(CHORDS)) {
    const r = run(notes, notes, { render: real! });
    let hits = 0;
    for (const x of r.steady) hits += notes.filter((n) => x.heard.has(n)).length;
    const rate = hits / (r.steady.length * notes.length);
    // Measured: the real G4 sample has a weak fundamental; C major/C7 sit near 85-90%.
    assert.ok(rate >= 0.8, `${name}: ${(rate * 100).toFixed(0)}% of chord tones heard`);
    assert.ok(r.steady.every((x) => x.extra.length === 0), `${name}: false red`);
  }
});

test("real samples: a wrong F#4 in C major is caught", { skip: skipReal }, () => {
  const r = run(["C4", "E4", "G4", "F#4"], ["C4", "E4", "G4"], { render: real! });
  assert.ok(r.steady.filter((x) => x.extra.includes("F#")).length / r.steady.length >= 0.9);
});

const greenShare = (r: Run, n: string) => r.steady.filter((x) => x.heard.has(n)).length / r.steady.length;

test("real samples (key level): right hand alone - the bass key of the same name stays dark", { skip: skipReal }, () => {
  const C = ["C3", "C4", "E4", "G4"];
  const r = run(["C4", "E4", "G4"], C, { render: real! });
  assert.ok(greenShare(r, "C3") <= 0.1, `C3 green in ${(greenShare(r, "C3") * 100).toFixed(0)}% of frames`);
  for (const n of ["C4", "E4", "G4"]) assert.ok(greenShare(r, n) >= 0.8, `${n} green in ${(greenShare(r, n) * 100).toFixed(0)}%`);
});

// Known limit (todo, not a pass): the bass's own partial IS the right-hand key
// (G2's 2nd partial is G3, F2's 4th is F4). With octaveEnvelope 0 it is not
// cancelled on a target key, so it reads as a played note. A stronger
// cancellation (0.5) cut this but cost more than 1 point of correct greens on
// the tuning piano (docs/mic/ACCURACY.md, "Key level").
const knownLimit = real ? "known limit: the bass's own partial lands on this key (docs/mic/ACCURACY.md, Key level)" : false;

test("real samples (key level): G#3 played for G3 over a bass G2 - the G3 key should stay dark", { skip: skipReal, todo: knownLimit }, () => {
  const r = run(["G2", "G#3", "B3", "D4"], ["G2", "G3", "B3", "D4"], { render: real! });
  assert.ok(greenShare(r, "G3") <= 0.2, `G3 green in ${(greenShare(r, "G3") * 100).toFixed(0)}% of frames`);
});

test("real samples (key level): F#4 played for F4 over a bass F2 - the F4 key should stay dark", { skip: skipReal, todo: knownLimit }, () => {
  const r = run(["F2", "A3", "C4", "F#4"], F_CHORD, { render: real! });
  assert.ok(greenShare(r, "F4") <= 0.2, `F4 green in ${(greenShare(r, "F4") * 100).toFixed(0)}% of frames`);
});

test("real samples (key level): C chord with its bass - the RH C4 is kept as its own note (octaveEnvelope)", { skip: skipReal }, () => {
  const C = ["C3", "C4", "E4", "G4"];
  const kept = run(C, C, { render: real! });
  // Cancelling the bass's 2nd partial in full (as for any other partial) eats the played C4.
  const eaten = (() => {
    const total = ROOM + Math.round(1.6 * SR);
    const sig = new Float32Array(total);
    for (const n of C) real!(sig, Note.midi(n)!, ROOM, 0);
    addWhiteNoise(sig, 2e-4, 99);
    const m = createMatcher();
    const steady: MatchResult[] = [];
    for (let s = 0; s + N <= total; s += HOP) {
      const fr = computeChroma(sig.subarray(s, s + N), SR, { targetPitchClasses: C.map(pitchClassIndex), targetMidis: C.map((n) => Note.midi(n)!), octaveEnvelope: 2 });
      const r = m.push(fr.chroma, C, fr);
      const endMs = ((s + N - ROOM) / SR) * 1000;
      if (endMs >= 150 && endMs <= 1000) steady.push(r);
    }
    return { steady, all: steady };
  })();
  assert.ok(greenShare(kept, "C4") >= 0.8, `C4 green in ${(greenShare(kept, "C4") * 100).toFixed(0)}% of frames`);
  assert.ok(greenShare(eaten, "C4") <= 0.2, `full cancel: C4 green in ${(greenShare(eaten, "C4") * 100).toFixed(0)}%`);
  assert.ok(greenShare(kept, "C3") >= 0.8);
});

test("real samples (key level): the whole F chord with its bass - both F keys green", { skip: skipReal }, () => {
  const r = run(F_CHORD, F_CHORD, { render: real! });
  // (C4 here sits at about 76% before and after the key-level change: the
  // real C4 sample under F2's 6th partial; not what this test is about.)
  for (const n of ["F2", "F4"]) {
    const k = r.steady.filter((x) => x.heard.has(n)).length / r.steady.length;
    assert.ok(k >= 0.8, `${n} green in ${(k * 100).toFixed(0)}% of frames`);
  }
});

test("real samples: single notes C3-C6 heard, overtones not red", { skip: skipReal }, () => {
  const bad: string[] = [];
  for (let midi = 48; midi <= 84; midi++) {
    const n = Note.fromMidiSharps(midi);
    const r = run([n], [n], { render: real!, seconds: 1.1 });
    if (cleanRate(r, [n]) < 0.8) bad.push(n);
  }
  assert.ok(bad.length <= 2, `failing: ${bad.join(" ")}`);
});

// ---- key mapping ------------------------------------------------------------

test("keyForPitchClass picks the key of that class nearest the middle of the visible range", () => {
  // Hands view: C2-E3 + F3-B4 -> middle is around G3.
  const hands = [{ start: "C2", end: "E3" }, { start: "F3", end: "B4" }];
  assert.equal(keyForPitchClass(pitchClassIndex("F#"), hands), "F#3");
  assert.equal(keyForPitchClass(pitchClassIndex("C"), hands), "C3"); // 5.5 semitones from the middle vs C4's 6.5
  // 61-key full view C2-C7: middle is F#4.
  assert.equal(keyForPitchClass(pitchClassIndex("A#"), [{ start: "C2", end: "C7" }]), "A#4");
});

test("toPlayedNotes: heard targets keep their exact name, extras map to one non-target key", () => {
  const played = toPlayedNotes({ heard: new Set(["C3", "E4"]), extra: ["F#"] }, [{ start: "C2", end: "E3" }, { start: "F3", end: "B4" }]);
  assert.deepEqual([...played].sort(), ["C3", "E4", "F#3"]);
});

// ---- hook (mocked browser audio) ---------------------------------------------

import { act, renderHook } from "../play/test-utils.ts";
import { useMicInput, FFT_SIZE, HOP_MS } from "./useMicInput.ts";

interface FakeEnv {
  stops: number;
  frameIndex: number;
  signal: Float32Array;
  restore: () => void;
}

/** A C major chord after 1.2 s of quiet room, served one analyser frame per tick. */
function installFakeAudio(getUserMedia: () => Promise<unknown>): FakeEnv {
  const env: FakeEnv = { stops: 0, frameIndex: 0, signal: new Float32Array(0), restore: () => {} };
  const total = ROOM + 2 * SR;
  const sig = new Float32Array(total);
  for (const n of [60, 64, 67]) addNote(sig, SR, n, ROOM);
  addWhiteNoise(sig, 2e-4, 11);
  env.signal = sig;
  const node = () => ({ connect() {}, disconnect() {} });
  class FakeAudioContext {
    sampleRate = SR;
    state = "running";
    destination = {};
    createGain() { return { ...node(), gain: { value: 1 } }; }
    createConvolver() { return { ...node(), buffer: null }; }
    createBuffer(_c: number, len: number) { return { getChannelData: () => new Float32Array(len) }; }
    createBufferSource() { return { ...node(), buffer: null, start() {} }; }
    createMediaStreamSource() { return node(); }
    createAnalyser() {
      return {
        ...node(),
        fftSize: 2048,
        smoothingTimeConstant: 0.8,
        getFloatTimeDomainData(buf: Float32Array) {
          const start = Math.min(env.frameIndex * HOP, sig.length - FFT_SIZE);
          buf.set(sig.subarray(start, start + FFT_SIZE));
          env.frameIndex++;
        },
      };
    }
    resume() { return Promise.resolve(); }
  }
  const g = globalThis as Record<string, unknown>;
  const savedCtx = g.AudioContext;
  g.AudioContext = FakeAudioContext;
  Object.defineProperty(globalThis.navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
  env.restore = () => {
    g.AudioContext = savedCtx;
    Object.defineProperty(globalThis.navigator, "mediaDevices", { configurable: true, value: undefined });
  };
  return env;
}

function fakeStream(env: { stops: number }) {
  const track = { stop: () => void env.stops++ };
  return { getTracks: () => [track] };
}

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

test("useMicInput: unsupported without mediaDevices, and connect stays harmless", () => {
  Object.defineProperty(globalThis.navigator, "mediaDevices", { configurable: true, value: undefined });
  const h = renderHook(() => useMicInput(["C4"], [{ start: "C2", end: "C6" }]), undefined);
  assert.equal(h.result.status, "unsupported");
  act(() => h.result.connect());
  assert.equal(h.result.status, "unsupported");
  h.unmount();
});

test("useMicInput: lazy, calibrates, lights the heard chord, releases the stream on disconnect", async () => {
  mock.timers.enable({ apis: ["setInterval"] });
  let asked = 0;
  const env = installFakeAudio(() => {
    asked++;
    return Promise.resolve(fakeStream(env));
  });
  try {
    const target = ["C4", "E4", "G4"];
    const h = renderHook(() => useMicInput(target, [{ start: "F3", end: "B4" }]), undefined);
    assert.equal(h.result.status, "idle");
    assert.equal(asked, 0, "no getUserMedia before the user opts in");
    act(() => h.result.connect());
    assert.equal(h.result.status, "requesting");
    await flush();
    assert.equal(h.result.status, "ready");
    act(() => mock.timers.tick(HOP_MS));
    assert.equal(h.result.calibrating, true);
    // Run to ~0.9 s after the chord's onset.
    const frames = Math.round((ROOM + 0.9 * SR) / HOP);
    for (let i = 1; i < frames; i++) act(() => mock.timers.tick(HOP_MS));
    assert.equal(h.result.calibrating, false);
    assert.deepEqual([...h.result.heldNotes].sort(), ["C4", "E4", "G4"]);
    act(() => h.result.disconnect());
    assert.equal(env.stops, 1, "track stopped");
    assert.equal(h.result.status, "idle");
    assert.equal(h.result.heldNotes.size, 0);
    h.unmount();
  } finally {
    env.restore();
    mock.timers.reset();
  }
});

test("useMicInput: a blocked permission reads as denied, never throws", async () => {
  const env = installFakeAudio(() => Promise.reject(new Error("NotAllowedError")));
  try {
    const h = renderHook(() => useMicInput(["C4"], [{ start: "C2", end: "C6" }]), undefined);
    act(() => h.result.connect());
    await flush();
    assert.equal(h.result.status, "denied");
    h.unmount();
  } finally {
    env.restore();
  }
});

test("useMicInput: turned off while the prompt is up -> the late stream is stopped at once", async () => {
  let resolve: (s: unknown) => void = () => {};
  const env = installFakeAudio(() => new Promise((r) => (resolve = r)));
  try {
    const h = renderHook(() => useMicInput(["C4"], [{ start: "C2", end: "C6" }]), undefined);
    act(() => h.result.connect());
    act(() => h.result.disconnect());
    resolve(fakeStream(env));
    await flush();
    assert.equal(env.stops, 1);
    assert.equal(h.result.status, "idle");
    h.unmount();
  } finally {
    env.restore();
  }
});

test("useMicInput: unmount releases the stream", async () => {
  mock.timers.enable({ apis: ["setInterval"] });
  const env = installFakeAudio(() => Promise.resolve(fakeStream(env)));
  try {
    const h = renderHook(() => useMicInput(["C4"], [{ start: "C2", end: "C6" }]), undefined);
    act(() => h.result.connect());
    await flush();
    assert.equal(h.result.status, "ready");
    h.unmount();
    assert.equal(env.stops, 1);
  } finally {
    env.restore();
    mock.timers.reset();
  }
});
