// The built-in song library: a curated shelf of public-domain songs that ships
// inside the app. No network, no auth, no upstream to rotate, no copyright
// exposure - it cannot be broken by a third-party site, YouTube, or a reboot.
//
// The hand-authored chord data lives in pd-library.ts (kept JSON-free so it is
// unit-testable). Here we add Amazing Grace: its real melody for all six stanzas
// (melodies.ts) over the chords, line starts and words of its bar chart
// (amazing-grace.ts). It plays as a note sequence, so it has no timeline.

import { registerLibrary } from "./library-async.ts";
import { MELODIES, withMelody } from "./melodies.ts";
import { PD_LIBRARY, type LibraryEntry } from "./pd-library.ts";
import { SONG_FORMS } from "./song-forms.ts";

export type { LibraryEntry };

const amazingGraceEntry: LibraryEntry = {
  id: "amazing-grace",
  song: withMelody({ title: "Amazing Grace", artist: "Traditional", capoNote: "", chords: [] }, MELODIES["amazing-grace"], SONG_FORMS["amazing-grace"]),
  timeline: null,
  key: "G",
  license: "Public Domain",
};

export const LIBRARY: LibraryEntry[] = [amazingGraceEntry, ...PD_LIBRARY];
registerLibrary(LIBRARY);
