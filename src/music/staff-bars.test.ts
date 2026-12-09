// Run with: npm test (Node's built-in runner; Node strips the TS types).
import { test } from "node:test";
import assert from "node:assert/strict";
import { LIBRARY } from "../data/library.ts";
import { withMelody } from "../data/melodies.ts";
import { PD_LIBRARY } from "../data/pd-library.ts";
import { FORM_4_4, FORM_GRACE, GRACE_LIKE, TWINKLE_LIKE, TWINKLE_LIKE_STANZAS } from "./melody-test-utils.ts";
import { accompanyFigure, canAccompany } from "./accompany.ts";
import { brokenFigure, stepsPerChord } from "./broken.ts";
import { voiceFigure } from "./figure.ts";
import { voiceSong } from "./voicing.ts";
import { LINE_GAP } from "./staff.ts";
import type { VoicedStep } from "./types.ts";
import {
  BARS_PER_PAGE,
  barIndexOfStep,
  barLabel,
  barRanges,
  CLEAR,
  CLEF_W,
  COL_GAP,
  FINGER_FONT,
  MAX_SCALE,
  MIN_FINGER_PX,
  MIN_GAP_PX,
  planPage,
  SYSTEM_GAP,
  HEAD_RX,
  LABEL_GAP,
  layoutPage,
  MIN_BAR,
  NAME_CHAR_W,
  NAME_EDGE,
  NAME_GAP,
  NAME_H,
  NOTE_REACH,
  RING_R,
  pageBarIndices,
  pageStart,
  placeNames,
  stepYs,
  verticalExtent,
  type PageLayout,
} from "./staff-bars.ts";

// Every library page, plus tunes played through their whole form (made-up notes) so the
// staff is held to its guarantees for a melody across verses too.
const FIXTURES = [
  { id: "fixture-twinkle", song: withMelody({ title: "T", artist: "", capoNote: "", chords: ["C"] }, TWINKLE_LIKE, FORM_4_4(3), TWINKLE_LIKE_STANZAS) },
  { id: "fixture-grace", song: withMelody({ title: "G", artist: "", capoNote: "", chords: ["G"] }, GRACE_LIKE(), FORM_GRACE) },
];
const ALL_SONGS = [...LIBRARY, ...FIXTURES];

const step = (name: string, right: [string, number][], left: [string, number][] = []): VoicedStep => ({
  name,
  inversion: null,
  right: right.map(([note, finger]) => ({ note, finger })),
  left: left.map(([note, finger]) => ({ note, finger })),
  unparseable: false,
});

// ---- Which chords are on the page --------------------------------------------

test("a page holds 4 chords: bars floor(i/4)*4 .. +3", () => {
  assert.equal(pageStart(0), 0);
  assert.equal(pageStart(3), 0);
  assert.equal(pageStart(4), 4);
  assert.equal(pageStart(11), 8);
  assert.deepEqual(pageBarIndices(16, 5), [4, 5, 6, 7]);
  assert.deepEqual(pageBarIndices(16, 0), [0, 1, 2, 3]);
});

test("the last page has fewer bars at the song end", () => {
  assert.deepEqual(pageBarIndices(10, 9), [8, 9]);
  assert.deepEqual(pageBarIndices(9, 8), [8]);
  assert.deepEqual(pageBarIndices(0, 0), []);
});

test("the page turns when the playhead passes bar 4", () => {
  const ranges = barRanges(Array.from({ length: 12 }, () => step("C", [["E4", 3]])), 1, false);
  assert.deepEqual(pageBarIndices(ranges.length, barIndexOfStep(ranges, 3)), [0, 1, 2, 3]);
  assert.deepEqual(pageBarIndices(ranges.length, barIndexOfStep(ranges, 4)), [4, 5, 6, 7]);
});

test("block chords: one bar per step; broken chords: one bar per perChord steps", () => {
  const steps = Array.from({ length: 8 }, () => step("C", [["E4", 3]]));
  assert.equal(barRanges(steps, 1, false).length, 8);
  const broken = barRanges(steps, 4, false);
  assert.deepEqual(broken, [{ start: 0, end: 3 }, { start: 4, end: 7 }]);
  assert.equal(barIndexOfStep(broken, 5), 1);
  assert.equal(barRanges(steps, 3, false).at(-1)?.end, 7); // a short last chord keeps its steps
});

