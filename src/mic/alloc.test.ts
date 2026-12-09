// Allocation cost of one mic frame. The listening loop runs every HOP_MS (20 a
// second), so anything it allocates per frame is garbage for the collector 20
// times a second for as long as the mic is on. This counts the typed arrays
// (the large buffers) built while one frame is analysed and matched, by
// swapping the typed-array constructors for counting subclasses.

import assert from "node:assert/strict";
import test from "node:test";
import { Note } from "tonal";
import { computeChroma } from "./chroma.ts";
import { createMatcher } from "./match.ts";
import { addNote } from "./synth.ts";

const SR = 48000;
const N = 8192;

const NAMES = ["Float32Array", "Float64Array", "Int8Array", "Int16Array", "Int32Array", "Uint8Array", "Uint16Array", "Uint32Array"] as const;

/** Run fn and report how many typed arrays it created and their total bytes. */
function countTypedArrays(fn: () => void): { count: number; bytes: number } {
  const g = globalThis as unknown as Record<string, new (...a: unknown[]) => { byteLength: number }>;
  const originals = NAMES.map((name) => g[name]);
  const tally = { count: 0, bytes: 0 };
  NAMES.forEach((name, i) => {
    const Base = originals[i] as new (...a: unknown[]) => { byteLength: number };
    g[name] = class extends Base {
      constructor(...args: unknown[]) {
        super(...args);
        tally.count++;
        tally.bytes += this.byteLength;
      }
    };
  });
  try {
    fn();
  } finally {
    NAMES.forEach((name, i) => {
      g[name] = originals[i];
    });
  }
  return tally;
}

function frameOf(notes: string[], from: number): Float32Array {
  const sig = new Float32Array(SR);
  for (const n of notes) addNote(sig, SR, Note.midi(n)!, 0);
  return sig.subarray(from, from + N);
}

const TARGET = ["C3", "E4", "G4"];

test("one mic frame: computeChroma and the matcher allocate no large buffers once warm", () => {
  const frame = frameOf(TARGET, 4800);
  const matcher = createMatcher();
  const step = () => {
    const f = computeChroma(frame, SR, { targetPitchClasses: [0, 4, 7], targetMidis: [48, 64, 67] });
    matcher.push(f.chroma, TARGET, f);
  };
  // Warm up past the calibration listen so the matcher is in its judging path.
  for (let i = 0; i < 30; i++) step();
  const frames = 20;
  const cost = countTypedArrays(() => {
    for (let i = 0; i < frames; i++) step();
  });
  console.log(`typed arrays per frame: ${cost.count / frames}, bytes per frame: ${cost.bytes / frames}`);
  assert.ok(cost.bytes / frames < 1024, `${cost.bytes / frames} bytes of typed arrays per frame`);
});

test("computeChroma gives the same answer when its scratch buffers are reused across different frames", () => {
  const a = frameOf(["C3", "E4", "G4"], 4800);
  const b = frameOf(["F2", "A3", "C4"], 9600);
  const opts = { targetPitchClasses: [0, 4, 7] };
  const firstA = computeChroma(a, SR, opts);
  const firstB = computeChroma(b, SR, opts);
  for (let i = 0; i < 3; i++) {
    const nextA = computeChroma(a, SR, opts);
    const nextB = computeChroma(b, SR, opts);
    assert.deepEqual([...nextA.chroma], [...firstA.chroma]);
    assert.deepEqual([...nextB.chroma], [...firstB.chroma]);
    assert.deepEqual(nextA.notes, firstA.notes);
    assert.deepEqual(nextB.notes, firstB.notes);
    assert.equal(nextA.rms, firstA.rms);
    assert.equal(nextB.attack, firstB.attack);
  }
});
