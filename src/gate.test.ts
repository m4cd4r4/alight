import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gateRequired, isUnlocked } from "./gate.ts";

// Gate decision table: the password screen shows only when a build sets VITE_ALIGHT_GATE=1
// and is neither the local build (VITE_ALIGHT_LOCAL=1) nor the public-only build.
test("gateRequired: a build with no flags has no gate", () => {
  assert.equal(gateRequired({}), false);
});

test("gateRequired: VITE_ALIGHT_GATE=1 turns the gate on", () => {
  assert.equal(gateRequired({ gate: "1" }), true);
});

test("gateRequired: only the exact value 1 counts", () => {
  for (const gate of ["0", "", "true", "yes", " 1"]) {
    assert.equal(gateRequired({ gate }), false, `gate=${JSON.stringify(gate)}`);
  }
});

test("gateRequired: local mode wins over the gate flag", () => {
  assert.equal(gateRequired({ gate: "1", local: "1" }), false);
  assert.equal(gateRequired({ local: "1" }), false);
});

test("gateRequired: the public-only build never gates", () => {
  assert.equal(gateRequired({ gate: "1", publicOnly: true }), false);
});

test("gateRequired: local=0 and publicOnly=false do not switch the gate off", () => {
  assert.equal(gateRequired({ gate: "1", local: "0", publicOnly: false }), true);
});

// Under node --test there is no import.meta.env, which is the fresh-clone case.
test("isUnlocked: a build with no gate is open without a stored password", () => {
  assert.equal(isUnlocked(), true);
});

// One source of truth: the gate takes the public-only decision from config.ts and never reads
// VITE_PUBLIC_ONLY itself. (Under node PUBLIC_ONLY is false, so the behaviour is covered by the
// gateRequired table above; these two guard the wiring.)
function gateCode(): string {
  return readFileSync(new URL("./gate.ts", import.meta.url), "utf8")
    .replace(/\/\/.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");
}

test("gate.ts reads PUBLIC_ONLY from config.ts, not VITE_PUBLIC_ONLY", () => {
  const code = gateCode();
  assert.match(code, /import\s*\{\s*PUBLIC_ONLY\s*\}\s*from\s*["']\.\/config\.ts["']/);
  assert.match(code, /publicOnly:\s*PUBLIC_ONLY\b/);
  assert.doesNotMatch(code, /VITE_PUBLIC_ONLY/);
});

test("gate.ts reads only the two on/off flags from import.meta.env, never a secret", () => {
  const names = [...gateCode().matchAll(/import\.meta\.env\??\.(\w+)/g)].map((m) => m[1]).sort();
  assert.deepEqual(names, ["VITE_ALIGHT_GATE", "VITE_ALIGHT_LOCAL"]);
});
