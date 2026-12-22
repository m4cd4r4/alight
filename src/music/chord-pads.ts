// Smart-Chord pads: the diatonic triads of a song's key, for the one-tap chord
// row in the Play view (RESEARCH.md #1, GarageBand Smart Instruments). Given a
// song's chord symbols, detect the most likely major key and return its
// I ii iii IV V vi triads as playable chord symbols the voicing engine can voice.
//
// Pure and dependency-free (parsed here, not via tonal, so it stays unit-testable
// under `node --test` with no import cost): a chord root is a letter + accidentals
// and a minor flag; a major key is scored by how many of the song's chords are
// diatonic to it. See chord-pads.test.ts.

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// Conventional major-key tonic spellings by pitch class (favours common keys:
// sharps up to F#, flats for the rest), used when we only know the key as a PC.
export const MAJOR_TONIC_NAME = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

// Semitone offsets and triad qualities of the major scale degrees.
const SCALE_SEMITONES = [0, 2, 4, 5, 7, 9, 11];
// true = minor triad on this degree; the vii is diminished (handled separately).
const DEGREE_IS_MINOR = [false, true, true, false, false, true];
const DEGREE_ROMAN = ["I", "ii", "iii", "IV", "V", "vi"];

export interface ChordRoot {
  /** Pitch class 0-11 (C=0). */
  pc: number;
  isMinor: boolean;
}

export interface ChordPad {
  /** Roman-numeral degree in the detected key, e.g. "I", "vi". */
  degree: string;
  /** A playable chord symbol the voicing engine understands, e.g. "C", "Am". */
  symbol: string;
}

function accidentalValue(acc: string): number {
  let v = 0;
  for (const ch of acc) v += ch === "#" ? 1 : ch === "b" ? -1 : 0;
  return v;
}

/**
 * Parse a chord symbol's root pitch class and whether it is minor. Returns null
 * for anything without a leading note letter (e.g. "N.C."). Slash chords use the
 * chord root before the slash ("G/B" -> G major); sevenths/sixths keep their
 * triad quality ("G7" -> major, "Am7" -> minor).
 */
export function parseChordRoot(symbol: string): ChordRoot | null {
  const m = /^([A-G])([#b]*)/.exec(symbol.trim());
  if (!m) return null;
  const pc = (((LETTER_PC[m[1]] + accidentalValue(m[2])) % 12) + 12) % 12;
  const rest = symbol.trim().slice(m[0].length);
  // Minor when the quality starts with a lowercase "m"/"min" but not "maj".
  // Case-sensitive on purpose: an uppercase "M" is major-seventh shorthand
  // ("CM7"), not minor.
  const isMinor = /^m(?!aj)/.test(rest);
  return { pc, isMinor };
}

/** Spell the major scale of a tonic name (e.g. "G" -> G A B C D E F#). */
function spellMajorScale(tonicName: string): string[] {
  const tonicLetter = tonicName[0];
  const li = LETTERS.indexOf(tonicLetter as (typeof LETTERS)[number]);
  const tonicPc = (((LETTER_PC[tonicLetter] + accidentalValue(tonicName.slice(1))) % 12) + 12) % 12;
  return SCALE_SEMITONES.map((semi, d) => {
    const letter = LETTERS[(li + d) % 7];
    const targetPc = (tonicPc + semi) % 12;
    let acc = (((targetPc - LETTER_PC[letter]) % 12) + 12) % 12;
    if (acc > 6) acc -= 12; // 11 -> -1 (a flat), so we never spell triple-sharps
    const suffix = acc === 0 ? "" : acc > 0 ? "#".repeat(acc) : "b".repeat(-acc);
    return letter + suffix;
  });
}

/**
 * The major key (as a tonic pitch class 0-11) that best fits the chords: the key
 * whose diatonic triads cover the most of them. Ties resolve toward the key whose
 * tonic is the song's LAST chord (progressions resolve home), then its first
 * chord, then the lower pitch class. Defaults to C when nothing parses.
 */
export function detectMajorKey(symbols: string[]): number {
  const roots = symbols.map(parseChordRoot).filter((r): r is ChordRoot => r !== null);
  if (roots.length === 0) return 0;

  const lastPc = roots[roots.length - 1].pc;
  const firstPc = roots[0].pc;

  let bestKey = 0;
  let bestScore = -1;
  for (let key = 0; key < 12; key++) {
    // Diatonic (pc, isMinor) set for degrees I..vi in this key.
    let score = 0;
    for (const r of roots) {
      for (let d = 0; d < 6; d++) {
        const degreePc = (key + SCALE_SEMITONES[d]) % 12;
        if (r.pc === degreePc && r.isMinor === DEGREE_IS_MINOR[d]) {
          score++;
          break;
        }
      }
    }
    const better =
      score > bestScore ||
      (score === bestScore &&
        // tie-breaks, most-preferred first
        (rank(key, lastPc, firstPc) < rank(bestKey, lastPc, firstPc)));
    if (better) {
      bestScore = score;
      bestKey = key;
    }
  }
  return bestKey;
}

// Lower is preferred: the last chord's key wins, then the first chord's, then
// the lower pitch class.
function rank(key: number, lastPc: number, firstPc: number): number {
  if (key === lastPc) return -200 + key;
  if (key === firstPc) return -100 + key;
  return key;
}

/**
 * The Smart-Chord pads for a song: the six diatonic triads I ii iii IV V vi of
 * the detected major key, as playable chord symbols. vii-diminished is omitted
 * (advanced, and awkward for beginners - the research names "I-vi" pads).
 */
export function diatonicPads(symbols: string[]): ChordPad[] {
  const key = detectMajorKey(symbols);
  const scale = spellMajorScale(MAJOR_TONIC_NAME[key]);
  return DEGREE_ROMAN.map((degree, d) => ({
    degree,
    symbol: DEGREE_IS_MINOR[d] ? `${scale[d]}m` : scale[d],
  }));
}
