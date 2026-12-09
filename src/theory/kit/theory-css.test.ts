import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const raw = readFileSync(new URL("../../styles/v2-theory.css", import.meta.url), "utf8");
const css = raw.replace(/\/\*[\s\S]*?\*\//g, "");

/** Every rule (at any media depth) as its selector list and body. */
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }));

// The kit's SVG labels use the class th-text and set their own font-size (14). A page
// rule for the paragraph class must name the element, or it reaches into every picture
// and draws every label at the paragraph's 19px (which clipped "finger number" and made
// "bar line" and "chord name" touch).
test("a rule that sizes .th-text names the paragraph, so it cannot reach SVG labels", () => {
  const sizing = rules.filter((r) => /\.th-text(?![\w-])/.test(r.selector) && /font-size|margin|line-height/.test(r.body));
  assert.ok(sizing.length >= 1, "the paragraph rule exists");
  for (const r of sizing) {
    for (const part of r.selector.split(",")) {
      if (/\.th-text(?![\w-])/.test(part)) assert.match(part.trim(), /\bp\.th-text$/, `"${part.trim()}" must be p.th-text`);
    }
  }
});
