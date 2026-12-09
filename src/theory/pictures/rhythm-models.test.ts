import { test } from "node:test";
import assert from "node:assert/strict";
import { grid, pillBox } from "../kit/beats-model.ts";
import { labelFits, labelSpan, minGap, textWidth } from "../kit/text-model.ts";
import { BUNS, HEAD_BOX, LENGTH_ROWS, LONG_SHORT_PAD, STEM_LEN, TUNES, TWINKLE, lengthsLayout, longShortWidth, tuneLabels } from "./rhythm-models.ts";

// ---- rhythm.lengths -----------------------------------------------------------------

test("every word of rhythm.lengths ends inside the picture", () => {
  const l = lengthsLayout();
  for (const r of l.rows) assert.ok(labelFits(r.words, 0, l.width), `"${r.words.text}" fits in ${l.width}`);
  // "half a beat each" is the longest; it must have its whole width.
  const last = l.rows[3];
  assert.ok(l.width - last.words.x >= textWidth("half a beat each"));
});

test("each note glyph shares a centre with its own pill-and-dots block", () => {
  const l = lengthsLayout();
  l.rows.forEach((r, i) => {
    const stem = LENGTH_ROWS[i].stem;
    // The glyph's box: from the stem top (or the head's top) to the head's foot.
    const top = stem ? r.headY - STEM_LEN : r.headY - HEAD_BOX / 2;
    const bottom = r.headY + HEAD_BOX / 2;
    assert.ok(Math.abs((top + bottom) / 2 - r.centre) < 0.01, `row ${i}: glyph centred on its row`);
    // And the block belongs to this row: the glyph sits inside the row's own band.
    assert.ok(top >= r.top && bottom <= r.top + l.rowH, `row ${i}: glyph stays in its own row`);
    assert.ok(r.dotsY > r.pillTop, "dots under the pill");
  });
});

test("the four rows keep their order and do not overlap", () => {
  const l = lengthsLayout();
  for (let i = 0; i + 1 < l.rows.length; i++) assert.ok(l.rows[i].dotsY + 12 < l.rows[i + 1].pillTop);
  assert.ok(l.rows[3].dotsY + 12 <= l.height);
});

// ---- rhythm.long-short --------------------------------------------------------------

test("long-short: every word stays inside the picture, with room at the left", () => {
  const w = longShortWidth();
  for (const row of TUNES) {
    const x = (l: { x: number; text: string; anchor?: "start" | "middle" | "end" }) => ({ ...l, x: l.x + LONG_SHORT_PAD });
    const { above, below, title } = tuneLabels(row);
    for (const l of [title, ...above, ...below]) {
      const shifted = x(l);
      assert.ok(labelFits(shifted, 0, w), `"${l.text}" fits`);
      assert.ok(labelSpan(shifted)[0] >= LONG_SHORT_PAD - 2.01, `"${l.text}" keeps its distance from the left edge`);
    }
  }
});

test("long-short: syllables under the pills have room between them", () => {
  for (const row of TUNES) {
    const { below } = tuneLabels(row);
    assert.ok(minGap(below) >= 8, `${row.title}: syllables ${minGap(below)}px apart`);
  }
  // Hot Cross Buns has eight pills in four beats; its cells are wide enough that "pen" and "ny" clear each other.
  const buns = tuneLabels(TUNES[1]).below;
  assert.ok(minGap(buns) >= 14);
});

test('"2 beats" sits centred over its own pill (the G of "star")', () => {
  const star = TWINKLE[6];
  const box = pillBox(star.start, star.len, grid(4, 56));
  const { above } = tuneLabels(TUNES[0]);
  const two = above.find((l) => l.text === "2 beats")!;
  const [a, b] = labelSpan(two);
  assert.ok(a >= box.x && b <= box.x + box.width, `"2 beats" ${a}..${b} inside the pill ${box.x}..${box.x + box.width}`);
  assert.ok(Math.abs((a + b) / 2 - (box.x + box.width / 2)) < 0.01, "centred");
  // The pill before it is a different pill.
  assert.equal(TWINKLE[5].text, "A");
});

test("long-short has the pills and letters of the spec", () => {
  assert.deepEqual(TWINKLE.map((p) => p.text), ["C", "C", "G", "G", "A", "A", "G"]);
  assert.deepEqual(TWINKLE.map((p) => p.len), [1, 1, 1, 1, 1, 1, 2]);
  assert.deepEqual(BUNS.map((p) => p.text), ["C", "C", "C", "C", "D", "D", "D", "D"]);
  assert.ok(BUNS.every((p) => p.len === 0.5));
});
