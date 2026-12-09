// Pitch-class ("chroma") analysis of one mono microphone frame, React-free and
// unit-tested under node --test (src/mic/mic.test.ts). Nothing here records or
// stores audio: a frame goes in, 12 numbers come out.
//
// Pipeline, per frame:
//   1. Hann window + our own radix-2 FFT (no dependency) -> amplitude spectrum.
//   2. Peak picking with parabolic interpolation, gated against a local
//      spectral floor (a moving mean that skips the peak's own main lobe), so
//      room noise and hum ripple do not become "partials". The floor is
//      subtracted from each kept peak (light spectral whitening).
//   3. Harmonic salience for every piano note from C2 to B6 (65-1976 Hz): sum
//      the strongest peak near each expected partial h*f0*sqrt(1+B*h^2) (a
//      small piano inharmonicity model), weighted 1/h^0.6. The search window is
//      +/- 50 cents around each partial, so a piano tuned up to ~50 cents off
//      A440 (or a stretched octave) still lands in the right note.
//   4. Iterative estimate-and-cancel (after Klapuri 2003): take the most salient
//      note, subtract its partials from the residual peaks (limited by a
//      smoothed partial envelope, so a partial a second note shares survives),
//      repeat. This is what keeps a C4's 3rd harmonic (G5) from reading as an
//      extra G: the G5 peak is consumed by C4 before any G candidate is scored.
//   5. Fold the detected notes into 12 pitch-class bins (max salience per bin).
//
// Output values are linear amplitude-like units (a full-scale sine of
// amplitude A scores about A), so the matcher can compare them to a measured
// room noise floor. `compressChroma` gives a log-compressed, max-normalised
// view for display or debugging.

export const PITCH_CLASSES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

/** Lowest / highest candidate note (MIDI): C2 = 65.4 Hz, B6 = 1975.5 Hz. */
export const MIDI_LO = 36;
export const MIDI_HI = 95;

export interface ChromaOptions {
  /** Highest frequency a partial is searched at. Default 5000 Hz. */
  maxPartialHz?: number;
  /** Partials summed per candidate. Default 10. */
  harmonics?: number;
  /** Piano inharmonicity coefficient used to place partials. Default 2e-4. */
  inharmonicity?: number;
  /** Half-width of each partial's search window, cents. Default 50. */
  toleranceCents?: number;
  /** Max notes the estimate-and-cancel loop extracts. Default 6. */
  maxNotes?: number;
  /** Stop when a note's salience falls below this fraction of the first. Default 0.08. */
  stopRatio?: number;
  /** A peak must exceed the local floor by this factor. Default 3.5. */
  peakFloorRatio?: number;
  /** Partial weight is 1/h^this. Default 0.6. */
  weightExponent?: number;
  /** Cancellation envelope = this x median of neighbouring partials. Default 2. */
  cancelEnvelope?: number;
  /**
   * Pitch classes (0 = C) the player is being asked for. When two candidates
   * compete for the same partials (a G4 with a weak fundamental vs the D6 its
   * strong 3rd partial looks like), a target class wins the tie-break. Only
   * the ORDER changes: the stored chroma value is the unboosted salience, and
   * the fundamental guard still applies, so this cannot invent a note.
   */
  targetPitchClasses?: readonly number[];
  /** Cancellation envelope for a partial that sits on another target note's fundamental. Default 1. */
  protectEnvelope?: number;
  /**
   * The exact target keys (MIDI). Only used with octaveEnvelope: a partial of
   * a detected note that lands on a target KEY of the same class (a bass C3's
   * 2nd partial on a right-hand C4) is cancelled with this envelope instead,
   * so the octave key the right hand plays can survive as its own detected
   * note (the matcher's registerMatch needs it). Default 0, not cancelled (chosen on the tuning piano, docs/mic/ACCURACY.md "Key level"). Without targetMidis nothing changes.
   */
  targetMidis?: readonly number[];
  octaveEnvelope?: number;
  /** A non-target note on a lower note's partial is discounted unless this many times louder. Default 2. */
  overtoneRatio?: number;
  /** Tie-break factor for target classes. Default 1.5. */
  targetBoost?: number;
  /**
   * A TARGET note on a non-octave partial of a lower detected note (a bass
   * C3's 5th partial is E5) that is not `targetOvertoneRatio` times louder
   * than it counts at this weight. Default 1 (targets never discounted).
   */
  targetOvertoneWeight?: number;
  /** Default: overtoneRatio. */
  targetOvertoneRatio?: number;
  /**
   * For a detected note below this MIDI number, also treat the octave below
   * it as a possible source of overtones for NON-target classes. A low C2
   * heard through a small mic often reads as C3 (its fundamental is weak), and
   * its odd partials (G3 = 3rd, E4 = 5th, A#4 = 7th) then look like separate
   * notes that C3 does not explain. Default 60 (below C4); 0 = off.
   */
  subOctaveBelow?: number;
  /**
   * Experimental (docs/mic/ACCURACY.md, "Missing fifth over the bass"; off by
   * default): a TARGET note whose fundamental sits on partial h (h in
   * seriesPartials, default [3]) of a lower detected note is tested against
   * that lower note's own partial pattern in this frame. For k = 1..seriesSpan
   * the amplitude at the lower note's partial h*k is compared with the
   * geometric mean of its partials h*k-1 and h*k+1 (the bass's local partial
   * level); the note keeps full weight only if the median ratio reaches
   * seriesRatio, else it counts at seriesWeight. 0 = off.
   */
  seriesRatio?: number;
  seriesWeight?: number;
  seriesPartials?: readonly number[];
  seriesSpan?: number;
  /** Fundamental guard from C3 up / below C3, fraction of the strongest low partial. Default 0.12 / 0.04. */
  fundamentalRatio?: number;
  bassFundamentalRatio?: number;
}

