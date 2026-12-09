// Every user-facing string the Home redesign added, in one place so the owner can
// review and change them without hunting through components. Existing strings
// (the search placeholder, "Find chords", the busy/status lines, shelf labels,
// the tab labels) stay where they already lived.

export const HOME_COPY = {
  /** The search hero heading; also labels the search field. */
  findHeading: "Find chords for any song",
  /** Label before the recent-search chips. */
  recent: "Recent",
  /** Quiet link under the search to the import screen (the existing tab label). */
  bringSong: "Bring a song",
  /** Public-only build, where the title search is absent: the hero heading and its link to the Find screen. */
  publicHeading: "Pick a song and play it",
  publicBrowse: "Find a song, or paste a chord sheet",
  /** Top bar link and the label on the lessons card. */
  lessons: "Lessons",
  /** Label on the last-played card. */
  continue: "Continue",
  /** Row of songs the player looked up before. */
  yourSongs: "Your songs",
  /** Shelf toggle: show every song on a shelf, then collapse it again. */
  seeAll: "See all",
  showFewer: "Show fewer",
  /** The glass-keys hero above the doors. "Press" covers mouse, touch and computer keys. Keep the title to one line on a phone (~17 characters). */
  hero: { title: "Light up the keys", line: "Press a key to hear it. Then pick a door." },
  /** The three doors on Home. */
  doors: { lessons: "Lessons", theory: "Theory", play: "Play" },
  doorsLabel: "Choose where to go",
  /** Lessons card position, e.g. "Lesson 3 of 7". */
  chordOf: (n: number, total: number) => `Chord ${n} of ${total}`,
  lessonOf: (n: number, total: number) => `Lesson ${n} of ${total}`,
} as const;