test("figure songs: one bar per harmony card, the same grouping the strip uses", () => {
  const steps = [step("Am", [["A4", 1]]), step("Am", [["C5", 3]]), step("Am", [["E5", 5]]), step("E", [["B4", 2]]), step("Am", [["A4", 1]])];
  assert.deepEqual(barRanges(steps, 1, true), [{ start: 0, end: 2 }, { start: 3, end: 3 }, { start: 4, end: 4 }]);
});

test("a figure with bar marks gets one bar per bar of the score, a pick-up bar included", () => {
  const marked = (name: string, note: string, bar: boolean): VoicedStep => ({ ...step(name, [[note, 1]]), ...(bar ? { barStart: true } : {}) });
  // Pick-up, then two bars; the harmony A E A would make two cards, the score has three bars.
  const steps = [marked("A", "E4", true), marked("A", "A4", true), marked("A", "C5", false), marked("E", "B4", false), marked("A", "A4", true), marked("A", "C5", false)];
  assert.deepEqual(barRanges(steps, 1, true), [{ start: 0, end: 0 }, { start: 1, end: 3 }, { start: 4, end: 5 }]);
  // A bar that spans several harmony cards stays one bar; without marks the cards are the bars.
  assert.deepEqual(barRanges(steps.map((s) => ({ ...s, barStart: undefined })), 1, true), [{ start: 0, end: 2 }, { start: 3, end: 3 }, { start: 4, end: 5 }]);
  // Block chords ignore marks.
  assert.equal(barRanges(steps, 1, false).length, steps.length);
});

test("the library's note-sequence songs draw one bar per bar of their score", () => {
  const byId = (id: string) => LIBRARY.find((e) => e.id === id)!.song.figure!;
  const bars = (id: string) => barRanges(voiceFigure(byId(id)), 1, true).length;
  assert.equal(bars("pachelbels-canon"), 6); // six bar strings (4 beats, 4 chords each); was one bar per chord
  assert.equal(bars("bach-prelude-c"), 4); // four bars of 16 notes
  assert.equal(bars("moonlight-sonata"), 2); // two bars of 12 triplets; was one bar of 24 notes
  assert.equal(bars("fur-elise"), 9);
  assert.equal(bars("symphony-5"), 4);
});

test("a bar of the score holding several chords names every change (the last column aside)", () => {
  const missing: string[] = [];
  for (const entry of LIBRARY) {
    const figure = entry.song.figure;
    if (!figure) continue;
    for (const steps of [voiceFigure(figure), ...(canAccompany(figure) ? [voiceFigure(accompanyFigure(figure, entry.song.barChords))] : [])]) {
      const ranges = barRanges(steps, 1, true);
      for (let first = 0; first < ranges.length; first += 4) {
        for (const bar of layoutPage(steps, ranges, first).bars) {
          const labels = bar.columns.map((c) => steps[c.step].name);
          const at = labels.map((l, k) => (l && (k === 0 || l !== labels[k - 1]) ? k : -1)).filter((k) => k >= 0);
          const must = at.filter((k) => k === 0 || k < labels.length - 1).map((k) => labels[k]);
          const all = at.map((k) => labels[k]);
          const shown = bar.names.map((n) => n.text).join(" ");
          // A change on the last column may show (when it fits) or not; every other change must.
          if (shown !== must.join(" ") && shown !== all.join(" ")) missing.push(`${entry.id} bar ${bar.index + 1}: ${all.join(" ")} shown ${shown}`);
        }
      }
    }
  }
  assert.deepEqual(missing, []);
});

// ---- Chord names over a bar ---------------------------------------------------------

