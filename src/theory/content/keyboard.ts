// The keyboard. Words copied exactly from docs/theory/PAGES.md.

import type { TheoryPage } from "../types.ts";

export const KEYBOARD: TheoryPage = {
  id: "keyboard",
  title: "The keyboard",
  line: "Find any note on the keys.",
  sections: [
    {
      id: "keyboard.keys",
      heading: "White keys and black keys",
      text: [
        "A piano has white keys and black keys.",
        "Each key plays one note.",
        "Press any key and listen.",
      ],
      more: "A full piano has 88 keys: 52 white and 36 black. This small keyboard shows the ones near the middle.",
      picture: "keyboard.keys.pic",
      alt: "A piano keyboard with white keys and black keys.",
    },
    {
      id: "keyboard.high-low",
      heading: "Low on the left, high on the right",
      text: [
        "Keys on the left sound low.",
        "Keys on the right sound high.",
        "Moving right is called going up.",
      ],
      tryIt: "Press the key on the far left. Then press the one on the far right.",
      more: "How high or low a note sounds is called its pitch.",
      picture: "keyboard.high-low.pic",
      alt: "A keyboard with an arrow under it from low on the left to high on the right.",
    },
    {
      id: "keyboard.black-keys",
      heading: "Twos and threes",
      text: [
        "Look at the black keys.",
        "They come in groups of two and groups of three.",
        "Two, three, two, three, all the way along.",
        "The groups help you find every note.",
      ],
      tryIt: "Press a group of two. Then press a group of three.",
      picture: "keyboard.black-keys.pic",
      alt: "A keyboard with the black keys bracketed in groups of two and three.",
    },
    {
      id: "keyboard.middle-c",
      heading: "Middle C",
      text: [
        "Find a group of two black keys.",
        "The white key just left of it is C.",
        "The C in the middle of the piano is Middle C.",
        "Many songs start here.",
      ],
      more: "Musicians also call it C4. It is the fourth C from the left on a full piano.",
      picture: "keyboard.middle-c.pic",
      alt: "A keyboard with Middle C lit, just left of a group of two black keys.",
    },
    {
      id: "keyboard.names",
      heading: "Seven letters",
      text: [
        "White keys have letter names.",
        "There are only seven: A, B, C, D, E, F and G.",
        "After G, the letters start again at A.",
      ],
      tryIt: "Start on Middle C. Walk up one key at a time: C, D, E, F, G, A, B, C.",
      more: "D sits between the two black keys. F is just left of the three black keys.",
      picture: "keyboard.names.pic",
      alt: "One octave of keys with the letters C, D, E, F, G, A, B and C on the white keys.",
    },
    {
      id: "keyboard.octave",
      heading: "The pattern repeats",
      text: [
        "After B comes another C.",
        "It sounds like the first C, only higher.",
        "From one C to the next C is an octave.",
      ],
      tryIt: "Press Middle C. Then press the next C up. Hear how they match.",
      more: "An octave has twelve different keys: seven white and five black. Then the pattern starts again.",
      picture: "keyboard.octave.pic",
      alt: "Two octaves of keys with each C lit and the distance between them labelled octave.",
    },
    {
      id: "keyboard.steps-skips",
      heading: "Steps and skips",
      text: [
        "From one white key to the next is a step.",
        "Jump over one white key and that is a skip.",
        "C to D is a step.",
        "C to E is a skip.",
      ],
      tryIt: "Play C, D, E. Then play C, E, G.",
      more: "A step is also called a 2nd. A skip is also called a 3rd.",
      picture: "keyboard.steps-skips.pic",
      alt: "Keys C to G with short arrows for steps above and longer arrows for skips below.",
    },
    {
      id: "keyboard.sharps-flats",
      heading: "Black key names",
      text: [
        "Black keys take their names from their neighbours.",
        "Just right of C is C sharp, written C♯.",
        "The same key is just left of D.",
        "So it has a second name: D flat, written D♭.",
      ],
      more: "Sharp means the very next key up. Flat means the very next key down. That smallest move is called a semitone.",
      picture: "keyboard.sharps-flats.pic",
      alt: "One octave of keys with two names on each black key, such as C sharp and D flat.",
    },
    {
      id: "keyboard.two-hands",
      heading: "Two hands, two colours",
      text: [
        "Your left hand plays the low keys.",
        "Your right hand plays the high keys.",
        "Alight shows the left hand in teal, with a square.",
        "It shows the right hand in amber, with a triangle.",
      ],
      more: "In Play, the Hands layout gives each hand its own keyboard. The Full layout shows one long keyboard.",
      picture: "keyboard.two-hands.pic",
      alt: "A keyboard with the low half in teal for the left hand and the high half in amber for the right hand.",
      seeAlso: "fingers.numbers",
    },
  ],
};
