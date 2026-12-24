// The small pictures at the top of a Theory page, one for each section. Each says
// what its section's own picture says, in one or two bold shapes, because the full
// picture's labels are too small to read at this size. They are only looked at:
// nothing here plays, and the card's heading is its name.
//
// Every one is drawn in the same 220 by 120 box. On a phone that box is about 155
// wide, so no letter is smaller than 15 and no number in a circle smaller than 13.

import type { ReactNode } from "react";
import type { Hand } from "../../hero/keys.ts";
import { BASS_CLEF_PATH, CLEF_UNITS_PER_GAP, TREBLE_CLEF_PATH } from "../kit/clefs.ts";
import { Badge, HandShape, badgeList } from "../kit/Hand.tsx";

const W = 220;
const H = 120;

const RIGHT = "var(--hand-right)";
const LEFT = "var(--hand-left)";
const NOW = "var(--accent)";
const INK = "#f0f0f0";
const DIM = "#9a9a9a";
const LINE = "#7a7a7a";
const REST = "#4a4a4a";
const DARK = "#1c1f22";
const WHITE = "#c9ccce";
const SKIPPED = "#75787b";
const RAISED = "#2c2c2c";
const pale = (colour: string) => `color-mix(in srgb, ${colour} 55%, ${WHITE})`;

/* ---- Parts ---------------------------------------------------- */

/** `clear` keeps the lines of a staff off the letters. */
function word(x: number, y: number, text: string, size = 16, fill = INK, anchor: "start" | "middle" | "end" = "middle", clear = false): ReactNode {
  return (
    <text key={`${text}-${x}-${y}`} className={clear ? "th-card-clear" : undefined} x={x} y={y} fontSize={size} fontWeight={700} fill={fill} textAnchor={anchor}>
      {text}
    </text>
  );
}

interface KeysSpec {
  x: number;
  y: number;
  /** Width of one white key. */
  w: number;
  h: number;
  /** How many white keys, and which letter the first is (0 is C). */
  n: number;
  from?: number;
  /** Colours, letters and finger numbers by white key, counted from 0. A key has room for a letter or a number. */
  fills?: Readonly<Record<number, string>>;
  letters?: Readonly<Record<number, string>>;
  fingers?: Readonly<Record<number, number>>;
  /** Colours of black keys, by the white key on their left. */
  blacks?: Readonly<Record<number, string>>;
}

/** Whether a black key follows a white one: not after E or B. */
const hasBlack = (letter: number) => letter % 7 !== 2 && letter % 7 !== 6;

function keys({ x, y, w, h, n, from = 0, fills = {}, letters = {}, fingers = {}, blacks = {} }: KeysSpec): ReactNode {
  const all = Array.from({ length: n }, (_, i) => i);
  const size = Math.min(17, Math.max(15, w * 0.55));
  const r = Math.min(15, w * 0.42);
  return (
    <g key={`k-${x}-${y}`}>
      {all.map((i) => (
        <rect key={i} x={x + i * w + 0.75} y={y} width={w - 1.5} height={h} rx={3} fill={fills[i] ?? WHITE} />
      ))}
      {all.slice(0, -1).map((i) =>
        hasBlack(from + i) ? <rect key={i} x={x + (i + 1) * w - w * 0.3} y={y} width={w * 0.6} height={h * 0.58} rx={2.5} fill={blacks[i] ?? DARK} /> : null,
      )}
      {all.map((i) => (letters[i] ? word(x + (i + 0.5) * w, y + h - 8, letters[i], size, DARK) : null))}
      {all.map((i) =>
        fingers[i] ? (
          <g key={i}>
            <circle cx={x + (i + 0.5) * w} cy={y + h * 0.78} r={r} fill={DARK} />
            {word(x + (i + 0.5) * w, y + h * 0.78 + r * 0.45, String(fingers[i]), Math.max(13, r * 1.25))}
          </g>
        ) : null,
      )}
    </g>
  );
}

