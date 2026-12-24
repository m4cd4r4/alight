// The staff. Words copied exactly from docs/theory/PAGES.md.

import type { TheoryPage } from "../types.ts";

export const STAFF: TheoryPage = {
  id: "staff",
  title: "The staff",
  line: "Read notes on five lines.",
  sections: [
    {
      id: "staff.lines",
      heading: "Five lines",
      text: [
        "Music is written on five lines.",
        "Together they are called a staff.",
        "The round dots are notes.",
        "A note sits on a line or in a space.",
      ],
      more: "A staff has five lines and four spaces. Some people call it a stave.",
      picture: "staff.lines.pic",
      alt: "Five lines with one note on a line and one note in a space.",
    },
    {
      id: "staff.up-down",
      heading: "Up the staff, up the keys",
      text: [
        "A note higher on the staff sounds higher.",
        "On the keys, higher is further right.",
        "When the notes climb, your hand moves right.",
      ],
      tryIt: "Press a key and watch its note.",
      picture: "staff.up-down.pic",
      alt: "Five notes climbing the staff, each joined to its key, C to G.",
    },
    {
      id: "staff.steps",
      heading: "Line, space, line, space",
      text: [
        "Go from a line to the very next space.",
        "That is a step, the next white key.",
        "Line to the next line is a skip.",
        "Space to the next space is a skip too.",
      ],
      more: "Know one note, and steps and skips will take you to the rest.",
      picture: "staff.steps.pic",
      alt: "A step from a line to the next space, and a skip from a line to the next line, each shown on keys below.",
    },
    {
      id: "staff.hands",
      heading: "One staff for each hand",
      text: [
        "Piano music has a top staff and a bottom staff.",
        "The top staff is for your right hand.",
        "The bottom staff is for your left hand.",
        "Play marks the top one with a triangle.",
        "It marks the bottom one with a square.",
      ],
      more: "The pair together is called the grand staff.",
      picture: "staff.hands.pic",
      alt: "Two staffs joined at the left, the top one for the right hand and the bottom one for the left hand.",
    },
    {
      id: "staff.clefs",
      heading: "Clefs",
      text: [
        "Printed music puts a sign at the start of each staff.",
        "The sign is called a clef.",
        "The curly treble clef goes on the top staff.",
        "The bass clef goes on the bottom staff.",
      ],
      more: "The treble clef curls around the line for G. The two dots of the bass clef sit either side of the line for F.",
      picture: "staff.clefs.pic",
      alt: "The triangle and square that Play uses, next to the treble clef and bass clef of printed music.",
    },
    {
      id: "staff.middle-c",
      heading: "Middle C on the staff",
      text: [
        "Middle C sits between the top staff and the bottom staff.",
        "It has its own short line.",
        "Your right hand reads it just below the top staff.",
        "Your left hand reads it just above the bottom staff.",
      ],
      more: "A short extra line is called a ledger line. Very high and very low notes use them too.",
      picture: "staff.middle-c.pic",
      alt: "Middle C written twice, once below the top staff and once above the bottom staff, both joined to the same key.",
    },
    {
      id: "staff.landmarks",
      heading: "Three notes to know first",
      text: [
        "Learn three notes by heart.",
        "Middle C, on its own short line.",
        "G, on the second line up of the top staff.",
        "F, on the second line down of the bottom staff.",
        "Every other note is a few steps away.",
      ],
      more: "G is five white keys up from Middle C, counting both. F is five white keys down.",
      picture: "staff.landmarks.pic",
      alt: "F, Middle C and G on the staff, each joined to its key.",
    },
    {
      id: "staff.bars",
      heading: "Bars",
      text: [
        "Lines down the staff split the music into bars.",
        "Play shows four bars at a time.",
        "Each bar holds one chord or more, named above it.",
        "Press a bar to jump to it.",
      ],
      more: "On a phone, the four bars sit in two rows of two.",
      picture: "staff.bars.pic",
      alt: "Four bars of Play's staff with the chords C, F, G and C, showing a bar line, one bar and a chord name.",
    },
    {
      id: "staff.in-play",
      heading: "The staff in Play",
      text: [
        "Each note has the colour of its hand.",
        "The small number beside a note is its finger number.",
        "A ring shows what to play now.",
        "Notes you have played fade.",
      ],
      more: "Turn the finger numbers on or off in More, Fingering.",
      picture: "staff.in-play.pic",
      alt: "Play's staff with a ring on the chord to play now, faded notes behind it and finger numbers beside the notes.",
    },
  ],
};
