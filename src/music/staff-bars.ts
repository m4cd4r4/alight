// Layout maths for the Play view's 4-bar grand staff. Pure numbers, no React, so
// every rule here is unit-tested (staff-bars.test.ts); BarStaff.tsx only draws.
//
// One BAR is one chord: a block chord, the notes of one broken chord, or (figure
// songs) one bar of the score where the song marks its bars, else one harmony card.
// A bar of a score keeps its first chord name and shows a second where the harmony
// changes and the name fits. A PAGE is four bars; the page turns when the playhead
// moves past bar four. Inside a bar, every column is one step of the song (a block
// chord is one column of stacked notes; a broken chord or a figure card is one
// column per struck step). Columns sit evenly between two margins, so no note
// touches a bar line, and a bar with many notes is made wider instead of crowded.
//
// All sizes are in SVG user units, on top of staff.ts's vertical geometry.

import { stripCards } from "./figure.ts";
import { pitchClassOf } from "./notes.ts";
import { accidentalGlyph, spellChord } from "./spell.ts";
import { BASS_BOTTOM_Y, diatonicStep, ledgerYs, LINE_GAP, noteY, TREBLE_TOP_Y, type Clef } from "./staff.ts";
import type { VoicedNote, VoicedStep } from "./types.ts";

export const BARS_PER_PAGE = 4;

// ---- Sizes ------------------------------------------------------------------
export const HEAD_RX = 5.6;
export const HEAD_RY = 4;
/** Radius of the ring round the note (or chord) to play now. */
export const RING_R = 8;
/** Furthest a note's ring, finger number or ledger line reaches from its centre vertically. */
export const NOTE_REACH = RING_R + 2;
/** Ledger lines reach no further than the ring does. */
export const LEDGER_HALF = RING_R;
/** Width reserved for the clef/hand markers and the brace at the left of the page. */
export const CLEF_W = 34;
/** Room above the staff for the chord names. */
export const NAME_H = 22;
/** Gap between the ring and a finger number or accidental drawn outside it. */
export const LABEL_GAP = 1.5;
/** Finger-number font size in units (grown on small screens, see planPage); a digit is 0.62 of it wide. */
export const FINGER_FONT = 8.5;
/** A sharp or flat is drawn this much larger than a finger number, and is 0.64 of its size wide. */
export const ACC_RATIO = 1.3;
export const FINGER_W = FINGER_FONT * 0.62;
export const ACC_GLYPH_W = FINGER_FONT * ACC_RATIO * 0.64;
/** Vertical gap between two systems of a wrapped page. */
export const SYSTEM_GAP = 6;
/** Font size of a chord name (staff.css .sn-name); a glyph is taken as 0.62 of it wide, which errs wide. */
export const NAME_FONT = 14;
export const NAME_CHAR_W = NAME_FONT * 0.62;
/** Least clear space between two chord names over one bar, and between a name and a bar line. */
export const NAME_GAP = 8;
export const NAME_EDGE = 3;
/** Offset of a head moved aside because it sits a second above its neighbour. */
export const SHIFT_DX = HEAD_RX * 1.7;

/** Clear space between a bar line and the nearest drawn thing, the same on both sides. */
export const CLEAR = 6;
/** Clear space between one column's drawing and the next column's. */
export const COL_GAP = 2;
/** How much looser than its tightest a bar's column spacing may get. */
export const PITCH_SPREAD = 6;
/** A bar is never narrower than this (one stacked chord sits centred in it). */
export const MIN_BAR = 92;
/** Width the four bars share; past this the columns tighten to their tightest. */
export const PAGE_BUDGET = 440;

// ---- Which chords are on a page ----------------------------------------------

/** One bar's span of steps (inclusive). A tap on the bar jumps to `start`. */
export interface BarRange {
  start: number;
  end: number;
}

