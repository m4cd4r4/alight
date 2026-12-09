// "Not this version?" on a looked-up song: the top YouTube match is sometimes a
// cover or live take, so list the other versions the search found and re-run the
// chords on the one the player picks. Only rendered for title lookups.

import { useState } from "react";
import type { Timeline } from "../music/timeline.ts";
import type { Song, SongVersion } from "../music/types.ts";
import { openingChordsForVersion } from "../youtube/title-chords.ts";
import { useLookupSignal } from "../youtube/useLookupSignal.ts";

type SwapHandler = (song: Song, timeline?: Timeline | null) => void;

function clock(seconds: number): string {
  if (!seconds) return "";
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function VersionPicker({ song, onSwap }: { song: Song; onSwap: SwapHandler }) {
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const startLookup = useLookupSignal();

  const versions = song.versions ?? [];
  const others = versions.filter((v) => v.id !== song.versionId);
  if (!others.length) return null;

  async function pick(v: SongVersion) {
    if (busyId) return;
    const signal = startLookup();
    setBusyId(v.id);
    setError("");
    const result = await openingChordsForVersion(song.title, versions, v.id, signal);
    // The player left this song while this ran: do not swap it under them.
    if (signal.aborted) return;
    setBusyId("");
    if (result.ok) {
      setOpen(false);
      onSwap(result.song, result.timeline);
    } else {
      setError(result.error);
    }
  }

  return (
    <div className="v2-versions">
      <button
        type="button"
        className="v2-versions-toggle"
        aria-expanded={open}
        aria-controls="v2-versions-list"
        onClick={() => setOpen((o) => !o)}
      >
        Not this version?
      </button>
      {open ? (
        <div id="v2-versions-list" className="v2-versions-list">
          <ul>
            {others.map((v) => (
              <li key={v.id}>
                <button type="button" className="v2-versions-item" disabled={Boolean(busyId)} onClick={() => pick(v)}>
                  <span className="v2-versions-title">{v.title}</span>
                  <span className="v2-versions-meta">
                    {busyId === v.id ? "Listening..." : [v.channel, clock(v.duration)].filter(Boolean).join(" - ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="v2-versions-status" role="status" aria-live="polite">
            {busyId ? "Working out the chords. About 20 seconds." : error}
          </p>
        </div>
      ) : null}
    </div>
  );
}
