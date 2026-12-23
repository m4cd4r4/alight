import assert from "node:assert/strict";
import { test } from "node:test";
import { clipFile, spoken, type Line } from "./voice-lines.ts";

const line: Line = { id: "course.a-lesson.hear", text: "Listen to the tune." };

test("a clip file name changes when its words change", () => {
  assert.match(clipFile(line), /^course\.a-lesson\.hear\.[0-9a-f]{8}\.mp3$/);
  assert.notEqual(clipFile(line), clipFile({ ...line, text: "Listen to this tune." }));
  assert.equal(clipFile(line), clipFile({ ...line }));
});

test("the clip follows the spoken words where they differ from the page", () => {
  const sharp: Line = { id: "x", text: "Play C\u266f.", say: "Play C sharp." };
  assert.equal(spoken(sharp), "Play C sharp.");
  assert.equal(clipFile(sharp), clipFile({ id: "x", text: "Play C sharp." }));
});
