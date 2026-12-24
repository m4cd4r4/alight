// Every string on the Free play screen, in one place so the owner can read and
// change them without hunting through components. Short, plain English, for a
// child and a parent. None of them mentions the microphone: that waits until it
// has been tested on a real piano (docs/free-play/PROJECT-PLAN.md, ruling 3).
// copy.test.ts keeps it that way.

export const FREE_PLAY_COPY = {
  /** The page heading. */
  title: "Free play",
  /** The one line before the first note. */
  invite: "Play any notes. They light up, show on the staff, and get a name.",
  /** Under the heading when no MIDI keyboard is wanted or found: the other ways in. */
  ways: "No keyboard? Click the keys, or press keys on your computer.",
  /** Replaces the invite line once a MIDI keyboard is connected. */
  connected: "Keyboard connected. Play!",
  /** The quiet button that asks the browser for MIDI (only where Web MIDI exists). */
  connect: "Connect keyboard",
  connecting: "Connecting",
  noKeyboard: "No keyboard found. Plug one in and try again.",
  blocked: "MIDI was blocked. Allow it in the site settings.",
  /** How long a note goes on: the choices are SUSTAIN_OPTIONS (src/audio/sustain.ts). */
  sustain: "Sustain",
  /** Accessible names for the three pictures. */
  keysLabel: "Piano keys",
  staffLabel: "The notes you are playing, on a staff",
  nameLabel: "What you are playing",
  /** Under the big name when the notes are a chord, a pair, one note or a cluster. */
  oneNote: "One note",
  noName: "These notes have no chord name.",
  /** Shown while the keys are all up and the last notes stay on screen. */
  lastPlayed: "Last played",
} as const;
