// True when the picture's column is under 640px wide, measured on the picture's
// own box (the card is 16 wider than it on each side). Pictures then use their
// narrow range, or draw staffs at the 12px line gap. `ForceNarrow` sets it for a
// whole tree without measuring: a server render (no layout to measure) uses it to
// draw the phone size, so every picture can be checked at both sizes.

import { createContext, useContext, useLayoutEffect, useState, type RefObject } from "react";
import { CARD_PAD, isNarrowColumn } from "./keys-model.ts";

export const ForceNarrow = createContext<boolean | null>(null);

export function useNarrow(ref: RefObject<HTMLElement | null>): boolean {
  const forced = useContext(ForceNarrow);
  const [measured, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => setNarrow(isNarrowColumn(el.clientWidth + 2 * CARD_PAD));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return forced ?? measured;
}
