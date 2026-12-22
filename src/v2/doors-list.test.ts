import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DOORS_LIST } from "./doors-list.ts";

test("Home has four doors, in order, with their labels and routes", () => {
  assert.deepEqual(
    DOORS_LIST.map((d) => [d.label, d.to]),
    [
      ["Lessons", "/lessons"],
      ["Theory", "/theory"],
      ["Songs", "/songs"],
      ["Free play", "/free-play"],
    ],
  );
});

test("every door route has drawn art in Doors.tsx", () => {
  const src = readFileSync(new URL("./Doors.tsx", import.meta.url), "utf8");
  for (const { to } of DOORS_LIST) {
    assert.ok(src.includes(`"${to}":`), `Doors.tsx maps ${to} to art`);
  }
});

test("the phone tab bar calls the song picker Songs", () => {
  const src = readFileSync(new URL("./NavTabs.tsx", import.meta.url), "utf8");
  assert.match(src, /label: "Songs", Icon: KeysIcon, to: "\/songs"/);
  assert.doesNotMatch(src, /label: "Play"/);
});
