// Real melodies for library songs: the tune in the right hand, read from a
// public-domain score (same rules as tune-figures.ts: every note from a score,
// never from memory), with the left-hand chords added from the harmony labels
// (accompany.ts). A song listed here plays its melody once per verse, for the whole
// song, with each verse's words on the notes that sing them.
//
// One entry per song, keyed by its library id. `bars` is ONE pass of the tune in the
// tune-figures.ts bar notation, a pick-up bar first when the tune has one, the last
// bar as printed. Sources go in library-sources.ts.
//
// Kept free of JSON imports so it runs under `node --test`.

import { melody } from "./tune-figures.ts";
import type { SongForm } from "./song-forms.ts";
import type { BarChart } from "../music/bars.ts";
import { expandMelody, harmonyOf, labelFromChart, lineStartsFromChart, lineStartsFromCounts } from "../music/melody-form.ts";
import { AMAZING_GRACE_CHART } from "./amazing-grace.ts";
import type { Song } from "../music/types.ts";

export interface MelodySpec {
  /** One pass of the tune, one string per bar (see tune-figures.ts). Harmony as `@Am` labels, unless `chart` gives it. */
  bars: string[];
  /** Tempo, in quarter-note beats a minute. */
  bpm: number;
  /**
   * Notes in each sung line of the first verse, in order; they add up to the notes of
   * `bars`. A struck chord counts once, a held or tied note once, a rest never.
   */
  lineNotes?: number[];
  /**
   * Extra notes in each sung line beyond its syllables: a syllable held over two notes
   * ("ma-zing~"). Only the syllable check in melodies.test.ts reads it.
   */
  melisma?: number[];
  /**
   * Sung lines, as [verse, line] (both from 1), whose words do not split one syllable to a
   * note (a later verse squeezing in an extra syllable). The reel shows the whole line from
   * the line's first note; the syllable check expects exactly these to differ.
   */
  longLines?: [number, number][];
  /** Which printed line of a stanza each sung line carries, when the tune repeats a line's words (default 0, 1, 2 ...). */
  lineText?: number[];
  /**
   * A hymn whose harmony, line starts and every stanza are already written down as a
   * bar chart (amazing-grace.ts): `bars` then holds notes only, and the chart supplies
   * the labels, `lineNotes` and the words.
   */
  chart?: BarChart;
}

