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
/** The wide gap at the bottom (C-F-A): the pointer finger takes the middle note. */
const WIDE_BOTTOM_FINGERS = [5, 2, 1];

// A root-position chord on C2 blurs, and D2 and Eb2 are borderline; from E2 up they measure
// clear (docs/lessons/PROJECT-PLAN.md). So C, D and Eb sit an octave higher: C3-E3-G3, next
// to F2-A2-C3 and G2-B2-D3.
const CLEAR_BASS = 40;
/** Bb3: the highest note an added chord may reach. */
const CHORD_TOP = 58;

/** Close position on `bass`: the bass, then each other tone just above it. */
function closeAbove(bass: number, tones: number[]): number[] {
  const above = tones.map((c) => (((c - bass) % 12) + 12) % 12).filter((up) => up > 0);
  return [bass, ...above.map((up) => bass + up)].sort((a, b) => a - b);
}

/** Every close shape in the added chord's span with one of `basses` (note classes) at the bottom, low to high. */
function shapesOn(basses: number[], tones: number[]): number[][] {
  const out: number[][] = [];
  for (let bass = LEFT_HAND.loMidi; bass <= CHORD_TOP; bass++) {
    if (!basses.includes(bass % 12)) continue;
    const midis = closeAbove(bass, tones);
    if (midis[midis.length - 1] <= CHORD_TOP) out.push(midis);
  }
  return out;
}

/**
 * The left-hand chord for a harmony label: the first three chord tones (root,
 * third, fifth; sevenths and extensions left out) in close position, the root lowest,
 * as low as is still clear (CLEAR_BASS). `below` is the lowest note the tune plays over
 * it: where the chord would reach it, the highest clear inversion under the tune is used
 * instead. A slash bass ("E/B") is always the lowest note.
 * Unparseable or empty labels give no notes.
 */
export function leftHandChord(label: string, below = Infinity): FigureNote[] {
  const [chordPart, bassPart] = label.split("/");
  const chord = Chord.get(chordPart);
  if (chord.empty || !chord.tonic || chord.notes.length === 0) return [];
  const tones = chord.notes.slice(0, 3).map((n) => Note.chroma(n));
  const bass = bassPart ? Note.chroma(bassPart) : tones[0];
  if (bass == null || Number.isNaN(bass)) return [];
  const under = (m: number[]) => m[m.length - 1] < below;
  const clear = (m: number[]) => m[0] >= CLEAR_BASS;
  const own = shapesOn([bass], tones);
  const inversions = bassPart ? own : shapesOn(tones, tones);
  return withFingers(
    own.find((m) => under(m) && clear(m)) ??
      inversions.filter((m) => under(m) && clear(m)).pop() ??
      inversions.filter(under).pop() ??
      inversions[0], // a tune lower than every shape: the lowest shape crosses it least
  );
}

function withFingers(midis: number[]): FigureNote[] {
  const wideBottom = midis.length === 3 && midis[1] - midis[0] >= 5 && midis[1] - midis[0] > midis[2] - midis[1];
  const fingers = wideBottom ? WIDE_BOTTOM_FINGERS : (LEFT_FINGERS[midis.length] ?? LEFT_FINGERS[4]);
  return midis.map((m, i) => ({ note: Note.fromMidiSharps(m), hand: "left", finger: fingers[i] }));
}

/** For each label, the lowest right-hand note played or held while it lasts, anywhere in the figure. */
function lowestOver(figure: NoteEvent[]): Map<string, number> {
  const low = new Map<string, number>();
  for (const ev of figure) {
    for (const n of [...ev.struck, ...(ev.held ?? [])]) {
      const m = n.hand === "right" ? Note.midi(n.note) : null;
      if (m != null) low.set(ev.label ?? "", Math.min(low.get(ev.label ?? "") ?? Infinity, m));
    }
  }
  return low;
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
  const low = lowestOver(figure); // one shape for each chord in a song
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
      ringing = label !== ringingLabel ? leftHandChord(label, low.get(label)) : ringing;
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
