// Load view. Pick a library song, bring one from YouTube or an audio file, or
// paste a chord sheet. Every path hands a Song to Play. The paste box is
// first-class, never an apology - it works with no backend at all.

import { useMemo, useState } from "react";
import { MEDIA_IMPORT, YOUTUBE_SEARCH } from "../features.ts";
import { parse } from "../music/parse.ts";
import type { Timeline } from "../music/timeline.ts";
import type { Song } from "../music/types.ts";
import { navigate } from "../router.ts";
import { AppShell } from "../v2/AppShell.tsx";
import { NavTabs } from "../v2/NavTabs.tsx";
import { AnalyzeInput } from "./AnalyzeInput.tsx";
import { BrandMark } from "./BrandMark.tsx";
import { SongLibrary } from "./SongLibrary.tsx";
import { YoutubeSearch } from "./YoutubeSearch.tsx";
import { usePageTitle } from "../page-title.ts";

type LoadHandler = (song: Song, timeline?: Timeline | null) => void;

const go = (to: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  navigate(to);
};

// The same top bar as Home and Lessons.
function TopBar() {
  return (
    <header className="v2-home-bar">
      <a className="v2-home-brand" href="/" aria-label="Alight - home" onClick={go("/")}>
        <BrandMark className="v2-home-mark" />
        <span className="v2-home-name">Alight</span>
      </a>
      <a className="v2-home-barlink" href="/lessons" onClick={go("/lessons")}>
        Lessons
      </a>
    </header>
  );
}

// How many chords the live line under the box lists before it trails off.
const PREVIEW_CHORDS = 8;

function PasteFallback({ onLoad }: { onLoad: LoadHandler }) {
  const sample =
    "[Verse]\nC          G          Am         F\nTwinkle twinkle little star\n\nChords inside the words work too:\n[C]Twinkle twinkle [F]little [C]star";
  const [text, setText] = useState("");
  // Parsed on every change, so the line under the box shows what Alight read
  // before the button is pressed. The parser is cheap; a sheet is a few KB.
  const song = useMemo(() => (text.trim() ? parse(text, { title: "Pasted song" }) : null), [text]);
  const count = song?.chords.length ?? 0;

  return (
    <div className="paste-column">
      <div className="head">
        <h2>Paste a chord sheet</h2>
        <div className="sub">Have a chord sheet already? Paste it here.</div>
      </div>
      <textarea
        className="paste-area"
        placeholder={sample}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="paste-actions">
        <span className="paste-hint paste-found" aria-live="polite">
          {song === null ? (
            "Chords on their own line (C G Am F) or inside the words ([C]Twinkle) both work."
          ) : count === 0 ? (
            "No chords found yet. Put chords on their own line, like C G Am F, or in brackets inside the words, like [C]Twinkle."
          ) : (
            <>
              Found {count} {count === 1 ? "chord" : "chords"}:{" "}
              <strong>
                {song.chords.slice(0, PREVIEW_CHORDS).join(" ")}
                {count > PREVIEW_CHORDS ? " …" : ""}
              </strong>
            </>
          )}
        </span>
        <button
          type="button"
          className="btn-primary"
          disabled={count === 0}
          title={count === 0 ? "Paste a chord sheet first" : undefined}
          onClick={() => song && onLoad(song)}
        >
          Use these chords
        </button>
      </div>
    </div>
  );
}

// Rendered in the V2 shell, which is always dark like Home, Play and Lessons;
// data-theme="dark" themes the kept V1 children.
export function LoadView({ onLoad }: { onLoad: LoadHandler }) {
  usePageTitle("Bring a song");
  return (
    <AppShell tabbar={<NavTabs current="bring" />}>
      <div className="load-page load-page--v2" data-theme="dark">
      <TopBar />
      <div className="load-stage">
        <div className="load-main">
          <div className="heading">
            <h1>Find a song</h1>
            <div className="sub">
              {YOUTUBE_SEARCH
                ? "Pick a free song to learn, search YouTube, or paste a chord sheet you already have."
                : "Pick a free song to learn, or paste a chord sheet you already have."}
            </div>
          </div>

          <SongLibrary onLoad={onLoad} />

          {/* Online features (YouTube search, link and audio import) need a backend;
              the public-only build drops them and keeps the bundled library
              and the client-side chord-sheet paste. */}
          {(YOUTUBE_SEARCH || MEDIA_IMPORT) && (
            <>
              <div className="load-divider" />
              {YOUTUBE_SEARCH && <YoutubeSearch onLoad={onLoad} />}
              {MEDIA_IMPORT && <AnalyzeInput onLoad={onLoad} />}
            </>
          )}
        </div>

        <PasteFallback onLoad={onLoad} />
      </div>
      </div>
    </AppShell>
  );
}
