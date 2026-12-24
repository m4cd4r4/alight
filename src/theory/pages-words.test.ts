import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { BACK_LABEL, INDEX_HEADING, LAST_LABEL, MORE_LABEL, PAGES, TRY_LABEL, nextLabel } from "./content/index.ts";

// The words of Theory are docs/theory/PAGES.md, copied exactly (intro ruling 20).
// This test reads the spec and compares every string in the five content files, so
// a content string that drifts from it, by one character, fails here.

// The spec is not in the public release (no docs/ folder ships), so there the
// spec checks are skipped; the picture checks below still run.
const specUrl = new URL("../../docs/theory/PAGES.md", import.meta.url);
const noSpec = existsSync(specUrl) ? false : "docs/theory/PAGES.md is not in this checkout";
const spec = noSpec ? [] : readFileSync(specUrl, "utf8").split(/\r?\n/);

interface SectionSpec {
  id: string;
  heading: string;
  text: string[];
  tryIt?: string;
  more?: string;
  alt?: string;
}

const sections: SectionSpec[] = [];
const titles: Record<string, string> = {};
const lines: Record<string, string> = {};
const leads: Record<string, string> = {};
const shared: Record<string, string> = {};

let cur: SectionSpec | null = null;
for (const raw of spec) {
  const line = raw.trimEnd();

  // The shared strings table: `| key | text |`, and `| \`page\` title, line | Title. Line. |`.
  const row = /^\| (.+?) \| (.+) \|$/.exec(line);
  if (row) {
    const page = /^`(\w+)` title, line$/.exec(row[1]);
    if (page) {
      const full = row[2];
      const dot = full.indexOf(". ");
      titles[page[1]] = full.slice(0, dot);
      lines[page[1]] = full.slice(dot + 2);
    } else {
      shared[row[1]] = row[2];
    }
  }

  const lead = /^Page id `(\w+)`\. Lead line: (.+)$/.exec(line);
  if (lead) leads[lead[1]] = lead[2];

  if (/^# /.test(line)) {
    // "# Playable spots" and "# Links from the app" are tables, not pages.
    if (/^# (Playable spots|Links from the app)/.test(line)) cur = null;
    continue;
  }
  const head = /^## `([a-z]+\.[a-z-]+)` (.+)$/.exec(line);
  if (head) {
    cur = { id: head[1], heading: head[2], text: [] };
    sections.push(cur);
    continue;
  }
  if (!cur) continue;
  let m: RegExpExecArray | null;
  if ((m = /^> (.+)$/.exec(line))) cur.text.push(m[1]);
  else if ((m = /^Try it: (.+)$/.exec(line))) cur.tryIt = m[1];
  else if ((m = /^More: (.+)$/.exec(line))) cur.more = m[1];
  else if ((m = /^- Alt: (.+)$/.exec(line))) cur.alt = m[1];
  // A playable spot can change its Try it line: "With this built, the `Try it` line reads: ...".
  else if ((m = /^- With this built, the `Try it` line reads: (.+)$/.exec(line))) cur.tryIt = m[1];
}

const built = PAGES.flatMap((p) => p.sections);

test("the spec parses: 44 sections, five pages, every page has a title and a line", { skip: noSpec }, () => {
  assert.equal(sections.length, 44);
  assert.deepEqual(Object.keys(titles).sort(), PAGES.map((p) => p.id).sort());
  assert.ok(sections.every((s) => s.text.length > 0 && s.alt), "every spec section has text and alt text");
});

test("the sections are the same, in the same order, as the spec's", { skip: noSpec }, () => {
  assert.deepEqual(built.map((s) => s.id), sections.map((s) => s.id));
});

test("every page's title and lead line match the spec", { skip: noSpec }, () => {
  for (const p of PAGES) {
    assert.equal(p.title, titles[p.id], `${p.id} title`);
    assert.equal(p.line, lines[p.id], `${p.id} line (shared strings table)`);
    assert.equal(p.line, leads[p.id], `${p.id} line (page lead)`);
  }
});

test("every section's heading, text, Try it, More and alt text match the spec exactly", { skip: noSpec }, () => {
  for (const want of sections) {
    const got = built.find((s) => s.id === want.id);
    assert.ok(got, `${want.id} exists`);
    assert.equal(got.heading, want.heading, `${want.id} heading`);
    assert.deepEqual([...got.text], want.text, `${want.id} text`);
    assert.equal(got.tryIt, want.tryIt, `${want.id} Try it`);
    assert.equal(got.more, want.more, `${want.id} More`);
    assert.equal(got.alt, want.alt, `${want.id} alt`);
  }
});

test("the shared strings match the spec", { skip: noSpec }, () => {
  assert.equal(INDEX_HEADING, shared["Index heading"]);
  assert.equal(MORE_LABEL, shared["Disclosure label"]);
  assert.equal(TRY_LABEL, shared["Action label"]);
  assert.equal(BACK_LABEL, shared["Back link"]);
  // "Next: (title of the next page)".
  assert.equal(shared["End of page link"], "Next: (title of the next page)");
  assert.equal(nextLabel("Chords"), "Next: Chords");
  assert.equal(LAST_LABEL, shared["End of last page link"]);
});

// ---- Every section has a card at the top of its page --------------------------------

test("every section has one small drawing for its card, and no drawing is left over", () => {
  const src = readFileSync(new URL("./pictures/cards.tsx", import.meta.url), "utf8");
  const drawn = [...src.matchAll(/^ {2}"([a-z]+[.][a-z-]+)":/gm)].map((m) => m[1]);
  assert.deepEqual([...drawn].sort(), built.map((s) => s.id).sort());
});

// ---- Every section has a drawn picture ----------------------------------------------

// The pictures are .tsx, which node's test runner cannot load, so this reads the
// registry's source: pictures/index.ts imports a map from each picture file, and each
// map is keyed by picture id. A section whose picture id is not a key would quietly
// show the placeholder card; a key no section uses is a typo.
const picturesDir = new URL("./pictures/", import.meta.url);
const registry = readFileSync(new URL("index.ts", picturesDir), "utf8");

/** The picture ids a source file keys, and those of every map it imports and spreads (`...MAP`). */
function idsIn(src: string): string[] {
  const own = [...src.matchAll(/^\s*"([a-z]+\.[a-z-]+\.pic)":/gm)].map((m) => m[1]);
  const spread = new Set([...src.matchAll(/\.\.\.(\w+)/g)].map((m) => m[1]));
  const imported = [...src.matchAll(/import \{ (\w+) \} from "\.\/([\w-]+\.tsx)"/g)].filter((m) => spread.has(m[1]));
  return [...own, ...imported.flatMap((m) => idsIn(readFileSync(new URL(m[2], picturesDir), "utf8")))];
}

const registered = (): string[] => idsIn(registry);

test("every section's picture id is in the picture registry", () => {
  const ids = registered();
  assert.ok(ids.length >= 44, `found ${ids.length} registered pictures`);
  for (const s of built) assert.ok(ids.includes(s.picture), `${s.id}: picture "${s.picture}" is not registered`);
});

test("every registered picture belongs to a section, and none is registered twice", () => {
  const ids = registered();
  const wanted = new Set(built.map((s) => s.picture));
  for (const id of ids) assert.ok(wanted.has(id), `"${id}" is registered but no section uses it`);
  assert.equal(new Set(ids).size, ids.length, "no picture id is registered twice");
  assert.equal(ids.length, built.length);
});