test("a bar with one chord centres its name; a change shows a second name only where it fits", () => {
  const w = (t: string) => t.length * NAME_CHAR_W;
  // One name: centred on the bar.
  assert.deepEqual(placeNames(["C", "C", "C"], [50, 80, 110], 34, 134), [{ text: "C", x: 84 }]);
  // Two chords with room: each over the column it starts on.
  const two = placeNames(["D", "D", "A", "A"], [48, 90, 132, 174], 34, 216);
  assert.deepEqual(two.map((n) => n.text), ["D", "A"]);
  assert.equal(two[1].x, 132);
  // A change one column on is too close to the first name: the bar keeps its first name, centred.
  assert.deepEqual(placeNames(["F#m", "G"], [50, 50 + w("F#m") / 2 + 4], 34, 134), [{ text: "F#m", x: 84 }]);
  // A name that would cross the right bar line is left out.
  assert.deepEqual(placeNames(["D", "A"], [48, 130], 34, 134), [{ text: "D", x: 84 }]);
  // The first name never starts left of the bar line.
  const edge = placeNames(["Dmaj7", "A"], [36, 150], 34, 190);
  assert.ok(edge[0].x - w("Dmaj7") / 2 >= 34 + NAME_EDGE);
  assert.equal(edge.length, 2);
  // Gaps are kept.
  const three = placeNames(["C", "G", "C", "D"], [50, 62, 120, 170], 34, 200);
  for (let i = 1; i < three.length; i++) {
    assert.ok(three[i].x - w(three[i].text) / 2 >= three[i - 1].x + w(three[i - 1].text) / 2 + NAME_GAP - 1e-9);
  }
  assert.deepEqual(placeNames([], [], 0, 100), []);
  assert.deepEqual(placeNames([""], [50], 0, 100), []);
});

test("Canon's bar of four chords shows the names that fit, over the right notes", () => {
  const steps = voiceFigure(PD_LIBRARY.find((e) => e.id === "pachelbels-canon")!.song.figure!);
  const page = layoutPage(steps, barRanges(steps, 1, true), 0);
  const bar = page.bars[0]; // F#5 over D, E5 over A, D5 over Bm, C#5 over F#m: a chord a beat
  assert.equal(bar.name, "D");
  assert.ok(bar.names.length >= 1 && bar.names.length <= 4);
  for (const n of bar.names.slice(1)) {
    const col = bar.columns.find((c) => steps[c.step].name === n.text)!;
    assert.equal(n.x, col.x, "a later name sits over the note it starts on");
  }
});

// ---- Spacing inside a bar -------------------------------------------------------

const EPS = 1e-9;

/** A bar's chord names: the first is the bar's, none touch each other or a bar line. */
function checkNames(bar: PageLayout["bars"][number], label: string) {
  if (!bar.name) return assert.deepEqual(bar.names, [], `${label}: bar ${bar.index} names a chord it does not have`);
  assert.ok(bar.names.length >= 1, `${label}: bar ${bar.index} lost its chord name`);
  assert.equal(bar.names[0].text, bar.name, `${label}: bar ${bar.index} does not lead with its first chord`);
  let prevRight = -Infinity;
  bar.names.forEach((n, k) => {
    const half = (n.text.length * NAME_CHAR_W) / 2;
    if (k === 0) assert.ok(n.x - half >= bar.x0 + NAME_EDGE - EPS, `${label}: bar ${bar.index} name ${n.text} crosses the bar line`);
    else assert.ok(n.x - half >= prevRight + NAME_GAP - EPS, `${label}: bar ${bar.index} name ${n.text} crowds the one before`);
    prevRight = n.x + half;
  });
  assert.ok(prevRight <= bar.x1 - NAME_EDGE + EPS, `${label}: bar ${bar.index} name crosses the bar line`);
}

/**
 * Check one page's horizontal layout against what is actually drawn: every ring, head,
 * sharp and finger number lies inside its column's reported extent; finger numbers and
 * sharps sit outside the ring in their own columns; neighbouring columns do not touch;
 * and each bar has the same clear margin on both sides.
 */
