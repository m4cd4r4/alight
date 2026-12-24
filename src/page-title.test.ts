import { test } from "node:test";
import assert from "node:assert/strict";
import { titleFor } from "./page-title.ts";

test("a screen's title names it first; Home keeps the site's own", () => {
  assert.equal(titleFor("The staff", "Site"), "The staff | Alight");
  assert.equal(titleFor(null, "Site"), "Site");
});
