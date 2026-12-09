import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceSong } from "../../music/voicing.ts";
import { barRanges, HEAD_RX, HEAD_RY, planPage, RING_R, stepYs, verticalExtent, type PlacedBar } from "../../music/staff-bars.ts";
import { BASS_BOTTOM_Y, BASS_TOP_Y, TREBLE_BOTTOM_Y, TREBLE_TOP_Y } from "../../music/staff.ts";
import {
  END_GAP,
  WORD_GAP,
  placeCallouts,
  segmentHitsRect,
  segmentsCross,
  spread,
  type Item,
  type Placed,
} from "./callout-place.ts";

// ---- The placement maths on its own ------------------------------------------------

test("spread keeps words apart, in order and inside the picture", () => {
  const xs = spread([60, 70, 80], [64, 80, 56], 330);
  for (let i = 0; i + 1 < xs.length; i++) assert.ok(xs[i + 1] >= xs[i] + [64, 80, 56][i] + WORD_GAP - 1e-6);
  assert.ok(xs[0] >= 0 && xs[2] + 56 <= 330 + 1e-6);
});

test("words that already have room stay centred on their targets", () => {
  const xs = spread([100, 300], [40, 40], 400);
  assert.deepEqual(xs, [80, 280]);
});

test("segments", () => {
  assert.ok(segmentsCross({ x1: 0, y1: 0, x2: 10, y2: 10 }, { x1: 0, y1: 10, x2: 10, y2: 0 }));
  assert.ok(!segmentsCross({ x1: 0, y1: 0, x2: 0, y2: 10 }, { x1: 5, y1: 0, x2: 5, y2: 10 }));
  assert.ok(segmentHitsRect({ x1: 5, y1: -5, x2: 5, y2: 20 }, { x: 0, y: 0, w: 10, h: 10 }));
  assert.ok(!segmentHitsRect({ x1: 15, y1: -5, x2: 15, y2: 20 }, { x: 0, y: 0, w: 10, h: 10 }));
});

// ---- Play's staff, as the pictures draw it ------------------------------------------

const PAD_TOP = 36;
const PAD_BOTTOM = 40;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Play's staff for `chords` in a box `avail` px wide: where every drawn thing lands, in picture px. */
function drawn(chords: string[], avail: number, phone: boolean, activeStep: number) {
  const steps = voiceSong(chords, "beginner");
  const ranges = barRanges(steps, 1, false);
  const plan = planPage(steps, ranges, 0, verticalExtent(stepYs(steps)), avail, phone);
  const L = plan.layout;
  const widthPx = Math.round(plan.widthPx);
  const u = widthPx / L.width;
  const ox = (avail - widthPx) / 2;
  const X = (x: number) => ox + x * u;
  const Y = (y: number, offset = 0) => PAD_TOP + (y - L.top + offset) * u;
  const height = PAD_TOP + L.totalHeight * u + PAD_BOTTOM;

  const heads: Rect[] = [];
  const digits: Rect[] = [];
  const names: Rect[] = [];
  const bands: (Rect & { staff: string })[] = [];
  const placedBars: { bar: PlacedBar; offset: number }[] = [];
  const f = L.fingerFont;
  for (const sys of L.systems) {
    const right = sys.bars[sys.bars.length - 1].x1;
    bands.push({ staff: "upper", x: X(8), y: Y(TREBLE_TOP_Y, sys.offsetY), w: (right - 8) * u, h: (TREBLE_BOTTOM_Y - TREBLE_TOP_Y) * u });
    bands.push({ staff: "lower", x: X(8), y: Y(BASS_TOP_Y, sys.offsetY), w: (right - 8) * u, h: (BASS_BOTTOM_Y - BASS_TOP_Y) * u });
    for (const bar of sys.bars) {
      placedBars.push({ bar, offset: sys.offsetY });
      names.push({ x: X((bar.x0 + bar.x1) / 2 - 5), y: Y(L.nameY - 12, sys.offsetY), w: 10 * u, h: 15 * u });
      for (const col of bar.columns) {
        for (const n of col.notes) {
          const cx = col.x + n.dx;
          heads.push({ x: X(cx - HEAD_RX), y: Y(n.y - HEAD_RY - 0.5, sys.offsetY), w: 2 * HEAD_RX * u, h: (2 * HEAD_RY + 1) * u });
          const dx = n.fingerSide === "right" ? col.fingerRightX : col.fingerLeftX - 0.62 * f;
          digits.push({ x: X(dx), y: Y(n.y + f * 0.35 - f * 0.8, sys.offsetY), w: 0.62 * f * u, h: f * u });
        }
      }
    }
  }
  void activeStep;
  return { L, u, X, Y, height, heads, digits, names, bands, placedBars, steps };
}