function checkSpacing(page: PageLayout, label: string) {
  for (const bar of page.bars) {
    let prevRight = -Infinity;
    for (const col of bar.columns) {
      const leftLabels = col.notes.filter((n) => n.fingerSide === "left");
      for (const n of col.notes) {
        const cx = col.x + n.dx;
        const spans: [number, number][] = [[cx - RING_R, cx + RING_R], [cx - HEAD_RX, cx + HEAD_RX]];
        if (n.fingerSide === "right") {
          assert.ok(col.fingerRightX >= cx + RING_R + LABEL_GAP - EPS, `${label}: a finger number sits inside the ring of ${n.pitch}`);
          spans.push([col.fingerRightX, col.fingerRightX + page.fingerW]);
        } else {
          assert.ok(col.fingerLeftX <= cx - RING_R - LABEL_GAP + EPS, `${label}: a finger number sits inside the ring of ${n.pitch}`);
          spans.push([col.fingerLeftX - page.fingerW, col.fingerLeftX]);
        }
        if (n.accidental) {
          assert.ok(col.accX <= cx - RING_R - LABEL_GAP + EPS, `${label}: a sharp or flat crowds the head of ${n.pitch}`);
          if (leftLabels.length) assert.ok(col.accX <= col.fingerLeftX - page.fingerW - LABEL_GAP + EPS, `${label}: a sharp runs into a finger number`);
          spans.push([col.accX - page.accW, col.accX]);
        }
        for (const [lo, hi] of spans) {
          assert.ok(lo >= col.left - EPS && hi <= col.right + EPS, `${label}: ${n.pitch} draws outside its column extent`);
        }
      }
      assert.ok(col.left - prevRight >= COL_GAP - EPS, `${label}: bar ${bar.index} columns touch (${col.left} vs ${prevRight})`);
      prevRight = col.right;
    }
    checkNames(bar, label);
    if (bar.columns.length) {
      const l = bar.columns[0].left - bar.x0;
      const r = bar.x1 - bar.columns[bar.columns.length - 1].right;
      assert.ok(Math.abs(l - r) < 1e-6, `${label}: bar ${bar.index} margins differ (left ${l}, right ${r})`);
      assert.ok(l >= CLEAR - EPS, `${label}: bar ${bar.index} note too close to its bar lines (${l})`);
    }
  }
}

test("a single chord sits centred in its bar with clear margins", () => {
  const steps = Array.from({ length: 4 }, () => step("C", [["C4", 1], ["E4", 3], ["G4", 5]], [["C3", 5]]));
  const page = layoutPage(steps, barRanges(steps, 1, false), 0);
  assert.equal(page.bars.length, 4);
  for (const bar of page.bars) {
    assert.equal(bar.columns.length, 1);
    assert.ok(bar.x1 - bar.x0 >= MIN_BAR);
  }
  assert.equal(page.bars[0].x0, CLEF_W);
  checkSpacing(page, "block");
});

test("notes in a broken bar are evenly spaced and bounded by the margins", () => {
  const steps = [0, 1, 2, 3].map((i) => step("C", [[["C3", "G4", "E4", "G4"][i], 5]]));
  const page = layoutPage(steps, barRanges(steps, 4, false), 0);
  const xs = page.bars[0].columns.map((c) => c.x);
  assert.equal(xs.length, 4);
  const gaps = xs.slice(1).map((x, i) => x - xs[i]);
  for (const g of gaps) assert.ok(Math.abs(g - gaps[0]) < 1e-9, "even spacing");
  checkSpacing(page, "broken");
});

test("a bar with many notes grows instead of crowding, and no columns overlap", () => {
  for (const n of [8, 12, 24]) {
    const steps = Array.from({ length: n }, (_, i) => step("C#m", [[["C#5", "E5", "G#5", "B5"][i % 4], (i % 5) + 1]]));
    const page = layoutPage(steps, barRanges(steps, 1, true), 0);
    assert.equal(page.bars.length, 1);
    assert.equal(page.bars[0].columns.length, n);
    const xs = page.bars[0].columns.map((c) => c.x);
    for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= RING_R + RING_R);
    checkSpacing(page, `${n} notes`);
  }
});

