// True on a low screen, such as a small laptop or a phone with its browser bars. The tune picture then shows one
// row, so the keys and their finger numbers stay in view while playing.

import { useEffect, useState } from "react";

/** Matches the low-screen rules in lessons-course.css. */
const SHORT = "(min-width: 640px) and (max-height: 820px), (max-width: 639px) and (max-height: 800px)";
/** A phone on its side: the keys and the buttons fill the screen. Also in lessons-course.css. */
const SIDEWAYS = "(min-width: 560px) and (max-height: 480px)";
const matches = (query: string) => typeof window !== "undefined" && window.matchMedia?.(query).matches === true;

function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => matches(query));
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const change = () => setOn(mq.matches);
    change();
    mq.addEventListener("change", change);
    return () => mq.removeEventListener("change", change);
  }, [query]);
  return on;
}

export const useShort = (): boolean => useMedia(SHORT);
export const useSideways = (): boolean => useMedia(SIDEWAYS);
