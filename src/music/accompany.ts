// Left-hand chords under a melody-only figure. A figure written for the right
// hand alone (a tune's melody) carries a harmony label on each note; this adds
// that chord in the left hand, struck where the label changes and held under
// the melody until the next change. Steps the score already gives a left-hand
// part keep their own notes and get nothing added.

import { Chord, Note } from "tonal";
import { LEFT_HAND } from "./hand-ranges.ts";
import type { FigureNote, NoteEvent } from "./types.ts";

// Left-hand fingers, low to high, for a close-position chord of 1-4 notes.
const LEFT_FINGERS: Record<number, number[]> = {
  1: [5],
  2: [5, 1],
  3: [5, 3, 1],
  4: [5, 3, 2, 1],
};
const SECOND_INVERSION_FINGERS = [5, 2, 1];

/** Close position above a bass in C2-B2: the bass, then each tone just above it. */
function closeAbove(bassChroma: number, tones: number[]): number[] {
  const bass = LEFT_HAND.loMidi + ((((bassChroma - LEFT_HAND.loMidi) % 12) + 12) % 12);
  const above = tones
    .filter((c) => c !== bassChroma)
    .map((c) => bass + ((((c - bassChroma) % 12) + 12) % 12));
  return [bass, ...above].sort((a, b) => a - b);
}

/**
 * The left-hand chord for a harmony label: the first three chord tones (root,
 * third, fifth; sevenths and extensions left out) in close position inside the
 * left-hand window (C2-E3). Root position when it fits, else the inversion that
 * does (B and Bb chords). A slash bass ("E/B") is always the lowest note.
 * Unparseable or empty labels give no notes.
 */
export function leftHandChord(label: string): FigureNote[] {
  const [chordPart, bassPart] = label.split("/");
  const chord = Chord.get(chordPart);
  if (chord.empty || !chord.tonic || chord.notes.length === 0) return [];
  const tones = chord.notes.slice(0, 3).map((n) => Note.chroma(n));
  if (bassPart) {
    const slash = Note.chroma(bassPart);
    if (slash == null || Number.isNaN(slash)) return [];
    // The bass is fixed, so tones that would rise past E3 are left out.
    return withFingers(closeAbove(slash, tones).filter((m) => m <= LEFT_HAND.hiMidi), false);
  }
  for (let inv = 0; inv < tones.length; inv++) {
    const midis = closeAbove(tones[inv], tones);
    if (midis[midis.length - 1] <= LEFT_HAND.hiMidi) return withFingers(midis, inv === 2);
  }
  return withFingers(closeAbove(tones[0], tones), false);
}

function withFingers(midis: number[], secondInversion: boolean): FigureNote[] {
  const fingers = secondInversion && midis.length === 3
    ? SECOND_INVERSION_FINGERS
    : LEFT_FINGERS[midis.length] ?? LEFT_FINGERS[4];
  return midis.map((m, i) => ({ note: Note.fromMidiSharps(m), hand: "left", finger: fingers[i] }));
}

const hasLeft = (ev: NoteEvent): boolean =>
  ev.struck.some((n) => n.hand === "left") || (ev.held ?? []).some((n) => n.hand === "left");

/**
 * Add left-hand chords to a figure (see the header). Returns new events. With
 * `everyBar` the chord is struck again on the first step of each bar of the score
 * (`barStart`), as a hymn or nursery tune is accompanied, instead of only where the
 * harmony changes and then ringing for as long as it lasts.
 */
export function accompanyFigure(figure: NoteEvent[], everyBar = false): NoteEvent[] {
  let ringing: FigureNote[] = [];
  let ringingLabel: string | null = null;
  return figure.map((ev) => {
    if (hasLeft(ev)) {
      ringing = [];
      ringingLabel = null;
      return ev;
    }
    const label = ev.label ?? "";
    if (label !== ringingLabel || (everyBar && ev.barStart)) {
      ringing = label !== ringingLabel ? leftHandChord(label) : ringing;
      ringingLabel = label;
      return ringing.length ? { ...ev, struck: [...ringing, ...ev.struck] } : ev;
    }
    return ringing.length ? { ...ev, held: [...(ev.held ?? []), ...ringing] } : ev;
  });
}

/**
 * Note names struck at step `idx` of the accompanied figure that the authored
 * figure does not strike there: the added chord. Empty when nothing was added.
 */
export function addedNotesAt(authored: NoteEvent[], accompanied: NoteEvent[], idx: number): ReadonlySet<string> {
  if (accompanied === authored || !authored[idx] || !accompanied[idx]) return new Set();
  const own = new Set(authored[idx].struck.map((n) => n.note));
  return new Set(accompanied[idx].struck.map((n) => n.note).filter((n) => !own.has(n)));
}

/** True when accompanyFigure would add at least one left-hand chord. */
export function canAccompany(figure: NoteEvent[]): boolean {
  return figure.some((ev) => !hasLeft(ev) && leftHandChord(ev.label ?? "").length > 0);
}
