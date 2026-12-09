import { test } from "node:test";
import assert from "node:assert/strict";
import { labelFits, labelSpan, type Label } from "../kit/text-model.ts";
import { handGeometry } from "../kit/hands-model.ts";
import { bothModel, movingModel, numbersModel, SHAPE_H, SHAPE_W, shapeModel, whereStaffModel } from "./fingers-model.ts";

for (const narrow of [false, true]) {
  test(`fingers.where staff panel, ${narrow ? "narrow" : "wide"}: the word is inside the picture, clear of the ring, and has a leader`, () => {
    const m = whereStaffModel(narrow);
    assert.ok(labelFits(m.label, 0, m.width), `"${m.label.text}" fits in ${m.width}`);
    // The word's top is at least 24px under the ring (14px text: top about 11 above the baseline).
    assert.ok(m.labelY - 11 - m.ringBottom >= 24, `gap ${m.labelY - 11 - m.ringBottom}`);
    // A leader of real length from the number down to the word, stopping short of the word.
    assert.ok(m.leader.y2 - m.leader.y1 >= 20, `leader ${m.leader.y2 - m.leader.y1}px`);
    assert.ok(m.leader.y2 < m.labelY - 11);
    assert.equal(m.leader.x1, m.label.x);
  });
}

test("fingers.numbers: the hand and both words sit inside the 240-wide picture", () => {
  const m = numbersModel();
  assert.equal(m.width, 240);
  const g = handGeometry("right");
  assert.ok(m.hand.x + g.bbox.x0 >= 0 && m.hand.x + g.bbox.x1 <= m.width, "hand inside");
  assert.ok(m.hand.y + g.bbox.y0 >= 0, "hand inside at the top");
  for (const l of [m.thumb.label, m.pinky.label]) assert.ok(labelFits(l, 0, m.width), `"${l.text}" inside`);
  assert.ok(m.thumb.y + 4 <= m.height && m.pinky.y + 4 <= m.height);
});

test("fingers.numbers: 'thumb' is under the thumb, 'pinky' is beside the pinky, on its own side of the hand", () => {
  const m = numbersModel();
  const g = handGeometry("right");
  const thumb = m.hand.x + g.badges[1].x;
  assert.ok(Math.abs(m.thumb.label.x - thumb) < 20, "under the thumb");
  assert.ok(m.thumb.y > m.hand.y + 110, "below the palm");
  assert.ok(labelSpan(m.pinky.label)[0] > m.hand.x + 120, "right of the palm");
  // The guide line from the word reaches up to the thumb and across to the pinky.
  assert.ok(m.thumb.line.y1 < m.thumb.line.y2);
  assert.ok(m.pinky.line.x1 < m.pinky.line.x2);
});

test("fingers.both-hands: two hands 40 apart, thumbs towards each other, legends inside", () => {
  const m = bothModel();
  const L = handGeometry("left").bbox;
  const R = handGeometry("right").bbox;
  const leftEdge = m.left.x + L.x1;
  const rightEdge = m.right.x + R.x0;
  assert.ok(Math.abs(rightEdge - leftEdge - 40) < 1e-9, "40 apart");
  assert.ok(m.left.x + L.x0 >= 0 && m.right.x + R.x1 <= m.width);
  for (const [text, at] of [["Left hand", m.left.centre], ["Right hand", m.right.centre]] as const) {
    const l: Label = { text, x: at, anchor: "middle" };
    // The legend is a 14px glyph, a gap of 8 and the words.
    const [a, b] = labelSpan(l);
    assert.ok(a - 22 >= -1 && b + 22 <= m.width + 1, `${text} legend inside`);
  }
});

test("fingers.moving: the brackets, their words and the arrow stay inside the 600-wide keys and the 56 band", () => {
  const m = movingModel();
  for (const b of [m.cPosition, m.gPosition]) {
    assert.ok(labelFits(b.label, 0, 600), `"${b.label.text}" inside`);
    assert.ok(b.labelY <= 150 + 56 - 4, `"${b.label.text}" inside the band`);
    assert.ok(b.x1 >= 0 && b.x2 <= 600);
  }
  // C position runs C4 to G4; G position runs G4 to D5; they share the G key.
  assert.ok(m.cPosition.x2 > m.gPosition.x1);
  assert.ok(m.gPosition.y > m.cPosition.y, "the second bracket sits lower so the two do not overlap");
  // The arrow runs from after "C position" to the second bracket, clear of both words.
  assert.ok(m.arrow.x1 > labelSpan(m.cPosition.label)[1]);
  assert.ok(m.arrow.x2 < labelSpan(m.gPosition.label)[0]);
});

test("fingers.shape: every word ends inside the 320 x 150 picture and does not touch the others", () => {
  const words = shapeModel();
  for (const w of words) {
    assert.ok(labelFits(w.label, 0, SHAPE_W), `"${w.label.text}" inside`);
    assert.ok(w.y + 4 <= SHAPE_H && w.y - 12 >= 0);
  }
  // No two words share a row and a column.
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j < words.length; j++) {
      const sameRow = Math.abs(words[i].y - words[j].y) < 16;
      const [a1, a2] = labelSpan(words[i].label);
      const [b1, b2] = labelSpan(words[j].label);
      assert.ok(!sameRow || a2 + 8 <= b1 || b2 + 8 <= a1, `"${words[i].label.text}" and "${words[j].label.text}" apart`);
    }
  }
});