// Sources (every note read from a public-domain score, never from memory; fingering is
// editorial in both):
//  - twinkle-twinkle: Wikipedia's score block for "Twinkle, Twinkle, Little Star"
//    (https://en.wikipedia.org/w/index.php?title=Twinkle,_Twinkle,_Little_Star&action=raw),
//    checked against Mozart's K. 265 theme (Mutopia id 2236, Paris: Porro, plate 79). The
//    harmony is read from Mozart's bass line, two beats to a chord. Twelve bars, the whole
//    tune once per verse; the last two lines repeat the first two lines' words.
//  - amazing-grace: NEW BRITAIN in E. O. Excell's 1900 harmonisation
//    (https://hymnstogod.org/Hymn-Files/Public-Domain-Hymns/A-Hymns/Amazing-Grace-Excell/AmazingGraceExcell.pdf),
//    checked against Wikipedia's score block (https://en.wikipedia.org/w/index.php?title=Amazing_Grace&action=raw);
//    the melody is identical in both. A one-beat pick-up, then 14 bars of 3/4; bar 14 is two
//    beats because the next stanza's pick-up takes the third. Harmony, line starts and
//    stanzas come from AMAZING_GRACE_CHART, whose slash chords carry the score's bass.
//  - ode-to-joy: HYMN TO JOY, four voices (Mutopia id 528,
//    https://www.mutopiaproject.org/ftp/BeethovenLv/ode/ode.ly), moved from G to C and
//    checked against the cello theme of the symphony's finale, bars 92-115, in Wikipedia's
//    score block (https://en.wikipedia.org/w/index.php?title=Symphony_No._9_(Beethoven)&action=raw).
//    The notes are the same in both except bars 12-13, where the symphony ties the E over
//    the bar line and the hymn starts it on the beat; the hymn's rhythm is used. The harmony is
//    the hymn's chord on beats 1 and 3, without sevenths; the last line keeps the second line's
//    chords, as its tune does (the hymn varies them). Sixteen bars, two printed lines to four.
//  - london-bridge: Wikipedia's score block for "London Bridge Is Falling Down"
//    (https://en.wikipedia.org/w/index.php?title=London_Bridge_Is_Falling_Down&action=raw),
//    moved from F to C, every length doubled so a bar has four beats. That page dates the
//    tune to A. H. Rosewig's Illustrated National Songs and Games (1879). The harmony is
//    ours, a chord a bar, as lessons 9 and 13 play it. Eight bars.
//  - jingle-bells: the refrain on the song's Wikipedia page
//    (https://commons.wikimedia.org/wiki/File:Jingle_Bells_refrain_vector.svg, notes read
//    from the MIDI file beside it), moved from G to C, every length doubled. The harmony is
//    the lessons' (10, 11 and 16), three chords only: the score has a D7 where bar 7 keeps C.
//    Sixteen bars, the four printed lines sung twice.
//  - mary-had-a-little-lamb: The Child's Own Music Book, ed. A. E. Wier (New York: Mumil,
//    1918), p. 49 (https://archive.org/details/childsownmusicbo00wier), moved from F to C,
//    every length doubled. The notes are the book's. The rhythm is lesson 5's, even beats: the
//    book holds the first note of "Mary had a" for a beat and a half and gives "its" a short
//    pick-up. The harmony is the lesson's, a chord a bar. Eight bars.
export const MELODIES: Record<string, MelodySpec> = {
  "twinkle-twinkle": {
    bars: [
      "@C C4:1:1 C4:1:1 G4:1:5 G4:1:5",
      "@F A4:1:5 A4:1:5 @C G4:2:5",
      "@G F4:1:4 F4:1:4 @C E4:1:3 E4:1:3",
      "@G D4:1:2 D4:1:2 @C C4:2:1",
      "@C G4:1:5 G4:1:5 @G F4:1:4 F4:1:4",
      "@C E4:1:3 E4:1:3 @G D4:2:2",
      "@C G4:1:5 G4:1:5 @G F4:1:4 F4:1:4",
      "@C E4:1:3 E4:1:3 @G D4:2:2",
      "@C C4:1:1 C4:1:1 G4:1:5 G4:1:5",
      "@F A4:1:5 A4:1:5 @C G4:2:5",
      "@G F4:1:4 F4:1:4 @C E4:1:3 E4:1:3",
      "@G D4:1:2 D4:1:2 @C C4:2:1",
    ],
    bpm: 100,
    lineNotes: [7, 7, 7, 7, 7, 7],
    // The four printed lines, then the first two again for the tune's last two phrases.
    lineText: [0, 1, 2, 3, 0, 1],
    longLines: [[3, 3], [4, 2], [4, 6]],
  },
  "ode-to-joy": {
    bars: [
      "@C E4:1:3 E4:1:3 F4:1:4 G4:1:5",
      "@Am G4:1:5 F4:1:4 @C E4:1:3 D4:1:2",
      "@C C4:1:1 C4:1:1 @G D4:1:2 E4:1:3",
      "@C E4:1.5:3 D4:0.5:2 @G D4:2:2",
      "@C E4:1:3 E4:1:3 F4:1:4 G4:1:5",
      "@Am G4:1:5 F4:1:4 @C E4:1:3 D4:1:2",
      "@C C4:1:1 C4:1:1 @G D4:1:2 E4:1:3",
      "@G D4:1.5:2 C4:0.5:1 @C C4:2:1",
      "@G D4:1:2 D4:1:2 @C E4:1:3 C4:1:1",
      "@G D4:1:2 E4:0.5:3 F4:0.5:4 @C E4:1:3 C4:1:1",
      "@G D4:1:2 E4:0.5:3 F4:0.5:4 @E E4:1:3 D4:1:2",
      "@Am C4:1:1 D4:1:2 @G G3:2:1",
      "@C E4:1:3 E4:1:3 F4:1:4 G4:1:5",
      "@Am G4:1:5 F4:1:4 @C E4:1:3 D4:1:2",
      "@C C4:1:1 C4:1:1 @G D4:1:2 E4:1:3",
      "@G D4:1.5:2 C4:0.5:1 @C C4:2:1",
    ],
    bpm: 100,
    lineNotes: [8, 7, 8, 7, 9, 8, 8, 7],
    // "clouds~ of", "dark~ of": the two eighth notes in bars 10 and 11 carry one syllable.
    melisma: [0, 0, 0, 0, 1, 1, 0, 0],
    longLines: [[2, 2]], // "heaven" on one note
  },
  "london-bridge": {
    bars: [
      "@C G4:1.5:4 A4:0.5:5 G4:1:4 F4:1:3",
      "@C E4:1:2 F4:1:3 G4:2:4",
      "@G D4:1:1 E4:1:2 F4:2:3",
      "@C E4:1:2 F4:1:3 G4:2:4",
      "@C G4:1.5:4 A4:0.5:5 G4:1:4 F4:1:3",
      "@C E4:1:2 F4:1:3 G4:2:4",
      "@G D4:2:2 G4:2:5",
      "@C E4:1:3 C4:3:1",
    ],
    bpm: 100,
    lineNotes: [13, 7, 4],
  },
  "jingle-bells": {
    bars: [
      "@C E4:1:3 E4:1:3 E4:2:3",
      "@C E4:1:3 E4:1:3 E4:2:3",
      "@C E4:1:3 G4:1:5 C4:1.5:1 D4:0.5:2",
      "@C E4:4:3",
      "@F F4:1:4 F4:1:4 F4:1.5:4 F4:0.5:4",
      "@C F4:1:4 E4:1:3 E4:1:3 E4:0.5:3 E4:0.5:3",
      "@C E4:1:3 D4:1:2 D4:1:2 E4:1:3",
      "@G D4:2:2 G4:2:5",
      "@C E4:1:3 E4:1:3 E4:2:3",
      "@C E4:1:3 E4:1:3 E4:2:3",
      "@C E4:1:3 G4:1:5 C4:1.5:1 D4:0.5:2",
      "@C E4:4:3",
      "@F F4:1:4 F4:1:4 F4:1.5:4 F4:0.5:4",
      "@C F4:1:4 E4:1:3 E4:1:3 E4:0.5:3 E4:0.5:3",
      "@G G4:1:5 G4:1:5 F4:1:4 D4:1:2",
      "@C C4:4:1",
    ],
    bpm: 100,
    lineNotes: [6, 5, 7, 8, 6, 5, 7, 7],
    // "sleigh~": the first time, one syllable over the two notes of bar 8.
    melisma: [0, 0, 0, 1, 0, 0, 0, 0],
    lineText: [0, 1, 2, 3, 0, 1, 2, 3],
  },
  "mary-had-a-little-lamb": {
    bars: [
      "@C E4:1:3 D4:1:2 C4:1:1 D4:1:2",
      "@C E4:1:3 E4:1:3 E4:2:3",
      "@G D4:1:2 D4:1:2 D4:2:2",
      "@C E4:1:3 G4:1:5 G4:2:5",
      "@C E4:1:3 D4:1:2 C4:1:1 D4:1:2",
      "@C E4:1:3 E4:1:3 E4:1:3 E4:1:3",
      "@G D4:1:2 D4:1:2 E4:1:3 D4:1:2",
      "@C C4:4:1",
    ],
    bpm: 100,
    lineNotes: [7, 6, 7, 6],
    // The first line, its last words twice more, the first line again, the second line.
    lineText: [0, 1, 0, 2],
    // Verses 2 to 6 start a syllable early ("And everywhere", "He followed").
    longLines: [[2, 1], [2, 3], [3, 1], [3, 3], [4, 1], [4, 3], [5, 1], [5, 3], [6, 1], [6, 3]],
  },
  "amazing-grace": {
    bars: [
      "D4:1:1",
      "G4:2:1 B4:0.5:3 G4:0.5:1",
      "B4:2:3 A4:1:2",
      "G4:2:4 E4:1:2",
      "D4:2:1 D4:1:1",
      "G4:2:1 B4:0.5:3 G4:0.5:1",
      "B4:2:3 A4:1:2",
      "D5:2:5 B4:1:3",
      "D5:1.5:5 B4:0.5:3 D5:0.5:5 B4:0.5:3",
      "G4:2:1 D4:1:1",
      "E4:1.5:2 G4:0.5:4 G4:0.5:4 E4:0.5:2",
      "D4:2:1 D4:1:1",
      "G4:2:1 B4:0.5:3 G4:0.5:1",
      "B4:2:3 A4:1:2",
      "G4:2:1",
    ],
    bpm: 80,
    chart: AMAZING_GRACE_CHART,
    // "A-ma-zing~ grace", "saved a~ wretch", "once~ was~ ... now~ am~", "but~ now": syllables held over two notes.
    melisma: [1, 1, 4, 1],
  },
};

