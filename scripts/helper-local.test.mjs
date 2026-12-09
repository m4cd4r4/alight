import { test } from "node:test";
import assert from "node:assert/strict";
import { localPython, parseLocal } from "./helper-local.mjs";

test("ALIGHT_LOCAL_PYTHON wins over the venv", () => {
  assert.equal(localPython({ ALIGHT_LOCAL_PYTHON: "/opt/py/python" }, () => false), "/opt/py/python");
});

test("finds the Windows venv python, then the unix one", () => {
  assert.match(localPython({}, (p) => p.endsWith("Scripts/python.exe") || p.endsWith("Scripts\\python.exe")), /python\.exe$/);
  assert.match(localPython({}, (p) => p.endsWith("bin/python") || p.endsWith("bin\\python")), /bin[\\/]python$/);
});

test("no venv is a readable setup error", () => {
  assert.throws(() => localPython({}, () => false), /setup/);
});

test("parses the JSON line even after stray output", () => {
  const out = 'warn: something\n{"success":true,"chords":[{"chord":"G:maj","start":0,"end":2,"confidence":1}]}\n';
  assert.equal(parseLocal(out).chords[0].chord, "G:maj");
});

test("a failed or unreadable reply throws, not returns empty chords", () => {
  assert.throws(() => parseLocal('{"success":false}'), /could not read/);
  assert.throws(() => parseLocal("not json"), /nothing readable/);
});