/**
 * The bars of a song: one per chord. `perChord` steps make a chord when broken
 * chords splits each one (1 otherwise); a figure song (`grouped`) uses one bar per
 * bar of the score when its steps are marked `barStart` (a pick-up is a short bar of
 * its own), else one bar per harmony card, the grouping the All chords grid uses.
 */
export function barRanges(steps: VoicedStep[], perChord: number, grouped: boolean): BarRange[] {
  if (grouped && steps.some((s) => s.barStart)) {
    const out: BarRange[] = [];
    steps.forEach((s, i) => {
      if (i === 0 || s.barStart) out.push({ start: i, end: i });
      else out[out.length - 1].end = i;
    });
    return out;
  }
  if (grouped) return stripCards(steps, true).map((c) => ({ start: c.startIndex, end: c.endIndex }));
  const per = Math.max(1, Math.floor(perChord));
  const out: BarRange[] = [];
  for (let s = 0; s < steps.length; s += per) out.push({ start: s, end: Math.min(s + per, steps.length) - 1 });
  return out;
}

/** The bar a step belongs to (the last bar when `step` is past the end, 0 when empty). */
export function barIndexOfStep(ranges: BarRange[], step: number): number {
  const i = ranges.findIndex((r) => step >= r.start && step <= r.end);
  return i >= 0 ? i : Math.max(0, ranges.length - 1);
}

/** Bars on a phone's Play page: one line of two, so the keys fit on the screen. */
export const PHONE_BARS_PER_PAGE = 2;

/** Index of the first bar on the page that holds `barIndex` (pages of `perPage` bars). */
export function pageStart(barIndex: number, perPage: number = BARS_PER_PAGE): number {
  return Math.floor(Math.max(0, barIndex) / perPage) * perPage;
}

/** The bar indices on the page that holds `barIndex` (fewer at the song's end). */
export function pageBarIndices(barCount: number, barIndex: number, perPage: number = BARS_PER_PAGE): number[] {
  const first = pageStart(barIndex, perPage);
  const out: number[] = [];
  for (let i = first; i < Math.min(first + perPage, barCount); i++) out.push(i);
  return out;
}

// ---- Vertical extent ----------------------------------------------------------

export interface Extent {
  /** Top of the drawn area, chord names included. */
  top: number;
  bottom: number;
}

/** What the two staves need even with no notes: their lines plus room for a ring. */
const STAFF_TOP = TREBLE_TOP_Y - NOTE_REACH;
const STAFF_BOTTOM = BASS_BOTTOM_Y + NOTE_REACH;

/**
 * The vertical space that holds the staves, the chord names and every note given
 * (their y positions), each with room for its ring, finger number and ledger lines.
 * Pass the whole song's notes for a height that does not jump when the page turns.
 */
export function verticalExtent(ys: Iterable<number>): Extent {
  let lo = STAFF_TOP;
  let hi = STAFF_BOTTOM;
  for (const y of ys) {
    lo = Math.min(lo, y - NOTE_REACH);
    hi = Math.max(hi, y + NOTE_REACH);
  }
  return { top: lo - NAME_H, bottom: hi };
}

const clefOf = (hand: "left" | "right"): Clef => (hand === "right" ? "treble" : "bass");

/** Staff y of every note in these steps (spelled by each step's chord). */
export function stepYs(steps: VoicedStep[]): number[] {
  const ys: number[] = [];
  for (const s of steps) {
    for (const hand of ["right", "left"] as const) {
      const notes = hand === "right" ? s.right : s.left;
      if (!notes.length) continue;
      for (const sp of spellChord(s.name, notes.map((n) => n.note))) ys.push(noteY(sp.note, clefOf(hand)));
    }
  }
  return ys;
}

// ---- Placing notes ------------------------------------------------------------

export interface PlacedNote {
  /** The note as voiced (sharp-spelled), e.g. "C#4". */
  pitch: string;
  /** Staff spelling, e.g. "Db4". */
  spelled: string;
  hand: "left" | "right";
  finger: number;
  y: number;
  /** Sideways nudge for a head a second above its neighbour. */
  dx: number;
  accidental: string;
  /** Which side of the head the finger number sits on. */
  fingerSide: "left" | "right";
  ledgers: number[];
}

