// Finger numbers. Words copied exactly from docs/theory/PAGES.md.

import type { TheoryPage } from "../types.ts";

export const FINGERS: TheoryPage = {
  id: "fingers",
  title: "Finger numbers",
  line: "Know which finger plays which key.",
  sections: [
    {
      id: "fingers.numbers",
      heading: "Five fingers, five numbers",
      text: [
        "Each finger has a number.",
        "Your thumb is 1.",
        "Your pinky is 5.",
        "The others are 2, 3 and 4 in between.",
      ],
      tryIt: "Wiggle finger 3. Now finger 1. Now finger 5.",
      more: "1 is the thumb and 2 is the pointer finger. 3 is the middle finger, 4 the ring finger and 5 the pinky.",
      picture: "fingers.numbers.pic",
      alt: "A right hand with the fingers numbered 1 to 5, starting at the thumb.",
    },
    {
      id: "fingers.both-hands",
      heading: "Both hands start at the thumb",
      text: [
        "Both thumbs are finger 1.",
        "Both pinkies are finger 5.",
        "Hold your hands side by side.",
        "The two 1s meet in the middle.",
      ],
      more: "Your hands are mirror images, so the numbers run in opposite directions along the keys.",
      picture: "fingers.both-hands.pic",
      alt: "Two hands side by side. On each, the thumb is 1 and the pinky is 5, so the thumbs meet in the middle.",
    },
    {
      id: "fingers.right-hand",
      heading: "Right hand on the keys",
      text: [
        "Put your right thumb on Middle C.",
        "Give each finger its own white key.",
        "Fingers 1, 2, 3, 4, 5 now play C, D, E, F, G.",
        "This spot is called C position.",
      ],
      tryIt: "Play 1, 2, 3, 4, 5 going up. Then come back down: 5, 4, 3, 2, 1.",
      picture: "fingers.right-hand.pic",
      alt: "A right hand over the keys C, D, E, F and G, with fingers 1 to 5, thumb on Middle C.",
    },
    {
      id: "fingers.left-hand",
      heading: "Left hand on the keys",
      text: [
        "Your left hand sits lower down.",
        "Put your left pinky on the C below Middle C.",
        "Fingers 5, 4, 3, 2, 1 now play C, D, E, F, G.",
        "Your thumb lands on G.",
      ],
      more: "This is C position for the left hand.",
      picture: "fingers.left-hand.pic",
      alt: "A left hand over the keys C, D, E, F and G below Middle C, with the pinky, finger 5, on C and the thumb, finger 1, on G.",
    },
    {
      id: "fingers.chords",
      heading: "Fingers for chords",
      text: [
        "Most right-hand chords use fingers 1, 3 and 5.",
        "Fingers 2 and 4 wait above the keys you skip.",
        "In Play, the left hand plays its low note with finger 5.",
      ],
      more: "When the wide gap is on top, as in B, D, G, use fingers 1, 2 and 5. With Voicing set to Full, a four-note chord uses fingers 1, 2, 4 and 5.",
      picture: "fingers.chords.pic",
      alt: "A C chord with fingers 1, 3 and 5 of the right hand and finger 5 of the left hand.",
    },
    {
      id: "fingers.where",
      heading: "Where the numbers show",
      text: [
        "In Play and Lessons, a lit key shows its finger number.",
        "On the staff, the number sits beside its note.",
        "Follow the numbers and your fingers stay untangled.",
      ],
      more: "Turn the numbers on or off in More, Fingering.",
      picture: "fingers.where.pic",
      alt: "A lit key marked 3 and a note on the staff marked 3. Both mean the middle finger.",
    },
    {
      id: "fingers.moving",
      heading: "Moving to new keys",
      text: [
        "Five fingers cover five keys.",
        "For other notes, move your whole hand.",
        "Put your thumb on G.",
        "Now fingers 1 to 5 play G, A, B, C, D.",
        "The numbers stay with your fingers.",
      ],
      more: "This spot is called G position. Pianists also pass the thumb under the hand to reach further.",
      picture: "fingers.moving.pic",
      alt: "The hand moved from C position up to G position, with fingers 1 to 5 on G, A, B, C and D.",
    },
    {
      id: "fingers.shape",
      heading: "A relaxed hand",
      text: [
        "On a real piano, let your fingers curve a little.",
        "Press with your fingertips.",
        "Keep your wrists and shoulders loose.",
      ],
      more: "The thumb is different. It plays on its side.",
      picture: "fingers.shape.pic",
      alt: "A hand from the side with curved fingers, the fingertip on a key and a level, loose wrist.",
    },
  ],
};
