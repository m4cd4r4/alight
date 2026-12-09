import assert from "node:assert/strict";
import * as nodeModule from "node:module";
import { afterEach, test } from "node:test";

// gate.ts imports "./rate.js" (the Vercel/bundler spelling); map it to the .ts source.
type ResolveNext = (specifier: string, context: unknown) => unknown;
type ResolveContext = { parentURL?: string };
const { registerHooks } = nodeModule as unknown as {
  registerHooks: (hooks: { resolve: (specifier: string, context: ResolveContext, nextResolve: ResolveNext) => unknown }) => void;
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.endsWith(".js") && context.parentURL?.includes("/api/")) {
      return nextResolve(specifier.slice(0, -3) + ".ts", context);
    }
    return nextResolve(specifier, context);
  },
});

const { gateConfigured, gateMatches, headerGateOk } = await import("./gate.ts");

const saved = process.env.ALIGHT_PASSWORD;
afterEach(() => {
  if (saved === undefined) delete process.env.ALIGHT_PASSWORD;
  else process.env.ALIGHT_PASSWORD = saved;
});

// The browser flag VITE_ALIGHT_GATE only decides whether the password screen shows. The
// API routes stay closed whenever ALIGHT_PASSWORD is unset, whatever the browser sends.
test("server gate fails closed when ALIGHT_PASSWORD is unset", () => {
  delete process.env.ALIGHT_PASSWORD;
  assert.equal(gateConfigured(), false);
  assert.equal(gateMatches("anything"), false);
  assert.equal(gateMatches(""), false);
  assert.equal(headerGateOk(""), false);
  assert.equal(headerGateOk(undefined), false);
});

test("server gate fails closed when ALIGHT_PASSWORD is empty", () => {
  process.env.ALIGHT_PASSWORD = "";
  assert.equal(gateConfigured(), false);
  assert.equal(headerGateOk(""), false);
});

test("server gate fails closed when ALIGHT_PASSWORD is whitespace only", () => {
  process.env.ALIGHT_PASSWORD = "   ";
  assert.equal(gateConfigured(), false);
  assert.equal(headerGateOk("   "), false);
});

test("server gate accepts only the configured password", () => {
  process.env.ALIGHT_PASSWORD = "correct horse";
  assert.equal(gateConfigured(), true);
  assert.equal(headerGateOk("correct horse"), true);
  assert.equal(headerGateOk("correct hors"), false);
  assert.equal(headerGateOk("wrong password"), false);
  assert.equal(headerGateOk(""), false);
  assert.equal(headerGateOk(undefined), false);
});

test("server gate rejects candidates of every length but the right one", () => {
  process.env.ALIGHT_PASSWORD = "correct horse";
  for (const c of ["c", "correct horse ", "correct horsf", "x".repeat(13), "correct horse".repeat(50)]) {
    assert.equal(gateMatches(c), false, JSON.stringify(c.slice(0, 20)));
  }
  assert.equal(gateMatches("correct horse"), true);
});
