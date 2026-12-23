// Renders docs/library/SOURCES.md from the song data and LIBRARY_SOURCES.
// `npm run library:sources` rewrites the file; library-sources.test.ts fails
// when the committed file differs from this output.

import { PD_LIBRARY } from "./pd-library.ts";
import { LIBRARY_SOURCES } from "./library-sources.ts";
import { SONG_FORMS } from "./song-forms.ts";

/** Amazing Grace lives in library.ts (it needs the JSON fixture), so its title is fixed here. */
const TITLES: Record<string, string> = { "amazing-grace": "Amazing Grace" };

export function titleFor(id: string): string {
  return TITLES[id] ?? PD_LIBRARY.find((e) => e.id === id)?.song.title ?? id;
}

const cell = (s: string) => s.replace(/\|/g, "/");
const link = (label: string, url: string) => `[${label}](${url})`;

/** "3/4, 6 verses (source)": the time signature and how many verses play. */
export function formCell(id: string): string {
  const f = SONG_FORMS[id];
  if (!f) return "as written";
  const verses = f.sections
    ? f.sections.filter((s) => s === "Verse").length || f.passes
    : Math.ceil(f.passes / (f.passesPerVerse ?? 1));
  const parts = [f.metre ?? "time not found"];
  if (f.sections?.includes("Verse")) parts.push(`${verses} verses, chorus between verses`);
  else if (f.sections) parts.push(`chorus ${f.passes} times`);
  else parts.push(verses > 1 ? `${verses} verses` : "one pass");
  return parts.join(", ") + (f.versesUrl && verses > 1 ? ` (${link("source", f.versesUrl)})` : "");
}

/** The tunes the Lessons teach. */
const LESSON_PIECES: { title: string; basis: string; url: string }[] = [
  { title: "Hot Cross Buns", basis: "Traditional English street cry; published before 1930.", url: "https://en.wikipedia.org/wiki/Hot_Cross_Buns" },
  { title: "Au Clair de la Lune", basis: "Traditional French song, 18th century.", url: "https://en.wikipedia.org/wiki/Au_Clair_de_la_Lune" },
  { title: "Lightly Row", basis: "Traditional German melody (Haenschen klein), 19th century; English text printed 1847.", url: "https://hymnary.org/text/lightly_row_lightly_rowoer_the_glassy_wa" },
  { title: "Mary Had a Little Lamb", basis: "Sarah Josepha Hale d. 1879, published 1830.", url: "https://en.wikipedia.org/wiki/Mary_Had_a_Little_Lamb" },
  { title: "Ode to Joy", basis: "Beethoven d. 1827, published 1824.", url: "https://en.wikipedia.org/wiki/Ode_to_Joy" },
  { title: "London Bridge Is Falling Down", basis: "Traditional; this tune printed 1879.", url: "https://en.wikipedia.org/wiki/London_Bridge_Is_Falling_Down" },
  { title: "Jingle Bells (refrain)", basis: "James Lord Pierpont d. 1893; this refrain recorded by 1898.", url: "https://en.wikipedia.org/wiki/Jingle_Bells" },
];

export function renderSourcesMarkdown(): string {
  const lines: string[] = [];
  lines.push("# Built-in library: sources");
  lines.push("");
  lines.push("Every song in the built-in library, with the public-domain basis for its music and its lyric.");
  lines.push("");
  lines.push("- Australia: the author died before 1955 (life plus 70 years), or the work is traditional or anonymous.");
  lines.push("- United States: the text was published before 1930.");
  lines.push("- A lyric ships only when a public-domain printing of that text, or a close match, was found and the author meets both rules. Otherwise the song ships without words.");
  lines.push("- Chord progressions are not copyrightable. Melody notation is bundled only for the classical pieces that play note by note, each transcribed from a public-domain score of the work, and for the Lessons pieces. No recording is bundled, and no lyric outside this table and the words under the Lessons tunes.");
  lines.push("");

  const ships = LIBRARY_SOURCES.filter((r) => r.lyricsUrl);
  const chordsOnly = LIBRARY_SOURCES.filter((r) => !r.lyricsUrl);
  lines.push(`Songs: ${LIBRARY_SOURCES.length}. Lyrics ship: ${ships.length}. No lyrics: ${chordsOnly.length}.`);
  lines.push("");
  lines.push("Form: the time signature read from a score of the song, and how many verses play (the chord progression repeats once per verse). A song with no time signature found plays in 4.");
  lines.push("");
  lines.push("| Song | Music | Words | First published | Public-domain basis | Music source | Lyric source | Form | Verdict |");
  lines.push("|---|---|---|---|---|---|---|---|---|");
  for (const r of LIBRARY_SOURCES) {
    const verdict = r.lyricsUrl ? "Lyrics ship" : `No lyrics. ${r.why ?? ""}`.trim();
    lines.push(
      [
        titleFor(r.id),
        r.music,
        r.words ?? "none",
        r.year,
        r.basis,
        link("source", r.musicUrl),
        r.lyricsUrl ? link("source", r.lyricsUrl) : "none shipped",
        formCell(r.id),
        verdict,
      ]
        .map(cell)
        .join(" | ")
        .replace(/^/, "| ")
        .replace(/$/, " |"),
    );
  }
  lines.push("");
  lines.push("## Lessons pieces");
  lines.push("");
  lines.push("The tunes in the Lessons, written out note by note. Some show their traditional words under the notes.");
  lines.push("");
  lines.push("| Piece | Public-domain basis | Source |");
  lines.push("|---|---|---|");
  for (const p of LESSON_PIECES) lines.push(`| ${cell(p.title)} | ${cell(p.basis)} | ${link("source", p.url)} |`);
  lines.push("");
  return lines.join("\n");
}
