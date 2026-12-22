// Names whatever is held down: a chord ("C major", symbol "Am7" or "C/E"), an
// interval ("C and G: a fifth"), a single note, or a cluster with no name. Pure.
// The Free play screen reads it today; the microphone (row 2) and the beginner
// DAW read the same contract, so it is fixed here.
//
// Input: scientific pitch, sharp-spelled as src/midi/decode.ts gives it ("C#4"),
// in any order. Octave doublings collapse to pitch classes. Roots are spelled
// with the chord-pads table (C Db D Eb E F F# G Ab A Bb B); a minor-family chord
// (third a minor third above the root) uses the same table except where a
// sharp root is the usual name: C#m, F#m, G#m, while D# stays Eb (Ebm).
//
// Built on tonal's Chord.detect. Its raw names are not used (they say "CM" and
// offer odd readings such as "Em#5" for E-G-C): each candidate is read back
// through Chord.get, kept only when its interval stack is on the list below, and
// the symbol is rebuilt in the app's own form. Choosing between readings:
//   bass "lowest": a chord whose root is the lowest note wins, then
//                  major/minor triads over the other triads, sevenths, sixths
//                  and extensions; otherwise a slash chord (C/E).
//   bass "none":   the same order without root position (the mic cannot tell the
//                  octave), so C-E-G-A names Am7, not C6; a tie goes to tonal's
//                  first result.

import { Chord, Note } from "tonal";
import { MAJOR_TONIC_NAME } from "./chord-pads.ts";

export type NameChordOptions = { bass: "lowest" | "none" };

export type ChordName =
  | { kind: "chord"; symbol: string; name: string; root: string; bass?: string }
  | { kind: "interval"; notes: [string, string]; name: string }
  | { kind: "note"; note: string }
  | { kind: "notes"; notes: string[] };

/** Same as the major table except where a sharp root is the usual name for a minor chord. */
const MINOR_TONIC_NAME = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"];
const SHARP_NAME = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

interface Kind {
  suffix: string;
  /** The plain-English tail after the root ("major", "minor 7"). */
  words: string;
  /** 0 major/minor triad, 1 other triad, 2 seventh, 3 sixth, 4 extension. */
  rank: number;
  /** The third above the root is minor: spell the root with the minor table. */
  minorFamily: boolean;
}

/** Chord.get(...).intervals, joined, to what the app calls it. Anything else has no name. */
const KINDS: Record<string, Kind> = {
  "1P 3M 5P": { suffix: "", words: "major", rank: 0, minorFamily: false },
  "1P 3m 5P": { suffix: "m", words: "minor", rank: 0, minorFamily: true },
  "1P 3m 5d": { suffix: "dim", words: "diminished", rank: 1, minorFamily: true },
  "1P 3M 5A": { suffix: "aug", words: "augmented", rank: 1, minorFamily: false },
  "1P 2M 5P": { suffix: "sus2", words: "suspended 2", rank: 1, minorFamily: false },
  "1P 4P 5P": { suffix: "sus4", words: "suspended 4", rank: 1, minorFamily: false },
  "1P 3M 5P 7m": { suffix: "7", words: "dominant 7", rank: 2, minorFamily: false },
  "1P 3M 5P 7M": { suffix: "maj7", words: "major 7", rank: 2, minorFamily: false },
  "1P 3m 5P 7m": { suffix: "m7", words: "minor 7", rank: 2, minorFamily: true },
  "1P 3m 5d 7d": { suffix: "dim7", words: "diminished 7", rank: 2, minorFamily: true },
  "1P 3m 5d 7m": { suffix: "m7b5", words: "half-diminished 7", rank: 2, minorFamily: true },
  "1P 3m 5P 7M": { suffix: "mMaj7", words: "minor major 7", rank: 2, minorFamily: true },
  "1P 4P 5P 7m": { suffix: "7sus4", words: "7 suspended 4", rank: 2, minorFamily: false },
  "1P 3M 5P 6M": { suffix: "6", words: "major 6", rank: 3, minorFamily: false },
  "1P 3m 5P 6M": { suffix: "m6", words: "minor 6", rank: 3, minorFamily: true },
  "1P 3M 5P 9M": { suffix: "add9", words: "major add 9", rank: 4, minorFamily: false },
  "1P 3m 5P 9M": { suffix: "madd9", words: "minor add 9", rank: 4, minorFamily: true },
  "1P 3M 5P 7m 9M": { suffix: "9", words: "dominant 9", rank: 4, minorFamily: false },
  "1P 3M 5P 7M 9M": { suffix: "maj9", words: "major 9", rank: 4, minorFamily: false },
  "1P 3m 5P 7m 9M": { suffix: "m9", words: "minor 9", rank: 4, minorFamily: true },
};