test("a full page of 8-note bars tightens but never overlaps", () => {
  const steps: VoicedStep[] = [];
  for (const name of ["C", "F", "G", "C"]) {
    for (let i = 0; i < 8; i++) steps.push(step(name, [[["C4", "E4", "G4", "A#4"][i % 4], 1]]));
  }
  const page = layoutPage(steps, barRanges(steps, 1, true), 0);
  assert.equal(page.bars.length, 4);
  checkSpacing(page, "4x8");
});

test("sharps and shifted seconds make room for themselves", () => {
  const steps = [
    step("C#m", [["C#4", 1], ["D#4", 2]], []),
    step("C#m", [["E4", 3], ["F#4", 4]], []),
    step("C#m", [["G#4", 5], ["A#4", 1]], []),
  ];
  const page = layoutPage(steps, barRanges(steps, 3, false), 0);
  checkSpacing(page, "accidentals");
  const shifted = page.bars[0].columns.flatMap((c) => c.notes).filter((n) => n.dx > 0);
  assert.ok(shifted.length > 0, "a second is drawn with one head nudged aside");
  const partner = page.bars[0].columns.flatMap((c) => c.notes).find((n) => n.fingerSide === "left");
  assert.ok(partner, "the lower head of a second keeps its finger number clear of the nudged head");
});

test("a stacked left-hand chord with a sharp: sharps get their own column, finger numbers a clear one", () => {
  const steps = [step("D7", [["D4", 1], ["A4", 5]], [["D3", 5], ["F#3", 3], ["A3", 2], ["C4", 1]])];
  const page = layoutPage(steps, barRanges(steps, 1, false), 0);
  const col = page.bars[0].columns[0];
  const sharp = col.notes.find((n) => n.accidental !== "");
  assert.ok(sharp, "F-sharp is spelled with a sharp");
  assert.ok(col.accX < col.x - RING_R, "the sharp is left of the heads, outside the ring");
  assert.ok(col.fingerRightX > col.x + RING_R, "finger numbers are right of the heads, outside the ring");
  checkSpacing(page, "D7");
});

test("the note to play now: its ring never covers its finger number, and a bar's first note is as far from its bar line as its last", () => {
  for (const names of [["G", "C", "D", "G"], ["C#m", "F#m", "B7", "E"]]) {
    const steps = names.map((n, i) => step(n, [["B4", 1 + (i % 3)], ["D5", 3]], [["G2", 5], ["G#3", 1]]));
    const ranges = barRanges(steps, 1, false);
    const page = layoutPage(steps, ranges, 0);
    for (const bar of page.bars) {
      const c = bar.columns[0];
      assert.ok(bar.columns[0].left - bar.x0 >= CLEAR - EPS);
      for (const n of c.notes) {
        if (n.fingerSide === "right") assert.ok(c.fingerRightX - (c.x + n.dx) >= RING_R + LABEL_GAP - EPS);
      }
    }
    checkSpacing(page, names.join(" "));
  }
});

test("a short last page keeps the width of a full page", () => {
  const steps = Array.from({ length: 5 }, () => step("C", [["E4", 3]]));
  const ranges = barRanges(steps, 1, false);
  const full = layoutPage(steps, ranges, 0);
  const last = layoutPage(steps, ranges, 4);
  assert.equal(last.bars.length, 1);
  assert.equal(last.width, full.width);
});

test("an unparseable or empty step leaves an empty bar, not a crash", () => {
  const steps = [{ ...step("?", []), unparseable: true }, step("C", [["E4", 3]])];
  const page = layoutPage(steps, barRanges(steps, 1, false), 0);
  assert.equal(page.bars[0].columns.length, 0);
  assert.equal(page.bars[1].columns.length, 1);
});

// ---- Nothing is cropped ---------------------------------------------------------