const CDEFG = { 0: "C", 1: "D", 2: "E", 3: "F", 4: "G" };
const CEG = { 0: "C", 2: "E", 4: "G" };
const TRIAD = { 0: RIGHT, 2: RIGHT, 4: RIGHT };

/** Five lines, `gap` apart, the top one at `y`. */
function staff(x0: number, x1: number, y: number, gap: number, stroke = LINE): ReactNode {
  return [0, 1, 2, 3, 4].map((i) => <line key={`s-${x0}-${y}-${i}`} x1={x0} x2={x1} y1={y + i * gap} y2={y + i * gap} stroke={stroke} strokeWidth={1.4} />);
}
function head(x: number, y: number, gap: number, fill: string, open = false): ReactNode {
  return (
    <ellipse
      key={`h-${x}-${y}`}
      cx={x}
      cy={y}
      rx={gap * 0.66}
      ry={gap * 0.47}
      transform={`rotate(-20 ${x} ${y})`}
      fill={open ? "none" : fill}
      stroke={open ? fill : undefined}
      strokeWidth={open ? gap * 0.18 : undefined}
    />
  );
}
/** Three notes of a chord in the spaces of a staff whose top line is at `y`. */
const chord = (x: number, y: number, gap: number, fill: string) => [1.5, 2.5, 3.5].map((k) => head(x, y + k * gap, gap, fill));

/** The right hand's sign and the left hand's. */
const triangle = (x: number, y: number, r = 9) => <path key={`t-${x}`} d={`M${x} ${y - r}L${x + r} ${y + r * 0.8}H${x - r}Z`} fill={RIGHT} />;
const square = (x: number, y: number, r = 8) => <rect key={`q-${x}`} x={x - r} y={y - r} width={2 * r} height={2 * r} fill={LEFT} />;

/** A curve from one place to the next, with its arrowhead. */
function hop(x0: number, x1: number, y: number, rise: number, stroke = INK): ReactNode {
  const tilt = (Math.atan2(rise * 4, x1 - x0) * 180) / Math.PI;
  return (
    <g key={`a-${x0}-${y}`}>
      <path d={`M${x0} ${y}Q${(x0 + x1) / 2} ${y - rise * 2} ${x1 - 2} ${y - 4}`} fill="none" stroke={stroke} strokeWidth={2.5} strokeLinecap="round" />
      <path d="M0 0L-11 -5.5V5.5Z" fill={stroke} transform={`translate(${x1} ${y}) rotate(${tilt})`} />
    </g>
  );
}
function arrow(x0: number, x1: number, y: number): ReactNode {
  return (
    <g key={`l-${x0}`}>
      <line x1={x0} x2={x1 - 8} y1={y} y2={y} stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
      <path d={`M${x1} ${y}l-11 -6v12Z`} fill={INK} />
    </g>
  );
}
const bracket = (x0: number, x1: number, y: number, drop: number, stroke: string, dashed = false) => (
  <path key={`b-${x0}`} d={`M${x0} ${y + drop}V${y}H${x1}V${y + drop}`} fill="none" stroke={stroke} strokeWidth={2.5} strokeDasharray={dashed ? "5 4" : undefined} />
);

const dot = (x: number, y: number, r: number, fill = LINE) => <circle key={`d-${x}-${y}`} cx={x} cy={y} r={r} fill={fill} />;
function pill(x: number, y: number, w: number, h: number, text?: string, fill = RIGHT): ReactNode {
  return (
    <g key={`p-${x}-${y}`}>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={fill} />
      {text ? word(x + w / 2, y + h / 2 + 6, text, 17, DARK) : null}
    </g>
  );
}
function pad(x: number, y: number, w: number, h: number, text: string): ReactNode {
  return (
    <g key={`pad-${x}-${y}`}>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={RAISED} stroke={REST} strokeWidth={1.5} />
      {word(x + w / 2, y + h / 2 + 7, text, 20)}
    </g>
  );
}

