// The hero without WebGL, or when the 3D scene could not load: the still renders
// of the same glass keys, still playable. A lit key glows in its hand colour. When a
// MIDI keyboard connects, the still of the tipped keys fades in over the resting
// one. The shapes that catch a press come from the scene's own camera (framing.ts),
// so they sit on the keys in the picture.

import { framing, keyOutline } from "./framing.ts";
import { heroKeys, POSTER_SIZE, posterFor, whiteCount, type HeroKey, type HeroRange } from "./keys.ts";

interface Props {
  range: HeroRange;
  lit: ReadonlySet<number>;
  /** A MIDI keyboard is connected: show the keys tipped towards the player. */
  welcome: boolean;
  onPress: (midi: number) => void;
  onRelease: (midi: number) => void;
}

export function HeroStatic({ range, lit, welcome, onPress, onRelease }: Props) {
  const span = whiteCount(range);
  const [w, h] = POSTER_SIZE[range.low === 60 ? "narrow" : "wide"];
  const f = framing(w / h, span, welcome ? 1 : 0);
  const keys = heroKeys(range);
  const outline = (k: HeroKey) =>
    keyOutline(k, span, f, w / h)
      .map(([x, y]) => `${(x * w).toFixed(1)},${(y * h).toFixed(1)}`)
      .join(" ");
  const shape = (k: HeroKey) => (
    <polygon
      key={k.midi}
      points={outline(k)}
      className={lit.has(k.midi) ? "is-lit" : undefined}
      style={{ color: `var(--hand-${k.hand})` }}
      onPointerDown={(e) => {
        e.preventDefault();
        onPress(k.midi);
      }}
      onPointerUp={() => onRelease(k.midi)}
      onPointerLeave={() => onRelease(k.midi)}
    />
  );
  const blacks = keys.filter((k) => k.black);
  const src = (tipped: boolean) => import.meta.env.BASE_URL + posterFor(range, tipped);

  return (
    <div className="v2-hero-static" aria-hidden="true">
      <img src={src(false)} width={w} height={h} alt="" draggable={false} />
      {welcome && <img className="v2-hero-static-tipped" src={src(true)} width={w} height={h} alt="" draggable={false} />}
      <svg viewBox={`0 0 ${w} ${h}`} focusable="false">
        {/* A lit white key passes behind the black ones. */}
        <mask id="v2-hero-behind">
          <rect width={w} height={h} fill="#fff" />
          {blacks.map((k) => (
            <polygon key={k.midi} points={outline(k)} fill="#000" />
          ))}
        </mask>
        <g mask="url(#v2-hero-behind)">{keys.filter((k) => !k.black).map(shape)}</g>
        <g>{blacks.map(shape)}</g>
      </svg>
    </div>
  );
}
