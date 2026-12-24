// The song picker behind Home's Songs door (/songs). Search is the hero: name a
// song and get its chords. Under it, the song played last (Continue) beside the
// next lesson, the songs this player looked up before, then the built-in library
// shelves. A slim top bar carries the brand (back to the four doors) and a
// Lessons link; phones keep the bottom tab bar. Every string added by this layout
// lives in home-copy.ts.

import { useState } from "react";
import { BrandMark } from "../components/BrandMark.tsx";
import { LIBRARY } from "../data/library.ts";
import { HOME as LESSONS_HOME, pathOf } from "../lessons/course/address.ts";
import { LESSONS } from "../lessons/course/content.ts";
import { MAP_LESSONS } from "../lessons/course/map.ts";
import { nextLesson } from "../lessons/course/progress.ts";
import { readPlaces } from "../lessons/course/store.ts";
import type { Timeline } from "../music/timeline.ts";
import type { Song } from "../music/types.ts";
import { navigate } from "../router.ts";
import { AppShell } from "./AppShell.tsx";
import { HOME_COPY } from "./home-copy.ts";
import { PlayIcon } from "./icons.tsx";
import { NavTabs } from "./NavTabs.tsx";
import { fromRecentSong, readRecent, requestResume } from "./recent.ts";
import { resumable } from "./resume.ts";
import { SongCard, SongShelf } from "./SongShelf.tsx";
import { TitleLookup } from "./TitleLookup.tsx";
import { TITLE_SEARCH } from "../features.ts";
import { usePageTitle } from "../page-title.ts";

type LoadHandler = (song: Song, timeline?: Timeline | null) => void;

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

/** One row on desktop; the full list of 8 is still stored. */
const YOUR_SONGS_SHOWN = 4;

function goLink(to: string) {
  return (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(to);
  };
}

export function Home({ onLoad }: { onLoad: LoadHandler }) {
  usePageTitle("Songs");
  // Read once per visit to Home; every write happens on the way out (a song opens).
  const [recent] = useState(readRecent);
  const [lesson] = useState(() => nextLesson(LESSONS, readPlaces()));
  const lessonPath = lesson ? pathOf(lesson.id) : LESSONS_HOME;
  const resume = resumable(recent, LIBRARY);

  return (
    <AppShell tabbar={<NavTabs current="play" />}>
      <div className="v2-home">
        <header className="v2-home-bar">
          <a className="v2-home-brand" href="/" aria-label="Alight - home" onClick={goLink("/")}>
            <BrandMark className="v2-home-mark" />
            <span className="v2-home-name">Alight</span>
          </a>
          <a className="v2-home-barlink" href="/lessons" onClick={goLink("/lessons")}>
            {HOME_COPY.lessons}
          </a>
        </header>

        {TITLE_SEARCH ? (
          <TitleLookup onLoad={onLoad} recent={recent.searches} />
        ) : (
          <section className="v2-find" aria-labelledby="v2-find-heading">
            <h1 className="v2-find-heading" id="v2-find-heading">
              {HOME_COPY.publicHeading}
            </h1>
            <div className="v2-find-meta">
              <a className="v2-find-bring" href="/find" onClick={goLink("/find")}>
                {HOME_COPY.publicBrowse}
              </a>
            </div>
          </section>
        )}

        <div className="v2-home-cards">
          {resume ? (
            <button
              type="button"
              className="v2-home-card"
              onClick={() => {
                const [song, timeline] = resume.play();
                requestResume();
                onLoad(song, timeline);
              }}
            >
              <span className="v2-home-card-text">
                <span className="v2-home-card-label">{HOME_COPY.continue}</span>
                <span className="v2-home-card-title">{resume.title}</span>
                <span className="v2-home-card-sub">
                  {resume.artist}
                  {resume.progress ? ` · ${resume.progress}` : ""}
                </span>
              </span>
              <span className="v2-home-card-play" aria-hidden="true">
                <PlayIcon size={24} />
              </span>
            </button>
          ) : null}
          <a className="v2-home-card" href={lessonPath} onClick={goLink(lessonPath)}>
            <span className="v2-home-card-text">
              <span className="v2-home-card-label">{HOME_COPY.lessons}</span>
              <span className="v2-home-card-title">{lesson ? HOME_COPY.lessonOf(lesson.n, MAP_LESSONS.length) : HOME_COPY.allLessons}</span>
              {lesson ? <span className="v2-home-card-sub">{lesson.title}</span> : null}
            </span>
            <span className="v2-home-card-go" aria-hidden="true">
              <ArrowIcon />
            </span>
          </a>
        </div>

        {recent.songs.length > 0 ? (
          <section className="v2-shelf" aria-labelledby="v2-your-songs-h">
            <div className="v2-shelf-top">
              <h2 className="v2-shelf-head" id="v2-your-songs-h">
                {HOME_COPY.yourSongs}
              </h2>
            </div>
            <div className="v2-shelf-grid">
              {recent.songs.slice(0, YOUR_SONGS_SHOWN).map((s) => (
                <SongCard
                  key={`${s.title}\u0000${s.artist}`}
                  title={s.title}
                  artist={s.artist}
                  onPlay={() => {
                    const { song, timeline } = fromRecentSong(s);
                    onLoad(song, timeline);
                  }}
                />
              ))}
            </div>
          </section>
        ) : null}

        <SongShelf onLoad={onLoad} />
      </div>
    </AppShell>
  );
}
