// Turn a stream of chroma frames (src/mic/chroma.ts) into "which target notes
// are sounding" for an acoustic piano heard through a microphone. React-free,
// unit-tested under node --test.
//
// Tolerant by design (this is for kids on a real piano in a real room):
// - Pitch-class matching: the right note name in ANY octave counts.
// - Thresholds are relative to the strongest bin in the frame, and a target
//   class needs much less than a non-target class: a quiet chord tone lights
//   green easily, while a wrong note has to be clearly loud to ring red.
// - An adaptive noise floor: the first ~1 s after the mic opens is a "listen to
//   the room" calibration (nothing is judged) that records the loudest each
//   class got, then the floor tracks slowly so a fridge or traffic does not
//   light keys.
// - Hysteresis (separate on/off levels) plus a short moving average over a few
//   frames, so a decaying note does not flicker on and off.
// - Onsets: a class that jumps up sharply this frame is reported in `onsets`
//   (used by the Lessons runner, which needs "a key was struck" events, not a
//   held state). A note still ringing from before does not re-trigger.
// - Red needs a fresh strike: when the target changes (next chord / next
//   lesson note), whatever is still ringing from before is not "wrong". A
//   non-target class is only reported in `extra` after an onset of that class
//   since the target last changed. Target classes go green on presence alone,
//   so a common tone held into the next chord stays green.

import { Note } from "tonal";
import { PITCH_CLASSES } from "./chroma.ts";

export interface MatchConfig {
  /** Frames of room calibration at the start (about 1 s at a 50 ms hop). */
  calibrationFrames: number;
  /** Frames in the moving average used for on/off decisions. */
  smoothFrames: number;
  /** A class must exceed noiseMult x its noise floor to count at all. */
  noiseMult: number;
  /** Absolute minimum noise floor (linear units), so digital silence is not 0. */
  minNoise: number;
  /** On level for a TARGET class, as a fraction of the strongest bin. */
  targetOn: number;
  /** On level for a NON-target class (an extra), as a fraction of the strongest bin. */
  extraOn: number;
  /** Off level = on level x this (hysteresis). */
  offRatio: number;
  /** Onset: raw value must be this many times the minimum of the last few frames. */
  onsetRatio: number;
  /** Frames looked back for the onset minimum. */
  onsetLookback: number;
  /** Frames after an onset before the same class can fire again. */
  refractoryFrames: number;
  /** Noise floor tracking rates per frame (both slow: ~25 s and ~12 s at 20 frames/s). */
  floorDown: number;
  floorUp: number;
  /**
   * Frames whose strike position (ChromaFrame.attack) is at or past this
   * fraction of the window are not trusted to show NEW notes: a strike inside
   * the window smears across neighbouring notes. In such a frame a class may
   * not rise, except a target class already at attackTargetOn x the strongest.
   * Above 1 = off.
   */
  attackPos: number;
  attackTargetOn: number;
  /**
   * Room floor shared by every class: the Nth loudest class during the
   * calibration listen. Broadband room noise makes random weak "notes" in any
   * class, so a class that happened to stay silent for the listen must not get
   * a near-zero floor. Ranks 1-3 are skipped by default because mains hum
   * occupies up to three classes and has its own per-class floor. 0 = off.
   */
  roomFloorRank: number;
  /** Off level for a TARGET class = on level x this (hysteresis while a chord fades). */
  targetOffRatio: number;
  /** A wrong note (and its wrong-note onset) must hold this many consecutive frames before it is reported. */
  confirmFrames: number;
  /**
   * A frame quieter than this x the loudest frame of the calibration listen
   * is the room, not a piano: no class may RISE in it, so nothing new turns a
   * key on or counts as a strike (random weak "notes" in room noise or TV
   * speech). A note already sounding fades out normally. 0 = off.
   */
  silenceRatio: number;
  /**
   * Key level. When the target has one note name in more than one octave (in
   * Beginner voicing the bass and the right hand share the root: F2 and F4),
   * the class being "on" no longer lights every key of that name: a key lights
   * only once a note of that name was DETECTED nearer that key than the
   * target's other keys of the name (ties go to the lower key: a low note
   * often reads an octave up), and stays lit while the class stays on.
   * Needs the detected notes (FrameInfo.notes); without them, or with this
   * off (0), every key of the name lights as before. A name the target has
   * once still counts in any octave.
   */
  registerMatch: number;
  /**
   * Experimental (docs/mic/ACCURACY.md, "Missing fifth over the bass"; 0 =
   * off): a target class that sits on a lower note's 3rd partial
   * (FrameInfo.rides) may only turn on once that lower note's class has been
   * on for this many frames, unless it reaches rideStrongOn x the strongest
   * class. The bass's 3rd partial is loudest in the strike's first frames.
   */
  rideHoldFrames: number;
  rideStrongOn: number;
  /**
   * A frame this many times louder (RMS) than the quietest calibration frame
   * so far is a strike, not the room: the calibration ends there, using only
   * the frames before it, and the frame is judged. Without this a chord struck
   * in the first second becomes the "room" and the mic stays deaf. 0 = off.
   */
  calStrikeRatio: number;
  /**
   * Strike gate: a NEW wrong note (red, and its onset, which a lesson shows
   * as "wrong") needs a piano-like frame in the last strikeWindow frames: the strongest note
   * class is at least strikeTonal x the frame RMS (a piano is tonal; a TV, a
   * kettle or a room switching louder is mostly noise: on the Splendid TV
   * trials the strongest class was 1.08 x RMS at the median strike frame and
   * 0.34 x RMS at the 90th percentile of room-only frames), and either the
   * frame RMS is at least strikeRise x the minimum of the previous
   * strikeLookback frames or the analysis found a strike inside the frame
   * (FrameInfo.attack > 0). strikeRise 1 = any frame not quieter than the
   * recent minimum (a rise test of 1.4 or more cost fast chord changes 34
   * points of reported strikes; docs/mic/ACCURACY.md, "Room changes").
   * Needs FrameInfo.rms; strikeRise 0 = gate off.
   */
  strikeRise: number;
  strikeLookback: number;
  strikeWindow: number;
  strikeTonal: number;
  /**
   * 1 = the strike gate also holds back onsets of the target's own note
   * names; 0 (default) = it gates wrong notes only (red and the lesson's
   * "wrong" event). Gating targets too stops a TV from "playing" a lesson
   * note, but cost the held-out VCSL piano 6.8 points of lesson notes
   * accepted on the first strike (docs/mic/ACCURACY.md, "Room changes").
   */
  strikeGateTargets: number;
}