export interface PlacedColumn {
  /** The step of the song this column plays; the playhead compares against it. */
  step: number;
  /** Centre x of the column's (un-nudged) noteheads. */
  x: number;
  /** Where the column's sharps and flats end (text-anchor end): their own column, left of the heads. */
  accX: number;
  /** Finger numbers: a clear column right of the heads (anchor start), and for the lower head of a second, left (anchor end). */
  fingerRightX: number;
  fingerLeftX: number;
  /** Everything the column draws (rings, sharps, finger numbers) lies between these. */
  left: number;
  right: number;
  /**
   * One rounded outline per hand that stacks two or more heads in this column (a block
   * chord): drawn round the chord to play now instead of a ring on every head.
   */
  outlines: Outline[];
  notes: PlacedNote[];
}

/** A capsule round a hand's stacked heads. */
export interface Outline {
  hand: "left" | "right";
  x: number;
  y: number;
  width: number;
  height: number;
  /** Corner radius (half the width: the ends are round). */
  r: number;
}

/** A chord name drawn over a bar, centred on `x`. */
export interface PlacedName {
  text: string;
  x: number;
}

export interface PlacedBar {
  /** Index among all the song's bars. */
  index: number;
  range: BarRange;
  /** The bar's first chord name. */
  name: string;
  /** Every name drawn over the bar: the first, then a later one wherever it fits. */
  names: PlacedName[];
  x0: number;
  x1: number;
  columns: PlacedColumn[];
}

/** One line of the page: a grand staff holding up to `perSystem` bars. */
export interface System {
  bars: PlacedBar[];
  /** Added to every y inside the system (the second system sits under the first). */
  offsetY: number;
  /** Where the system's staff ends. */
  width: number;
}

export interface PageLayout {
  systems: System[];
  /** Every bar on the page, in order (the systems flattened). */
  bars: PlacedBar[];
  /** viewBox width. */
  width: number;
  /** Top and height of ONE system, in the system's own coordinates (names row included). */
  top: number;
  height: number;
  /** viewBox height: the systems stacked with SYSTEM_GAP between. */
  totalHeight: number;
  /** Baseline of the chord names, in system coordinates. */
  nameY: number;
  /** Font sizes (units) the labels were laid out for. */
  fingerFont: number;
  fingerW: number;
  accFont: number;
  accW: number;
}

interface RawColumn {
  step: number;
  notes: { note: VoicedNote; hand: "left" | "right" }[];
}

function rawColumns(steps: VoicedStep[], range: BarRange): RawColumn[] {
  const cols: RawColumn[] = [];
  for (let i = range.start; i <= range.end; i++) {
    const s = steps[i];
    if (!s || s.unparseable) continue;
    const notes = [
      ...s.right.map((note) => ({ note, hand: "right" as const })),
      ...s.left.map((note) => ({ note, hand: "left" as const })),
    ];
    if (notes.length) cols.push({ step: i, notes });
  }
  return cols;
}

/** Place one column's notes: spelling, a second's head nudged aside, ledgers. */
function placeColumn(raw: RawColumn, spelled: Map<VoicedNote, { note: string; accidental: number }>): PlacedNote[] {
  const out: PlacedNote[] = [];
  for (const hand of ["right", "left"] as const) {
    const clef = clefOf(hand);
    const rows = raw.notes
      .filter((n) => n.hand === hand)
      .map((n) => {
        const sp = spelled.get(n.note)!;
        return { n, sp, step: diatonicStep(sp.note) };
      })
      .sort((a, b) => a.step - b.step);
    let prev = -99;
    let prevShifted: boolean = false;
    const placed: PlacedNote[] = [];
    for (const { n, sp, step } of rows) {
      const shifted: boolean = step - prev === 1 && !prevShifted;
      if (shifted && placed.length) placed[placed.length - 1].fingerSide = "left";
      prev = step;
      prevShifted = shifted;
      const y = noteY(sp.note, clef);
      placed.push({
        pitch: n.note.note,
        spelled: sp.note,
        hand,
        finger: n.note.finger,
        y,
        dx: shifted ? SHIFT_DX : 0,
        accidental: accidentalGlyph(sp.accidental),
        fingerSide: "right",
        ledgers: ledgerYs(y, clef),
      });
    }
    out.push(...placed);
  }
  return out;
}

