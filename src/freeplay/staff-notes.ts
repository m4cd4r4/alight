// What Free play draws on its grand staff for the chord on screen: each held
// note spelled the way a score would, placed with the same rules as Play's
// staff (placeColumn in src/music/staff-bars.ts: the sharp-or-flat choice, a
// second's head nudged aside, ledger lines), as StaffNotes for drawStaff.
// Pure, so it is tested without rendering (staff-notes.test.ts).
//
// Spelling follows the chord name when there is one (spellChord, so D#-G-A#
// reads Eb G Bb); with no chord name it follows the chord-pads table, so a lone
// black key reads Db, Eb, F#, Ab or Bb.

import { MAJOR_TONIC_NAME } from "../music/chord-pads.ts";
import type { ChordName } from "../music/chord-name.ts";
import { octaveOf } from "../music/notes.ts";
import { accidentalGlyph, spellChord } from "../music/spell.ts";
import { Note } from "tonal";
import { placeColumn, type RawColumn } from "../music/staff-bars.ts";
import { diatonicStep } from "../music/staff.ts";
import type { VoicedNote } from "../music/types.ts";
import { HEAD_RX_G, noteG, type Clef } from "../theory/kit/staff-model.ts";
import type { StaffNote } from "../theory/kit/staff-draw.tsx";
import { handOf } from "./held.ts";

interface Spelled {
  note: string;
  accidental: number;
}

/** Spell `notes` (sharp-named) by the chord-pads table: the usual name for each black key. */
function spellByTable(notes: readonly string[]): Spelled[] {
  return notes.map((n) => {
    const pc = Note.chroma(n);
    if (pc === undefined) return { note: n, accidental: 0 };
    const name = MAJOR_TONIC_NAME[pc];
    const accidental = name.length === 1 ? 0 : name[1] === "b" ? -1 : 1;
    return { note: `${name[0]}${octaveOf(n)}`, accidental };
  });
}

/** `notes` spelled by the chord name when there is one, else by the chord-pads table. */
function spellNotes(notes: readonly string[], chord: ChordName | null): Spelled[] {
  return chord && chord.kind === "chord" ? spellChord(chord.symbol, [...notes]) : spellByTable(notes);
}

/**
 * The label for each key in `labelled`, spelled as the staff spells `notes`
 * (D#4 in an Eb chord reads "E♭"). Keyed by the sharp-spelled note name, as the
 * keyboard names its keys. `labelled` that are not in `notes` use the table.
 */
export function keyLabels(notes: readonly string[], labelled: readonly string[], chord: ChordName | null): Map<string, string> {
  const all = [...new Set([...notes, ...labelled])];
  const spelled = spellNotes(all, chord);
  const out = new Map<string, string>();
  all.forEach((n, i) => {
    if (!labelled.includes(n)) return;
    out.set(n, `${spelled[i].note[0]}${accidentalGlyph(spelled[i].accidental)}`);
  });
  return out;
}

/** How far apart two notes on one staff must be (in letter steps) to share an accidental column. */
const ACC_CLEAR_STEPS = 6;

/**
 * The staff notes for `notes` (sorted or not), all in one column at `x`.
 * `g` is the px per line gap: a nudged head moves 1.7 head widths, as in Play.
 */
export function freePlayStaffNotes(notes: readonly string[], chord: ChordName | null, g: number, x: number): StaffNote[] {
  if (notes.length === 0) return [];
  const voiced: VoicedNote[] = notes.map((note) => ({ note, finger: 0 }));
  const spelledList = spellNotes(notes, chord);
  const spelled = new Map<VoicedNote, Spelled>(voiced.map((v, i) => [v, spelledList[i]]));
  const raw: RawColumn = {
    step: 0,
    notes: voiced.map((note) => ({ note, hand: handOf(note.note) })),
  };
  const placed = placeColumn(raw, spelled);

  const byPitch = new Map<string, Spelled>(voiced.map((v) => [v.note, spelled.get(v)!]));
  // Accidentals on one staff step left in columns so two close notes' signs do not overlap.
  const accCol = new Map<string, number>();
  for (const clef of ["treble", "bass"] as const) {
    const withAcc = placed
      .filter((p) => (p.hand === "right" ? "treble" : "bass") === clef && byPitch.get(p.pitch)!.accidental !== 0)
      .sort((a, b) => diatonicStep(b.spelled) - diatonicStep(a.spelled));
    const lastStep: number[] = []; // per column, the step of the last sign placed in it
    for (const p of withAcc) {
      const step = diatonicStep(p.spelled);
      let col = lastStep.findIndex((s) => s - step >= ACC_CLEAR_STEPS);
      if (col < 0) col = lastStep.length;
      lastStep[col] = step;
      accCol.set(p.pitch, col);
    }
  }

  // A second's head sits a full head width aside, touching its neighbour: Play's smaller nudge overlaps these open heads.
  const shiftPx = 2 * HEAD_RX_G * g;
  return placed.map((p): StaffNote => {
    const clef: Clef = p.hand === "right" ? "treble" : "bass";
    const acc = byPitch.get(p.pitch)!.accidental;
    return {
      key: p.pitch,
      note: p.spelled,
      clef,
      x,
      hand: p.hand,
      open: true,
      ...(acc !== 0 ? { accidental: acc, accCol: accCol.get(p.pitch) ?? 0 } : {}),
      ...(p.dx !== 0 ? { dx: Math.sign(p.dx) * shiftPx } : {}),
    };
  });
}

/** The vertical extent, in g from the upper staff's top line, a set of staff notes needs (heads, ledgers, a ring of room). */
export function staffExtentG(notes: readonly StaffNote[]): { top: number; bottom: number } {
  let top = Infinity;
  let bottom = -Infinity;
  for (const n of notes) {
    const y = noteG(n.note, n.clef);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return { top, bottom };
}