/** Per-frame facts from computeChroma the matcher can use (a ChromaFrame fits). */
export interface FrameInfo {
  attack?: number;
  rms?: number;
  /** The notes the analysis detected this frame (ChromaFrame.notes), for registerMatch. */
  notes?: readonly { midi: number; pitchClass: number }[];
  /** ChromaFrame.rides, for rideHoldFrames. */
  rides?: ArrayLike<number>;
}

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  calibrationFrames: 20,
  smoothFrames: 3,
  noiseMult: 3,
  minNoise: 5e-5,
  targetOn: 0.12,
  extraOn: 0.4,
  offRatio: 0.55,
  onsetRatio: 2,
  onsetLookback: 3,
  refractoryFrames: 4,
  floorDown: 0.002,
  floorUp: 0.004,
  // Beginner tuning (docs/mic/ACCURACY.md), chosen on the Splendid Grand
  // samples and checked on a held-out piano.
  attackPos: 0.3,
  attackTargetOn: 0.6,
  roomFloorRank: 4,
  targetOffRatio: 0.35,
  confirmFrames: 2,
  silenceRatio: 1.5,
  registerMatch: 1,
  rideHoldFrames: 0,
  rideStrongOn: 0.5,
  calStrikeRatio: 4,
  strikeRise: 1,
  strikeLookback: 6,
  strikeWindow: 5,
  strikeTonal: 0.7,
  strikeGateTargets: 0,
};

/**
 * For a lesson that asks for one note at a time. The defaults above suit chords,
 * where a quiet note of the target must still count.
 */
export const SINGLE_NOTE: Partial<MatchConfig> = { targetOn: 0.4, attackTargetOn: 1 };

export interface MatchResult {
  /** Target note names (exact strings from the target list) judged sounding. */
  heard: Set<string>;
  /** Pitch classes (sharp names, e.g. "F#") judged loud, struck since the target changed, and not in the target. */
  extra: string[];
  /** Every target class heard and no extras. */
  complete: boolean;
  /** Still in the opening room calibration; nothing is judged yet. */
  calibrating: boolean;
  /** Pitch classes struck this frame (sharp names). */
  onsets: string[];
}

/** Pitch-class index (0 = C) of a note name like "C#4" or "Bb3"; -1 if unparseable. */
export function pitchClassIndex(note: string): number {
  const c = Note.chroma(note);
  return typeof c === "number" && Number.isFinite(c) ? c : -1;
}

