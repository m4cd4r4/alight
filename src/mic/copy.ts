// Every user-facing string for mic mode, in one place for review. Sentence
// case, plain words (docs/v2/DESIGN-LANGUAGE.md).

export const MIC_COPY = {
  /** Toggle label (Play panel), next to "MIDI". */
  toggle: "Mic",
  requesting: "Asking to use the microphone...",
  calibrating: "Listening to the room. Stay quiet for a second.",
  listening: "Listening. Play the lit keys on your piano.",
  denied: "Mic is blocked. Allow it in your browser's site settings, then try again.",
  unsupported: "This browser can't use the mic here.",
  /** Shown whenever the mic is on: the speaker would otherwise be heard and scored. */
  soundOff: "App sound and clicks are off while the mic listens, so it only hears your piano.",
  /** Lessons: the opt-in link and the on-state line. */
  lessonConnect: "Listen to my piano",
  lessonOn: "Listening to your piano. Key taps stay quiet while the mic is on.",
  lessonStop: "Stop listening",
} as const;