interface DraftColumn {
  step: number;
  notes: PlacedNote[];
  accOff: number;
  fingerRightOff: number;
  fingerLeftOff: number;
  relLeft: number;
  relRight: number;
}

/** The column's own drawing, relative to its centre x: where each label column sits and how far it reaches. */
function measureColumn(step: number, notes: PlacedNote[], fingerW: number, accW: number): DraftColumn {
  const maxDx = Math.max(0, ...notes.map((n) => n.dx));
  const hasLeftLabel = notes.some((n) => n.fingerSide === "left");
  const hasRightLabel = notes.some((n) => n.fingerSide === "right");
  const hasAcc = notes.some((n) => n.accidental !== "");
  const fingerLeftOff = -(RING_R + LABEL_GAP);
  const accOff = fingerLeftOff - (hasLeftLabel ? fingerW + LABEL_GAP : 0);
  const fingerRightOff = maxDx + RING_R + LABEL_GAP;
  const relLeft = Math.max(RING_R, hasAcc ? -accOff + accW : 0, hasLeftLabel ? -fingerLeftOff + fingerW : 0);
  const relRight = Math.max(maxDx + RING_R, hasRightLabel ? fingerRightOff + fingerW : 0);
  return { step, notes, accOff, fingerRightOff, fingerLeftOff, relLeft, relRight };
}

interface Draft {
  index: number;
  range: BarRange;
  name: string;
  /** The chord name of each column's step, in column order. */
  labels: string[];
  columns: DraftColumn[];
  /** Tightest column spacing that keeps every column's drawing clear of the next. */
  pitchMin: number;
}

/** Visible width of the bar's notes: first column's left edge to last column's right edge. */
const spanAt = (d: Draft, pitch: number): number =>
  d.columns.length ? (d.columns.length - 1) * pitch + d.columns[0].relLeft + d.columns[d.columns.length - 1].relRight : 0;
const pitchAt = (d: Draft, t: number): number => d.pitchMin + t * PITCH_SPREAD;
const widthAt = (d: Draft, t: number): number => Math.max(MIN_BAR, spanAt(d, pitchAt(d, t)) + 2 * CLEAR);

/**
 * The column spacing a bar needs so every chord change has room for its name (placeNames
 * drops a name that does not fit, and a bar of the score can hold several chords). The
 * last column's name is not counted: spacing cannot move it off the bar line.
 */
function namePitch(labels: string[], columns: DraftColumn[]): number {
  const half = (text: string) => (Math.max(1, text.length) * NAME_CHAR_W) / 2;
  const n = labels.length;
  let need = 0;
  let prevAt = 0;
  for (let k = 1; k < n; k++) {
    if (!labels[k] || labels[k] === labels[k - 1]) continue;
    const prev = labels[prevAt];
    // The first name is pushed right off the bar line when it is wider than its column.
    const shift = prevAt === 0 ? Math.max(0, NAME_EDGE + half(prev) - CLEAR - columns[0].relLeft) : 0;
    // +1: a px of slack, so float rounding never tips a name that just fits into a drop.
    need = Math.max(need, (half(prev) + half(labels[k]) + NAME_GAP + shift + 1) / (k - prevAt));
    if (k < n - 1) need = Math.max(need, (half(labels[k]) + NAME_EDGE - CLEAR - columns[n - 1].relRight + 1) / (n - 1 - k));
    prevAt = k;
  }
  return need;
}