export interface ChromaMatcher {
  /** `info` = the ChromaFrame (its attack and rms), if known. */
  push(chroma: ArrayLike<number>, target: readonly string[], info?: FrameInfo): MatchResult;
  /** Forget everything, including the calibration (e.g. the mic was reopened). */
  reset(): void;
  readonly calibrating: boolean;
}

export function createMatcher(overrides: Partial<MatchConfig> = {}): ChromaMatcher {
  const cfg: MatchConfig = { ...DEFAULT_MATCH_CONFIG, ...overrides };
  const hist = Math.max(cfg.smoothFrames, cfg.onsetLookback + 1);

  let frames = 0;
  let calMax = new Float64Array(12);
  let noise = new Float64Array(12);
  let on = new Uint8Array(12);
  let refractory = new Int32Array(12);
  let armed = new Uint8Array(12).fill(1);
  let struck = new Uint8Array(12);
  let lastTargetKey = "";
  let history: Float64Array[] = [];
  let roomFloor = 0;
  let confirm = new Int32Array(12);
  let pending = new Int32Array(12).fill(-1);
  let roomRms = 0;
  const keyLit = new Set<string>();
  let lastKeysKey = "";
  let calDone = false;
  let calMinRms = Infinity;
  let rmsHist: number[] = [];
  let sinceStrike = 1e9;

  const reset = () => {
    keyLit.clear();
    lastKeysKey = "";
    calDone = false;
    calMinRms = Infinity;
    rmsHist = [];
    sinceStrike = 1e9;
    frames = 0;
    calMax = new Float64Array(12);
    noise = new Float64Array(12);
    on = new Uint8Array(12);
    refractory = new Int32Array(12);
    armed = new Uint8Array(12).fill(1);
    struck = new Uint8Array(12);
    lastTargetKey = "";
    history = [];
    roomFloor = 0;
    confirm = new Int32Array(12);
    pending = new Int32Array(12).fill(-1);
    roomRms = 0;
  };

  const push = (chroma: ArrayLike<number>, target: readonly string[], info: FrameInfo = {}): MatchResult => {
    const attack = info.attack ?? 0;
    const rms = info.rms ?? Infinity;
    const raw = new Float64Array(12);
    for (let i = 0; i < 12; i++) raw[i] = Math.max(0, chroma[i] || 0);
    const finiteRms = Number.isFinite(rms);
    // A strike during the calibration listen ends it early (calStrikeRatio).
    const finishCal = () => {
      calDone = true;
      for (let i = 0; i < 12; i++) noise[i] = Math.max(cfg.minNoise, calMax[i]);
      if (cfg.roomFloorRank > 0) roomFloor = [...calMax].sort((a, b) => b - a)[Math.min(11, cfg.roomFloorRank - 1)];
    };
    if (!calDone && frames > 0 && cfg.calStrikeRatio > 0 && finiteRms && rms > cfg.calStrikeRatio * Math.max(calMinRms, 1e-6)) finishCal();
    if (!calDone && finiteRms) {
      if (rms > roomRms) roomRms = rms;
      if (rms < calMinRms) calMinRms = rms;
    }
    const quiet = calDone && cfg.silenceRatio > 0 && rms < cfg.silenceRatio * roomRms;
    // Strike gate (strikeTonal / strikeRise): a tonal frame that is not quieter
    // than the recent minimum, or a strike found inside the frame.
    let strongestRaw = 0;
    for (let i = 0; i < 12; i++) if (raw[i] > strongestRaw) strongestRaw = raw[i];
    let prevMin = Infinity;
    for (let k = Math.max(0, rmsHist.length - cfg.strikeLookback); k < rmsHist.length; k++) if (rmsHist[k] < prevMin) prevMin = rmsHist[k];
    const tonal = strongestRaw >= cfg.strikeTonal * rms;
    const strikeNow = !finiteRms || cfg.strikeRise <= 0 || ((attack > 0 || (prevMin !== Infinity && rms >= cfg.strikeRise * prevMin)) && tonal);
    sinceStrike = strikeNow ? 0 : sinceStrike + 1;
    if (finiteRms) {
      rmsHist.push(rms);
      if (rmsHist.length > Math.max(1, cfg.strikeLookback)) rmsHist.shift();
    }
    const strikeOpen = sinceStrike <= cfg.strikeWindow;
    const targetPcs = new Set<number>();
    for (const t of target) {
      const pc = pitchClassIndex(t);
      if (pc >= 0) targetPcs.add(pc);
    }
    const before = history.length ? history[history.length - 1] : null;
    if (before && quiet) {
      for (let i = 0; i < 12; i++) if (raw[i] > before[i]) raw[i] = before[i];
    } else if (before && attack >= cfg.attackPos) {
      let top = 0;
      for (let i = 0; i < 12; i++) if (raw[i] > top) top = raw[i];
      for (let i = 0; i < 12; i++) {
        if (raw[i] <= before[i]) continue;
        if (!targetPcs.has(i) || raw[i] < cfg.attackTargetOn * top) raw[i] = before[i];
      }
    }
    history.push(raw);
    if (history.length > hist) history.shift();
    frames++;

    const empty = (calibrating: boolean): MatchResult => ({
      heard: new Set(),
      extra: [],
      complete: false,
      calibrating,
      onsets: [],
    });

    if (!calDone) {
      // The floor is the LOUDEST the room got in each class during the
      // listen, not its mean: mains hum that flips between two classes frame
      // to frame (60 Hz x 2 = 120 Hz sits between A#2 and B2) has a mean half
      // its real level.
      for (let i = 0; i < 12; i++) if (raw[i] > calMax[i]) calMax[i] = raw[i];
      if (frames >= cfg.calibrationFrames) finishCal();
      return empty(!calDone);
    }

    // Moving average over the last smoothFrames frames.
    const n = Math.min(cfg.smoothFrames, history.length);
    const smooth = new Float64Array(12);
    for (let f = history.length - n; f < history.length; f++) {
      for (let i = 0; i < 12; i++) smooth[i] += history[f][i] / n;
    }
    let strongest = 0;
    for (let i = 0; i < 12; i++) if (smooth[i] > strongest) strongest = smooth[i];

    const targetKey = [...targetPcs].sort((a, b) => a - b).join(",");
    if (targetKey !== lastTargetKey) {
      lastTargetKey = targetKey;
      struck = new Uint8Array(12);
      pending.fill(-1);
    }
    // Key-level evidence belongs to the exact target keys.
    const keysKey = [...new Set(target)].sort().join(",");
    if (keysKey !== lastKeysKey) {
      lastKeysKey = keysKey;
      keyLit.clear();
    }

    const onsets: string[] = [];
    const onBefore = Int32Array.from(confirm);
    for (let i = 0; i < 12; i++) {
      const isTarget = targetPcs.has(i);
      const rel = isTarget ? cfg.targetOn : cfg.extraOn;
      const gate = cfg.noiseMult * Math.max(noise[i], roomFloor);
      const onLevel = Math.max(gate, rel * strongest);
      const offLevel = Math.max(gate, rel * strongest * (isTarget ? cfg.targetOffRatio : cfg.offRatio));
      const src = cfg.rideHoldFrames > 0 && isTarget && info.rides ? info.rides[i] : -1;
      const held = src >= 0 && onBefore[src] < cfg.rideHoldFrames && smooth[i] < cfg.rideStrongOn * strongest;
      if (on[i]) {
        if (smooth[i] < offLevel) on[i] = 0;
      } else if (smooth[i] >= onLevel && !held) {
        on[i] = 1;
      }

      // Onset on the raw value: a sharp rise above the recent minimum. One
      // strike's attack spreads over several overlapping frames, so after an
      // onset the class re-arms only once it stops rising.
      if (refractory[i] > 0) refractory[i]--;
      const prev = history.length >= 2 ? history[history.length - 2][i] : 0;
      if (!armed[i] && raw[i] <= prev * 1.05) armed[i] = 1;
      let recentMin = Infinity;
      for (let f = Math.max(0, history.length - 1 - cfg.onsetLookback); f < history.length - 1; f++) {
        if (history[f][i] < recentMin) recentMin = history[f][i];
      }
      const fired =
        refractory[i] === 0 &&
        armed[i] === 1 &&
        recentMin !== Infinity &&
        raw[i] >= onLevel &&
        raw[i] > prev * 1.1 &&
        raw[i] > cfg.onsetRatio * Math.max(recentMin, gate / cfg.noiseMult);
      if (fired && (strikeOpen || (isTarget && cfg.strikeGateTargets <= 0))) {
        // A target strike is reported at once; a wrong-note strike only once
        // it has held for confirmFrames (a strike's smear lasts a frame or two).
        if (isTarget || cfg.confirmFrames <= 1) onsets.push(PITCH_CLASSES[i]);
        else pending[i] = 0;
        refractory[i] = cfg.refractoryFrames;
        armed[i] = 0;
        struck[i] = 1;
      } else if (pending[i] >= 0) {
        if (isTarget || raw[i] < offLevel) pending[i] = -1;
        else if (++pending[i] >= cfg.confirmFrames - 1) {
          onsets.push(PITCH_CLASSES[i]);
          pending[i] = -1;
        }
      }
      confirm[i] = on[i] ? confirm[i] + 1 : 0;

      // Slow floor tracking on classes that are not sounding. The sample is
      // clipped so one loud frame cannot drag the floor up.
      if (!on[i]) {
        const sample = Math.min(raw[i], 2 * noise[i]);
        const rate = sample < noise[i] ? cfg.floorDown : cfg.floorUp;
        noise[i] = Math.max(cfg.minNoise, noise[i] + rate * (sample - noise[i]));
      }
    }

    // Key level (registerMatch): for a name the target has in two or more
    // octaves, light only the keys a detected note of that name was nearest.
    const useRegister = cfg.registerMatch > 0 && info.notes !== undefined;
    const shared = new Map<number, { name: string; midi: number }[]>();
    if (useRegister) {
      for (const t of new Set(target)) {
        const pc = pitchClassIndex(t);
        const m = Note.midi(t);
        if (pc < 0 || m == null) continue;
        const list = shared.get(pc) ?? [];
        list.push({ name: t, midi: m });
        shared.set(pc, list);
      }
      for (const [pc, keys] of shared) {
        if (keys.length < 2) {
          shared.delete(pc);
          continue;
        }
        if (!on[pc]) {
          for (const k of keys) keyLit.delete(k.name);
          continue;
        }
        for (const d of info.notes!) {
          if (d.pitchClass !== pc) continue;
          let best = keys[0];
          for (const k of keys) {
            const dk = Math.abs(k.midi - d.midi);
            const db = Math.abs(best.midi - d.midi);
            if (dk < db || (dk === db && k.midi < best.midi)) best = k;
          }
          keyLit.add(best.name);
        }
      }
    }
    const heard = new Set<string>();
    for (const t of target) {
      const pc = pitchClassIndex(t);
      if (pc >= 0 && on[pc] && (!shared.has(pc) || keyLit.has(t))) heard.add(t);
    }
    const extra: string[] = [];
    for (let i = 0; i < 12; i++) if (on[i] && struck[i] && !targetPcs.has(i) && confirm[i] >= cfg.confirmFrames) extra.push(PITCH_CLASSES[i]);
    let allHeard = targetPcs.size > 0;
    for (const pc of targetPcs) if (!on[pc]) allHeard = false;
    return { heard, extra, complete: allHeard && extra.length === 0, calibrating: false, onsets };
  };

  return {
    push,
    reset,
    get calibrating() {
      return !calDone;
    },
  };
}

