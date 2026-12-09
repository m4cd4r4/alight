import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PUBLIC_ONLY } from "./config.ts";
import * as features from "./features.ts";
import { featuresFor, isFullOnlyPath } from "./features.ts";

const SRC = fileURLToPath(new URL(".", import.meta.url));

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...sourceFiles(p));
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.ts$/.test(e.name) && e.name !== "vite-env.d.ts") out.push(p);
  }
  return out;
}

const rel = (p: string) => relative(SRC, p).split("\\").join("/");

const stripComments = (text: string) => text.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");

// ---- the switch itself ---------------------------------------------------------------

test("public-only build: every full-only feature is off", () => {
  assert.deepEqual(featuresFor(true), {
    titleSearch: false,
    youtubeSearch: false,
    mediaImport: false,
    versionPicker: false,
    sharedSongs: false,
  });
});

test("flag unset: every feature is on, exactly as the full app", () => {
  assert.deepEqual(featuresFor(false), {
    titleSearch: true,
    youtubeSearch: true,
    mediaImport: true,
    versionPicker: true,
    sharedSongs: true,
  });
});

test("one flag drives them all: no feature is left on in a public-only build", () => {
  for (const [name, on] of Object.entries(featuresFor(true))) assert.equal(on, false, name);
  for (const [name, on] of Object.entries(featuresFor(false))) assert.equal(on, true, name);
});

// The constant each Features key is exported as.
const CONSTANT_FOR: Record<keyof ReturnType<typeof featuresFor>, string> = {
  titleSearch: "TITLE_SEARCH",
  youtubeSearch: "YOUTUBE_SEARCH",
  mediaImport: "MEDIA_IMPORT",
  versionPicker: "VERSION_PICKER",
  sharedSongs: "SHARED_SONGS",
};

test("under node there is no VITE_PUBLIC_ONLY, so every exported constant is the full app", () => {
  assert.equal(PUBLIC_ONLY, false);
  const exported = features as unknown as Record<string, unknown>;
  for (const [key, on] of Object.entries(featuresFor(PUBLIC_ONLY))) {
    assert.equal(exported[CONSTANT_FOR[key as keyof typeof CONSTANT_FOR]], on, key);
  }
});

// The constants are bare `!PUBLIC_ONLY` so Rollup folds them (see features.ts); this keeps
// them in step with featuresFor: one constant per key, each exactly `!PUBLIC_ONLY`.
test("each feature constant is exactly !PUBLIC_ONLY and every featuresFor key has one", () => {
  const code = stripComments(readFileSync(new URL("./features.ts", import.meta.url), "utf8"));
  const found = [...code.matchAll(/export const (\w+) = ([^;\n]+);/g)].map((m) => [m[1], m[2].trim()]);
  assert.deepEqual(found.map((e) => e[0]).sort(), Object.values(CONSTANT_FOR).sort());
  for (const [name, expr] of found) assert.equal(expr, "!PUBLIC_ONLY", name);
});

test("a hand-typed /s/<id> link is full-only; everything public stays reachable", () => {
  for (const p of ["/s/abc123", "/s", "/s/abc/extra"]) {
    assert.equal(isFullOnlyPath(p, false), true, `${p} public-only`);
    assert.equal(isFullOnlyPath(p, true), false, `${p} full`);
  }
  for (const p of ["/", "/find", "/lessons", "/lessons/1", "/song/fur-elise", "/play", "/sing", "/songs"]) {
    assert.equal(isFullOnlyPath(p, false), false, `${p} public-only`);
    assert.equal(isFullOnlyPath(p, true), false, `${p} full`);
  }
});

// ---- no surface can slip past the switch -----------------------------------------------

// Modules that talk to the local helper, /api/analyze or /api/youtube-search.
const FULL_ONLY_MODULES = [
  "components/YoutubeSearch.tsx",
  "components/AnalyzeInput.tsx",
  "components/SharedSong.tsx",
  "v2/TitleLookup.tsx",
  "v2/VersionPicker.tsx",
  "youtube/analyze.ts",
  "youtube/title-chords.ts",
];

function importsOf(file: string): string[] {
  const text = stripComments(readFileSync(file, "utf8"));
  const found: string[] = [];
  for (const m of text.matchAll(/(?:import|export)\b[^;]*?\bfrom\s*["']([^"']+)["']/g)) found.push(m[1]);
  for (const m of text.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)) found.push(m[1]);
  return found;
}

function resolvesTo(fromFile: string, spec: string): string | null {
  if (!spec.startsWith(".")) return null;
  return rel(join(fromFile, "..", spec)).replace(/\.(ts|tsx)$/, "");
}

test("every file that mounts a full-only module also reads features.ts", () => {
  const fullOnly = new Set(FULL_ONLY_MODULES.map((m) => m.replace(/\.(ts|tsx)$/, "")));
  const offenders: string[] = [];
  for (const file of sourceFiles(SRC)) {
    const name = rel(file).replace(/\.(ts|tsx)$/, "");
    if (fullOnly.has(name)) continue; // full-only modules may import each other
    const imports = importsOf(file);
    const mounts = imports.map((s) => resolvesTo(file, s)).filter((r): r is string => !!r && fullOnly.has(r));
    if (mounts.length === 0) continue;
    if (!imports.some((s) => resolvesTo(file, s) === "features")) {
      offenders.push(`${rel(file)} imports ${mounts.join(", ")} without features.ts`);
    }
  }
  assert.deepEqual(offenders, []);
});

test("the guard sees the real importers (App, Home, LoadView, PlayView)", () => {
  const fullOnly = new Set(FULL_ONLY_MODULES.map((m) => m.replace(/\.(ts|tsx)$/, "")));
  const importers = sourceFiles(SRC)
    .filter((f) => !fullOnly.has(rel(f).replace(/\.(ts|tsx)$/, "")))
    .filter((f) => importsOf(f).some((s) => fullOnly.has(resolvesTo(f, s) ?? "")))
    .map(rel)
    .sort();
  for (const expected of ["App.tsx", "components/LoadView.tsx", "v2/Home.tsx", "v2/PlayView.tsx"]) {
    assert.ok(importers.includes(expected), `${expected} not seen as an importer: ${importers.join(", ")}`);
  }
});

test("the full-only module list names real files", () => {
  const all = new Set(sourceFiles(SRC).map(rel));
  for (const m of FULL_ONLY_MODULES) assert.ok(all.has(m), `${m} does not exist`);
});

test("only config.ts reads VITE_PUBLIC_ONLY; the other files go through PUBLIC_ONLY", () => {
  const readers = sourceFiles(SRC)
    .filter((f) => /VITE_PUBLIC_ONLY/.test(stripComments(readFileSync(f, "utf8"))))
    .map(rel);
  assert.deepEqual(readers, ["config.ts"]);
});
