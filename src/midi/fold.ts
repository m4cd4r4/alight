// Small MIDI keyboards (25/32/37 keys) cannot reach both hand windows at once,
// so on one a note counts by name, in any octave. Two pure helpers:
// matchPlayed turns each played note into the target of the same name (so that
// key lights and the score counts it), and foldInto moves a note by octaves into
// the span a small keyboard shows.

import { Note } from "tonal";

/**
 * Each played note that matches a target by name becomes that target; the rest
 * pass through unchanged (they still show, and still count as extra).
 */
export function matchPlayed(played: ReadonlySet<string>, targets: readonly string[]): ReadonlySet<string> {
  if (played.size === 0 || targets.length === 0) return played;
  // Exact hits first, so an octave the player can reach keeps its own key and a
  // second note of the same name goes to the target still unclaimed.
  const out = new Set<string>();
  const rest: string[] = [];
  for (const p of played) (targets.includes(p) ? out.add(p) : rest.push(p));
  for (const p of rest) {
    const c = Note.chroma(p);
    const same = c == null ? [] : targets.filter((t) => Note.chroma(t) === c);
    out.add(same.find((t) => !out.has(t)) ?? same[0] ?? p);
  }
  return out;
}

/** The note moved by whole octaves into [start, end]; unchanged if it cannot fit. */
export function foldInto(note: string, start: string, end: string): string {
  const m = Note.midi(note);
  const lo = Note.midi(start);
  const hi = Note.midi(end);
  if (m == null || lo == null || hi == null) return note;
  let x = m;
  while (x < lo) x += 12;
  while (x > hi) x -= 12;
  if (x < lo) return note;
  return x === m ? note : Note.fromMidiSharps(x);
}

/** foldInto over voiced notes, keeping each note's finger. */
export function foldVoiced<T extends { note: string }>(notes: readonly T[], start: string, end: string): T[] {
  return notes.map((n) => {
    const note = foldInto(n.note, start, end);
    return note === n.note ? n : { ...n, note };
  });
}
