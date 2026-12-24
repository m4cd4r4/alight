// Notes and rhythm. Words copied exactly from docs/theory/PAGES.md.
// rhythm.beat's Try it is the line PAGES.md gives for when its button is built
// (rhythm.beat.play): the button exists since intro row 2, slice B.

import type { TheoryPage } from "../types.ts";

export const RHYTHM: TheoryPage = {
  id: "rhythm",
  title: "Notes and rhythm",
  line: "Feel the beat. Play long notes and short notes.",
  sections: [
    {
      id: "rhythm.note",
      heading: "What a note is",
      text: [
        "A note is one musical sound.",
        "It can be high or low.",
        "It can be long or short.",
        "This page is about long and short.",
      ],
      tryIt: "Press each picture and listen.",
      more: "High and low are on the pages The keyboard and The staff.",
      picture: "rhythm.note.pic",
      alt: "Four small pictures: a high note, a low note, a long note and a short note.",
    },
    {
      id: "rhythm.beat",
      heading: "The beat",
      text: [
        "Music has a beat.",
        "The beat is steady, like footsteps.",
        "You can clap it or walk to it.",
      ],
      tryIt: "Press the button and clap with the dots.",
      more: "In Play, More, Metronome ticks the beat for you.",
      picture: "rhythm.beat.pic",
      alt: "Eight evenly spaced dots, one for each beat.",
    },
    {
      id: "rhythm.counting",
      heading: "Counting the beat",
      text: [
        "We count beats to keep our place.",
        "Many songs count 1, 2, 3, 4, over and over.",
        "Each group is one bar.",
      ],
      tryIt: "Press Listen and count out loud.",
      more: "Some songs count in threes: 1, 2, 3. Amazing Grace is one of them. Printed music shows the count with two numbers at the start, called the time signature.",
      picture: "rhythm.counting.pic",
      alt: "Twelve beats in three groups of four, counted 1, 2, 3, 4, with one group labelled one bar.",
    },
    {
      id: "rhythm.long-short",
      heading: "Long notes and short notes",
      text: [
        "Some notes last one beat.",
        "Some last longer: hold the key and keep counting.",
        "Some are quick, with two in one beat.",
        "The pattern of long and short is the rhythm.",
      ],
      tryIt: "Press a tune and sing along. Which note lasts longest?",
      picture: "rhythm.long-short.pic",
      alt: "The first line of Twinkle, Twinkle, Little Star as six short notes and one long note, and a line of Hot Cross Buns as eight quick notes.",
    },
    {
      id: "rhythm.lengths",
      heading: "Note shapes in printed music",
      text: [
        "Printed music shows how long each note lasts.",
        "Look at the shape of the note.",
        "An open note is long.",
        "A filled note is shorter.",
        "A flag, or a line joining two notes, makes it shorter still.",
      ],
      tryIt: "Press Listen. Count how long each note lasts.",
      more: "A whole note (semibreve) lasts 4 beats. A half note (minim) lasts 2. A quarter note (crotchet) lasts 1. An eighth note (quaver) lasts half a beat. A rest is a silence that you count.",
      picture: "rhythm.lengths.pic",
      alt: "Four note shapes with their lengths: 4 beats, 2 beats, 1 beat and half a beat.",
    },
    {
      id: "rhythm.dotted",
      heading: "Dotted notes",
      text: [
        "A dot after a note makes it longer.",
        "It is then called a dotted note.",
        "The dot adds half of the note's length.",
        "One beat becomes one and a half.",
        "A quick note often comes next.",
      ],
      tryIt: "Press London Bridge. Which note has the dot?",
      more: "A half note with a dot lasts 3 beats: 2, and half of 2. A quarter note with a dot lasts 1 and a half.",
      picture: "rhythm.dotted.pic",
      alt: "A note of 1 beat, and the same note with a dot, 1 and a half beats. Under them, the start of London Bridge as long and short notes.",
    },
    {
      id: "rhythm.in-play",
      heading: "Rhythm in Play",
      text: [
        "On Play's staff, the notes show which keys to press.",
        "The ring moves on when it is time.",
      ],
      more: "A song with no set speed waits for you. Press Space, or the round next button, to step on.",
      picture: "rhythm.in-play.pic",
      alt: "Two bars of Play's staff, shown twice. The ring is on the first bar, then on the second.",
    },
    {
      id: "rhythm.count-in",
      heading: "The count-in",
      text: [
        "A count-in gives you the beat before the song starts.",
        "You hear and see the count.",
        "Then it is your turn to play.",
      ],
      tryIt: "Press Listen. Clap when it is your turn.",
      more: "Turn it on in More, Count-in.",
      picture: "rhythm.count-in.pic",
      alt: "Four counted beats labelled count-in, then four notes labelled you play.",
    },
    {
      id: "rhythm.speed",
      heading: "Fast and slow",
      text: [
        "The beat can be fast or slow.",
        "How fast it goes is called the tempo.",
        "Start slow.",
        "Speed up when your fingers know the way.",
      ],
      tryIt: "Press Slow and walk to it. Then press Fast.",
      more: "In Play, More, Speed slows a song to as little as a quarter of its speed. Tempo is counted in beats per minute, or bpm.",
      picture: "rhythm.speed.pic",
      alt: "Two rows of beats the same length: four beats in the slow row and eight in the fast row.",
    },
  ],
};