const INTERVAL_WORDS = [
  "an octave",
  "a minor second",
  "a major second",
  "a minor third",
  "a major third",
  "a fourth",
  "a tritone",
  "a fifth",
  "a minor sixth",
  "a major sixth",
  "a minor seventh",
  "a major seventh",
];

interface Pitch {
  pc: number;
  /** MIDI number when the note carried an octave. */
  midi: number | null;
}

interface Reading {
  rootPc: number;
  bassPc: number | null;
  kind: Kind;
  slash: boolean;
}

function parse(notes: readonly string[]): Pitch[] {
  const out: Pitch[] = [];
  for (const n of notes) {
    const note = Note.get(n);
    if (note.empty || note.chroma === undefined) continue;
    out.push({ pc: note.chroma, midi: Note.midi(n) });
  }
  return out;
}

/** Distinct pitch classes in the order they first appear (lowest note first when octaves are known). */
function orderedClasses(pitches: Pitch[], lowestFirst: boolean): number[] {
  const list = lowestFirst && pitches.every((p) => p.midi !== null) ? [...pitches].sort((a, b) => a.midi! - b.midi!) : pitches;
  return [...new Set(list.map((p) => p.pc))];
}

function readings(pcs: number[], bass: "lowest" | "none"): Reading[] {
  const tries = bass === "lowest" ? [pcs] : pcs.map((_, i) => [...pcs.slice(i), ...pcs.slice(0, i)]);
  const out: Reading[] = [];
  const seen = new Set<string>();
  for (const order of tries) {
    for (const candidate of Chord.detect(order.map((pc) => SHARP_NAME[pc]))) {
      const chord = Chord.get(candidate);
      if (chord.empty || !chord.tonic) continue;
      const slash = chord.bass !== "";
      // A slash chord's own intervals count from the bass; read the chord before the slash.
      const intervals = slash ? Chord.get(candidate.replace(/\/.*$/, "")).intervals : chord.intervals;
      const kind = KINDS[intervals.join(" ")];
      if (!kind) continue;
      if (bass === "none" && slash) continue; // that chord shows up as root position from another start
      const rootPc = Note.chroma(chord.tonic);
      if (rootPc === undefined) continue;
      const key = `${rootPc}${kind.suffix}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ rootPc, bassPc: slash ? (Note.chroma(chord.bass) ?? null) : null, kind, slash });
    }
  }
  return out;
}

function pick(found: Reading[], bass: "lowest" | "none"): Reading | null {
  if (found.length === 0) return null;
  // Array.prototype.sort is stable, so a tie keeps tonal's order.
  const sorted = [...found].sort((a, b) => {
    if (bass === "lowest" && a.slash !== b.slash) return a.slash ? 1 : -1;
    return a.kind.rank - b.kind.rank;
  });
  return sorted[0];
}

const tableFor = (minorFamily: boolean) => (minorFamily ? MINOR_TONIC_NAME : MAJOR_TONIC_NAME);

export function nameChord(notes: string[], opts: NameChordOptions = { bass: "lowest" }): ChordName | null {
  const pitches = parse(notes);
  const pcs = orderedClasses(pitches, opts.bass === "lowest");
  if (pcs.length === 0) return null;
  if (pcs.length === 1) return { kind: "note", note: MAJOR_TONIC_NAME[pcs[0]] };
  if (pcs.length === 2) {
    const [a, b] = pcs;
    // Upward from the lower note (or from the first named when there are no octaves).
    const gap = (((b - a) % 12) + 12) % 12;
    const names: [string, string] = [MAJOR_TONIC_NAME[a], MAJOR_TONIC_NAME[b]];
    return { kind: "interval", notes: names, name: `${names[0]} and ${names[1]}: ${INTERVAL_WORDS[gap]}` };
  }

  const reading = pick(readings(pcs, opts.bass), opts.bass);
  if (!reading) return { kind: "notes", notes: pcs.map((pc) => MAJOR_TONIC_NAME[pc]) };

  const table = tableFor(reading.kind.minorFamily);
  const root = table[reading.rootPc];
  const bass = opts.bass === "lowest" && reading.slash && reading.bassPc !== null ? table[reading.bassPc] : undefined;
  const symbol = `${root}${reading.kind.suffix}${bass ? `/${bass}` : ""}`;
  const name = `${root} ${reading.kind.words}${bass ? `, ${bass} in the bass` : ""}`;
  return bass ? { kind: "chord", symbol, name, root, bass } : { kind: "chord", symbol, name, root };
}
