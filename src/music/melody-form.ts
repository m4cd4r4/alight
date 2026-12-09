// A tune played through its whole form: the melody once per pass (verse), each
// pass labelled "Verse 2 of 5" and carrying that verse's words on the notes that
// sing them. Pure data in, pure data out; the Play view only steps through the
// result, exactly as it does for any other note-sequence (figure) song.
//
// A melody is written for ONE pass (tune-figures.ts bar notation, `barStart` on the
// first note of each bar). Words are placed by LINE: the data says which note each
// sung line starts on, and the Play view's lyric reel shows that line from there
// until the next line starts. There is no per-note syllable list: nothing reads one
// (the reel is line-level), and a syllable count per line is checked against the
// notes in tests instead (lyric-fit.ts).

import type { BarChart } from "./bars.ts";
import { expandVerses, type LyricLine, type SongPart } from "./form.ts";
import type { NoteEvent } from "./types.ts";

const EPS = 1e-6;

export interface MelodyForm {
  /** Every pass back to back. */
  figure: NoteEvent[];
  /** The verses, in steps of `figure`. */
  parts: SongPart[];
  /** Each verse's lines, `at` = the step of `figure` the line starts on. */
  lyricLines?: LyricLine[];
}

export interface MelodyFormInput {
  /** One pass of the tune. */
  pass: NoteEvent[];
  passes: number;
  /** Passes that make one verse of the text (see SongForm). */
  passesPerVerse?: number;
  /** Name of each part in play order (default "Verse"). */
  sections?: string[];
  beatsPerBar: number;
  /** Step of `pass` each sung line starts on, ascending (see `lineStartsFromCounts`). */
  lineStarts?: number[];
  /** Which printed line of a stanza each sung line carries, for a tune that repeats a line's words (default: 0, 1, 2 ...). */
  lineText?: number[];
  /** The words of every pass (pass 1 first), as printed lines. */
  stanzas?: string[][];
}

/** Step of a pass each line starts on, from the number of notes in each line. */
export function lineStartsFromCounts(counts: number[]): number[] {
  const out: number[] = [];
  let at = 0;
  for (const n of counts) {
    out.push(at);
    at += n;
  }
  return out;
}

/** Beats of the first bar when it is a pick-up (shorter than a bar), else 0. */
export function pickupBeats(pass: NoteEvent[], beatsPerBar: number): number {
  const second = pass.findIndex((e, i) => i > 0 && e.barStart);
  if (second < 0) return 0;
  const beats = pass.slice(0, second).reduce((sum, e) => sum + e.beats, 0);
  return beats < beatsPerBar - EPS ? beats : 0;
}

/**
 * The pass as it is sung before another pass: a hymn's last bar is shortened by the
 * pick-up of the next verse, so the two together make one bar. A last bar that is
 * already short enough is left alone (the final verse then holds its closing note
 * for the beats the pick-up would have taken, holdsToBar).
 */
function runsInto(pass: NoteEvent[], beatsPerBar: number): NoteEvent[] {
  const pick = pickupBeats(pass, beatsPerBar);
  if (pick <= 0) return pass;
  let lastStart = pass.length - 1;
  while (lastStart > 0 && !pass[lastStart].barStart) lastStart--;
  const lastBar = pass.slice(lastStart).reduce((sum, e) => sum + e.beats, 0);
  const excess = lastBar + pick - beatsPerBar;
  const last = pass[pass.length - 1];
  if (excess <= EPS || last.beats - excess <= EPS) return pass;
  return [...pass.slice(0, -1), { ...last, beats: last.beats - excess }];
}

/** The last pass's closing note, held for the pick-up beats the next verse would have taken. */
function holdsToBar(pass: NoteEvent[], beatsPerBar: number): NoteEvent[] {
  const pick = pickupBeats(pass, beatsPerBar);
  if (pick <= 0) return pass;
  let lastStart = pass.length - 1;
  while (lastStart > 0 && !pass[lastStart].barStart) lastStart--;
  const lastBar = pass.slice(lastStart).reduce((sum, e) => sum + e.beats, 0);
  const last = pass[pass.length - 1];
  return Math.abs(lastBar + pick - beatsPerBar) < EPS ? [...pass.slice(0, -1), { ...last, beats: last.beats + pick }] : pass;
}