/** A hand from its fingertips to the thumb; the palm fades out at the foot of the box. */
function hand(which: Hand, x: number, y: number, scale: number): ReactNode {
  return (
    <g key={which}>
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <HandShape hand={which} x={0} y={0} />
      </g>
      <rect className="th-card-fade" x={x - 30} y={H - 24} width={150} height={24} />
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        {badgeList(which, 0, 0).map((b) => (
          <Badge key={b.n} hand={which} cx={b.x} cy={b.y} n={b.n} />
        ))}
      </g>
    </g>
  );
}

const BEATS = [35, 85, 135, 185];
const clef = (path: string, x: number, y: number, gap: number) => <path className="th-clef" d={path} transform={`translate(${x} ${y}) scale(${gap / CLEF_UNITS_PER_GAP})`} />;

/* ---- One for each section ------------------------------------- */

export const CARDS: Readonly<Record<string, ReactNode>> = {
  "keyboard.keys": keys({ x: 14, y: 12, w: 24, h: 96, n: 8 }),
  "keyboard.high-low": [keys({ x: 14, y: 6, w: 24, h: 76, n: 8 }), word(14, 108, "low", 17, INK, "start"), arrow(54, 160, 102), word(206, 108, "high", 17, INK, "end")],
  "keyboard.black-keys": [word(50, 20, "2", 20), bracket(28, 72, 27, 7, DIM), word(134, 20, "3", 20), bracket(100, 168, 27, 7, DIM), keys({ x: 14, y: 38, w: 24, h: 76, n: 8 })],
  "keyboard.middle-c": [word(110, 24, "C", 22, RIGHT), <path key="p" d="M110 38l-7 -9h14Z" fill={RIGHT} />, keys({ x: 5, y: 42, w: 14, h: 70, n: 15, fills: { 7: RIGHT } })],
  "keyboard.names": keys({ x: 8.5, y: 12, w: 29, h: 96, n: 7, letters: { ...CDEFG, 5: "A", 6: "B" } }),
  "keyboard.octave": [hop(12, 110, 38, 15), hop(110, 208, 38, 15), keys({ x: 5, y: 44, w: 14, h: 68, n: 15, fills: { 0: LEFT, 7: RIGHT, 14: RIGHT } })],
  "keyboard.steps-skips": [word(50, 17, "step", 17), hop(30, 70, 46, 11), word(150, 17, "skip", 17), hop(110, 190, 46, 11), keys({ x: 10, y: 52, w: 40, h: 62, n: 5, letters: CDEFG })],
  "keyboard.sharps-flats": [
    keys({ x: 14, y: 8, w: 64, h: 104, n: 3, letters: { 0: "C", 1: "D", 2: "E" } }),
    word(78, 32, "C♯", 17),
    word(78, 55, "D♭", 17),
    word(142, 32, "D♯", 17),
    word(142, 55, "E♭", 17),
  ],
  "keyboard.two-hands": [
    keys({ x: 5, y: 8, w: 15, h: 78, n: 14, fills: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i, pale(i < 7 ? LEFT : RIGHT)])) }),
    square(57.5, 104),
    triangle(162.5, 104),
  ],

  "staff.lines": [staff(12, 208, 28, 16), head(75, 76, 16, RIGHT), head(145, 52, 16, RIGHT)],
  "staff.up-down": [
    staff(8, 212, 6, 10),
    <line key="c" x1={18} x2={42} y1={56} y2={56} stroke={DIM} strokeWidth={1.6} />,
    [56, 51, 46, 41, 36].map((y, i) => head(30 + i * 40, y, 11, RIGHT)),
    keys({ x: 10, y: 68, w: 40, h: 48, n: 5, letters: CDEFG }),
  ],
  "staff.steps": [
    staff(8, 212, 46, 16),
    word(56, 20, "step", 17),
    head(36, 94, 16, RIGHT),
    head(76, 86, 16, RIGHT),
    hop(36, 74, 72, 14),
    word(164, 20, "skip", 17),
    head(142, 94, 16, RIGHT),
    head(186, 78, 16, RIGHT),
    hop(142, 184, 66, 14),
  ],
  "staff.hands": [
    staff(24, 206, 10, 9),
    staff(24, 206, 74, 9),
    <line key="j" x1={24} x2={24} y1={10} y2={110} stroke={LINE} strokeWidth={2} />,
    triangle(50, 28),
    square(50, 92),
    head(130, 28, 14, RIGHT),
    head(130, 92, 14, LEFT),
  ],
  "staff.clefs": [
    staff(10, 100, 36, 12),
    <g key="g">{clef(TREBLE_CLEF_PATH, 38, 72, 12)}</g>,
    staff(120, 210, 36, 12),
    <g key="f">{clef(BASS_CLEF_PATH, 148, 48, 12)}</g>,
  ],
  "staff.middle-c": [
    staff(10, 210, 6, 8, REST),
    staff(10, 210, 82, 8, REST),
    <line key="c" x1={88} x2={132} y1={60} y2={60} stroke={INK} strokeWidth={2} />,
    head(110, 60, 18, RIGHT),
    word(154, 67, "C", 22),
  ],
  "staff.landmarks": [
    staff(10, 210, 8, 8),
    staff(10, 210, 80, 8),
    head(38, 88, 13, LEFT),
    word(62, 95, "F", 19, INK, "middle", true),
    <line key="c" x1={86} x2={114} y1={60} y2={60} stroke={DIM} strokeWidth={1.8} />,
    head(100, 60, 13, RIGHT),
    word(125, 67, "C", 19),
    head(162, 32, 13, RIGHT),
    word(187, 39, "G", 19, INK, "middle", true),
  ],
  "staff.bars": [
    <rect key="now" x={77} y={8} width={66} height={92} rx={4} fill={NOW} opacity={0.16} />,
    staff(10, 210, 40, 13),
    [10, 77, 143, 210].map((x) => <line key={x} x1={x} x2={x} y1={40} y2={92} stroke={INK} strokeWidth={2.5} />),
    word(43.5, 28, "C", 19, DIM),
    word(110, 28, "F", 19, NOW),
    word(176.5, 28, "G", 19, DIM),
  ],
  "staff.in-play": [
    <rect key="now" x={80} y={6} width={66} height={108} rx={6} fill={NOW} opacity={0.16} />,
    staff(8, 212, 28, 16),
    <g key="gone" opacity={0.35}>
      {chord(44, 28, 16, RIGHT)}
    </g>,
    chord(104, 28, 16, RIGHT),
    <rect key="ring" x={87} y={38} width={34} height={60} rx={17} fill="none" stroke={NOW} strokeWidth={2.5} />,
    ["5", "3", "1"].map((n, i) => word(134, 57 + i * 16, n, 16)),
    chord(182, 28, 16, RIGHT),
  ],

  "rhythm.note": [
    head(82, 86, 30, RIGHT),
    <line key="stem" x1={99} x2={99} y1={80} y2={14} stroke={RIGHT} strokeWidth={5} strokeLinecap="round" />,
    [18, 34, 50].map((r) => <path key={r} d={`M${122 + r * 0.5} ${60 - r * 0.8}Q${122 + r * 1.2} 60 ${122 + r * 0.5} ${60 + r * 0.8}`} fill="none" stroke={DIM} strokeWidth={4} strokeLinecap="round" />),
  ],
  "rhythm.beat": [BEATS.map((x, i) => dot(x, 60, 14, i === 0 ? NOW : LINE)), <circle key="r" cx={35} cy={60} r={23} fill="none" stroke={NOW} strokeWidth={2.5} opacity={0.6} />],
  "rhythm.counting": [BEATS.map((x, i) => dot(x, 42, i === 0 ? 20 : 12, i === 0 ? INK : LINE)), BEATS.map((x, i) => word(x, 98, String(i + 1), 24, i === 0 ? INK : DIM))],
  "rhythm.long-short": [pill(16, 34, 88, 16), pill(110, 34, 42, 16), pill(158, 34, 22, 16), pill(186, 34, 22, 16), BEATS.map((x) => dot(x, 88, 9))],
  "rhythm.lengths": [
    head(26, 86, 19, INK, true),
    head(72, 86, 17, INK, true),
    <line key="h" x1={82} x2={82} y1={82} y2={24} stroke={INK} strokeWidth={3} />,
    head(116, 86, 18, INK),
    <line key="q" x1={126.5} x2={126.5} y1={82} y2={24} stroke={INK} strokeWidth={3} />,
    head(160, 86, 18, INK),
    head(194, 86, 18, INK),
    <path key="e" d="M170.5 82V27H204.5V82" fill="none" stroke={INK} strokeWidth={3} />,
    <rect key="beam" x={169} y={22} width={37} height={9} fill={INK} />,
  ],
  "rhythm.dotted": [
    head(92, 86, 34, INK),
    <line key="stem" x1={111} x2={111} y1={79} y2={12} stroke={INK} strokeWidth={5} strokeLinecap="round" />,
    dot(140, 80, 9, RIGHT),
  ],
  "rhythm.in-play": [
    staff(8, 212, 42, 14),
    chord(56, 42, 14, RIGHT),
    chord(164, 42, 14, RIGHT),
    <rect key="was" x={40} y={51} width={32} height={54} rx={16} fill="none" stroke={NOW} strokeWidth={2.5} strokeDasharray="4 4" opacity={0.7} />,
    <rect key="ring" x={148} y={51} width={32} height={54} rx={16} fill="none" stroke={NOW} strokeWidth={3} />,
    hop(58, 162, 38, 15, NOW),
  ],
  "rhythm.count-in": [
    [17, 43, 69, 95].map((x, i) => word(x, 68, String(i + 1), 24)),
    <line key="go" x1={115} x2={115} y1={24} y2={96} stroke={NOW} strokeWidth={3} />,
    [124, 148, 172, 196].map((x) => pill(x, 53, 20, 14)),
  ],
  "rhythm.speed": [
    word(8, 45, "slow", 17, INK, "start"),
    [70, 115, 160, 205].map((x) => dot(x, 39, 9, DIM)),
    word(8, 91, "fast", 17, INK, "start"),
    Array.from({ length: 8 }, (_, i) => dot(61 + i * 20.6, 85, 7, NOW)),
  ],

  "chords.what": keys({ x: 10, y: 10, w: 40, h: 100, n: 5, fills: TRIAD, letters: CEG }),
  "chords.build": [hop(30, 108, 36, 14), hop(112, 190, 36, 14), keys({ x: 10, y: 42, w: 40, h: 72, n: 5, fills: { ...TRIAD, 1: SKIPPED, 3: SKIPPED }, letters: CEG })],
  "chords.names": ["C", "F", "G"].map((name, i) => [word(38 + i * 72, 32, name, 27), keys({ x: 8 + i * 72, y: 46, w: 12, h: 66, n: 5, from: [0, 3, 4][i], fills: TRIAD })]),
  "chords.major-minor": [
    word(54, 28, "C", 24),
    keys({ x: 4, y: 42, w: 20, h: 72, n: 5, fills: TRIAD }),
    word(166, 28, "Cm", 24),
    keys({ x: 116, y: 42, w: 20, h: 72, n: 5, fills: { 0: RIGHT, 4: RIGHT }, blacks: { 1: RIGHT } }),
  ],
  "chords.white-keys": ["C", "F", "G", "Dm", "Em", "Am"].map((name, i) => pad(6 + (i % 3) * 71, i < 3 ? 8 : 64, 66, 48, name)),
  "chords.same-notes": [["G", "E", "C"], ["C", "G", "E"], ["E", "C", "G"]].map((stack, i) => stack.map((n, k) => pill(8 + i * 71, 8 + k * 36, 62, 31, n, n === "C" ? RIGHT : pale(RIGHT)))),
  "chords.two-hands": [keys({ x: 5, y: 8, w: 14, h: 78, n: 15, fills: { 0: LEFT, 7: RIGHT, 9: RIGHT, 11: RIGHT } }), square(14, 104), triangle(138, 104)],
  "chords.broken": [["G", "E", "C"].map((n, k) => pill(6, 8 + k * 36, 48, 31, n)), arrow(64, 90, 60), ["C", "E", "G"].map((n, k) => pill(100 + k * 39, 80 - k * 36, 37, 31, n))],
  "chords.song": [["C"], ["F", "C"], ["F", "C"], ["G", "C"]].map((names, i) => {
    const x = 6 + (i % 2) * 106;
    const y = i < 2 ? 6 : 63;
    return (
      <g key={i}>
        <rect x={x} y={y} width={102} height={51} rx={8} fill={RAISED} />
        {names.map((n, k) => word(x + 20 + k * 44, y + 25, n, 20, NOW))}
        <rect x={x + 13} y={y + 35} width={names.length > 1 ? 34 : 76} height={6} rx={3} fill={LINE} />
        {names.length > 1 ? <rect x={x + 57} y={y + 35} width={32} height={6} rx={3} fill={LINE} /> : null}
      </g>
    );
  }),

  "fingers.numbers": hand("right", 81, 77, 0.71),
  "fingers.both-hands": [hand("left", 8, 72, 0.62), hand("right", 137.6, 72, 0.62)],
  "fingers.right-hand": keys({ x: 10, y: 6, w: 40, h: 108, n: 5, fills: { 0: RIGHT, 1: RIGHT, 2: RIGHT, 3: RIGHT, 4: RIGHT }, fingers: { 0: 1, 1: 2, 2: 3, 3: 4, 4: 5 } }),
  "fingers.left-hand": keys({ x: 10, y: 6, w: 40, h: 108, n: 5, fills: { 0: LEFT, 1: LEFT, 2: LEFT, 3: LEFT, 4: LEFT }, fingers: { 0: 5, 1: 4, 2: 3, 3: 2, 4: 1 } }),
  "fingers.chords": keys({ x: 10, y: 6, w: 40, h: 108, n: 5, fills: TRIAD, fingers: { 0: 1, 2: 3, 4: 5 } }),
  "fingers.where": [
    keys({ x: 8, y: 10, w: 30, h: 100, n: 3, from: 1, fills: { 1: RIGHT }, fingers: { 1: 3 } }),
    word(114, 68, "=", 26, DIM),
    staff(132, 212, 32, 14),
    head(158, 74, 15, RIGHT),
    <circle key="ring" cx={158} cy={74} r={15} fill="none" stroke={NOW} strokeWidth={2.5} />,
    word(191, 82, "3", 23, INK, "middle", true),
  ],
  "fingers.moving": [
    keys({ x: 2, y: 6, w: 24, h: 74, n: 9, fills: { 4: RIGHT, 5: RIGHT, 6: RIGHT, 7: RIGHT, 8: RIGHT }, fingers: { 4: 1, 5: 2, 6: 3, 7: 4, 8: 5 } }),
    <path key="was" d="M4 86V93H94V86" fill="none" stroke={DIM} strokeWidth={2.5} strokeDasharray="5 4" />,
    <path key="is" d="M100 86V93H216V86" fill="none" stroke={RIGHT} strokeWidth={2.5} />,
    arrow(49, 158, 108),
  ],
  "fingers.shape": (
    <g fill="none" stroke={RIGHT} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
      <rect x={8} y={92} width={204} height={20} rx={4} fill={WHITE} stroke="none" />
      <path d="M14 46L112 32C158 26 182 54 174 89" />
      <rect x={-27} y={-8} width={54} height={16} rx={8} transform="translate(112 74) rotate(27)" />
    </g>
  ),
};

export function CardPicture({ section }: { section: string }) {
  return (
    <svg className="th-card-pic" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
      <linearGradient id="th-card-fade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--v2-bg-raise)" stopOpacity={0} />
        <stop offset="1" stopColor="var(--v2-bg-raise)" />
      </linearGradient>
      {CARDS[section]}
    </svg>
  );
}