/**
 * The chord names drawn over one bar. The first always is. A later name is added where
 * the harmony changes, centred over the column it starts on, only when it clears the
 * name before it (NAME_GAP) and both bar lines (NAME_EDGE); a name that does not fit is
 * left out, so the bar keeps the earlier one. A bar with a single name centres it.
 */
export function placeNames(labels: string[], xs: number[], x0: number, x1: number): PlacedName[] {
  if (!labels.length || !labels[0]) return [];
  const half = (text: string) => (Math.max(1, text.length) * NAME_CHAR_W) / 2;
  const shown: PlacedName[] = [{ text: labels[0], x: xs[0] }];
  let prev = labels[0];
  for (let k = 1; k < labels.length; k++) {
    if (labels[k] === prev) continue;
    prev = labels[k];
    if (!labels[k]) continue;
    const last = shown[shown.length - 1];
    const x = xs[k];
    if (x - half(labels[k]) >= last.x + half(last.text) + NAME_GAP && x + half(labels[k]) <= x1 - NAME_EDGE) {
      shown.push({ text: labels[k], x });
    }
  }
  if (shown.length === 1) return [{ text: shown[0].text, x: (x0 + x1) / 2 }];
  // The first name sits over its own column, but never across the left bar line (that can
  // push it into the second name, which then is dropped).
  const first = shown[0];
  first.x = Math.max(first.x, x0 + NAME_EDGE + half(first.text));
  const kept = [first];
  for (const n of shown.slice(1)) {
    const last = kept[kept.length - 1];
    if (n.x - half(n.text) >= last.x + half(last.text) + NAME_GAP) kept.push(n);
  }
  return kept.length === 1 ? [{ text: first.text, x: (x0 + x1) / 2 }] : kept;
}

/** One system: its bars side by side, sharing PAGE_BUDGET (scaled to the bar count). */
function layoutSystem(drafts: Draft[], perSystem: number): { bars: PlacedBar[]; width: number } {
  const budget = (PAGE_BUDGET * perSystem) / BARS_PER_PAGE;
  // The loosest spacing (t = 1) whose total still fits the budget.
  const total = (t: number) => drafts.reduce((sum, d) => sum + widthAt(d, t), 0);
  let t = 1;
  if (total(1) > budget) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (total(mid) <= budget) lo = mid;
      else hi = mid;
    }
    t = lo;
  }
  let x = CLEF_W;
  const bars: PlacedBar[] = drafts.map((d) => {
    const w = widthAt(d, t);
    const pitch = pitchAt(d, t);
    const margin = (w - spanAt(d, pitch)) / 2; // the same on both sides
    const first = x + margin + (d.columns[0]?.relLeft ?? 0);
    const bar: PlacedBar = {
      index: d.index,
      range: d.range,
      name: d.name,
      names: [],
      x0: x,
      x1: x + w,
      columns: d.columns.map((c, k) => {
        const cx = first + k * pitch;
        return {
          step: c.step,
          x: cx,
          accX: cx + c.accOff,
          fingerRightX: cx + c.fingerRightOff,
          fingerLeftX: cx + c.fingerLeftOff,
          left: cx - c.relLeft,
          right: cx + c.relRight,
          outlines: outlinesFor(cx, c.notes),
          notes: c.notes,
        };
      }),
    };
    bar.names = d.labels.length
      ? placeNames(d.labels, bar.columns.map((c) => c.x), bar.x0, bar.x1)
      : d.name
        ? [{ text: d.name, x: (bar.x0 + bar.x1) / 2 }]
        : [];
    x += w;
    return bar;
  });
  return { bars, width: x };
}

