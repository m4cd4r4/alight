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
