// Test-only signal generator for the mic DSP: piano-like tones (a fundamental
// plus decaying, slightly inharmonic partials), white noise and mains hum. Used
// by src/mic/mic.test.ts and scripts/mic-eval.ts; never imported by the app.

export interface ToneOptions {
  /** Whole-tone detune, cents (e.g. +30 for a sharp piano). */
  detuneCents?: number;
  /** Inharmonicity coefficient B for f_h = h f0 sqrt(1 + B h^2). Default by register. */
  inharmonicity?: number;
  /** Peak amplitude of the fundamental-equivalent. Default 0.2. */
  amp?: number;
  /** Highest partial frequency generated. Default 8000 Hz. */
  maxHz?: number;
}

/** Simple deterministic PRNG (mulberry32) so tests are reproducible. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Default B by register: ~1e-4 in the bass rising to ~1e-3 by C6. */
function defaultB(midi: number): number {
  return 1e-4 * Math.pow(10, Math.max(0, Math.min(1, (midi - 36) / 48)));
}

/**
 * Add a struck piano-like note into `out` starting at sample `start`. Partials
 * fall off ~1/h, decay faster the higher they are, and bass notes get a weak
 * fundamental (as real piano bass does through a small mic).
 */
export function addNote(
  out: Float32Array,
  sampleRate: number,
  midi: number,
  start: number,
  opts: ToneOptions = {},
  seed = midi,
): void {
  const f0 = hz(midi) * Math.pow(2, (opts.detuneCents ?? 0) / 1200);
  const B = opts.inharmonicity ?? defaultB(midi);
  const amp = opts.amp ?? 0.2;
  const maxHz = Math.min(opts.maxHz ?? 8000, sampleRate / 2 - 200);
  const r = rng(seed * 7919 + 13);
  const bassWeak = midi < 48 ? 0.35 + 0.65 * ((midi - 36) / 12) : 1;
  for (let h = 1; ; h++) {
    const f = h * f0 * Math.sqrt(1 + B * h * h);
    if (f > maxHz) break;
    let a = amp / Math.pow(h, 1.1);
    if (h === 1) a *= bassWeak;
    a *= 0.7 + 0.6 * r(); // uneven partial strengths
    const decay = 1.2 + 0.35 * h; // per second
    const phase = r() * 2 * Math.PI;
    const w = (2 * Math.PI * f) / sampleRate;
    for (let i = start; i < out.length; i++) {
      const t = (i - start) / sampleRate;
      // 5 ms attack so the onset is not a click.
      const env = Math.min(1, t / 0.005) * Math.exp(-decay * t);
      out[i] += a * env * Math.sin(w * (i - start) + phase);
    }
  }
}

export function addWhiteNoise(out: Float32Array, amp: number, seed = 1): void {
  const r = rng(seed);
  for (let i = 0; i < out.length; i++) out[i] += amp * (r() * 2 - 1);
}

/** Mains hum: 60 Hz plus its 2nd and 3rd harmonics. */
export function addHum(out: Float32Array, sampleRate: number, amp: number, mainsHz = 60): void {
  for (let i = 0; i < out.length; i++) {
    const t = i / sampleRate;
    out[i] +=
      amp *
      (Math.sin(2 * Math.PI * mainsHz * t) +
        0.5 * Math.sin(2 * Math.PI * 2 * mainsHz * t) +
        0.25 * Math.sin(2 * Math.PI * 3 * mainsHz * t));
  }
}

/** Frames of `size` samples every `hop` samples, starting at `from`. */
export function* frames(signal: Float32Array, size: number, hop: number, from = 0): Generator<Float32Array> {
  for (let s = from; s + size <= signal.length; s += hop) yield signal.subarray(s, s + size);
}