export interface DetectedNote {
  midi: number;
  pitchClass: number;
  salience: number;
}

export interface ChromaFrame {
  /** 12 bins, C..B, linear units. 0 = nothing detected in that class. */
  chroma: Float32Array;
  /** The notes the estimate-and-cancel loop found, strongest first. */
  notes: DetectedNote[];
  /** RMS of the (unwindowed) frame. */
  rms: number;
  /**
   * Where a strike starts inside this frame, as a fraction of the frame
   * (0 = no strike in the frame, 0.9 = a strike near the newest end). A key
   * struck inside the analysis window is a sudden step in the signal, and
   * the windowed spectrum smears it across neighbouring notes for a frame or
   * two; the matcher does not trust new notes from such frames.
   */
  attack: number;
  /**
   * Per class: the class of a lower detected note whose 3rd partial this
   * class's detected TARGET note sits on (a bass C3 and a G4), or -1. Used by
   * the matcher's experimental rideHoldFrames test (off by default).
   */
  rides: Int8Array;
}

/** A 1/16-frame block this many times louder than the mean before it marks a strike. */
const ATTACK_RATIO = 4;

/** See ChromaFrame.attack. */
export function attackPosition(frame: ArrayLike<number>): number {
  const blocks = 16;
  const len = Math.floor(frame.length / blocks);
  if (len < 1) return 0;
  const e = new Float64Array(blocks);
  for (let b = 0; b < blocks; b++) {
    let s = 0;
    for (let i = b * len; i < (b + 1) * len; i++) s += frame[i] * frame[i];
    e[b] = s / len;
  }
  let best = 0;
  let pos = 0;
  let sum = e[0] + e[1];
  for (let b = 2; b < blocks; b++) {
    const mean = sum / b;
    const ratio = e[b] / (mean + 1e-12);
    if (ratio >= ATTACK_RATIO && ratio > best) {
      best = ratio;
      pos = (b + 0.5) / blocks;
    }
    sum += e[b];
  }
  return pos;
}

// ---- FFT -------------------------------------------------------------------

interface FftPlan {
  n: number;
  rev: Uint32Array;
  cos: Float64Array;
  sin: Float64Array;
  window: Float64Array;
  /** Scratch for the live frame loop (see spectrumScratch); never handed out. */
  re: Float64Array;
  im: Float64Array;
  mag: Float64Array;
}

const plans = new Map<number, FftPlan>();

export function isPowerOfTwo(n: number): boolean {
  return n > 1 && (n & (n - 1)) === 0;
}

