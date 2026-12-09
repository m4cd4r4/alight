// A streaming "room + microphone" simulator for the beginner mic evaluation.
// Every stage is causal, so the evaluation can add a strike in the future
// after reading the DSP's reaction so far (the lessons runner is closed-loop:
// the next note is played only after the app accepts the current one).
//
// Signal path, per sample:
//   piano (sum of struck notes, each with its own gain and damper release)
//     -> distance: direct gain (inverse distance, 0.3 m = 1) + a short
//        synthetic room reverb (Schroeder: 4 feedback combs + 2 allpasses,
//        RT60 about 0.4 s) whose level does not depend on distance
//     -> + room noise (quiet: faint pink noise; TV/kitchen: pink noise plus a
//        synthetic speech-like babble of three gliding harmonic voices)
//     -> + mains hum (50 or 60 Hz with 2nd and 3rd harmonics), when set
//     -> phone-like mic: 2nd-order high-pass at 100 Hz and a light compressor
//        (threshold -26 dBFS, 3:1, 5 ms attack, 120 ms release)
//
// This is a model of a room, not a recording of one: see docs/mic/ACCURACY.md.

import { rng } from "../../../src/mic/synth.ts";

export interface Condition {
  id: string;
  label: string;
  noise: "quiet" | "tv";
  distance: "near" | "far";
  /** 0 = none; "either" picks 50 or 60 per trial. */
  hum: 0 | 50 | 60 | "either";
  /** Whole-piano detune range in cents (a per-trial value is drawn from it). */
  detune: [number, number];
  phone: boolean;
}

export const CONDITIONS: Record<string, Condition> = {
  quiet: { id: "quiet", label: "Quiet room, 0.3 m", noise: "quiet", distance: "near", hum: 0, detune: [0, 0], phone: true },
  tv: { id: "tv", label: "TV/kitchen noise, 0.3 m", noise: "tv", distance: "near", hum: 0, detune: [0, 0], phone: true },
  far: { id: "far", label: "Quiet room, 2 m away", noise: "quiet", distance: "far", hum: 0, detune: [0, 0], phone: true },
  hum: { id: "hum", label: "Mains hum 50/60 Hz, 0.3 m", noise: "quiet", distance: "near", hum: "either", detune: [0, 0], phone: true },
  detune: { id: "detune", label: "Piano out of tune (-40..+40 cents)", noise: "quiet", distance: "near", hum: 0, detune: [-40, 40], phone: true },
  // Hard: everything at once.
  worst: { id: "worst", label: "TV noise + 2 m + hum + out of tune", noise: "tv", distance: "far", hum: "either", detune: [-40, 40], phone: true },
  // Raw: no room, no mic chain (the Bach recording is already a recording).
  raw: { id: "raw", label: "As recorded, no added room", noise: "quiet", distance: "near", hum: 0, detune: [0, 0], phone: false },
};

export const BEGINNER_CONDITIONS = ["quiet", "tv", "far", "hum", "detune"];

const DIRECT = { near: 1, far: 0.3 / 2 };
const REVERB_SEND = 0.12;

interface ActiveNote {
  pcm: Float32Array;
  start: number;
  gain: number;
  /** Sample index the damper starts, or -1 (ringing). */
  release: number;
}

