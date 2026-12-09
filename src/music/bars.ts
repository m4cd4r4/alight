// Build a play-along Timeline from a bar-by-bar chord chart: one stanza of bars
// played once per verse, with each verse's words placed where its lines start.
// Used for hand-authored songs that should play their whole length with real
// timing (Amazing Grace), rather than one chord per bar in manual mode.

import type { Timeline, TimedChord, TimedLyricLine } from "./timeline.ts";
import type { SongPart } from "./form.ts";

/** A chord that starts on a given beat of its bar (1-based). */
export interface BarChord {
  symbol: string;
  beat: number;
}

export interface BarChart {
  beatsPerBar: number;
  bpm: number;
  /** Beats of pick-up before bar 1 of each stanza; they sound the stanza's first chord. */
  pickupBeats: number;
  /** Chord of the pick-up beats. */
  pickupChord: string;
  /** One stanza: bar 1 onward. The last bar is shortened by the pick-up of the next verse. */
  bars: BarChord[][];
  /** Where each line of a stanza starts, as [bar, beat] (bar 0 = the pick-up). */
  lineStarts: [number, number][];
  /** Every verse's words, one entry per line in `lineStarts`. */
  stanzas: string[][];
}

export interface BarTimeline {
  timeline: Timeline;
  parts: SongPart[];
}

/**
 * Lay the chart out in seconds. Each verse starts with its pick-up; the last bar
 * of every verse but the final one gives its closing beats to the next pick-up,
 * as a hymn is sung. Adjacent bars on the same chord are merged within a verse,
 * never across verses, so each verse's chords stay a contiguous run.
 */
export function timelineFromBars(chart: BarChart): BarTimeline {
  const { beatsPerBar, bpm, pickupBeats, pickupChord, bars, lineStarts, stanzas } = chart;
  const spb = 60 / bpm;
  const stanzaBeats = pickupBeats + bars.length * beatsPerBar - pickupBeats;
  const chords: TimedChord[] = [];
  const lyrics: TimedLyricLine[] = [];
  const parts: SongPart[] = [];
  const verses = Math.max(1, stanzas.length);
  const beatOf = (bar: number, beat: number) => (bar === 0 ? beat - 1 : pickupBeats + (bar - 1) * beatsPerBar + beat - 1);

  for (let v = 0; v < verses; v++) {
    const origin = v * stanzaBeats;
    const last = v === verses - 1;
    const end = origin + stanzaBeats + (last ? pickupBeats : 0);
    const startIdx = chords.length;
    const push = (symbol: string, beat: number) => {
      const t = beat * spb;
      const prev = chords.length > startIdx ? chords[chords.length - 1] : null;
      if (prev && prev.symbol === symbol) return;
      if (prev) prev.end = t;
      chords.push({ symbol, start: t, end: t });
    };
    if (pickupBeats > 0) push(pickupChord, origin);
    bars.forEach((bar, b) => bar.forEach((c) => push(c.symbol, origin + beatOf(b + 1, c.beat))));
    chords[chords.length - 1].end = end * spb;
    parts.push({ name: "Verse", start: startIdx, length: chords.length - startIdx, n: v + 1, of: verses });
    stanzas[v]?.forEach((text, i) => {
      const at = lineStarts[i];
      if (at) lyrics.push({ time: (origin + beatOf(at[0], at[1])) * spb, text });
    });
  }

  const duration = chords[chords.length - 1].end;
  // Beat grid from the first downbeat, so the metronome accents bar starts.
  const times: number[] = [];
  for (let t = pickupBeats * spb; t < duration - 1e-9; t += spb) times.push(Number(t.toFixed(6)));
  return {
    timeline: {
      duration,
      chords,
      lyrics,
      beats: { bpm, times, timeSignature: `${beatsPerBar}/4` },
      source: "analysis",
    },
    parts,
  };
}
