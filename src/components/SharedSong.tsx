// The /s/:videoId cold open. Saved analyses aren't persisted yet (saved-songbook
// is deferred), so a shared link re-analyses its video on open, with the same
// honest theatre as Beat 3. On resolve it hands the song up (with the video id,
// so the URL stays /s/<id> and remains copyable); a hard timeout or a failure
// shows a calm way back to the library rather than an error wall.

import { useEffect, useRef, useState } from "react";
import { TRANSFORM_TIMEOUT_MS } from "../landing/theatre.ts";
import type { Timeline } from "../music/timeline.ts";
import type { Song } from "../music/types.ts";
import { analyzeYoutube } from "../youtube/analyze.ts";
import { TransformTheatre } from "./TransformTheatre.tsx";

type LoadHandler = (song: Song, timeline?: Timeline | null, shareId?: string) => void;

export function SharedSong({
  videoId,
  onLoad,
  onBrowse,
}: {
  videoId: string;
  onLoad: LoadHandler;
  onBrowse: () => void;
}) {
  const [elapsed, setElapsed] = useState(0);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const settledRef = useRef(false);
  const mountedRef = useRef(true);
  // onLoad is re-created each App render; hold it in a ref so the analyze effect
  // depends only on videoId and fires exactly once per shared link.
  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;

  useEffect(() => {
    mountedRef.current = true;
    settledRef.current = false;
    setElapsed(0);
    setResolving(false);
    setError(null);
    const startedAt = performance.now();
    const tick = window.setInterval(() => setElapsed(performance.now() - startedAt), 250);
    const timeout = window.setTimeout(() => {
      if (settledRef.current || !mountedRef.current) return;
      settledRef.current = true;
      setError("This is taking longer than usual - the song server may be busy. Open the link again in a bit, or browse the library.");
    }, TRANSFORM_TIMEOUT_MS);

    analyzeYoutube(`https://www.youtube.com/watch?v=${videoId}`).then((r) => {
      window.clearTimeout(timeout);
      if (settledRef.current || !mountedRef.current) return;
      settledRef.current = true;
      if (r.ok) {
        setResolving(true);
        window.setTimeout(() => mountedRef.current && onLoadRef.current(r.song, r.timeline, videoId), 650);
      } else {
        setError(r.error);
      }
    });

    return () => {
      mountedRef.current = false;
      window.clearInterval(tick);
      window.clearTimeout(timeout);
    };
  }, [videoId]);

  return (
    <div className="first-light" data-theme="dark">
      <header className="fl-topbar">
        <button type="button" className="fl-wordmark fl-wordmark-btn" onClick={onBrowse}>
          Alight
        </button>
      </header>
      <main className="fl-shared">
        <span className="fl-demo-kicker t-label-caps">Shared song</span>
        {error ? (
          <div className="fl-shared-error">
            <p className="fl-sub">{error}</p>
            <button type="button" className="fl-cta" onClick={onBrowse}>
              Browse the library
            </button>
          </div>
        ) : (
          <TransformTheatre elapsed={elapsed} resolving={resolving} label="Re-analysing this song from its link" />
        )}
      </main>
    </div>
  );
}