function planFor(n: number): FftPlan {
  const cached = plans.get(n);
  if (cached) return cached;
  if (!isPowerOfTwo(n)) throw new Error(`FFT size must be a power of two, got ${n}`);
  const bits = Math.log2(n);
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
    rev[i] = r;
  }
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n);
    sin[i] = -Math.sin((2 * Math.PI * i) / n);
  }
  const window = new Float64Array(n);
  for (let i = 0; i < n; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
  const plan = { n, rev, cos, sin, window, re: new Float64Array(n), im: new Float64Array(n), mag: new Float64Array(n / 2) };
  plans.set(n, plan);
  return plan;
}

/** In-place iterative radix-2 complex FFT (forward, unnormalised). */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  const { rev, cos, sin } = planFor(n);
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = n / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * step];
        const wi = sin[k * step];
        const a = start + k;
        const b = a + half;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
    }
  }
}

/**
 * Amplitude spectrum of a Hann-windowed frame, bins 0..n/2-1. Scaled so a sine
 * of amplitude A peaks at about A (Hann coherent gain is 1/2).
 */
export function amplitudeSpectrum(frame: ArrayLike<number>): Float64Array {
  const n = frame.length;
  return spectrumInto(frame, planFor(n), new Float64Array(n), new Float64Array(n), new Float64Array(n / 2));
}

/**
 * The same spectrum computed into the plan's own buffers, for the frame loop
 * that runs 20 times a second: no allocation per frame. The returned array is
 * overwritten by the next call, so callers must finish with it first.
 */
function spectrumScratch(frame: ArrayLike<number>): Float64Array {
  const plan = planFor(frame.length);
  return spectrumInto(frame, plan, plan.re, plan.im, plan.mag);
}

function spectrumInto(frame: ArrayLike<number>, plan: FftPlan, re: Float64Array, im: Float64Array, out: Float64Array): Float64Array {
  const n = frame.length;
  const { window } = plan;
  for (let i = 0; i < n; i++) re[i] = frame[i] * window[i];
  im.fill(0);
  fft(re, im);
  const scale = 4 / n;
  for (let k = 0; k < n / 2; k++) out[k] = Math.hypot(re[k], im[k]) * scale;
  return out;
}

// ---- peaks -----------------------------------------------------------------

interface Peak {
  freq: number;
  amp: number;
}

const FLOOR_HALF = 24; // bins either side for the local floor
const FLOOR_SKIP = 3; // bins either side excluded (the peak's own main lobe)

function pickPeaks(mag: Float64Array, binHz: number, loHz: number, hiHz: number, ratio: number): Peak[] {
  const n = mag.length;
  const lo = Math.max(2, Math.floor(loHz / binHz));
  const hi = Math.min(n - 2, Math.ceil(hiHz / binHz));
  let globalMax = 0;
  for (let k = lo; k <= hi; k++) if (mag[k] > globalMax) globalMax = mag[k];
  const absMin = globalMax * 1e-3;
  const peaks: Peak[] = [];
  const win: number[] = [];
  for (let k = lo; k <= hi; k++) {
    const m = mag[k];
    if (m <= absMin || m <= mag[k - 1] || m < mag[k + 1]) continue;
    // Local floor = MEDIAN of the surrounding bins (skipping this peak's own
    // main lobe). A mean is dragged up by a strong neighbouring partial and
    // would reject a quieter chord tone a few bins away (E4 next to G4).
    win.length = 0;
    for (let j = Math.max(0, k - FLOOR_HALF); j <= Math.min(n - 1, k + FLOOR_HALF); j++) {
      if (Math.abs(j - k) > FLOOR_SKIP) win.push(mag[j]);
    }
    win.sort((x, y) => x - y);
    const floor = win.length ? win[win.length >> 1] : 0;
    if (m < ratio * floor) continue;
    // Parabolic interpolation on log magnitude: sub-bin frequency + amplitude.
    const l = Math.log(mag[k - 1] + 1e-12);
    const c = Math.log(m + 1e-12);
    const r = Math.log(mag[k + 1] + 1e-12);
    const den = l - 2 * c + r;
    const delta = den !== 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (l - r)) / den)) : 0;
    const amp = Math.exp(c - 0.25 * (l - r) * delta);
    peaks.push({ freq: (k + delta) * binHz, amp: Math.max(0, amp - floor) });
  }
  return peaks;
}

