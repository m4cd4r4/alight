// A line the lessons speak, with a stable id. Its recorded clip plays when one
// exists. A clip's file name carries a hash of the words it speaks, so an edited
// line stops playing its old clip until it is recorded again. The lines
// themselves are in course/lines.ts.

export interface Line {
  id: string;
  /** What the page shows. */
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
