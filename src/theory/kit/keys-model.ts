// Kit K (keys): the pure geometry and naming behind Theory's keyboard pictures.
// Sizes are those of the Home hero's flat keys (src/hero/HeroStatic.tsx), kept
// in white-key units by src/hero/keys.ts. Unlike the hero, a key's hand is set
// by its pitch here: below Middle C is left, Middle C and above is right.
// React-free, so it runs under node --test (keys-model.test.ts).

import { heroKeys, isBlack, noteName, whiteCount, type Hand, type HeroRange } from "../../hero/keys.ts";

/** White key pitch, face width and height; black key width and height. */
export const KEY_PITCH = 40;
export const KEY_FACE = 37;
export const KEY_H = 150;
export const BLACK_W = 24;
export const BLACK_H = 92;

export const MIDDLE_C = 60;

/** Under this column width (px) a picture uses its narrow range, when it has one. */
export const NARROW_COLUMN = 640;
/** A picture card pads its picture by 16 on each side. */
export const CARD_PAD = 16;

export type KeyState = "rest" | "mark" | "soft" | "dim";

export interface KitKey {
  midi: number;
  /** The engine's sharp spelling, "C#4". */
  note: string;
  black: boolean;
  hand: Hand;
  /** Horizontal centre of the key, in picture units. */
  cx: number;
}

const LETTERS = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const FLATS = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** MIDI number for a scientific pitch, "C4" -> 60, "C#4" or "D♭4" too. */
export function midiOf(name: string): number {
  const m = /^([A-G])([#♯b♭]?)(-?\d+)$/.exec(name);
  if (!m) throw new Error(`not a note: ${name}`);
  const shift = m[2] === "#" || m[2] === "♯" ? 1 : m[2] === "b" || m[2] === "♭" ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + PC[m[1]] + shift;
}

/** A white-to-white range from two note names. */
export function rangeOf(low: string, high: string): HeroRange {
  return { low: midiOf(low), high: midiOf(high) };
}

export function handOf(midi: number): Hand {
  return midi < MIDDLE_C ? "left" : "right";
}

/** The letter shown on a key: "C", or "C♯" for a black key. */
export function letterOf(midi: number): string {
  return LETTERS[((midi % 12) + 12) % 12];
}

/** The flat name of a black key: "D♭". */
export function flatOf(midi: number): string {
  return FLATS[((midi % 12) + 12) % 12];
}

/** The label a screen reader hears, "C sharp 4" as in src/components/Keyboard.tsx. */
export function spokenKey(midi: number): string {
  const l = LETTERS[((midi % 12) + 12) % 12];
  const spelled = l.length > 1 ? `${l[0]} sharp` : l;
  return `${spelled} ${Math.floor(midi / 12) - 1}`;
}

/** Width of a picture of this range, in picture units. */
export function widthOf(range: HeroRange): number {
  return whiteCount(range) * KEY_PITCH;
}

/** Every key in the range, whites and blacks, low to high. */
export function kitKeys(range: HeroRange): KitKey[] {
  return heroKeys(range).map((k) => ({
    midi: k.midi,
    note: noteName(k.midi),
    black: k.black,
    hand: handOf(k.midi),
    cx: k.x * KEY_PITCH,
  }));
}

/** Left and right edge of a key, in picture units. */
export function edgesOf(key: Pick<KitKey, "black" | "cx">): [number, number] {
  const half = (key.black ? BLACK_W : KEY_FACE) / 2;
  return [key.cx - half, key.cx + half];
}

/** The black keys of a range, split into groups of two and three. */
export function blackGroups(range: HeroRange): number[][] {
  const groups: number[][] = [];
  for (let m = range.low; m <= range.high; m++) {
    if (!isBlack(m)) continue;
    const last = groups[groups.length - 1];
    if (last && m - last[last.length - 1] <= 2) last.push(m);
    else groups.push([m]);
  }
  return groups;
}

/** Midi numbers from `low` to `high` inclusive, whites only or all keys. */
export function midisIn(range: HeroRange, whitesOnly = false): number[] {
  const out: number[] = [];
  for (let m = range.low; m <= range.high; m++) if (!whitesOnly || !isBlack(m)) out.push(m);
  return out;
}

/**
 * A size in picture units that renders at least `minPx` on screen when the picture
 * is drawn at `scale` (rendered width / picture width, 1 or less): never smaller
 * than `base`, never larger than `cap`.
 */
export function legibleSize(base: number, minPx: number, scale: number, cap = Infinity): number {
  const s = scale > 0 ? scale : 1;
  return Math.min(cap, Math.max(base, minPx / s));
}

/** True when a picture should use its narrow range at this column width. */
export function isNarrowColumn(columnWidth: number): boolean {
  return columnWidth > 0 && columnWidth < NARROW_COLUMN;
}