/** Index of the first peak with freq >= f (peaks sorted by freq). */
function lowerBound(peaks: Peak[], f: number): number {
  let lo = 0;
  let hi = peaks.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (peaks[mid].freq < f) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// ---- salience ---------------------------------------------------------------

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Compute the 12-bin chroma for one frame. `frame` length must be a power of
 * two (8192 at 44.1/48 kHz is the intended size: ~5.4-5.9 Hz bins).
 */
export function computeChroma(frame: ArrayLike<number>, sampleRate: number, opts: ChromaOptions = {}): ChromaFrame {
  const maxPartialHz = Math.min(opts.maxPartialHz ?? 5000, sampleRate / 2 - 100);
  const harmonics = opts.harmonics ?? 10;
  const B = opts.inharmonicity ?? 2e-4;
  const tol = Math.pow(2, (opts.toleranceCents ?? 50) / 1200);
  const maxNotes = opts.maxNotes ?? 6;
  const stopRatio = opts.stopRatio ?? 0.08;
  const peakFloorRatio = opts.peakFloorRatio ?? 3.5;

  let sq = 0;
  for (let i = 0; i < frame.length; i++) sq += frame[i] * frame[i];
  const rms = Math.sqrt(sq / Math.max(1, frame.length));
  const chroma = new Float32Array(12);
  const notes: DetectedNote[] = [];
  const rides = new Int8Array(12).fill(-1);
  if (rms < 1e-7) return { chroma, notes, rms, attack: 0, rides };
  const attack = attackPosition(frame);

  const mag = spectrumScratch(frame);
  const binHz = sampleRate / frame.length;
  const peaks = pickPeaks(mag, binHz, midiToHz(MIDI_LO) / Math.pow(2, 1 / 12), maxPartialHz, peakFloorRatio);
  if (peaks.length === 0) return { chroma, notes, rms, attack, rides };
  const residual = peaks.map((p) => p.amp);

  const weights: number[] = [];
  const wExp = opts.weightExponent ?? 0.6;
  const envMult = opts.cancelEnvelope ?? 2;
  const boost = opts.targetBoost ?? 1.5;
  const protectMult = opts.protectEnvelope ?? 1;
  const octaveMult = opts.octaveEnvelope ?? 0;
  const targetKeys = new Set(opts.targetMidis ?? []);
  const overtoneRatio = opts.overtoneRatio ?? 2;
  const fRatio = opts.fundamentalRatio ?? 0.12;
  const bassRatio = opts.bassFundamentalRatio ?? 0.04;
  const isTarget = new Uint8Array(12);
  for (const pc of opts.targetPitchClasses ?? []) if (pc >= 0 && pc < 12) isTarget[pc] = 1;
  for (let h = 1; h <= harmonics; h++) weights.push(1 / Math.pow(h, wExp));
  // Salience sums the first `harmonics` partials, but a detected note cancels
  // up to CANCEL_PARTIALS: bass strings carry strong partials far above the
  // 10th, and left uncancelled they read as extra notes (C2's 5th/7th = E/A#).
  const CANCEL_PARTIALS = 40;

  const partialHz = (f0: number, h: number) => h * f0 * Math.sqrt(1 + B * h * h);
  const nearestPeak = (fh: number): number => {
    let best = -1;
    let bestAmp = 0;
    for (let i = lowerBound(peaks, fh / tol); i < peaks.length && peaks[i].freq <= fh * tol; i++) {
      if (residual[i] > bestAmp) {
        bestAmp = residual[i];
        best = i;
      }
    }
    return best;
  };

  // For one candidate, find the peak matched to each of the first partials
  // (-1 = none) and return the weighted salience.
  const matchPartials = (midi: number, out: Int32Array): number => {
    const f0 = midiToHz(midi);
    let s = 0;
    for (let h = 1; h <= harmonics; h++) {
      const fh = partialHz(f0, h);
      const best = fh > maxPartialHz ? -1 : nearestPeak(fh);
      out[h - 1] = best;
      if (best >= 0) s += weights[h - 1] * residual[best];
    }
    return s;
  };

  const matched = new Int32Array(harmonics);
  let first = 0;
  const taken = new Set<number>();
  for (let iter = 0; iter < maxNotes; iter++) {
    let bestMidi = -1;
    let bestS = 0;
    let bestRank = 0;
    for (let midi = MIDI_LO; midi <= MIDI_HI; midi++) {
      if (taken.has(midi)) continue;
      const s = matchPartials(midi, matched);
      // Subharmonic guard. Without its own fundamental a candidate's
      // "salience" is mostly other notes' partials (C3 collects C4 and G4; a
      // G2 "virtual root" collects all of G3-B3-D4). Every note must show a
      // fundamental: from C3 up at 12% of its strongest low partial, below C3
      // (where a real piano's fundamental really is weak) at 4%.
      const a1 = matched[0] >= 0 ? residual[matched[0]] : 0;
      let top = 0;
      for (let h = 0; h < Math.min(4, harmonics); h++) if (matched[h] >= 0) top = Math.max(top, residual[matched[h]]);
      if (a1 < (midi >= 48 ? fRatio : bassRatio) * top) continue;
      const rank = isTarget[midi % 12] ? s * boost : s;
      if (rank > bestRank) {
        bestRank = rank;
        bestS = s;
        bestMidi = midi;
      }
    }
    if (bestMidi < 0) break;
    if (iter === 0) first = bestS;
    else if (bestS < stopRatio * first) break;
    taken.add(bestMidi);
    notes.push({ midi: bestMidi, pitchClass: bestMidi % 12, salience: bestS });
    const pc = bestMidi % 12;

    // Cancel: subtract each partial of the chosen note, limited to a robust
    // envelope (median of the neighbouring partials' amplitudes), so a much
    // louder partial another note shares keeps that note's share.
    const f0 = midiToHz(bestMidi);
    const idx: number[] = [];
    for (let h = 1; h <= CANCEL_PARTIALS; h++) {
      const fh = partialHz(f0, h);
      if (fh > maxPartialHz) break;
      idx.push(nearestPeak(fh));
    }
    const amps = idx.map((i) => (i >= 0 ? residual[i] : 0));
    for (let h = 0; h < idx.length; h++) {
      const i = idx[h];
      if (i < 0) continue;
      const near: number[] = [];
      for (let j = Math.max(0, h - 2); j <= Math.min(idx.length - 1, h + 2); j++) if (idx[j] >= 0) near.push(amps[j]);
      near.sort((a, b) => a - b);
      // A partial sitting on the fundamental of a TARGET note of another class
      // (a bass C3's 3rd partial is exactly G4) is cancelled more gently, so
      // the chord tone it hides survives for its own turn.
      const pf = peaks[i].freq;
      const pfMidi = Math.round(12 * Math.log2(pf / 440) + 69);
      const guarded = h > 0 && pfMidi >= MIDI_LO && pfMidi <= MIDI_HI && pfMidi % 12 !== pc && isTarget[pfMidi % 12] === 1;
      const octaveKey = octaveMult !== envMult && h > 0 && pfMidi % 12 === pc && targetKeys.has(pfMidi);
      const env = near[Math.floor(near.length / 2)] * (guarded ? protectMult : octaveKey ? octaveMult : envMult);
      residual[i] = Math.max(0, residual[i] - Math.min(residual[i], env));
    }
  }

  // Overtone guard for NON-target classes: a detected note whose fundamental
  // sits on a non-octave partial (3rd, 5th, 6th, 7th...) of a lower detected
  // note, and is not much louder than it, is most likely what is left of that
  // note's partials (a bass D2 decays to leave A3 = its 3rd and C5 = its 7th).
  // It still counts, at a fifth of its weight, so only a clearly loud wrong
  // note on such a partial rings red. Target classes are never discounted.
  const tWeight = opts.targetOvertoneWeight ?? 1;
  const subOctaveBelow = opts.subOctaveBelow ?? 60;
  const tRatio = opts.targetOvertoneRatio ?? overtoneRatio;
  const seriesRatio = opts.seriesRatio ?? 0;
  const seriesWeight = opts.seriesWeight ?? 0.2;
  const seriesPartials = opts.seriesPartials ?? [3];
  const seriesSpan = opts.seriesSpan ?? 1;
  for (const n of notes) {
    let weight = 1;
    const target = isTarget[n.pitchClass] === 1;
    if (!target || tWeight < 1) {
      const f = midiToHz(n.midi);
      const ratio = target ? tRatio : overtoneRatio;
      for (const m of notes) {
        if (m.midi >= n.midi || m.pitchClass === n.pitchClass || n.salience >= ratio * m.salience) continue;
        // Sources: the detected note itself, and (bass register, non-target
        // only) the octave below it, whose odd partials m does not explain.
        const subs = !target && m.midi < subOctaveBelow ? [m.midi, m.midi - 12] : [m.midi];
        for (const src of subs) {
          const f0 = midiToHz(src);
          for (let h = 3; h <= 16; h++) {
            if ((h & (h - 1)) === 0) continue; // octaves share the class anyway
            // Sub-octave: only its 3rd, 5th and 7th partials. Its even
            // partials are m's own, and higher odd ones crowd every note.
            if (src !== m.midi && (h % 2 === 0 || h > 7)) continue;
            const fh = partialHz(f0, h);
            if (f >= fh / tol && f <= fh * tol) {
              weight = target ? tWeight : 0.2;
              break;
            }
          }
          if (weight < 1) break;
        }
        if (weight < 1) break;
      }
    }
    if (target && seriesRatio > 0 && weight === 1) weight = seriesTest(n);
    if (target) {
      const f = midiToHz(n.midi);
      for (const m of notes) {
        if (m.midi >= n.midi || m.pitchClass === n.pitchClass) continue;
        const f3 = partialHz(midiToHz(m.midi), 3);
        if (f >= f3 / tol && f <= f3 * tol) {
          rides[n.pitchClass] = m.pitchClass;
          break;
        }
      }
    }
    const v = n.salience * weight;
    if (v > chroma[n.pitchClass]) chroma[n.pitchClass] = v;
  }
  return { chroma, notes, rms, attack, rides };

  /** Original (pre-cancel) amplitude of the strongest peak within tolerance of f; 0 if none. */
  function origAmp(f: number): number {
    let best = 0;
    for (let i = lowerBound(peaks, f / tol); i < peaks.length && peaks[i].freq <= f * tol; i++) if (peaks[i].amp > best) best = peaks[i].amp;
    return best;
  }

  function seriesTest(n: DetectedNote): number {
    const f = midiToHz(n.midi);
    for (const m of notes) {
      if (m.midi >= n.midi || m.pitchClass === n.pitchClass) continue;
      const f0 = midiToHz(m.midi);
      for (const h of seriesPartials) {
        const fh = partialHz(f0, h);
        if (f < fh / tol || f > fh * tol) continue;
        const ratios: number[] = [];
        for (let k = 1; k <= seriesSpan; k++) {
          const p = h * k;
          if (partialHz(f0, p + 1) > maxPartialHz) break;
          const obs = origAmp(partialHz(f0, p));
          const lo = origAmp(partialHz(f0, p - 1));
          const hi = origAmp(partialHz(f0, p + 1));
          const nb = lo > 0 && hi > 0 ? Math.sqrt(lo * hi) : Math.max(lo, hi);
          if (nb <= 0) continue;
          ratios.push(obs / nb);
        }
        if (!ratios.length) continue;
        ratios.sort((a, b) => a - b);
        const med = ratios[Math.floor(ratios.length / 2)];
        return med >= seriesRatio ? 1 : seriesWeight;
      }
    }
    return 1;
  }
}

/** Log-compressed, max-normalised copy (0..1) for display/debugging. */
export function compressChroma(chroma: ArrayLike<number>, gamma = 100): Float32Array {
  let max = 0;
  for (let i = 0; i < 12; i++) if (chroma[i] > max) max = chroma[i];
  const out = new Float32Array(12);
  if (max <= 0) return out;
  const denom = Math.log1p(gamma);
  for (let i = 0; i < 12; i++) out[i] = Math.log1p((gamma * chroma[i]) / max) / denom;
  return out;
}
