// The one place that says which parts of the app exist in which build. The hosted
// (public-only) build keeps the song library, the chord-sheet paste, Play and
// Lessons. Anything that needs the local helper, the chord service or a Google
// API only appears in the full app, which a player runs on their own machine.
//
// Components read the constants below, not PUBLIC_ONLY directly, so a new full-only
// feature is added here once and features.test.ts covers it.

import { PUBLIC_ONLY } from "./config.ts";

export interface Features {
  /** Home's "Find chords for any song" search (local helper: yt-dlp + chord service). */
  titleSearch: boolean;
  /** The YouTube search box on the Find screen (/api/youtube-search, Google API). */
  youtubeSearch: boolean;
  /** Paste a YouTube link / upload an audio file (/api/analyze, chord service). */
  mediaImport: boolean;
  /** "Not this version?" on a looked-up song (local helper). */
  versionPicker: boolean;
  /** /s/<videoId> links, which re-analyse a YouTube video on open. */
  sharedSongs: boolean;
}

/** The table for a given flag value. Used by the tests; the app reads the constants below. */
export function featuresFor(publicOnly: boolean): Features {
  const full = !publicOnly;
  return {
    titleSearch: full,
    youtubeSearch: full,
    mediaImport: full,
    versionPicker: full,
    sharedSongs: full,
  };
}

// One exported constant per feature, each a bare `!PUBLIC_ONLY`, on purpose: Rollup folds
// those across modules, so a public-only bundle drops the full-only components and their
// /api callers. An object (FEATURES.x) or a function call (featuresFor(PUBLIC_ONLY)) is
// NOT folded and leaves all of that code in the bundle. features.test.ts keeps these in
// step with featuresFor.
export const TITLE_SEARCH = !PUBLIC_ONLY;
export const YOUTUBE_SEARCH = !PUBLIC_ONLY;
export const MEDIA_IMPORT = !PUBLIC_ONLY;
export const VERSION_PICKER = !PUBLIC_ONLY;
export const SHARED_SONGS = !PUBLIC_ONLY;

/** True for a hand-typed path that only exists in the full app (it redirects Home when the feature is off). */
export function isFullOnlyPath(path: string, sharedSongs: boolean = SHARED_SONGS): boolean {
  return !sharedSongs && /^\/s(\/|$)/.test(path);
}
