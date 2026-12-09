// A song's form: how one pass of its progression repeats for every verse, and
// which verse a given step belongs to. Pure data, no React.
//
// A library song stores one pass of its chords (and verse 1's words, each line
// tagged with the chord index it starts on). Playing the whole song repeats that
// pass once per verse, with each verse's own words on the same line positions.

/** One contiguous run of steps that belongs to a named part, e.g. verse 2 of 4. */
export interface SongPart {
  /** Section name shown to the player, e.g. "Verse". */
  name: string;
  /** First step index of this part in the expanded sequence. */
  start: number;
  /** Number of steps in this part. */
  length: number;
  /** 1-based number of this part among parts with the same name. */
  n: number;
  /** How many parts share this name. */
  of: number;
}

export interface LyricLine {
  text: string;
  at: number;
}

export interface ExpandedForm {
  chords: string[];
  lyricLines?: LyricLine[];
  parts: SongPart[];
}

/**
 * Repeat one pass of `chords` `passes` times. `stanzas`, when given, holds the
 * words of every pass (pass 1 first), each split into the same lines as
 * `verse1`, whose `at` positions every pass reuses. A pass with no stanza plays
 * without words. When one verse of the text spans several passes of the tune
 * (`passesPerVerse`), those passes share one part: "Verse 1 of 3" over 4 passes.
 * `sections` names each part in order (default "Verse"), so a refrain sung
 * between verses reads "Chorus 2 of 4" while the verses read "Verse 1 of 3".
 */
export function expandVerses(
  chords: string[],
  passes: number,
  verse1?: LyricLine[],
  stanzas?: string[][],
  passesPerVerse = 1,
  sections?: string[],
): ExpandedForm {
  const n = Math.max(1, Math.floor(passes));
  const per = Math.max(1, Math.floor(passesPerVerse));
  const len = chords.length;
  const out: string[] = [];
  const parts: SongPart[] = [];
  const lines: LyricLine[] = [];
  for (let v = 0; v < n; v++) {
    const start = v * len;
    out.push(...chords);
    if (v % per === 0) parts.push({ name: sections?.[v / per] ?? "Verse", start, length: 0, n: 0, of: 0 });
    parts[parts.length - 1].length += len;
    if (!verse1) continue;
    const words = v === 0 ? verse1.map((l) => l.text) : stanzas?.[v];
    if (!words || words.length !== verse1.length) continue;
    verse1.forEach((l, i) => lines.push({ text: words[i], at: start + l.at }));
  }
  const count: Record<string, number> = {};
  for (const p of parts) p.n = count[p.name] = (count[p.name] ?? 0) + 1;
  for (const p of parts) p.of = count[p.name];
  return { chords: out, ...(verse1 ? { lyricLines: lines } : {}), parts };
}

/** The part a step belongs to, or null when the song has no form or one part. */
export function partAt(parts: SongPart[] | undefined, index: number): SongPart | null {
  if (!parts || parts.length < 2) return null;
  for (const p of parts) if (index >= p.start && index < p.start + p.length) return p;
  return null;
}

/** Index of the part a step belongs to (0 when none). */
export function partIndexAt(parts: SongPart[] | undefined, index: number): number {
  if (!parts) return 0;
  const i = parts.findIndex((p) => index >= p.start && index < p.start + p.length);
  return Math.max(0, i);
}

/** "Verse 2 of 4", or just the name when it occurs once. */
export function partLabel(p: SongPart): string {
  return p.of > 1 ? `${p.name} ${p.n} of ${p.of}` : p.name;
}
