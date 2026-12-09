// The chords of Theory's Chords page: which keys each pad lights and plays, which
// white keys "play one, skip one" steps over, and the fixed lines of "Three
// chords, one song". Names and notes are those of docs/theory/PAGES.md. React-free
// (chords-model.test.ts).

import { isBlack } from "../../hero/keys.ts";
import { letterOf, midiOf } from "./keys-model.ts";

export interface ChordDef {
  id: string;
  /** The name on the pad, before prettify(). */
  symbol: string;
  /** What a screen reader says: "D minor", not "Dm". */
  spoken: string;
  /** The keys it plays, low to high. */
  midis: readonly number[];
  /** Text on each lit key, by midi (the letter, unless the chord spells it differently). */
  names: Readonly<Record<number, string>>;
}

function chord(id: string, symbol: string, spoken: string, notes: readonly string[], spelled: Readonly<Record<string, string>> = {}): ChordDef {
  const midis = notes.map(midiOf);
  const names = Object.fromEntries(midis.map((m, i) => [m, spelled[notes[i]] ?? letterOf(m)]));
  return { id, symbol, spoken, midis, names };
}

export const C = chord("C", "C", "C", ["C4", "E4", "G4"]);
export const F = chord("F", "F", "F", ["F4", "A4", "C5"]);
export const G = chord("G", "G", "G", ["G4", "B4", "D5"]);
export const DM = chord("Dm", "Dm", "D minor", ["D4", "F4", "A4"]);
export const EM = chord("Em", "Em", "E minor", ["E4", "G4", "B4"]);
export const AM = chord("Am", "Am", "A minor", ["A4", "C5", "E5"]);
/** C minor: the middle note one key lower, so the black key is spelled E flat. */
export const CM = chord("Cm", "Cm", "C minor", ["C4", "D#4", "G4"], { "D#4": "E♭" });

/** The three chords of chords.build, chords.names and chords.song. */
export const CFG: readonly ChordDef[] = [C, F, G];
/** The six pads of chords.white-keys, in the order Play lists them. */
export const SIX: readonly ChordDef[] = [C, DM, EM, F, G, AM];

/** chords.same-notes: the same three notes in three orders. */
export interface Order {
  id: string;
  label: string;
  midis: readonly number[];
}
export const ORDERS: readonly Order[] = [
  { id: "ceg", label: "C E G", midis: ["C4", "E4", "G4"].map(midiOf) },
  { id: "egc", label: "E G C", midis: ["E4", "G4", "C5"].map(midiOf) },
  { id: "gce", label: "G C E", midis: ["G4", "C5", "E5"].map(midiOf) },
];

/** chords.two-hands: a low C for the left hand, then C E G for the right. */
export const TWO_HANDS_MIDIS: readonly number[] = ["C3", "C4", "E4", "G4"].map(midiOf);
/** Finger chips on those keys: left pinky 5, right thumb 1, middle finger 3, pinky 5. */
export const TWO_HANDS_CHIPS: Readonly<Record<number, number>> = {
  [midiOf("C3")]: 5,
  [midiOf("C4")]: 1,
  [midiOf("E4")]: 3,
  [midiOf("G4")]: 5,
};

/** chords.broken: C, E, G, E, one note a beat. */
export const BROKEN_ORDER: readonly number[] = ["C4", "E4", "G4", "E4"].map(midiOf);
/** How long a broken chord holds each beat (the app's 600ms). */
export const BROKEN_BEAT_MS = 600;

/** The white keys a chord steps over: between its lowest and highest key, and not in it. */
export function skippedKeys(midis: readonly number[]): number[] {
  const lo = Math.min(...midis);
  const hi = Math.max(...midis);
  const out: number[] = [];
  for (let m = lo + 1; m < hi; m++) if (!isBlack(m) && !midis.includes(m)) out.push(m);
  return out;
}

/** The chord pad whose lit keys are `midis`, or undefined. */
export const chordById = (id: string, list: readonly ChordDef[]): ChordDef | undefined => list.find((c) => c.id === id);

// ---- chords.song --------------------------------------------------------------------

export interface SongWord {
  /** The chord pressed at this word, if one is. */
  chord?: string;
  text: string;
}

/** "Twinkle, Twinkle, Little Star": one card per bar, each chord above the first word it goes with. */
export const SONG_BARS: readonly (readonly SongWord[])[] = [
  [{ chord: "C", text: "Twinkle, twinkle" }],
  [
    { chord: "F", text: "little" },
    { chord: "C", text: "star" },
  ],
  [
    { chord: "F", text: "How I" },
    { chord: "C", text: "wonder" },
  ],
  [
    { chord: "G", text: "what you" },
    { chord: "C", text: "are" },
  ],
];