/** The chords of a pass in order, a run of one label counted once. */
export function harmonyOf(pass: NoteEvent[]): string[] {
  const out: string[] = [];
  for (const e of pass) if (e.label && out[out.length - 1] !== e.label) out.push(e.label);
  return out;
}

/** Repeat one pass of the tune for every verse, with the verse parts and words (see the header). */
export function expandMelody(input: MelodyFormInput): MelodyForm {
  const { pass, beatsPerBar } = input;
  const passes = Math.max(1, Math.floor(input.passes));
  const joined = runsInto(pass, beatsPerBar);
  const closing = holdsToBar(pass, beatsPerBar);
  // After the first verse the pick-up finishes the bar the last verse ended in, so it
  // starts no bar of its own (the staff draws one bar, as a hymn sung through does).
  const unmark = (p: NoteEvent[]): NoteEvent[] => {
    if (pickupBeats(pass, beatsPerBar) <= 0) return p;
    const { barStart: _drop, ...first } = p[0];
    return [first, ...p.slice(1)];
  };
  const figure: NoteEvent[] = [];
  for (let v = 0; v < passes; v++) {
    const p = v < passes - 1 ? joined : closing;
    figure.push(...(v > 0 ? unmark(p) : p));
  }

  const stanza1 = input.stanzas?.[0];
  const textOf = (i: number) => input.lineText?.[i] ?? i;
  const starts = input.lineStarts;
  const verse1: LyricLine[] | undefined =
    stanza1 && starts ? starts.map((at, i) => ({ text: stanza1[textOf(i)] ?? "", at })) : undefined;
  const stanzas = input.stanzas && starts ? input.stanzas.map((s) => starts.map((_, i) => s[textOf(i)])) : undefined;
  // expandVerses only counts steps, so the pass's harmony labels stand in for its chords.
  const form = expandVerses(pass.map((e) => e.label ?? ""), passes, verse1, stanzas, input.passesPerVerse, input.sections);
  return { figure, parts: form.parts, ...(form.lyricLines ? { lyricLines: form.lyricLines } : {}) };
}

// ---- A tune whose harmony and lines come from a bar chart ------------------------

/** Beat offset of each step of a pass from its start (the pick-up beat 0). */
function offsets(pass: NoteEvent[]): number[] {
  const out: number[] = [];
  let t = 0;
  for (const e of pass) {
    out.push(t);
    t += e.beats;
  }
  return out;
}

/** Beat offset of a chart position: [bar, beat] with bar 0 = the pick-up, as in bars.ts. */
function chartBeat(chart: BarChart, bar: number, beat: number): number {
  return bar === 0 ? beat - 1 : chart.pickupBeats + (bar - 1) * chart.beatsPerBar + beat - 1;
}

/**
 * Label each step of a pass with the chart's chord at the step's first beat. The chart
 * stays the one place a hymn's harmony is written down; the melody carries notes only.
 */
export function labelFromChart(pass: NoteEvent[], chart: BarChart): NoteEvent[] {
  const changes: { at: number; symbol: string }[] = [];
  if (chart.pickupBeats > 0) changes.push({ at: 0, symbol: chart.pickupChord });
  chart.bars.forEach((bar, b) => bar.forEach((c) => changes.push({ at: chartBeat(chart, b + 1, c.beat), symbol: c.symbol })));
  changes.sort((a, b) => a.at - b.at);
  const at = offsets(pass);
  return pass.map((e, i) => {
    let symbol = changes[0]?.symbol ?? "";
    for (const c of changes) if (c.at <= at[i] + EPS) symbol = c.symbol;
    return { ...e, label: symbol };
  });
}

/** The step each of the chart's lines starts on: the first step at or after its [bar, beat]. */
export function lineStartsFromChart(pass: NoteEvent[], chart: BarChart): number[] {
  const at = offsets(pass);
  return chart.lineStarts.map(([bar, beat]) => {
    const t = chartBeat(chart, bar, beat);
    const i = at.findIndex((o) => o >= t - EPS);
    return i < 0 ? pass.length : i;
  });
}
