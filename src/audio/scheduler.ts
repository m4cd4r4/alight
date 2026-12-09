// Pure beat-time -> schedule maths for the metronome's look-ahead loop. Given a
// time window, return the beats whose onsets fall inside it, each tagged as a
// downbeat (accent) or not. No audio, no React, no clock - so it is unit-tested
// under node --test like the rest of src/music / src/audio's pure layer.

export interface BeatTick {
  /** Onset time, in whatever clock the caller passed (song-time or ctx-time). */
  time: number;
  /** True on the bar's downbeat (a louder click). */
  accent: boolean;
}

/**
 * Analysis beats often cover only part of a song (the demo fixture stops at
 * ~11s of 27s). Extend the grid to `duration` at the analysis tempo so the
 * metronome keeps clicking the whole way instead of going silent. Pure.
 */
export function extendBeats(times: readonly number[], bpm: number, duration: number): number[] {
  const out = times.slice();
  if (out.length === 0 || bpm <= 0) return out;
  const period = 60 / bpm;
  let t = out[out.length - 1] + period;
  while (t <= duration + 1e-6) {
    out.push(Math.round(t * 1e6) / 1e6);
    t += period;
  }
  return out;
}

/** Beats per bar from a time-signature string ("4/4" -> 4); defaults to 4. */
export function beatsPerBarFromSig(sig: string | null | undefined): number {
  if (!sig) return 4;
  const top = Number.parseInt(sig.split("/")[0] ?? "", 10);
  return Number.isFinite(top) && top > 0 ? top : 4;
}

/**
 * Beats from an explicit onset list (analysis beats) with `after < time <= until`.
 * The half-open lower bound lets a caller pass the previous window's end as
 * `after` and never schedule the same beat twice. `isDownbeat(index)` decides the
 * accent - for a chord-practice metronome that is "this beat starts a chord", not
 * a fixed meter (see downbeatIndices).
 */
export function beatsBetween(
  times: readonly number[],
  after: number,
  until: number,
  isDownbeat: (index: number) => boolean,
): BeatTick[] {
  const out: BeatTick[] = [];
  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    if (t > after && t <= until) out.push({ time: t, accent: isDownbeat(i) });
  }
  return out;
}

/**
 * The beat indices that begin a chord: for each chord start, the nearest beat
 * within `tol` seconds. This is what the metronome accents, so the loud click
 * lands on each chord change rather than on a meter the analysis guessed (a song
 * tagged 3/4 whose chords move every 2 or 4 beats would otherwise never accent a
 * chord start). Pure.
 */
export function downbeatIndices(
  beatTimes: readonly number[],
  chordStarts: readonly number[],
  tol = 0.12,
): Set<number> {
  const set = new Set<number>();
  if (beatTimes.length === 0) return set;
  for (const cs of chordStarts) {
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < beatTimes.length; i++) {
      const d = Math.abs(beatTimes[i] - cs);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    if (best >= 0 && bestDist <= tol) set.add(best);
  }
  return set;
}

/**
 * Regular-tempo beats with `after < time <= until`, anchored so beat 0 lands at
 * `origin`. `period` is seconds per beat (already speed-scaled by the caller).
 * Accents every `beatsPerBar`th beat from the origin.
 */
export function tempoBeatsBetween(opts: {
  after: number;
  until: number;
  period: number;
  origin: number;
  beatsPerBar: number;
}): BeatTick[] {
  const { after, until, period, origin, beatsPerBar } = opts;
  if (period <= 0) return [];
  const out: BeatTick[] = [];
  // First beat index n with origin + n*period > after.
  let n = Math.max(0, Math.ceil((after - origin) / period));
  for (let t = origin + n * period; t <= until; n++, t = origin + n * period) {
    if (t > after) out.push({ time: t, accent: beatsPerBar > 0 && n % beatsPerBar === 0 });
  }
  return out;
}
