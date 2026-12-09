// What a Continue control resumes: the song played last, if it can still be
// opened. Shared by the three-door Home (the Continue pill) and the song
// picker (the Continue card).

import type { LibraryEntry } from "../data/pd-library.ts";
import type { Timeline } from "../music/timeline.ts";
import type { Song } from "../music/types.ts";
import { HOME_COPY } from "./home-copy.ts";
import { findSong, fromRecentSong, type RecentState } from "./recent.ts";

export interface Resumable {
  title: string;
  artist: string;
  /** "Chord 3 of 24", or null when no position was saved. */
  progress: string | null;
  play: () => [Song, Timeline | null];
}

/**
 * `library` is null while it is still loading (Home loads it on demand); a
 * library song then has nothing to resume yet, and the caller re-renders.
 */
export function resumable(state: RecentState, library: readonly LibraryEntry[] | null): Resumable | null {
  const last = state.last;
  if (!last) return null;
  const progress = last.position && last.total ? HOME_COPY.chordOf(last.position + 1, last.total) : null;
  if (last.libraryId) {
    const entry = library?.find((e) => e.id === last.libraryId);
    return entry ? { title: entry.song.title, artist: entry.song.artist, progress, play: () => [entry.song, entry.timeline] } : null;
  }
  const stored = findSong(state, last);
  if (!stored) return null;
  return {
    title: stored.title,
    artist: stored.artist,
    progress,
    play: () => {
      const { song, timeline } = fromRecentSong(stored);
      return [song, timeline];
    },
  };
}
