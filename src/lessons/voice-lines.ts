// Every line Robin says in the lessons, each with a stable id. The runner shows
// a line's text and plays its recorded clip when one exists. A clip's file name
// carries a hash of the words it speaks, so an edited line stops playing its old
// clip until it is recorded again.

import type { RewardSong, Step, Unit } from "../data/lessons.ts";
import { pitchClassOf, prettify } from "../music/notes.ts";

export interface Line {
  id: string;
  /** What the bubble shows. */
  text: string;
  /** What the clip says, where it differs from the text ("C sharp" for "C♯"). */
  say?: string;
}

export const spoken = (line: Line): string => line.say ?? line.text;

// FNV-1a, 32-bit. Stable across Node and the browser.
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** The file name a line's clip must have: "<id>.<hash of the spoken words>.mp3". */
export const clipFile = (line: Line): string => `${line.id}.${hash(spoken(line))}.mp3`;

// ---- shared lines ---------------------------------------------------------

export const COMMON = {
  nice: { id: "common.nice", text: "Nice!" },
  oops: { id: "common.oops", text: "Oops!" },
  yourTurn: { id: "common.your-turn", text: "Your turn! Play it just like that." },
  youDidIt: { id: "common.you-did-it", text: "You did it!" },
  findLit: { id: "common.find-lit-key", text: "Find the lit key." },
  noLight: { id: "common.no-light", text: "Now play it again without the light!" },
  noLightDone: { id: "common.no-light-done", text: "You did it without the light!" },
  keptBeat: { id: "common.kept-beat", text: "You kept the beat!" },
  listenBeat: { id: "common.listen-beat", text: "Listen to the beat, and try again." },
  holdLonger: { id: "common.hold-longer", text: "Hold it down for the whole count. Try again!" },
  heldIt: { id: "common.held-it", text: "You held it all the way!" },
  goodTry: { id: "common.good-try", text: "Good try! On we go." },
} satisfies Record<string, Line>;

/** What Robin says about a timed step's timing: kept, try again, or moving on. */
export const BEAT_LINES: Line[] = [COMMON.keptBeat, COMMON.listenBeat, COMMON.holdLonger, COMMON.heldIt, COMMON.goodTry, COMMON.yourTurn];

/** Shown, spoken and file-safe forms of a note's letter name, e.g. C#4 -> C♯ / C sharp / c-sharp. */
function noteName(note: string): { shown: string; spoken: string; slug: string } {
  const pc = pitchClassOf(note);
  const accidental = pc[1] === "#" ? "sharp" : pc[1] === "b" ? "flat" : "";
  const spokenName = accidental ? `${pc[0]} ${accidental}` : pc;
  return { shown: prettify(pc), spoken: spokenName, slug: spokenName.toLowerCase().replace(" ", "-") };
}

function noteLine(idPrefix: string, note: string, words: (name: string) => string): Line {
  const n = noteName(note);
  const line: Line = { id: `${idPrefix}-${n.slug}`, text: words(n.shown) };
  if (n.spoken !== n.shown) line.say = words(n.spoken);
  return line;
}

export const thatWas = (note: string): Line => noteLine("note.that-was", note, (n) => `That was ${n}.`);
export const findNote = (note: string): Line => noteLine("note.find", note, (n) => `Find ${n}.`);

// ---- unit lines -----------------------------------------------------------

export const introLine = (unit: Unit): Line => ({ id: `${unit.id}.intro`, text: unit.subtitle });
export const stepLine = (unit: Unit, step: Step): Line => ({ id: `${unit.id}.${step.id}`, text: step.prompt });
export const stepSubLine = (unit: Unit, step: Step): Line | null =>
  step.kind === "say" && step.sub ? { id: `${unit.id}.${step.id}.sub`, text: step.sub } : null;
export const listenLine = (unit: Unit, song: RewardSong): Line => ({ id: `${unit.id}.listen`, text: `Listen to ${song.title}...` });
export const playLine = (unit: Unit, song: RewardSong): Line => ({ id: `${unit.id}.play`, text: `Play ${song.title}!` });
export const doneLine = (unit: Unit): Line => ({ id: `${unit.id}.done`, text: `${unit.title} - done!` });

/** What the runner says on entering a step: the prompt, then a "say" step's second line. */
export function stepVoice(unit: Unit, step: Step): Line[] {
  const sub = stepSubLine(unit, step);
  return sub ? [stepLine(unit, step), sub] : [stepLine(unit, step)];
}

/** The notes a unit asks the child to find (every lit target). */
function targetNotes(unit: Unit): string[] {
  const notes: string[] = [];
  for (const step of unit.steps) {
    if (step.kind === "note" || step.kind === "echo") notes.push(step.note);
    if (step.kind === "pulse" && step.note) notes.push(step.note);
    if (step.kind === "sequence") notes.push(...step.notes.map((n) => n.note));
  }
  if (unit.reward) notes.push(...unit.reward.notes.map((n) => n.note));
  return notes;
}

const CHROMATIC = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/** Every line the lessons can say, once each: the list to record. */
export function allLines(units: Unit[]): Line[] {
  const lines: Line[] = [...Object.values(COMMON), ...CHROMATIC.map(thatWas)];
  for (const unit of units) lines.push(...targetNotes(unit).map(findNote));
  for (const unit of units) {
    lines.push(introLine(unit));
    for (const step of unit.steps) lines.push(...stepVoice(unit, step));
    if (unit.reward) lines.push(listenLine(unit, unit.reward), playLine(unit, unit.reward));
    lines.push(doneLine(unit));
  }
  const seen = new Set<string>();
  return lines.filter((l) => !seen.has(l.id) && Boolean(seen.add(l.id)));
}