function checkInside(page: PageLayout, label: string) {
  const top = page.top + NAME_H; // below the chord names
  const bottom = page.top + page.height;
  for (const bar of page.bars) {
    for (const col of bar.columns) {
      for (const n of col.notes) {
        assert.ok(n.y - NOTE_REACH >= top - 1e-9, `${label}: ${n.pitch} is cut off at the top`);
        assert.ok(n.y + NOTE_REACH <= bottom + 1e-9, `${label}: ${n.pitch} is cut off at the bottom`);
        for (const ly of n.ledgers) assert.ok(ly >= top && ly <= bottom, `${label}: a ledger line for ${n.pitch} is cut off`);
      }
    }
  }
}

test("the extent always holds a very high and a very low note, with names above", () => {
  const steps = [step("C", [["C7", 5]], [["C1", 5]]), step("C", [["E4", 3]])];
  const page = layoutPage(steps, barRanges(steps, 1, false), 0);
  checkInside(page, "extremes");
  assert.ok(page.nameY > page.top && page.nameY < page.top + NAME_H);
  // The chord name sits above the highest note, never on it.
  const highest = Math.min(...page.bars.flatMap((b) => b.columns.flatMap((c) => c.notes.map((n) => n.y))));
  assert.ok(page.nameY < highest - NOTE_REACH);
});

test("a song-wide extent keeps the height steady from page to page", () => {
  const steps = Array.from({ length: 8 }, (_, i) => step("C", [[i === 6 ? "A5" : "E4", 3]]));
  const ranges = barRanges(steps, 1, false);
  const ext = verticalExtent(stepYs(steps));
  const a = layoutPage(steps, ranges, 0, ext);
  const b = layoutPage(steps, ranges, 4, ext);
  assert.equal(a.height, b.height);
  assert.equal(a.top, b.top);
  checkInside(a, "page 1");
  checkInside(b, "page 2");
});

test("every note on every page of every library song is inside the view box and clear of its bar lines", () => {
  let pages = 0;
  for (const entry of ALL_SONGS) {
    const song = entry.song;
    const variants: { label: string; steps: VoicedStep[]; per: number; grouped: boolean }[] = [];
    if (song.figure?.length) {
      const fig = canAccompany(song.figure) ? accompanyFigure(song.figure) : song.figure;
      variants.push({ label: "figure", steps: voiceFigure(fig), per: 1, grouped: true });
      variants.push({ label: "melody", steps: voiceFigure(song.figure), per: 1, grouped: true });
    } else {
      const per = stepsPerChord(song.beatsPerBar ?? 4);
      for (const voicing of ["beginner", "simple", "full"] as const) {
        const block = voiceSong(song.chords, voicing);
        variants.push({ label: `${voicing} block`, steps: block, per: 1, grouped: false });
        variants.push({ label: `${voicing} broken`, steps: voiceFigure(brokenFigure(block, per)), per, grouped: false });
      }
    }
    for (const v of variants) {
      const ranges = barRanges(v.steps, v.per, v.grouped);
      const ext = verticalExtent(stepYs(v.steps));
      for (let first = 0; first < ranges.length; first += BARS_PER_PAGE) {
        for (const e of [undefined, ext]) {
          const page = layoutPage(v.steps, ranges, first, e);
          const label = `${entry.id} ${v.label} page ${first / BARS_PER_PAGE + 1}`;
          checkInside(page, label);
          checkSpacing(page, label);
        }
        pages++;
      }
    }
  }
  assert.ok(pages > 100, `expected to check many pages, checked ${pages}`);
});

// ---- Two systems (phones) -------------------------------------------------------

test("with perSystem 2 the page wraps into two systems of two bars, each with equal margins", () => {
  const steps = Array.from({ length: 8 }, (_, i) => step(["C", "F", "G", "C"][i % 4], [["C4", 1], ["E4", 3], ["G4", 5]], [["C3", 5]]));
  const ranges = barRanges(steps, 1, false);
  const page = layoutPage(steps, ranges, 0, undefined, { perSystem: 2 });
  assert.equal(page.systems.length, 2);
  assert.deepEqual(page.systems.map((s) => s.bars.map((b) => b.index)), [[0, 1], [2, 3]]);
  assert.equal(page.systems[0].offsetY, 0);
  assert.equal(page.systems[1].offsetY, page.height + SYSTEM_GAP);
  assert.equal(page.totalHeight, 2 * page.height + SYSTEM_GAP);
  for (const sys of page.systems) assert.equal(sys.bars[0].x0, CLEF_W, "every system starts at the clef margin");
  checkSpacing(page, "2 systems");
  checkInside(page, "2 systems");
  // Half the bars per line: the page is about half as wide as the one-line layout.
  const one = layoutPage(steps, ranges, 0);
  assert.ok(page.width < one.width * 0.62, `${page.width} vs ${one.width}`);
});

