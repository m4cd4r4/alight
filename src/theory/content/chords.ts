// Chords. Words copied exactly from docs/theory/PAGES.md.

import type { TheoryPage } from "../types.ts";

export const CHORDS: TheoryPage = {
  id: "chords",
  title: "Chords",
  line: "Play notes together.",
  sections: [
    {
      id: "chords.what",
      heading: "What a chord is",
      text: [
        "A chord is a few notes played together.",
        "Most chords here have three notes.",
        "Press the C pad to hear one.",
      ],
      more: "The notes of this chord are C, E and G.",
      picture: "chords.what.pic",
      alt: "Keys with C, E and G lit, and a pad marked C.",
    },
    {
      id: "chords.build",
      heading: "Play one, skip one",
      text: [
        "Start on C.",
        "Play a key, skip a key, play, skip, play.",
        "You get C, E and G.",
        "That is the C chord.",
      ],
      tryIt: "Do the same from F. Then from G.",
      more: "The note you start on is called the root. The chord is two skips stacked up.",
      picture: "chords.build.pic",
      alt: "Keys with C, E and G lit and the keys between them skipped, with pads for C, F and G.",
    },
    {
      id: "chords.names",
      heading: "Chord names",
      text: [
        "Every chord is built up from one note.",
        "The chord takes its name from that note.",
        "Build from C and the chord is C.",
        "Build from F and the chord is F.",
        "Play shows the name above the keys and above each bar.",
      ],
      more: "With Voicing set to Simple or Full, you may see names like G7. The extra number adds a note.",
      picture: "chords.names.pic",
      alt: "Three chords with their names: C, F and G, each named after its lowest note.",
    },
    {
      id: "chords.major-minor",
      heading: "Major and minor",
      text: [
        "Chords come in two main kinds, major and minor.",
        "Press C.",
        "It is a major chord.",
        "Now move the middle note down one key.",
        "That is C minor, written Cm.",
      ],
      tryIt: "Press C, then Cm. What do you hear?",
      more: "Many people hear major as bright and minor as darker. Counting every key, major is 4 keys up, then 3. Minor is 3 keys up, then 4.",
      picture: "chords.major-minor.pic",
      alt: "The C chord, and the C minor chord with its middle note one key lower.",
    },
    {
      id: "chords.white-keys",
      heading: "Six chords on the white keys",
      text: [
        "Play one, skip one works from any white key.",
        "From C, F and G you get major chords.",
        "From D, E and A you get minor chords.",
        "They are written Dm, Em and Am.",
      ],
      more: "These six are the chord pads in Play for a song in the key of C. From B you get a rarer kind, called diminished.",
      picture: "chords.white-keys.pic",
      alt: "A keyboard with six pads: C, D minor, E minor, F, G and A minor.",
    },
    {
      id: "chords.same-notes",
      heading: "Same notes, new order",
      text: [
        "C, E, G is a C chord.",
        "E, G, C is a C chord too.",
        "So is G, C, E.",
        "Play picks the order that keeps your hand close.",
      ],
      more: "When the lowest note of all is E or G, musicians call the chord an inversion. With Voicing set to Simple or Full, Play names the inversion.",
      picture: "chords.same-notes.pic",
      alt: "The notes C, E and G in three different orders on the keys.",
    },
    {
      id: "chords.two-hands",
      heading: "Chords with two hands",
      text: [
        "In Play, your right hand plays the chord.",
        "Your left hand plays one low note.",
        "The low note matches the name of the chord.",
      ],
      more: "A name like C/E asks for a different low note, here E. You may see these with Voicing set to Simple or Full.",
      picture: "chords.two-hands.pic",
      alt: "A low C in teal for the left hand and C, E and G in amber for the right hand.",
    },
    {
      id: "chords.broken",
      heading: "Broken chords",
      text: [
        "The notes of a chord can come one at a time.",
        "That is a broken chord.",
        "In Play, Broken chords gives you one note on each beat.",
      ],
      more: "Find the switch in More, Broken chords. Low to high in order is also called an arpeggio.",
      picture: "chords.broken.pic",
      alt: "The C chord played together, then one note at a time.",
    },
    {
      id: "chords.song",
      heading: "Three chords, one song",
      text: [
        "C, F and G can carry a whole song.",
        "Sing Twinkle, Twinkle, Little Star.",
        "Press each pad when you reach its word.",
      ],
      more: "Count the white keys up from C. C is 1, F is 4 and G is 5.",
      picture: "chords.song.pic",
      alt: "The first line of Twinkle, Twinkle, Little Star with the chords C, F and G above the words, and a pad for each chord.",
    },
  ],
};
