// Checks that a line of words has as many syllables as its line of the tune has
// notes. Used by tests only: the Play view shows lyrics by line, so nothing at run
// time needs a syllable list. English is counted by a simple rule (vowel groups,
// a silent final e or ed/es dropped) plus a short list of words the rule gets wrong
// as they are sung; a line that still does not fit is a mismatch to look at, not
// an error to hide (a note split in two, a held note over two syllables).

/** Words the rule miscounts, as they are sung in these tunes. */
const SUNG: Record<string, number> = {
  diamond: 2,
  heaven: 2,
  fire: 1,
  hour: 1,
  every: 2,
  evening: 2,
  mary: 2,
  being: 2,
  trouble: 2,
  yonder: 2,
  prayer: 1,
  nightingale: 3,
  traveller: 2,
  flowers: 1,
  flowery: 2,
  opening: 2,
  triumph: 2,
};

/** True when the word's last vowel group is silent: the e of "grace", "saved", "snares". */
function endsSilent(w: string): boolean {
  if (/[^aeiouyl]le[sd]?$/.test(w)) return false; // twinkle, tables, troubled (not called)
  if (/[^aeiouy]e$/.test(w)) return true;
  if (/(?:[sxzcgj]|ch|sh)es$/.test(w)) return false; // graces, horses
  if (/[^aeiouy]es$/.test(w)) return true;
  if (/[td]ed$/.test(w)) return false; // wanted
  return /[^aeiouy]ed$/.test(w);
}

/** Syllables in one English word. */
export function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (SUNG[w] !== undefined) return SUNG[w];
  const n = (w.match(/[aeiouy]+/g) ?? []).length;
  return Math.max(1, n > 1 && endsSilent(w) ? n - 1 : n);
}

/** Syllables in a line of words (hyphens and dashes split words). */
export function lineSyllables(text: string): number {
  return text
    .split(/[\s\-–—]+/)
    .reduce((sum, word) => sum + countSyllables(word), 0);
}