export interface KeyRange {
  start: string;
  end: string;
}

/**
 * Pick ONE key of pitch class `pc` to show a wrong note on. The mic hears a
 * note NAME, not which octave was struck, so the key shown is the one of that
 * class nearest the middle of everything visible. Returns null if no visible
 * key has that class (cannot happen for a range of an octave or more).
 */
export function keyForPitchClass(pc: number, ranges: readonly KeyRange[]): string | null {
  const spans = ranges
    .map((r) => [Note.midi(r.start), Note.midi(r.end)] as const)
    .filter((s): s is readonly [number, number] => s[0] != null && s[1] != null);
  if (spans.length === 0) return null;
  const lo = Math.min(...spans.map((s) => s[0]));
  const hi = Math.max(...spans.map((s) => s[1]));
  const mid = (lo + hi) / 2;
  let best: number | null = null;
  for (const [a, b] of spans) {
    for (let m = a; m <= b; m++) {
      if (m % 12 !== pc) continue;
      if (best === null || Math.abs(m - mid) < Math.abs(best - mid)) best = m;
    }
  }
  return best === null ? null : Note.fromMidiSharps(best);
}

/**
 * The mic result as a `playedNotes` set for the existing keyboards
 * (Keyboard / FullKeyboard ring a played key green when it is a target, red
 * when it is not):
 * - each heard target note -> that exact target note name -> rings GREEN;
 * - each extra pitch class -> ONE key of that class, the visible one nearest
 *   the middle of the shown range (keyForPitchClass). An extra class is by
 *   definition not a target class, so that key is never a target and always
 *   rings RED.
 */
export function toPlayedNotes(result: Pick<MatchResult, "heard" | "extra">, ranges: readonly KeyRange[]): Set<string> {
  const out = new Set<string>(result.heard);
  for (const name of result.extra) {
    const key = keyForPitchClass(PITCH_CLASSES.indexOf(name as (typeof PITCH_CLASSES)[number]), ranges);
    if (key) out.add(key);
  }
  return out;
}
