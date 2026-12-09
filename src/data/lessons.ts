// The beginner lessons program - a guided journey for a young child (roughly 5
// to 7). Built entirely on uncopyrightable fundamentals (note names, finger
// numbers, five-finger positions) and public-domain folk tunes, so none of it
// is appropriated from a copyrighted method or course.
//
// Pedagogy is "rote before note": the app lights the key to play with its
// finger number, the child plays it (MIDI or tap), and each unit ends in a
// real public-domain song they can play start to finish. Hands are taught one
// at a time - the youngest beginners read one staff and one hand at once - so
// every step has exactly one target note, which is also what the scorer needs.

import type { Hand, VoicedNote } from "../music/types.ts";

/**
 * One thing the child does in a unit. A discriminated union the runner steps through.
 * `id` is unique within the unit and names the step's voice clip, so keep it when
 * the wording changes.
 */
export type Step = { id: string } & (
  // Play one lit key. `hold` makes it a long note held down for that many beats.
  | { kind: "note"; note: string; finger: number; hand?: Hand; prompt: string; hold?: number }
  // Play several lit keys in order (a finger pattern or a short phrase).
  | { kind: "sequence"; notes: VoicedNote[]; hand?: Hand; prompt: string }
  // Play one key `beats` times with the app's beat: a lit `note`, or any key of
  // the class `only` (Unit 1's black keys). Judged on timing (lessons/beat.ts).
  | { kind: "pulse"; beats: number; note?: string; finger?: number; only?: "black"; hand?: Hand; prompt: string }
  // The app plays a short rhythm on one key (`rhythm` = beats per note); the
  // child plays it back on the same key. Judged on timing (lessons/beat.ts).
  | { kind: "echo"; note: string; finger: number; rhythm: number[]; hand?: Hand; prompt: string }
  // Free play: press `need` keys (optionally only black / only white) to advance.
  | { kind: "explore"; need: number; only?: "black" | "white"; prompt: string }
  // No playing - a friendly instruction the child taps to acknowledge.
  | { kind: "say"; prompt: string; sub?: string }
);

/** The public-domain piece a unit ends on - the child plays it note by note. */
export interface RewardSong {
  title: string;
  notes: VoicedNote[];
  hand?: Hand;
  /** ms per note for the "Listen" demo. Default 560. */
  beat?: number;
}

export interface Unit {
  id: string;
  /** Position in the journey, 1-based. */
  n: number;
  title: string;
  /** Kid-friendly one-line hook. */
  subtitle: string;
  /** Short concept label for the map card. */
  teaches: string;
  /** The keyboard window this unit shows, inclusive scientific pitch. */
  range: { start: string; end: string };
  steps: Step[];
  reward: RewardSong | null;
}

const seq = (notes: [string, number][]): VoicedNote[] => notes.map(([note, finger]) => ({ note, finger }));