/** The capsule round each hand's stack of two or more heads. */
function outlinesFor(cx: number, notes: PlacedNote[]): Outline[] {
  const out: Outline[] = [];
  for (const hand of ["right", "left"] as const) {
    const h = notes.filter((n) => n.hand === hand);
    if (h.length < 2) continue;
    const x0 = Math.min(...h.map((n) => cx + n.dx)) - RING_R;
    const x1 = Math.max(...h.map((n) => cx + n.dx)) + RING_R;
    const y0 = Math.min(...h.map((n) => n.y)) - RING_R;
    const y1 = Math.max(...h.map((n) => n.y)) + RING_R;
    out.push({ hand, x: x0, y: y0, width: x1 - x0, height: y1 - y0, r: RING_R });
  }
  return out;
}

export interface LayoutOptions {
  /** Bars per system: 4 (one line) or 2 (a phone: two lines of two). */
  perSystem?: number;
  /** Bars on the page: 4, or 2 on a phone's Play page (one line). */
  perPage?: number;
  /** Finger-number font size in units; sharps and flats scale with it. */
  fingerFont?: number;
}

/**
 * Lay out the page that holds `barIndex`: four bars, as one system or (perSystem 2)
 * two stacked systems, like printed music wrapping a line. Bars in a system share
 * PAGE_BUDGET scaled to their count; a bar with more notes takes more of it, and when
 * the system is full the columns tighten (never below what keeps their drawings
 * apart), so it only grows past the budget when the notes truly need it. Each bar's
 * notes are centred by what is DRAWN (rings, sharps and finger numbers included), so
 * the margin to the left bar line equals the right.
 */
export function layoutPage(
  steps: VoicedStep[],
  ranges: BarRange[],
  barIndex: number,
  extent?: Extent,
  opts: LayoutOptions = {},
): PageLayout {
  const perSystem = Math.max(1, Math.min(BARS_PER_PAGE, opts.perSystem ?? BARS_PER_PAGE));
  const fingerFont = opts.fingerFont ?? FINGER_FONT;
  const fingerW = fingerFont * 0.62;
  const accFont = fingerFont * ACC_RATIO;
  const accW = accFont * 0.64;
  const indices = pageBarIndices(ranges.length, barIndex, opts.perPage ?? BARS_PER_PAGE);
  const drafts: Draft[] = indices.map((index) => {
    const range = ranges[index];
    const raws = rawColumns(steps, range);
    const name = steps[range.start]?.name ?? "";
    // Spell each column against its own step's chord, so a flat key reads B-flat, not
    // A-sharp, even in a bar of the score whose harmony changes part-way.
    const spelled = new Map<VoicedNote, { note: string; accidental: number }>();
    for (const r of raws) {
      const sp = spellChord(steps[r.step].name, r.notes.map((n) => n.note.note));
      r.notes.forEach((n, i) => spelled.set(n.note, sp[i]));
    }
    const labels = raws.map((r) => steps[r.step].name);
    const columns = raws.map((r) => measureColumn(r.step, placeColumn(r, spelled), fingerW, accW));
    let pitchMin = 0;
    for (let k = 0; k + 1 < columns.length; k++) {
      pitchMin = Math.max(pitchMin, columns[k].relRight + columns[k + 1].relLeft + COL_GAP);
    }
    pitchMin = Math.max(pitchMin, namePitch(labels, columns));
    return { index, range, name, labels, columns, pitchMin };
  });

  const laid: { bars: PlacedBar[]; width: number }[] = [];
  for (let i = 0; i < drafts.length; i += perSystem) laid.push(layoutSystem(drafts.slice(i, i + perSystem), perSystem));

  const bars = laid.flatMap((l) => l.bars);
  const own = verticalExtent(bars.flatMap((b) => b.columns.flatMap((c) => c.notes.map((nn) => nn.y))));
  const top = extent ? Math.min(own.top, extent.top) : own.top;
  const bottom = extent ? Math.max(own.bottom, extent.bottom) : own.bottom;
  const height = bottom - top;
  const systems: System[] = laid.map((l, i) => ({ bars: l.bars, width: l.width, offsetY: i * (height + SYSTEM_GAP) }));
  const nSys = Math.max(1, systems.length);
  return {
    systems,
    bars,
    // A short last page keeps the width of a full one, so the staff does not rescale.
    width: Math.max(...laid.map((l) => l.width), CLEF_W + perSystem * MIN_BAR) + 4,
    top,
    height,
    totalHeight: nSys * height + (nSys - 1) * SYSTEM_GAP,
    nameY: top + NAME_H - 6,
    fingerFont,
    fingerW,
    accFont,
    accW,
  };
}

