import { test } from "node:test";
import assert from "node:assert/strict";
import { labelFits, labelSpan, minGap } from "../kit/text-model.ts";
import { handsModel, linesModel, staffWidth } from "./staff-labels.ts";

for (const narrow of [false, true]) {
  const size = narrow ? "narrow" : "wide";

  test(`staff.lines, ${size}: both words stay inside the picture and never touch`, () => {
    const m = linesModel(narrow);
    assert.equal(m.width, staffWidth(narrow));
    for (const s of m.spots) assert.ok(labelFits(s.label, 0, m.width), `"${s.label.text}" fits`);
    // At least a word-space of daylight between "on a line" and "in a space".
    assert.ok(minGap(m.spots.map((s) => s.label)) >= 20, `gap ${minGap(m.spots.map((s) => s.label))}`);
    // Each word sits under its own note.
    for (const s of m.spots) assert.equal(s.label.x, s.x);
  });

  test(`staff.hands, ${size}: "right hand" and "left hand" end inside the picture`, () => {
    const m = handsModel(narrow);
    for (const l of m.labels) assert.ok(labelFits(l, 0, m.width), `"${l.text}" ends at ${labelSpan(l)[1]} of ${m.width}`);
    // The words start after the staff lines end, and the note sits left of that.
    for (const l of m.labels) assert.ok(l.x > m.x1);
    assert.ok(m.noteX < m.x1);
  });
}

test("the wide staff.lines notes are where the spec puts them", () => {
  const m = linesModel(false);
  assert.deepEqual(m.spots.map((s) => s.x), [130, 230]);
  const h = handsModel(false);
  assert.equal(h.noteX, 200);
});