export const UNITS: Unit[] = [
  {
    id: "meet-your-hands",
    n: 1,
    title: "Meet Your Hands",
    subtitle: "Finger numbers, black-key groups, and the magic note in the middle.",
    teaches: "Finger numbers and landmarks",
    range: { start: "C4", end: "C5" },
    steps: [
      { id: "welcome", kind: "say", prompt: "Welcome! Let's meet the piano.", sub: "Your thumbs are finger 1, and your pinkies are finger 5." },
      { id: "two-black-keys", kind: "explore", need: 2, only: "black", prompt: "Find a group of TWO black keys and press them both!" },
      { id: "three-black-keys", kind: "explore", need: 3, only: "black", prompt: "Now find a group of THREE black keys. Press all three!" },
      { id: "high-c", kind: "note", note: "C5", finger: 5, prompt: "Press the key on the far right. Hear how HIGH it sounds?" },
      { id: "middle-c", kind: "note", note: "C4", finger: 1, prompt: "The white key just left of the 2 black keys is Middle C. Say hi!" },
      { id: "finger-wiggle", kind: "say", prompt: "Finger wiggle game!", sub: "Wiggle finger 3... now finger 1... now your pinky, finger 5!" },
      { id: "walk-up-cde", kind: "sequence", notes: seq([["C4", 1], ["D4", 2], ["E4", 3]]), prompt: "Walk up with one finger at a time: C, D, E." },
      { id: "black-key-beat", kind: "pulse", beats: 4, only: "black", prompt: "Play any black key with the beat. Tap, tap, tap, tap!" },
      { id: "black-key-song", kind: "explore", need: 6, only: "black", prompt: "Make your own song! Press any black keys you like - they all sound lovely." },
    ],
    reward: null,
  },
  {
    id: "three-magic-notes",
    n: 2,
    title: "Three Magic Notes",
    subtitle: "C, D and E are all you need for your first real song.",
    teaches: "C - D - E and a steady beat",
    range: { start: "C4", end: "C5" },
    steps: [
      { id: "thumb-on-c", kind: "note", note: "C4", finger: 1, prompt: "Thumb on Middle C. Press it!" },
      { id: "pointer-on-d", kind: "note", note: "D4", finger: 2, prompt: "Your pointer finger plays D, right next door to C." },
      { id: "middle-on-e", kind: "note", note: "E4", finger: 3, prompt: "Your middle finger plays E. Press E!" },
      { id: "walk-down-edc", kind: "sequence", notes: seq([["E4", 3], ["D4", 2], ["C4", 1]]), prompt: "Walk down like stairs: E, D, C." },
      { id: "four-taps-on-c", kind: "pulse", note: "C4", finger: 1, beats: 4, prompt: "Four taps on C - steady, like a clock ticking." },
      { id: "song-start", kind: "sequence", notes: seq([["E4", 3], ["D4", 2], ["C4", 1]]), prompt: "Here comes the song: \"Hot cross buns!\"" },
    ],
    reward: {
      title: "Hot Cross Buns",
      notes: seq([
        ["E4", 3], ["D4", 2], ["C4", 1],
        ["E4", 3], ["D4", 2], ["C4", 1],
        ["C4", 1], ["C4", 1], ["C4", 1], ["C4", 1],
        ["D4", 2], ["D4", 2], ["D4", 2], ["D4", 2],
        ["E4", 3], ["D4", 2], ["C4", 1],
      ]),
    },
  },
  {
    id: "the-whole-hand",
    n: 3,
    title: "The Whole Hand",
    subtitle: "All five fingers get to play - hello, C position!",
    teaches: "C position, steps and skips",
    range: { start: "C4", end: "C5" },
    steps: [
      { id: "caterpillar-up", kind: "sequence", notes: seq([["C4", 1], ["D4", 2], ["E4", 3], ["F4", 4], ["G4", 5]]), prompt: "Caterpillar fingers! Press 1, 2, 3, 4, 5 going up." },
      { id: "walk-back-down", kind: "sequence", notes: seq([["G4", 5], ["F4", 4], ["E4", 3], ["D4", 2], ["C4", 1]]), prompt: "Now walk back down: 5, 4, 3, 2, 1." },
      { id: "step-c-d", kind: "sequence", notes: seq([["C4", 1], ["D4", 2]]), prompt: "C to D is right next door - that's a little STEP." },
      { id: "skip-c-e", kind: "sequence", notes: seq([["C4", 1], ["E4", 3]]), prompt: "C to E jumps over D - that's a SKIP! Feel the gap?" },
      { id: "echo-on-c", kind: "echo", note: "C4", finger: 1, rhythm: [1, 0.5, 0.5, 1], prompt: "Listen to the rhythm, then play it back on C." },
      { id: "hold-g", kind: "note", note: "G4", finger: 5, hold: 2, prompt: "Hold G with your pinky and count 1... 2. A long note!" },
      { id: "song-start", kind: "sequence", notes: seq([["C4", 1], ["C4", 1], ["C4", 1], ["D4", 2], ["E4", 3], ["D4", 2]]), prompt: "Try the start of our song: C C C D E D." },
    ],
    reward: {
      title: "Au Clair de la Lune",
      notes: seq([
        ["C4", 1], ["C4", 1], ["C4", 1], ["D4", 2], ["E4", 3], ["D4", 2],
        ["C4", 1], ["E4", 3], ["D4", 2], ["D4", 2], ["C4", 1],
      ]),
    },
  },
  {
    id: "reading-the-map",
    n: 4,
    title: "Reading the Map",
    subtitle: "Notes live on lines - and when they climb, your fingers climb too.",
    teaches: "Treble clef and landmark notes",
    range: { start: "C4", end: "C5" },
    steps: [
      { id: "the-staff", kind: "say", prompt: "Music has a map called the staff.", sub: "The curly treble clef at the start means \"play up here\" - the higher notes." },
      { id: "middle-c-line", kind: "note", note: "C4", finger: 1, prompt: "Middle C sits on its own little line. Thumb on Middle C!" },
      { id: "g-line", kind: "note", note: "G4", finger: 5, prompt: "G sits on a line near the bottom of the staff. Pinky plays G!" },
      { id: "g-beat", kind: "pulse", note: "G4", finger: 5, beats: 8, prompt: "Play G with the beat, eight times." },
      { id: "notes-climb", kind: "sequence", notes: seq([["C4", 1], ["D4", 2], ["E4", 3]]), prompt: "When the notes climb up, your fingers climb up: C, D, E." },
      { id: "read-a-song", kind: "say", prompt: "Now you'll read a whole song!", sub: "Follow the lit keys - that's exactly what the written notes tell your fingers to do." },
    ],
    reward: {
      title: "Lightly Row",
      notes: seq([
        ["G4", 5], ["E4", 3], ["E4", 3], ["F4", 4], ["D4", 2], ["D4", 2], ["C4", 1],
        ["D4", 2], ["E4", 3], ["F4", 4], ["G4", 5], ["G4", 5], ["G4", 5],
      ]),
    },
  },
  {
    id: "left-hand-wakes-up",
    n: 5,
    title: "The Left Hand Wakes Up",
    subtitle: "Your other hand can play too - down in the low notes.",
    teaches: "Left-hand C position",
    range: { start: "C3", end: "G3" },
    steps: [
      { id: "left-thumb-c", kind: "note", note: "C3", finger: 5, hand: "left", prompt: "Your LEFT pinky finds C, down low. Hello, low C!" },
      { id: "left-walk-up", kind: "sequence", notes: seq([["C3", 5], ["D3", 4], ["E3", 3], ["F3", 2], ["G3", 1]]), hand: "left", prompt: "Left hand walks up: 5, 4, 3, 2, 1. Take it slow!" },
      { id: "left-walk-down", kind: "sequence", notes: seq([["G3", 1], ["F3", 2], ["E3", 3], ["D3", 4], ["C3", 5]]), hand: "left", prompt: "And back down: 1, 2, 3, 4, 5." },
      { id: "low-c-beat", kind: "pulse", note: "C3", finger: 5, hand: "left", beats: 4, prompt: "Left pinky on low C. Play it with the beat, four times." },
      { id: "hold-low-g", kind: "note", note: "G3", finger: 1, hand: "left", hold: 4, prompt: "Hold low G with your thumb. Count 1... 2... 3... 4!" },
      { id: "left-hot-cross-buns", kind: "sequence", notes: seq([["E3", 3], ["D3", 4], ["C3", 5]]), hand: "left", prompt: "Remember Hot Cross Buns? Play it with your LEFT hand: E, D, C." },
    ],
    reward: {
      title: "Hot Cross Buns (Left Hand)",
      hand: "left",
      notes: seq([
        ["E3", 3], ["D3", 4], ["C3", 5],
        ["E3", 3], ["D3", 4], ["C3", 5],
        ["C3", 5], ["C3", 5], ["C3", 5], ["C3", 5],
        ["D3", 4], ["D3", 4], ["D3", 4], ["D3", 4],
        ["E3", 3], ["D3", 4], ["C3", 5],
      ]),
    },
  },
  {
    id: "g-is-for-go",
    n: 6,
    title: "G is for Go",
    subtitle: "Move your hand to a new home and the same song sounds brand new.",
    teaches: "G position and transposing",
    range: { start: "F4", end: "D5" },
    steps: [
      { id: "thumb-on-g", kind: "note", note: "G4", finger: 1, prompt: "Find the 3 black keys. The white key just before them is F - the next one up is G. Thumb on G!" },
      { id: "walk-up-g", kind: "sequence", notes: seq([["G4", 1], ["A4", 2], ["B4", 3], ["C5", 4], ["D5", 5]]), prompt: "New home! Walk up: G, A, B, C, D." },
      { id: "step-g-a", kind: "sequence", notes: seq([["G4", 1], ["A4", 2]]), prompt: "G to A is a STEP - right next door (a 2nd)." },
      { id: "skip-g-b", kind: "sequence", notes: seq([["G4", 1], ["B4", 3]]), prompt: "G to B is a SKIP - jump one key (a 3rd)." },
      { id: "echo-on-g", kind: "echo", note: "G4", finger: 1, rhythm: [0.5, 0.5, 1, 1], prompt: "Listen, then play the rhythm back on G." },
      { id: "hot-cross-buns-on-b", kind: "sequence", notes: seq([["B4", 3], ["A4", 2], ["G4", 1]]), prompt: "Hot Cross Buns again - but starting on B! Same shape, new keys." },
    ],
    reward: {
      title: "Mary Had a Little Lamb (in G)",
      notes: seq([
        ["B4", 3], ["A4", 2], ["G4", 1], ["A4", 2], ["B4", 3], ["B4", 3], ["B4", 3],
        ["A4", 2], ["A4", 2], ["A4", 2], ["B4", 3], ["B4", 3], ["B4", 3],
        ["B4", 3], ["A4", 2], ["G4", 1], ["A4", 2], ["B4", 3], ["B4", 3], ["B4", 3], ["B4", 3], ["A4", 2], ["A4", 2], ["B4", 3], ["A4", 2], ["G4", 1],
      ]),
    },
  },
  {
    id: "playing-together",
    n: 7,
    title: "The Big Song",
    subtitle: "Everything you've learned, in one beautiful tune.",
    teaches: "A full piece, loud and soft",
    range: { start: "C4", end: "C5" },
    steps: [
      { id: "learned-so-much", kind: "say", prompt: "You've learned so much!", sub: "Let's play a big, famous tune in C position: Ode to Joy." },
      { id: "first-four", kind: "sequence", notes: seq([["E4", 3], ["E4", 3], ["F4", 4], ["G4", 5]]), prompt: "The first four notes: E, E, F, G." },
      { id: "coming-down", kind: "sequence", notes: seq([["G4", 5], ["F4", 4], ["E4", 3], ["D4", 2]]), prompt: "Coming back down: G, F, E, D." },
      { id: "almost-home", kind: "sequence", notes: seq([["C4", 1], ["C4", 1], ["D4", 2], ["E4", 3]]), prompt: "Almost home: C, C, D, E." },
      { id: "echo-on-e", kind: "echo", note: "E4", finger: 3, rhythm: [1, 1, 0.5, 0.5], prompt: "Listen to the rhythm, then play it back on E." },
      { id: "dynamics", kind: "say", prompt: "One more secret: dynamics!", sub: "Play it LOUD like a giant, then soft like a mouse. Same notes, different feeling." },
    ],
    reward: {
      title: "Ode to Joy",
      notes: seq([
        ["E4", 3], ["E4", 3], ["F4", 4], ["G4", 5], ["G4", 5], ["F4", 4], ["E4", 3], ["D4", 2],
        ["C4", 1], ["C4", 1], ["D4", 2], ["E4", 3], ["E4", 3], ["D4", 2], ["D4", 2],
      ]),
    },
  },
];

export const unitById = (id: string): Unit | undefined => UNITS.find((u) => u.id === id);

/** The id of the unit after this one in the journey, or null at the end. */
export function nextUnitId(id: string): string | null {
  const i = UNITS.findIndex((u) => u.id === id);
  return i >= 0 && i < UNITS.length - 1 ? UNITS[i + 1].id : null;
}
