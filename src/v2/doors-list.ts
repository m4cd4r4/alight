// The doors on Home, in order: where each goes and what it says. Plain data (no
// JSX) so a test can read it; Doors.tsx maps each route to its drawn art.

import { HOME_COPY } from "./home-copy.ts";

export interface DoorEntry {
  to: string;
  label: string;
}

export const DOORS_LIST: readonly DoorEntry[] = [
  { to: "/lessons", label: HOME_COPY.doors.lessons },
  { to: "/theory", label: HOME_COPY.doors.theory },
  { to: "/songs", label: HOME_COPY.doors.songs },
  { to: "/free-play", label: HOME_COPY.doors.freePlay },
];