// ---- Scale: how big the page is drawn on screen ---------------------------------

/** At or below this viewport width (px) the page wraps to two systems of two bars. */
export const PHONE_MAX_PX = 600;
/** Smallest staff line gap (rendered px) the staff is ever drawn at: wider pages scroll sideways instead. */
export const MIN_GAP_PX = { desktop: 9, phone: 7 };
/** Smallest rendered finger-number font size (px). */
export const MIN_FINGER_PX = { desktop: 11, phone: 10 };
/** Largest rendered px per unit (a narrow page stays a sensible size on a wide screen). */
export const MAX_SCALE = 1.4;

export interface PagePlan {
  layout: PageLayout;
  phone: boolean;
  /** Rendered px per drawing unit. */
  scale: number;
  /** True when the page is wider than the room at the smallest allowed scale, so it scrolls sideways. */
  scrolls: boolean;
  /** Rendered width of the drawing in px. */
  widthPx: number;
}

/**
 * Choose the page's layout for a box `availPx` wide: one system (desktop) or two
 * (phone); a scale that fits the box but never drops below the readable floor (line
 * gap 9 px, 7 px on a phone) or above MAX_SCALE; and finger numbers grown in units
 * until they render at least 11 px (10 px on a phone). Growing the numbers widens
 * the page a little, so this settles it in a few passes.
 */
export function planPage(
  steps: VoicedStep[],
  ranges: BarRange[],
  barIndex: number,
  extent: Extent | undefined,
  availPx: number,
  phone: boolean,
  perPage: number = BARS_PER_PAGE,
): PagePlan {
  const perSystem = phone ? 2 : BARS_PER_PAGE;
  const floor = (phone ? MIN_GAP_PX.phone : MIN_GAP_PX.desktop) / LINE_GAP;
  const wantFinger = phone ? MIN_FINGER_PX.phone : MIN_FINGER_PX.desktop;
  let font = FINGER_FONT;
  let layout = layoutPage(steps, ranges, barIndex, extent, { perSystem, perPage, fingerFont: font });
  let scale = 1;
  for (let i = 0; i < 12; i++) {
    scale = Math.min(MAX_SCALE, Math.max(floor, availPx / layout.width));
    const need = Math.max(FINGER_FONT, Math.ceil((wantFinger / scale) * 20) / 20);
    if (need <= font + 1e-9) break;
    font = need;
    layout = layoutPage(steps, ranges, barIndex, extent, { perSystem, perPage, fingerFont: font });
  }
  scale = Math.min(MAX_SCALE, Math.max(floor, availPx / layout.width));
  const widthPx = layout.width * scale;
  return { layout, phone, scale, scrolls: widthPx > availPx + 0.5, widthPx };
}

// ---- Words for screen readers --------------------------------------------------

const letterOf = (spelled: string, accidental: string): string => pitchClassOf(spelled).replace(/[#b]/g, "") + accidental;

/** "Bar 2 of 8, G. Right hand B, D, G. Left hand G." (notes in the order they are played). */
export function barLabel(bar: PlacedBar, total: number, chordName: string): string {
  const list = (hand: "left" | "right") => {
    const names = bar.columns.flatMap((c) => c.notes.filter((n) => n.hand === hand).map((n) => letterOf(n.spelled, n.accidental)));
    return names.length ? names.join(", ") : "none";
  };
  const name = chordName || "notes";
  return `Bar ${bar.index + 1} of ${total}, ${name}. Right hand ${list("right")}. Left hand ${list("left")}.`;
}
