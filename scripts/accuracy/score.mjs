// Scoring for the chord accuracy eval. Chords are compared as root + major/minor
// only: the app lights keys from the triad, and extensions (7ths, sus) and
// inversions are where reference charts and recognisers legitimately differ.

const PC = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };
export const COMPARE = 4;

/** "F#m7/C#" -> { pc: 6, minor: true }; null when it is not a chord symbol. */
export function triad(symbol) {
  const m = /^([A-G][#b]?)([^/]*)/.exec(String(symbol).trim());
  if (!m || !(m[1] in PC)) return null;
  const rest = m[2];
  return { pc: PC[m[1]], minor: /^m(?!aj)/.test(rest) || /^min/.test(rest) };
}

/** First `n` chords after dropping no-chord and collapsing consecutive repeats. */
export function opening(symbols, n = COMPARE) {
  const out = [];
  for (const s of symbols) {
    const t = triad(s);
    if (!t) continue;
    const prev = out[out.length - 1];
    if (prev && prev.pc === t.pc && prev.minor === t.minor) continue;
    out.push(t);
    if (out.length === n) break;
  }
  return out;
}

const same = (a, b, shift = 0) => ((a.pc - b.pc - shift) % 12 + 12) % 12 === 0 && a.minor === b.minor;

/**
 * Score one song. `exact`: the first chords match as written. `prefix`: how many
 * leading chords match. `shift`: when the whole shape matches only after moving
 * every chord by N semitones (right progression, wrong key), N; else null.
 */
export function scoreSong(truthSymbols, gotSymbols) {
  const truth = opening(truthSymbols, COMPARE);
  const got = opening(gotSymbols, COMPARE);
  const len = Math.min(truth.length, got.length);
  let prefix = 0;
  while (prefix < len && same(got[prefix], truth[prefix])) prefix++;
  const exact = truth.length > 0 && got.length >= truth.length && prefix === truth.length;
  let shift = null;
  if (!exact && got.length >= truth.length && truth.length > 0) {
    for (let s = 1; s < 12 && shift === null; s++) {
      if (truth.every((t, i) => same(got[i], t, s))) shift = s;
    }
  }
  return { exact, prefix, of: truth.length, shift, foundAt: findRun(truth, opening(gotSymbols, Infinity)) };
}

/**
 * Index in `got` where the whole `truth` run appears, else null. A speech lead-in
 * or a bass-only intro gets misread (Hey Jude's TV video, Stand By Me), which sinks
 * the strict first-chords match while the song's real loop still shows up later.
 */
function findRun(truth, got) {
  if (!truth.length) return null;
  for (let i = 0; i + truth.length <= got.length; i++) {
    if (truth.every((t, j) => same(got[i + j], t))) return i;
  }
  return null;
}

export function summarise(rows) {
  const scored = rows.filter((r) => r.score);
  const n = scored.length;
  return {
    songs: rows.length,
    failed: rows.length - n,
    exact: scored.filter((r) => r.score.exact).length,
    foundInClip: scored.filter((r) => r.score.foundAt !== null).length,
    firstChord: scored.filter((r) => r.score.prefix >= 1).length,
    wrongKeyRightShape: scored.filter((r) => r.score.shift !== null).length,
    meanPrefix: n ? Number((scored.reduce((a, r) => a + r.score.prefix / r.score.of, 0) / n).toFixed(2)) : 0,
  };
}
