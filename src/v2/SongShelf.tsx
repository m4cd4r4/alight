// V2 song shelves for the Home front door. Renders the built-in public-domain
// library (data-driven, no network) as scannable rows: two curated highlight
// shelves first - "Tunes you already know", "Just for kids" and "Popular in
// games & film" - then the full catalogue grouped by genre. Each song hands straight to Play via the same
// `onLoad` seam every V1 surface uses, so a card tap drops into the (still-V1)
// player during the Wave 2 transition.
//
// A new V2 component rather than a reskin of V1's SongLibrary: that one still
// serves the live LoadView until slice 2c rebuilds import, so it is left alone.

import { useState } from "react";
import {
  GAMES_FILM_SONG_IDS,
  GENRE_ORDER,
  genreOf,
  KIDS_SONG_IDS,
  knownFromLine,
  TUNES_YOU_KNOW,
  TUNES_YOU_KNOW_LABEL,
} from "../data/genres.ts";
import { LIBRARY, type LibraryEntry } from "../data/library.ts";
import type { Timeline } from "../music/timeline.ts";
import type { Song } from "../music/types.ts";
import { HOME_COPY } from "./home-copy.ts";

type LoadHandler = (song: Song, timeline?: Timeline | null) => void;

interface Shelf {
  key: string;
  label: string;
  entries: LibraryEntry[];
  /** Entry id -> the small "You may know it from" line, for the shelf that carries one. */
  nods?: Map<string, string>;
}

/** Library entries for an ordered id list, in that order, skipping any missing. */
function pick(ids: readonly string[]): LibraryEntry[] {
  const order = new Map(ids.map((id, i) => [id, i]));
  return LIBRARY.filter((e) => order.has(e.id)).sort((a, b) => order.get(a.id)! - order.get(b.id)!);
}

function buildShelves(): Shelf[] {
  const curated: Shelf[] = [
    {
      key: "tunes-you-know",
      label: TUNES_YOU_KNOW_LABEL,
      entries: pick(TUNES_YOU_KNOW.map((t) => t.id)),
      nods: new Map(TUNES_YOU_KNOW.map((t) => [t.id, knownFromLine(t)])),
    },
    { key: "kids", label: "Just for kids", entries: pick(KIDS_SONG_IDS) },
    { key: "games-film", label: "Popular in games & film", entries: pick(GAMES_FILM_SONG_IDS) },
  ];
  // "Just for kids" already holds every Children's song (asserted in
  // genres.test.ts), so Home leaves out the Children's genre shelf.
  const byGenre: Shelf[] = GENRE_ORDER.filter((genre) => genre !== "Children's").map((genre) => ({
    key: `genre-${genre}`,
    label: genre,
    entries: LIBRARY.filter((e) => genreOf(e.id) === genre),
  })).filter((s) => s.entries.length > 0);
  return [...curated, ...byGenre];
}

// Pure function of static module data - build once, not per render.
const SHELVES = buildShelves();

/** Songs a shelf shows before "See all". Two rows of four on desktop. */
export const SHELF_PREVIEW = 8;

/**
 * The one song card layout on Home: title (up to two lines, top aligned, always
 * reserving both lines so every card is the same height), then artist with the
 * key as quiet mono text at the right.
 */
export function SongCard({
  title,
  artist,
  meta,
  nod,
  onPlay,
}: {
  title: string;
  artist: string;
  meta?: string;
  /** Optional quiet line under the artist row ("You may know it from: ..."). */
  nod?: string;
  onPlay: () => void;
}) {
  const foot = (
    <span className="v2-song-foot">
      <span className="v2-song-artist">{artist}</span>
      {meta ? <span className="v2-song-key">{meta}</span> : null}
    </span>
  );
  return (
    <button type="button" className="v2-song" onClick={onPlay}>
      <span className="v2-song-title">{title}</span>
      {nod ? (
        <span className="v2-song-lower">
          {foot}
          <span className="v2-song-nod">{nod}</span>
        </span>
      ) : (
        foot
      )}
    </button>
  );
}

function ShelfRow({ shelf, onLoad }: { shelf: Shelf; onLoad: LoadHandler }) {
  const [open, setOpen] = useState(false);
  const more = shelf.entries.length > SHELF_PREVIEW;
  const shown = open || !more ? shelf.entries : shelf.entries.slice(0, SHELF_PREVIEW);
  const gridId = `v2-shelf-${shelf.key}`;
  return (
    <section className="v2-shelf" aria-labelledby={`${gridId}-h`}>
      <div className="v2-shelf-top">
        <h2 className="v2-shelf-head" id={`${gridId}-h`}>
          {shelf.label}
        </h2>
        {more ? (
          <button
            type="button"
            className="v2-shelf-more"
            aria-expanded={open}
            aria-controls={gridId}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? HOME_COPY.showFewer : HOME_COPY.seeAll}
          </button>
        ) : null}
      </div>
      <div className={shelf.nods ? "v2-shelf-grid v2-shelf-grid--nods" : "v2-shelf-grid"} id={gridId}>
        {shown.map((entry) => (
          <SongCard
            key={entry.id}
            title={entry.song.title}
            artist={entry.song.artist}
            meta={entry.key}
            nod={shelf.nods?.get(entry.id)}
            onPlay={() => onLoad(entry.song, entry.timeline)}
          />
        ))}
      </div>
    </section>
  );
}

export function SongShelf({ onLoad }: { onLoad: LoadHandler }) {
  return (
    <div className="v2-shelves">
      {SHELVES.map((shelf) => (
        <ShelfRow key={shelf.key} shelf={shelf} onLoad={onLoad} />
      ))}
      <p className="v2-shelf-note">All public domain - free to play, no account needed.</p>
    </div>
  );
}
