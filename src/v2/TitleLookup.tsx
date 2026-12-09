// The search hero on Home: name a song, get its opening chords and the keys to
// start on. Talks to the local helper (scripts/local-helper.mjs), so it only works
// on the player's own machine; the error says how to start it. Recent searches
// sit under the field as quiet chips - tapping one runs that search again.

import { useEffect, useRef, useState } from "react";
import type { Timeline } from "../music/timeline.ts";
import type { Song } from "../music/types.ts";
import { navigate } from "../router.ts";
import { openingChordsForTitle } from "../youtube/title-chords.ts";
import { useLookupSignal } from "../youtube/useLookupSignal.ts";
import { HOME_COPY } from "./home-copy.ts";
import { recordSearch } from "./recent.ts";

type LoadHandler = (song: Song, timeline?: Timeline | null) => void;

/** How many recent searches show as chips. */
const CHIP_COUNT = 3;

/** Desktop only: a fine pointer that can hover. Touch screens skip autofocus so no keyboard pops up. */
function wantsAutofocus(): boolean {
  try {
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  } catch {
    return false;
  }
}

export function TitleLookup({ onLoad, recent = [] }: { onLoad: LoadHandler; recent?: readonly string[] }) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const startLookup = useLookupSignal();
  const input = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (wantsAutofocus()) input.current?.focus();
  }, []);

  async function run(raw: string) {
    const q = raw.trim();
    if (!q || busy) return;
    const signal = startLookup();
    setBusy(true);
    setError("");
    const result = await openingChordsForTitle(q, signal);
    // The player left Home while this ran: do not load the song over theirs.
    if (signal.aborted) return;
    setBusy(false);
    if (result.ok) {
      recordSearch(q);
      onLoad(result.song, result.timeline);
    } else setError(result.error);
  }

  function go(e: React.FormEvent) {
    e.preventDefault();
    void run(query);
  }

  const chips = recent.slice(0, CHIP_COUNT);

  return (
    <form className="v2-find" onSubmit={go}>
      <h1 className="v2-find-heading" id="v2-find-heading">
        {HOME_COPY.findHeading}
      </h1>
      <div className="v2-find-row">
        <input
          ref={input}
          id="v2-title-q"
          className="v2-find-input"
          type="text"
          value={query}
          placeholder="Song and artist, e.g. Let It Be Beatles"
          aria-labelledby="v2-find-heading"
          maxLength={200}
          disabled={busy}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" className="v2-find-go" disabled={busy || !query.trim()}>
          {busy ? "Listening..." : "Find chords"}
        </button>
      </div>
      <p className="v2-find-status" role="status" aria-live="polite">
        {busy ? "Fetching a short clip and working out the chords. About 20 seconds." : error}
      </p>
      <div className="v2-find-meta">
        {chips.length > 0 ? (
          <div className="v2-find-recent" role="group" aria-labelledby="v2-find-recent-label">
            <span className="v2-find-recent-label" id="v2-find-recent-label">
              {HOME_COPY.recent}
            </span>
            {chips.map((q) => (
              <button
                key={q}
                type="button"
                className="v2-chip"
                disabled={busy}
                onClick={() => {
                  setQuery(q);
                  void run(q);
                }}
              >
                {q}
              </button>
            ))}
          </div>
        ) : null}
        <a
          className="v2-find-bring"
          href="/find"
          onClick={(e) => {
            e.preventDefault();
            navigate("/find");
          }}
        >
          {HOME_COPY.bringSong}
        </a>
      </div>
    </form>
  );
}
