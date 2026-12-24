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
  hero: {
    title: "Light up the keys",
    line: "Plug in a MIDI keyboard and play, or tap the keys. Then pick a door.",
    /** For screen readers only: on screen, the keys tip towards the player instead. */
    connected: "Keyboard connected. Play!",
    /** The quiet button that asks the browser for MIDI (only where Web MIDI exists). */
    connect: "Connect keyboard",
    connecting: "Connecting",
    /** Muted notes under the line, after the player tried to connect. */
    noKeyboard: "No keyboard found. Plug one in and try again.",
    blocked: "MIDI was blocked. Allow it in the site settings.",
    /** Takes the title's place once there is something to go back to. */
    resume: "Resume",
  },
  /** Under Resume: where it goes. A song is its title alone. */
  lessonAt: (n: number, title: string) => `Lesson ${n}: ${title}`,
  theoryAt: (section: string) => `Theory: ${section}`,
  /** Under a door's name, once there is progress. */
  lessonsDone: (n: number, total: number) => `${n} of ${total} lessons`,
  sectionsRead: (n: number, total: number) => `${n} of ${total} sections`,
  /** The four doors on Home. */
  doors: { lessons: "Lessons", theory: "Theory", songs: "Songs", freePlay: "Free play" },
  doorsLabel: "Choose where to go",
  /** Quiet footer link on Home to the public repository (AGPL-3.0 section 13: a hosted copy offers its source). */
  sourceCode: "Source code",
  sourceUrl: "https://github.com/m4cd4r4/alight",
  /** Lessons card position, e.g. "Lesson 3 of 18". */
  chordOf: (n: number, total: number) => `Chord ${n} of ${total}`,
  lessonOf: (n: number, total: number) => `Lesson ${n} of ${total}`,
  /** The same card once every lesson is done. */
  allLessons: "All lessons",
} as const;