class Biquad {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  private b0: number;
  private b1: number;
  private b2: number;
  private a1: number;
  private a2: number;
  constructor(b0: number, b1: number, b2: number, a1: number, a2: number) {
    this.b0 = b0;
    this.b1 = b1;
    this.b2 = b2;
    this.a1 = a1;
    this.a2 = a2;
  }
  static highpass(fc: number, sr: number, q = Math.SQRT1_2): Biquad {
    const w = (2 * Math.PI * fc) / sr;
    const alpha = Math.sin(w) / (2 * q);
    const c = Math.cos(w);
    const a0 = 1 + alpha;
    return new Biquad((1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - alpha) / a0);
  }
  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

class Reverb {
  private combs: { buf: Float32Array; i: number; g: number }[];
  private aps: { buf: Float32Array; i: number; g: number }[];
  constructor(sr: number, rt60 = 0.4) {
    this.combs = [29.7, 37.1, 41.1, 43.7].map((ms) => {
      const d = Math.round((ms / 1000) * sr);
      return { buf: new Float32Array(d), i: 0, g: Math.pow(10, (-3 * (d / sr)) / rt60) };
    });
    this.aps = [5.0, 1.7].map((ms) => ({ buf: new Float32Array(Math.round((ms / 1000) * sr)), i: 0, g: 0.7 }));
  }
  run(x: number): number {
    let y = 0;
    for (const c of this.combs) {
      const out = c.buf[c.i];
      c.buf[c.i] = x + c.g * out;
      c.i = (c.i + 1) % c.buf.length;
      y += out;
    }
    y *= 0.25;
    for (const a of this.aps) {
      const d = a.buf[a.i];
      const v = y + a.g * d;
      a.buf[a.i] = v;
      a.i = (a.i + 1) % a.buf.length;
      y = d - a.g * v;
    }
    return y;
  }
}

class Compressor {
  private env = 0;
  private aA: number;
  private aR: number;
  private threshold: number;
  private ratio: number;
  private makeup: number;
  constructor(sr: number, threshold = 0.05, ratio = 3, makeup = 1.3) {
    this.threshold = threshold;
    this.ratio = ratio;
    this.makeup = makeup;
    this.aA = Math.exp(-1 / (0.005 * sr));
    this.aR = Math.exp(-1 / (0.12 * sr));
  }
  run(x: number): number {
    const a = Math.abs(x);
    this.env = a > this.env ? this.aA * this.env + (1 - this.aA) * a : this.aR * this.env + (1 - this.aR) * a;
    let g = 1;
    if (this.env > this.threshold) g = Math.pow(this.env / this.threshold, 1 / this.ratio - 1);
    return x * g * this.makeup;
  }
}

/** Pink-ish noise (Paul Kellet's economy filter) scaled to about `rms`. */
class Pink {
  private b0 = 0;
  private b1 = 0;
  private b2 = 0;
  private r: () => number;
  private rms: number;
  constructor(r: () => number, rms: number) {
    this.r = r;
    this.rms = rms;
  }
  run(): number {
    const w = this.r() * 2 - 1;
    this.b0 = 0.99765 * this.b0 + w * 0.099046;
    this.b1 = 0.963 * this.b1 + w * 0.2965164;
    this.b2 = 0.57 * this.b2 + w * 1.0526913;
    // The filter output RMS for uniform white input is about 0.33.
    return ((this.b0 + this.b1 + this.b2 + w * 0.1848) / 0.33) * this.rms * 0.577;
  }
}

/**
 * Speech-like babble: three voices, each a harmonic series on a slowly gliding
 * f0 (90-260 Hz) with a syllable-rate (3-6 Hz) on/off envelope. Real TV sound
 * is pitched like this, which is what can fool a pitch detector.
 */
class Babble {
  private voices: { f0: number; target: number; phase: number[]; sylHz: number; sylPh: number }[];
  private sr: number;
  private r: () => number;
  private rms: number;
  constructor(sr: number, r: () => number, rms: number) {
    this.sr = sr;
    this.r = r;
    this.rms = rms;
    this.voices = [0, 1, 2].map(() => ({
      f0: 90 + 170 * r(),
      target: 90 + 170 * r(),
      phase: Array.from({ length: 12 }, () => 2 * Math.PI * r()),
      sylHz: 3 + 3 * r(),
      sylPh: r(),
    }));
  }
  private t = 0;
  run(): number {
    this.t++;
    let y = 0;
    for (const v of this.voices) {
      v.f0 += (v.target - v.f0) * (2 / this.sr);
      if (Math.abs(v.target - v.f0) < 2 || this.r() < 1 / (this.sr * 0.4)) v.target = 90 + 170 * this.r();
      v.sylPh += v.sylHz / this.sr;
      const env = Math.max(0, Math.sin(2 * Math.PI * v.sylPh)) ** 2;
      if (env < 1e-4) continue;
      for (let h = 1; h <= 12; h++) {
        v.phase[h - 1] += (2 * Math.PI * h * v.f0) / this.sr;
        // Formant-ish emphasis around 500-1500 Hz.
        const f = h * v.f0;
        const formant = 0.4 + Math.exp(-(((f - 700) / 400) ** 2)) + 0.6 * Math.exp(-(((f - 1300) / 400) ** 2));
        y += (env * formant * Math.sin(v.phase[h - 1])) / h;
      }
    }
    return y * this.rms * 0.9;
  }
}

export interface RoomSim {
  readonly sampleRate: number;
  readonly length: number;
  /** Strike a note at sample `start`; `release` = damper start sample or -1. Returns a handle. */
  strike(pcm: Float32Array, start: number, gain: number, release: number): number;
  /** Damp a note (from its handle) at sample `at` (must not be in the processed past). */
  release(handle: number, at: number): void;
  /** Process up to sample `end` (exclusive). */
  advance(end: number): void;
  /** The processed microphone signal. */
  readonly out: Float32Array;
}

const DAMP_TAU_S = 0.08;

/**
 * @param noiseSteps optional room-noise level changes: [seconds, gain] pairs,
 *   piecewise constant from each time on (gain 1 = the condition's level).
 *   Used by the edge cases (scripts/mic/beginner/edge.ts: a TV switching on or
 *   off mid-trial). Omitted = constant level, identical to before.
 */
export function createRoom(cond: Condition, seconds: number, sampleRate: number, seed: number, humHz: number, noiseSteps?: readonly [number, number][]): RoomSim {
  const len = Math.round(seconds * sampleRate);
  const out = new Float32Array(len);
  const notes: ActiveNote[] = [];
  const r = rng(seed);
  const reverb = new Reverb(sampleRate);
  const hp = Biquad.highpass(100, sampleRate);
  const comp = new Compressor(sampleRate);
  const pink = new Pink(r, cond.noise === "tv" ? 0.004 : 3e-4);
  const babble = cond.noise === "tv" ? new Babble(sampleRate, r, 0.006) : null;
  const direct = DIRECT[cond.distance];
  const tau = DAMP_TAU_S * sampleRate;
  let done = 0;
  const humAmp = 0.005;

  const noteValue = (n: ActiveNote, i: number): number => {
    const j = i - n.start;
    if (j < 0 || j >= n.pcm.length) return 0;
    let v = n.pcm[j] * n.gain;
    if (n.release >= 0 && i >= n.release) v *= Math.exp(-(i - n.release) / tau);
    return v;
  };

  return {
    sampleRate,
    length: len,
    out,
    strike(pcm, start, gain, release) {
      if (start < done) throw new Error(`strike at ${start} is before processed ${done}`);
      notes.push({ pcm, start, gain, release });
      return notes.length - 1;
    },
    release(handle, at) {
      const n = notes[handle];
      if (at < done) at = done;
      if (n.release < 0 || at < n.release) n.release = at;
    },
    advance(end) {
      end = Math.min(end, len);
      for (let i = done; i < end; i++) {
        let piano = 0;
        for (const n of notes) piano += noteValue(n, i);
        let x = direct * piano + REVERB_SEND * reverb.run(piano);
        let ng = 1;
        if (noiseSteps) for (const [t, g] of noiseSteps) if (i >= t * sampleRate) ng = g;
        x += ng * pink.run() + (r() * 2 - 1) * 1e-4;
        if (babble) x += ng * babble.run();
        if (humHz) {
          const t = i / sampleRate;
          x +=
            humAmp *
            (Math.sin(2 * Math.PI * humHz * t) + 0.5 * Math.sin(4 * Math.PI * humHz * t) + 0.25 * Math.sin(6 * Math.PI * humHz * t));
        }
        if (cond.phone) x = comp.run(hp.run(x));
        out[i] = x;
      }
      done = Math.max(done, end);
      // Drop notes that have finished (keeps the per-sample loop short).
      for (const n of notes) {
        if (n.pcm.length && (n.start + n.pcm.length <= done || (n.release >= 0 && done - n.release > 12 * tau))) n.pcm = new Float32Array(0);
      }
    },
  };
}
