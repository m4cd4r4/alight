// Broken chords for stepped songs. A chord song strikes each chord as one block;
// this turns the same voiced chords into single-note steps, one per beat, so a
// bar reads as a waltz (3/4) or a rolling accompaniment (4/4). The result is an
// ordinary note-sequence figure, so it goes through voiceFigure and the figure
// display (held notes drawn dim) unchanged.
//
// WYSIWYG contract: nothing is invented. Every struck note is a note the block
// voicing of that chord already contains, with the finger the block voicing gave
// it. The only choice made here is WHICH of those notes sounds on which beat.
//
// The ratio is fixed: exactly `beatsPerBar` one-beat events per chord, so step i
// belongs to chord floor(i / beatsPerBar). The helpers below are that index map.

import { Chord, Note } from "tonal";
import type { FigureNote, Hand, NoteEvent, VoicedNote, VoicedStep } from "./types.ts";

/** Steps one chord becomes: one per beat of the bar, never fewer than one. */
export function stepsPerChord(beatsPerBar: number): number {
  const n = Math.round(beatsPerBar);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

/** The chord a step belongs to. */
export function chordOfStep(step: number, per: number): number {
  return Math.floor(step / per);
}

/** The first step of a chord (where a jump to that chord lands). */
export function stepOfChord(chord: number, per: number): number {
  return chord * per;
}

interface Tone extends FigureNote {
  midi: number;
  chroma: number;
}

function tones(notes: VoicedNote[], hand: Hand): Tone[] {
  return notes
    .map((n) => ({ note: n.note, finger: n.finger, hand, midi: Note.midi(n.note) ?? 0, chroma: Note.chroma(n.note) }))
    .sort((a, b) => a.midi - b.midi);
}

const asFigureNote = (t: Tone): FigureNote => ({ note: t.note, hand: t.hand, finger: t.finger });

/** Chroma of the chord's third and fifth, from its symbol (slash bass ignored). */
function thirdAndFifth(name: string): { third: number | null; fifth: number | null } {
  const chord = Chord.get(name.split("/")[0]);
  let third: number | null = null;
  let fifth: number | null = null;
  if (!chord.empty) {
    chord.intervals.forEach((iv, i) => {
      const chroma = Note.chroma(chord.notes[i]);
      if (Number.isNaN(chroma)) return;
      if (iv.startsWith("3") && third === null) third = chroma;
      if (iv.startsWith("5") && fifth === null) fifth = chroma;
    });
  }
  return { third, fifth };
}

/** The voiced note with this chroma: right hand first, then left. */
function findChroma(chroma: number | null, right: Tone[], left: Tone[]): Tone | null {
  if (chroma === null) return null;
  return right.find((t) => t.chroma === chroma) ?? left.find((t) => t.chroma === chroma) ?? null;
}

/** `count` notes taken in order from `from`, wrapping when it runs out. */
function cycle(from: Tone[], count: number): (Tone | null)[] {
  return Array.from({ length: count }, (_, i) => (from.length ? from[i % from.length] : null));
}

/**
 * The notes sounded on beats 2..n of one bar (beat 1 is the bass).
 *   4 beats: rolling bass - fifth - third - fifth, when the voicing has both a
 *            third and a fifth; otherwise the right-hand notes in order.
 *   other:   the right-hand notes, lowest first, skipping the bass's pitch class
 *            so the bar shows the rest of the chord (3 beats: two notes).
 */
function upperBeats(per: number, name: string, bass: Tone | null, right: Tone[], left: Tone[]): (Tone | null)[] {
  const count = per - 1;
  if (count <= 0) return [];
  if (per === 4) {
    const { third, fifth } = thirdAndFifth(name);
    const t = findChroma(third, right, left);
    const f = findChroma(fifth, right, left);
    if (t && f) return [f, t, f];
    return cycle(right, count);
  }
  const rest = bass ? right.filter((t) => t.chroma !== bass.chroma) : right;
  return cycle(rest.length >= 2 ? rest : right, count);
}

/**
 * Turn voiced block chords into a note-sequence: `beatsPerBar` one-beat events
 * per chord. Beat 1 strikes the bass (the lowest left-hand note) and the bass
 * then rings, carried as `held`, for the rest of the bar. A chord that did not
 * parse still gets its `beatsPerBar` events, with nothing struck, so the
 * chord-to-step ratio holds.
 */
export function brokenFigure(steps: VoicedStep[], beatsPerBar: number): NoteEvent[] {
  const per = stepsPerChord(beatsPerBar);
  const out: NoteEvent[] = [];
  for (const step of steps) {
    const left = step.unparseable ? [] : tones(step.left, "left");
    const right = step.unparseable ? [] : tones(step.right, "right");
    const bass = left[0] ?? right[0] ?? null;
    const upper = upperBeats(per, step.name, bass, right, left);
    for (let b = 0; b < per; b++) {
      const struck = b === 0 ? bass : upper[b - 1];
      out.push({
        struck: struck ? [asFigureNote(struck)] : [],
        ...(b > 0 && bass ? { held: [asFigureNote(bass)] } : {}),
        beats: 1,
        label: step.name,
      });
    }
  }
  return out;
}
