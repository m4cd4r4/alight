// The built-in library picker on the Load view: a shelf of public-domain songs
// that always work, with no network or upstream dependency. Grouped by genre so
// the ~40-song shelf is scannable; each row hands its song straight to Play via
// the same onLoad seam the rest of the view uses.

import { LIBRARY } from "../data/library.ts";
import { GENRE_ORDER, genreOf, knownFromLine, TUNES_YOU_KNOW, TUNES_YOU_KNOW_LABEL } from "../data/genres.ts";
import type { LibraryEntry } from "../data/pd-library.ts";
import type { Timeline } from "../music/timeline.ts";
import type { Song } from "../music/types.ts";

type LoadHandler = (song: Song, timeline?: Timeline | null) => void;

function SongRow({ entry, onLoad, nod }: { entry: LibraryEntry; onLoad: LoadHandler; nod?: string }) {
  return (
    <button type="button" className="pck-song-row" onClick={() => onLoad(entry.song, entry.timeline)}>
      <span className="title">{entry.song.title}</span>
      <span className="artist">{entry.song.artist}</span>
      <span className="key">{entry.key}</span>
      {nod ? <span className="nod">{nod}</span> : null}
    </button>
  );
}

export function SongLibrary({ onLoad }: { onLoad: LoadHandler }) {
  // "Tunes you already know" first (a curated, ordered list that repeats songs
  // from their genre below), then the genres.
  const tunes = TUNES_YOU_KNOW.flatMap((tune) => {
    const entry = LIBRARY.find((e) => e.id === tune.id);
    return entry ? [{ entry, nod: knownFromLine(tune) }] : [];
  });
  const sections = [
    { genre: TUNES_YOU_KNOW_LABEL, rows: tunes },
    ...GENRE_ORDER.map((genre) => ({
      genre: genre as string,
      rows: LIBRARY.filter((entry) => genreOf(entry.id) === genre).map((entry) => ({ entry, nod: undefined as string | undefined })),
    })),
  ].filter((section) => section.rows.length > 0);

  return (
    <div className="song-library">
      <div className="t-label-caps song-library-label">Free songs to learn</div>
      <div className="song-library-list">
        {sections.map(({ genre, rows }) => (
          <div className="song-genre" key={genre} role="group" aria-label={genre}>
            <div className="song-genre-head t-label-caps" aria-hidden="true">{genre}</div>
            {rows.map(({ entry, nod }) => (
              <SongRow key={entry.id} entry={entry} onLoad={onLoad} nod={nod} />
            ))}
          </div>
        ))}
      </div>
      <div className="song-library-note">All public domain - free to play and learn, no account needed.</div>
    </div>
  );
}