type World = ReturnType<typeof drawn>;

/** The note heads of a bar, with their centres, for picking a target. */
function notesOf(w: World, barIndex: number) {
  const { bar, offset } = w.placedBars.find((p) => p.bar.index === barIndex)!;
  return bar.columns.flatMap((col) =>
    col.notes.map((n) => ({ col, n, cx: col.x + n.dx, offset, bar })),
  );
}

const headBottom = (w: World, barIndex: number, hand: "left" | "right") => {
  const note = notesOf(w, barIndex).find((x) => x.n.hand === hand)!;
  return { x: w.X(note.cx), y: w.Y(note.n.y + 4.2, note.offset) };
};

/** The targets bar-pictures.tsx picks for staff.bars. */
function barsItems(w: World): Item[] {
  const two = w.placedBars.length > 3 && w.placedBars[2].offset > 0;
  const brace = w.placedBars[two ? 3 : 1];
  return [
    { text: "bar line", side: "top", t: { x: w.X(w.placedBars[0].bar.x1), y: w.Y(TREBLE_TOP_Y, w.placedBars[0].offset) } },
    { text: "chord name", side: "top", t: { x: w.X((w.placedBars[1].bar.x0 + w.placedBars[1].bar.x1) / 2), y: w.Y(w.L.nameY - 12, w.placedBars[1].offset) } },
    {
      text: "one bar",
      side: "bottom",
      t: { x: w.X(brace.bar.x0) + 6, x2: w.X(brace.bar.x1) - 6, y: w.Y(w.L.top + w.L.height, brace.offset) - 2 },
    },
  ];
}

/** The targets bar-pictures.tsx picks for staff.in-play (the ring is on bar index 1). */
function inPlayItems(w: World): Item[] {
  const lastOffset = w.L.systems[w.L.systems.length - 1].offsetY;
  const fingers = notesOf(w, 1).filter((x) => x.n.finger >= 1);
  const topmost = fingers.reduce((a, b) => (b.n.y < a.n.y ? b : a));
  const dx = topmost.n.fingerSide === "right" ? topmost.col.fingerRightX : topmost.col.fingerLeftX - 0.62 * w.L.fingerFont;
  const left1 = notesOf(w, 1).find((x) => x.n.hand === "left")!;
  return [
    { text: "right hand", side: "top", t: { x: w.X(21), y: w.Y(22, 0) } },
    {
      text: "finger number",
      side: "top",
      t: { x: w.X(dx + 0.31 * w.L.fingerFont), y: w.Y(topmost.n.y + w.L.fingerFont * 0.35 - w.L.fingerFont * 0.8, topmost.offset) },
    },
    { text: "left hand", side: "bottom", t: { x: w.X(21), y: w.Y(BASS_TOP_Y + 16 + 5, lastOffset) } },
    { text: "played", side: "bottom", t: headBottom(w, 0, "left") },
    { text: "play this now", side: "bottom", t: { x: w.X(left1.cx), y: w.Y(left1.n.y + RING_R, left1.offset) } },
  ];
}