/**
 * The song played as its melody: `figure` is every pass of the tune, `parts` the
 * verses, `lyricLines` the words of every verse on the notes of their lines.
 * `stanzas` is every verse's printed lines (a chart song brings its own).
 */
export function withMelody(song: Song, spec: MelodySpec, form: SongForm, stanzas?: string[][]): Song {
  const authored = melody(spec.bars);
  const pass = spec.chart ? labelFromChart(authored, spec.chart) : authored;
  const lineStarts = spec.chart
    ? lineStartsFromChart(pass, spec.chart)
    : spec.lineNotes
      ? lineStartsFromCounts(spec.lineNotes)
      : undefined;
  const words = spec.chart ? spec.chart.stanzas : stanzas;
  const full = expandMelody({
    pass,
    passes: form.passes,
    passesPerVerse: form.passesPerVerse,
    sections: form.sections,
    beatsPerBar: form.beatsPerBar,
    lineStarts,
    lineText: spec.lineText,
    stanzas: words,
  });
  // The words were placed on chords by the library; they are placed on notes here.
  const base: Song = { ...song };
  delete base.lyricLines;
  return {
    ...base,
    // The progression of one pass, as the tune's own labels read.
    chords: harmonyOf(pass),
    figure: full.figure,
    figureBpm: spec.bpm,
    beatsPerBar: form.beatsPerBar,
    barChords: true,
    parts: full.parts,
    ...(full.lyricLines ? { lyricLines: full.lyricLines } : {}),
  };
}
