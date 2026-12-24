// The logo on the pages where you play (Free play, Theory, Lessons): the way Home,
// out of sight while you play. It keeps its place, so nothing moves, and it comes
// back on a mouse move, a touch or Tab. Home keeps its own logo in view.

import { useEffect, useRef, useState } from "react";
import { navigate } from "../router.ts";
import { BrandMark } from "./BrandMark.tsx";
import { onNotePlayed, watchForReturn } from "./quiet.ts";

const onKeys = (t: EventTarget | null) => t instanceof Element && t.closest(".pck-keyboard, .th-key") !== null;

/** A press and the click it ends in. */
const SAME_PRESS_MS = 700;

export function PageBrand() {
  const [quiet, setQuiet] = useState(false);
  /** When a press brought it back. That same press, over the unseen logo, must not also go Home. */
  const woken = useRef(-Infinity);
  useEffect(() => onNotePlayed(() => setQuiet(true)), []);
  useEffect(() => {
    if (!quiet) return;
    const back = watchForReturn();
    const move = (e: PointerEvent) => back({ type: "move", x: e.clientX, y: e.clientY, onKeys: onKeys(e.target) }) && setQuiet(false);
    const down = (e: PointerEvent) => {
      if (!back({ type: "down", onKeys: onKeys(e.target) })) return;
      woken.current = performance.now();
      setQuiet(false);
    };
    const key = (e: KeyboardEvent) => back({ type: "key", key: e.key }) && setQuiet(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", key);
    };
  }, [quiet]);

  return (
    <a
      className="v2-home-brand"
      href="/"
      aria-label="Alight - home"
      data-quiet={quiet || undefined}
      onClick={(e) => {
        e.preventDefault();
        if (performance.now() - woken.current > SAME_PRESS_MS) navigate("/");
      }}
    >
      <BrandMark className="v2-home-mark" />
      <span className="v2-home-name">Alight</span>
    </a>
  );
}
