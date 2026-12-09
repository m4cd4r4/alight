// staff.bars.pic and staff.in-play.pic: Play's real staff, voiced from C F G C,
// with callouts. The callouts find their targets in the drawn staff, so they
// follow it on every screen. Each leader runs from its word to the edge of its
// target and crosses no note and no other staff: a thing in the upper staff is
// reached from above, a thing in the lower staff from below. The same targets,
// worked out from Play's layout numbers, are checked in callout-place.test.ts.
//
// On a phone (column under 640px) staff.bars keeps Play's two rows of two bars and
// aims "one bar" at the second row, so its leader crosses nothing. staff.in-play
// shows the first two bars on one row, so every leader reaches its target from the
// free side of a single system.

import { useRef, type ReactNode } from "react";
import { useNarrow } from "../kit/useNarrow.ts";
import { BarStaffPicture, type Callout, type Target } from "./BarStaffPicture.tsx";

const CHORDS = ["C", "F", "G", "C"] as const;
/** The phone's in-play picture: the two bars the callouts name, on one row. */
const CHORDS_PHONE = ["C", "F"] as const;

type Find = Callout["find"];
type At = (el: Element) => DOMRect;

const bars = (root: HTMLElement): Element[] => [...root.querySelectorAll(".bs-bar")];

/** The rect of the first match of `sel` in bar `i`, or null. */
function within(root: HTMLElement, at: At, i: number, sel: string): DOMRect | null {
  const el = bars(root)[i]?.querySelector(sel);
  return el ? at(el) : null;
}

/** The rect of whichever match of `sel` in bar `i` is highest (or lowest). */
function extreme(root: HTMLElement, at: At, i: number, sel: string, which: "top" | "bottom"): DOMRect | null {
  const all = [...(bars(root)[i]?.querySelectorAll(sel) ?? [])].map(at);
  if (all.length === 0) return null;
  return all.reduce((a, b) => ((which === "top" ? b.y < a.y : b.y > a.y) ? b : a));
}

/** The centre of an element's top edge, and of its bottom edge. */
const topOf = (r: DOMRect | null): Target | null => (r ? { x: r.x + r.width / 2, y: r.y } : null);
const bottomOf = (r: DOMRect | null): Target | null => (r ? { x: r.x + r.width / 2, y: r.y + r.height } : null);

/** The last match of `sel` in the whole staff (the lowest system's), by its edge. */
const lastMark =
  (sel: string, pick: (r: DOMRect | null) => Target | null): Find =>
  (root, at) => {
    const all = root.querySelectorAll(sel);
    const el = all[all.length - 1];
    return el ? pick(at(el)) : null;
  };

const firstMark =
  (sel: string, pick: (r: DOMRect | null) => Target | null): Find =>
  (root, at) => {
    const el = root.querySelector(sel);
    return el ? pick(at(el)) : null;
  };

const barLine: Find = (root, at) => topOf(within(root, at, 0, ".sn-bar"));
const chordName: Find = (root, at) => topOf(within(root, at, 1, ".sn-name"));

/** The brace for "one bar" sits under the second bar of the last row, so its leader crosses no staff. */
const oneBar: Find = (root, at) => {
  const all = bars(root);
  // Two rows of two (a phone) when the third bar sits lower than the first.
  const rows = all.length > 3 && at(all[2]).y > at(all[0]).y + 20;
  const el = all[rows ? 3 : 1]?.querySelector(".bs-hit");
  if (!el) return null;
  const r = at(el);
  return { x: r.x + 6, x2: r.x + r.width - 6, y: r.y + r.height - 2 };
};

const BARS: readonly Callout[] = [
  { text: "bar line", side: "top", find: barLine },
  { text: "chord name", side: "top", find: chordName },
  { text: "one bar", side: "bottom", find: oneBar },
];

const IN_PLAY: readonly Callout[] = [
  { text: "right hand", side: "top", find: firstMark(".sn-mark-right", topOf) },
  { text: "finger number", side: "top", find: (root, at) => topOf(extreme(root, at, 1, ".sn-finger", "top")) },
  { text: "left hand", side: "bottom", find: lastMark(".sn-mark-left", bottomOf) },
  { text: "played", side: "bottom", find: (root, at) => bottomOf(within(root, at, 0, ".sn-col.is-done .sn-left .sn-head")) },
  { text: "play this now", side: "bottom", find: (root, at) => bottomOf(within(root, at, 1, "circle.sn-ring")) },
];

function InPlay({ alt }: { alt: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(wrap);
  return (
    <div ref={wrap}>
      <BarStaffPicture alt={alt} chords={narrow ? CHORDS_PHONE : CHORDS} activeStep={1} callouts={IN_PLAY} fit={narrow || undefined} />
    </div>
  );
}

export const BAR_PICTURES: Record<string, (alt: string) => ReactNode> = {
  "staff.bars.pic": (alt) => <BarStaffPicture alt={alt} chords={CHORDS} activeStep={0} callouts={BARS} />,
  "staff.in-play.pic": (alt) => <InPlay alt={alt} />,
};