test("a last page with one bar on a phone is one system", () => {
  const steps = Array.from({ length: 5 }, () => step("C", [["E4", 3]]));
  const page = layoutPage(steps, barRanges(steps, 1, false), 4, undefined, { perSystem: 2 });
  assert.equal(page.systems.length, 1);
  assert.equal(page.totalHeight, page.height);
});

// ---- One outline per block chord -----------------------------------------------

test("a hand's stacked heads get one capsule that holds every head; a single note gets none", () => {
  const steps = [step("C", [["C4", 1], ["E4", 3], ["G4", 5]], [["C3", 5]])];
  const col = layoutPage(steps, barRanges(steps, 1, false), 0).bars[0].columns[0];
  assert.deepEqual(col.outlines.map((o) => o.hand), ["right"], "the lone left-hand note keeps a plain ring");
  const o = col.outlines[0];
  for (const n of col.notes.filter((n) => n.hand === "right")) {
    const cx = col.x + n.dx;
    assert.ok(cx - RING_R >= o.x - EPS && cx + RING_R <= o.x + o.width + EPS, "head inside the capsule (x)");
    assert.ok(n.y - RING_R >= o.y - EPS && n.y + RING_R <= o.y + o.height + EPS, "head inside the capsule (y)");
  }
  assert.equal(o.r, RING_R);
  assert.ok(o.x >= col.left - EPS && o.x + o.width <= col.right + EPS, "the capsule is inside the column extent");
});

test("a broken-chord column of one note has no capsule", () => {
  const steps = [step("C", [["G4", 5]])];
  assert.deepEqual(layoutPage(steps, barRanges(steps, 1, false), 0).bars[0].columns[0].outlines, []);
});

// ---- Readable scale -------------------------------------------------------------

test("planPage: a roomy desktop box draws at the cap, a phone gets two systems at a readable scale", () => {
  const steps = Array.from({ length: 8 }, (_, i) => step(["C", "F", "G", "C"][i % 4], [["C4", 1], ["E4", 3], ["G4", 5]], [["C3", 5]]));
  const ranges = barRanges(steps, 1, false);
  const desk = planPage(steps, ranges, 0, undefined, 1100, false);
  assert.equal(desk.layout.systems.length, 1);
  assert.equal(desk.scale, MAX_SCALE);
  assert.equal(desk.scrolls, false);
  const phone = planPage(steps, ranges, 0, undefined, 350, true);
  assert.equal(phone.layout.systems.length, 2);
  assert.ok(phone.scale * LINE_GAP >= MIN_GAP_PX.phone - EPS);
  assert.ok(phone.scale > 1, "block chords wrapped in two systems render bigger than 1px per unit on a phone");
});

test("planPage: a phone Play page of 2 bars is one line, and pages turn every 2 bars", () => {
  const steps = Array.from({ length: 8 }, (_, i) => step(["C", "F", "G", "C"][i % 4], [["C4", 1], ["E4", 3], ["G4", 5]], [["C3", 5]]));
  const ranges = barRanges(steps, 1, false);
  assert.equal(pageStart(3, 2), 2);
  assert.deepEqual(pageBarIndices(8, 5, 2), [4, 5]);
  const phone = planPage(steps, ranges, pageStart(5, 2), undefined, 350, true, 2);
  assert.equal(phone.layout.systems.length, 1);
  assert.deepEqual(phone.layout.bars.map((b) => b.index), [4, 5]);
  assert.ok(phone.scale * LINE_GAP >= MIN_GAP_PX.phone - EPS);
});