function check(name: string, w: World, items: Item[], avail: number) {
  const placed = placeCallouts(items, avail, w.height);
  assert.equal(placed.length, items.length, `${name}: every callout placed`);

  // Words inside the picture and clear of each other.
  for (const side of ["top", "bottom"] as const) {
    const row = placed.filter((p) => p.side === side).sort((a, b) => a.x - b.x);
    for (const p of row) assert.ok(p.x >= -1e-6 && p.x + p.w <= avail + 1e-6, `${name}: "${p.text}" inside the picture`);
    for (let i = 0; i + 1 < row.length; i++) {
      assert.ok(row[i + 1].x - (row[i].x + row[i].w) >= WORD_GAP - 1e-6, `${name}: "${row[i].text}" and "${row[i + 1].text}" apart`);
    }
  }

  // Each leader stops END_GAP short of its target (a brace is drawn at its y).
  for (const p of placed) {
    if (p.t.x2 === undefined) {
      assert.ok(Math.abs(Math.abs(p.leader.y2 - p.t.y) - END_GAP) < 1e-9, `${name}: "${p.text}" stops at its target`);
    }
  }

  // No two leaders cross.
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      assert.ok(!segmentsCross(placed[i].leader, placed[j].leader), `${name}: "${placed[i].text}" crosses "${placed[j].text}"`);
    }
  }

  // No leader runs through a note head, a finger number or a chord name, and none crosses a staff other than the one it ends in.
  const obstacles = [...w.heads, ...w.digits, ...w.names];
  for (const p of placed) {
    for (const r of obstacles) {
      assert.ok(!segmentHitsRect(p.leader, r), `${name}: "${p.text}" runs through something at ${Math.round(r.x)},${Math.round(r.y)}`);
    }
    const span = p.t.x2 !== undefined;
    for (const b of w.bands) {
      const ends = p.leader.x2 >= b.x - 1 && p.leader.x2 <= b.x + b.w + 1 && p.leader.y2 >= b.y - 8 && p.leader.y2 <= b.y + b.h + 8;
      if (ends || span) continue;
      assert.ok(!segmentHitsRect(p.leader, b), `${name}: "${p.text}" crosses the ${b.staff} staff`);
    }
  }
  return placed;
}

// A box 686 wide is the picture card at its widest; 330 is a phone.
for (const [label, avail, phone] of [
  ["wide", 686, false],
  ["phone", 330, true],
  ["tablet", 560, false],
] as const) {
  test(`staff.bars callouts, ${label}`, () => {
    const w = drawn(["C", "F", "G", "C"], avail, phone, 0);
    check(`bars ${label}`, w, barsItems(w), avail);
  });
}

test("staff.in-play callouts, wide (four bars on one row)", () => {
  const w = drawn(["C", "F", "G", "C"], 686, false, 1);
  const placed = check("in-play wide", w, inPlayItems(w), 686);
  // Three words below, two above.
  assert.equal(placed.filter((p) => p.side === "bottom").length, 3);
});

test("staff.in-play callouts, phone (the first two bars on one row)", () => {
  const w = drawn(["C", "F"], 330, true, 1);
  assert.equal(w.L.systems.length, 1, "one system");
  check("in-play phone", w, inPlayItems(w), 330);
});

test("a framed pair of bars (rhythm.in-play) fills its box and needs no scrolling", () => {
  for (const avail of [250, 312, 330, 560]) {
    const steps = voiceSong(["C", "F"], "beginner");
    const ranges = barRanges(steps, 1, false);
    const plan = planPage(steps, ranges, 0, verticalExtent(stepYs(steps)), avail, true);
    assert.equal(plan.layout.systems.length, 1);
    assert.ok(!plan.scrolls, `${avail}px: no sideways scroll`);
    // The bars use the whole drawing, not half of it.
    assert.ok(plan.layout.systems[0].width + 4 >= plan.layout.width - 1e-6);
  }
});
