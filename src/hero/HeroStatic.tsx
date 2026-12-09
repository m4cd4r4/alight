// The hero without WebGL: the same keyboard drawn flat in SVG, in the same
// palette (teal fading to amber, a soft reflection), and still playable. A lit
// key fills with its hand colour.

import { heroKeys, whiteCount, type HeroRange } from "./keys.ts";

const W = 40;
const H = 150;
const BW = 24;
const BH = 92;

interface Props {
  range: HeroRange;
  lit: ReadonlySet<number>;
  onPress: (midi: number) => void;
  onRelease: (midi: number) => void;
}

export function HeroStatic({ range, lit, onPress, onRelease }: Props) {
  const keys = heroKeys(range);
  const span = whiteCount(range);
  const width = span * W;
  // A lit key brightens towards white in its hand colour, so it shows even
  // where the resting gradient is already that colour.
  const fill = (k: (typeof keys)[number]) =>
    lit.has(k.midi)
      ? `color-mix(in srgb, var(--hand-${k.hand}) 35%, #fff)`
      : k.black
        ? "#1c1f22"
        : "url(#v2-hero-glass)";
  const key = (k: (typeof keys)[number]) => {
    const w = k.black ? BW : W - 3;
    return (
      <rect
        key={k.midi}
        x={k.x * W - w / 2}
        y={0}
        width={w}
        height={k.black ? BH : H}
        rx={k.black ? 4 : 6}
        style={{ fill: fill(k) }}
        opacity={k.black ? 0.95 : 0.85}
        onPointerDown={(e) => {
          e.preventDefault();
          onPress(k.midi);
        }}
        onPointerUp={() => onRelease(k.midi)}
        onPointerLeave={() => onRelease(k.midi)}
      />
    );
  };
  const whites = keys.filter((k) => !k.black);
  const blacks = keys.filter((k) => k.black);

  return (
    <svg className="v2-hero-static" viewBox={`0 0 ${width} ${H * 1.6}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="v2-hero-glass" x1="0" x2={width} y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0.15" stopColor="var(--hand-left)" />
          <stop offset="0.5" stopColor="#c9ccce" />
          <stop offset="0.85" stopColor="var(--hand-right)" />
        </linearGradient>
        <linearGradient id="v2-hero-fade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.3" />
        </linearGradient>
        {/* In the flipped group's own space: y = H is the edge nearest the keys. */}
        <mask id="v2-hero-reflect">
          <rect x="0" y="0" width={width} height={H} fill="url(#v2-hero-fade)" />
        </mask>
      </defs>
      <g>
        {whites.map(key)}
        {blacks.map(key)}
      </g>
      <g transform={`translate(0 ${H * 2 + 6}) scale(1 -1)`} mask="url(#v2-hero-reflect)" pointerEvents="none">
        {whites.map((k) => (
          <rect key={k.midi} x={k.x * W - (W - 3) / 2} y={0} width={W - 3} height={H} rx={6} style={{ fill: fill(k) }} />
        ))}
      </g>
    </svg>
  );
}
