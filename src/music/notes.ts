// Note-name helpers shared by the voicing engine and the keyboard.

/**
 * Map ASCII accidentals to real Unicode glyphs for display (# -> sharp, b -> flat).
 * A b is a flat when no lowercase letter follows it ("Bb", "Bb7", "m7b5", "C/Bb"),
 * or when it follows a root letter that starts a word and a chord quality comes next
 * ("Ebm", "Bbmaj7", "Abdim", "Ebsus4"). Other lowercase b's ("bass", "Abide") stay.
 */
export function prettify(s: string): string {
  return s
    .replace(/#/g, "♯")
    .replace(/(^|[^A-Za-z])([A-G])b(?=(?:m(?:aj|in)?|dim|aug|sus|add)(?![a-z]))/g, "$1$2♭")
    .replace(/b(?![a-z])/g, "♭");
}

/** Pitch-class portion of a scientific note name, e.g. "C#4" -> "C#". */
export function pitchClassOf(note: string): string {
  return note.replace(/-?\d+$/, "");
}

/** Octave number of a scientific note name, e.g. "C#4" -> 4. */
export function octaveOf(note: string): number {
  const m = note.match(/-?\d+$/);
  return m ? parseInt(m[0], 10) : 0;
}

/**
 * A key's name for a screen reader, e.g. "C sharp 4" (the raw "C#4" reads
 * unpredictably). `shown` is the name drawn on the key when it is not the plain
 * one: the key D#4 with "E♭" on it is "E flat 4".
 */
export function spokenNote(name: string, shown?: string): string {
  const plain = pitchClassOf(name);
  const [letter, ...signs] = shown ?? plain;
  const flat = signs.some((x) => x === "♭" || x === "b");
  const accidental = signs.length === 0 ? "" : ` ${signs.length > 1 ? "double " : ""}${flat ? "flat" : "sharp"}`;
  // The octave number changes at C, so C flat is an octave up from its key's own name, and B sharp one down.
  const octave = octaveOf(name) + (letter === "C" && flat ? 1 : letter === "B" && plain[0] === "C" ? -1 : 0);
  return `${letter}${accidental} ${octave}`;
}