test("planPage: a page too wide for the box scrolls at the floor scale instead of shrinking", () => {
  // 24 notes in one bar cannot fit 350px at a readable scale.
  const steps = Array.from({ length: 24 }, (_, i) => step("C#m", [[["C#5", "E5", "G#5", "B5"][i % 4], (i % 5) + 1]]));
  const ranges = barRanges(steps, 1, true);
  const phone = planPage(steps, ranges, 0, undefined, 350, true);
  assert.equal(phone.scrolls, true);
  assert.ok(Math.abs(phone.scale * LINE_GAP - MIN_GAP_PX.phone) < 1e-9);
  assert.ok(phone.widthPx > 350);
  const desk = planPage(steps, ranges, 0, undefined, 1100, false);
  assert.ok(desk.scale * LINE_GAP >= MIN_GAP_PX.desktop - EPS);
});

test("planPage: grows the finger-number font so the rendered number is never small", () => {
  const steps = Array.from({ length: 8 }, () => step("C", [["C4", 1], ["E4", 3]], [["C3", 5]]));
  const ranges = barRanges(steps, 4, false);
  const phone = planPage(steps, ranges, 0, undefined, 350, true);
  assert.ok(phone.layout.fingerFont * phone.scale >= MIN_FINGER_PX.phone - 0.05);
  assert.ok(phone.layout.fingerFont >= FINGER_FONT);
});

test("every library page, on a desktop box and a phone box, is readable, uncropped and evenly margined", () => {
  let pages = 0;
  for (const entry of ALL_SONGS) {
    const song = entry.song;
    const variants: { label: string; steps: VoicedStep[]; per: number; grouped: boolean }[] = [];
    if (song.figure?.length) {
      const fig = canAccompany(song.figure) ? accompanyFigure(song.figure) : song.figure;
      variants.push({ label: "figure", steps: voiceFigure(fig), per: 1, grouped: true });
    } else {
      const per = stepsPerChord(song.beatsPerBar ?? 4);
      const block = voiceSong(song.chords, "beginner");
      variants.push({ label: "block", steps: block, per: 1, grouped: false });
      variants.push({ label: "broken", steps: voiceFigure(brokenFigure(block, per)), per, grouped: false });
    }
    for (const v of variants) {
      const ranges = barRanges(v.steps, v.per, v.grouped);
      const ext = verticalExtent(stepYs(v.steps));
      for (const [avail, phone] of [[1100, false], [350, true]] as const) {
        for (let first = 0; first < ranges.length; first += BARS_PER_PAGE) {
          const plan = planPage(v.steps, ranges, first, ext, avail, phone);
          const label = `${entry.id} ${v.label} ${phone ? "phone" : "desktop"} page ${first / BARS_PER_PAGE + 1}`;
          assert.ok(plan.scale * LINE_GAP >= (phone ? MIN_GAP_PX.phone : MIN_GAP_PX.desktop) - EPS, `${label}: staff drawn too small`);
          assert.ok(plan.layout.fingerFont * plan.scale >= (phone ? MIN_FINGER_PX.phone : MIN_FINGER_PX.desktop) - 0.1, `${label}: finger numbers too small`);
          assert.ok(plan.layout.systems.length <= (phone ? 2 : 1));
          if (!plan.scrolls) assert.ok(plan.widthPx <= avail + 0.5, `${label}: wider than its box without scrolling`);
          checkSpacing(plan.layout, label);
          checkInside(plan.layout, label);
          pages++;
        }
      }
    }
  }
  assert.ok(pages > 200, `checked ${pages} pages`);
});

// ---- Words for screen readers ---------------------------------------------------

test("a bar label names its position, chord, and notes by hand in play order", () => {
  const steps = [step("Bb", [["D4", 1]], [["A#2", 5]]), step("Bb", [["F4", 3]])];
  const page = layoutPage(steps, barRanges(steps, 2, false), 0);
  const label = barLabel(page.bars[0], 5, "Bb");
  assert.match(label, /^Bar 1 of 5, Bb\./);
  assert.match(label, /Right hand D, F\./);
  assert.match(label, /Left hand B♭\./);
});
