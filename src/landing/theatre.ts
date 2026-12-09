// Pure helpers for Beat 3's transform theatre - the honest loading state that
// wraps a real /api/analyze call. The timer is real elapsed time; the fill is
// deterministic and capped below 100% so the number never lies (it snaps to
// 100% only when the real result lands). Kept React-free + unit-tested under
// `node --test`, matching the src/music/** convention.

// The status lines, in the real server order: yt-dlp pulls the audio, madmom
// finds the beat grid, the chord CNN names the chords, the voicing engine places
// them on two hands.
export const TRANSFORM_STAGES = [
  "Fetching the audio",
  "Finding the beat",
  "Naming the chords",
  "Placing them under two hands",
] as const;

// When each status line becomes active (ms since start). Mirrors the rough
// real-world timing of the four backend phases.
const STAGE_AT_MS = [0, 9_000, 28_000, 55_000];

// The fill eases toward FILL_CAP against this nominal estimate but never reaches
// 100% from elapsed time alone - only the real resolve snaps it to 1.
export const FILL_EST_MS = 90_000;
export const FILL_CAP = 0.85;

// Past this, stop waiting and fall back to a prepared demo timeline rather than
// leaving the visitor on an error wall.
export const TRANSFORM_TIMEOUT_MS = 150_000;

/** Format elapsed milliseconds as m:ss (tabular-friendly, never negative). */
export function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, "0")}`;
}

/** Deterministic progress 0..FILL_CAP from elapsed time - asymptotic, capped. */
export function fillFraction(elapsedMs: number, estMs = FILL_EST_MS): number {
  if (elapsedMs <= 0) return 0;
  const eased = 1 - Math.exp(-elapsedMs / estMs); // approaches 1, never reaches it
  return Math.min(FILL_CAP, eased);
}

/** Which status line is active at this elapsed time (index into TRANSFORM_STAGES). */
export function stageIndex(elapsedMs: number): number {
  let i = 0;
  for (let k = 0; k < STAGE_AT_MS.length; k++) {
    if (elapsedMs >= STAGE_AT_MS[k]) i = k;
  }
  return i;
}
