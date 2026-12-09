// A hosted public-only deployment sets no ALIGHT_PASSWORD. Every api/ function that
// can spend money or quota (chord service, YouTube Data API) or check a password must
// then refuse before it makes any outbound call, even when its own keys are present.
//
// The handlers import "./_lib/gate.js" (the Vercel/bundler spelling); a resolve hook maps
// that to the .ts source so node can load them unbuilt.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import * as nodeModule from "node:module";
import { afterEach, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";

// registerHooks is Node 22.15+; the installed @types/node does not declare it yet.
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

type Handler = (req: unknown, res: unknown) => unknown;
const analyze = (await import("../analyze.ts")).default as Handler;
const youtubeSearch = (await import("../youtube-search.ts")).default as Handler;
const gateVerify = (await import("../gate-verify.ts")).default as Handler;

// Throwaway values made per run, never real credentials.
const FAKE_PASSWORD = randomUUID();
const FAKE_SECRET = randomUUID();

const ENV_KEYS = ["ALIGHT_PASSWORD", "CHORDMINI_URL", "CHORDMINI_TOKEN", "YOUTUBE_API_KEY"] as const;
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let outbound: string[] = [];

beforeEach(() => {
  for (const k of ENV_KEYS) saved[k] = process.env[k];
  // The endpoints' own keys are present, so a refusal can only come from the gate.
  process.env.CHORDMINI_URL = "https://chord.invalid";
  process.env.CHORDMINI_TOKEN = FAKE_SECRET;
  process.env.YOUTUBE_API_KEY = FAKE_SECRET;
  delete process.env.ALIGHT_PASSWORD;
  outbound = [];
  globalThis.fetch = ((url: unknown) => {
    outbound.push(String(url));
    throw new Error("outbound call from a gated endpoint");
  }) as typeof fetch;
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  globalThis.fetch = realFetch;
});

interface Reply {
  status: number;
  body: unknown;
  headers: Record<string, string>;
}

interface Req {
  method: string;
  headers?: Record<string, string>;
  body?: unknown;
  query?: Record<string, string>;
}

// The rate limits count per IP and live as long as this process, so every call gets
// its own made-up address unless a test sets x-forwarded-for itself.
let ipSeq = 0;
const freshIp = (): string => `198.51.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`;

async function call(handler: Handler, req: Req): Promise<Reply> {
  const reply: Reply = { status: 0, body: undefined, headers: {} };
  const res = {
    setHeader(name: string, value: string) {
      reply.headers[name.toLowerCase()] = value;
    },
    end() {},
    status(code: number) {
      reply.status = code;
      return res;
    },
    json(body: unknown) {
      reply.body = body;
      return res;
    },
  };
  const headers = { "x-forwarded-for": freshIp(), ...req.headers };
  await handler({ query: {}, body: {}, socket: { remoteAddress: "127.0.0.1" }, ...req, headers }, res);
  return reply;
}

const GATED: { name: string; handler: Handler; req: Req }[] = [
  { name: "POST /api/analyze (YouTube link)", handler: analyze, req: { method: "POST", body: { youtubeUrl: "https://youtu.be/dQw4w9WgXcQ" } } },
  { name: "POST /api/analyze (audio upload)", handler: analyze, req: { method: "POST", body: { audioBase64: "AAAA", title: "t" } } },
  { name: "GET /api/youtube-search", handler: youtubeSearch, req: { method: "GET", query: { q: "let it be" } } },
];
const VERIFY: Req = { method: "POST", body: { password: "guess" } };

const headerFor = (gate: string | undefined): Record<string, string> => (gate === undefined ? {} : { "x-alight-gate": gate });

for (const blank of [undefined, "", "   "]) {
  test(`no ALIGHT_PASSWORD (${blank === undefined ? "unset" : JSON.stringify(blank)}): every endpoint refuses with 503 and makes no outbound call`, async () => {
    if (blank !== undefined) process.env.ALIGHT_PASSWORD = blank;
    // Guess the header an attacker would send: none, empty, blank and a made-up value.
    for (const gate of [undefined, "", "   ", "guess"]) {
      for (const { name, handler, req } of GATED) {
        const r = await call(handler, { ...req, headers: headerFor(gate) });
        assert.equal(r.status, 503, `${name} gate=${JSON.stringify(gate)}`);
      }
      const v = await call(gateVerify, { ...VERIFY, headers: headerFor(gate) });
      assert.deepEqual([v.status, v.body], [503, { ok: false }], `gate-verify gate=${JSON.stringify(gate)}`);
    }
    assert.deepEqual(outbound, []);
  });
}

test("with a password set, a missing or wrong header is refused 401 before any outbound call", async () => {
  process.env.ALIGHT_PASSWORD = FAKE_PASSWORD;
  for (const { name, handler, req } of GATED) {
    for (const gate of [undefined, "", "wrong"]) {
      const r = await call(handler, { ...req, headers: headerFor(gate) });
      assert.equal(r.status, 401, `${name} gate=${JSON.stringify(gate)}`);
    }
  }
  assert.deepEqual(outbound, []);
});

test("20 wrong x-alight-gate passwords lock the IP out: even the right one then gets 429, with no outbound call", async () => {
  process.env.ALIGHT_PASSWORD = FAKE_PASSWORD;
  for (const { name, handler, req } of GATED) {
    const ip = freshIp();
    for (let i = 0; i < 20; i++) {
      const r = await call(handler, { ...req, headers: { "x-forwarded-for": ip, "x-alight-gate": `wrong-${i}` } });
      assert.equal(r.status, 401, `${name} guess ${i}`);
    }
    const locked = await call(handler, { ...req, headers: { "x-forwarded-for": ip, "x-alight-gate": FAKE_PASSWORD } });
    assert.equal(locked.status, 429, `${name} after 20 wrong guesses`);
    // Another IP is unaffected: the right password passes the gate (and then hits the
    // fetch stub, which the handlers turn into an upstream error, not a 401 or 429).
    const other = await call(handler, { ...req, headers: { "x-forwarded-for": freshIp(), "x-alight-gate": FAKE_PASSWORD } });
    assert.ok(![401, 429, 503].includes(other.status), `${name} other IP answered ${other.status}`);
  }
  // Only the "other IP" calls reached fetch.
  assert.equal(outbound.length, GATED.length);
});

test("analyze allows 5 analyses per IP, then answers 429", async () => {
  process.env.ALIGHT_PASSWORD = FAKE_PASSWORD;
  const headers = { "x-forwarded-for": freshIp(), "x-alight-gate": FAKE_PASSWORD };
  const req = { method: "POST", headers, body: { youtubeUrl: "https://youtu.be/dQw4w9WgXcQ" } };
  for (let i = 0; i < 5; i++) {
    const r = await call(analyze, req);
    // Past the gate and the limit, the fetch stub turns into an upstream error.
    assert.equal(r.status, 502, `analysis ${i}`);
  }
  assert.equal((await call(analyze, req)).status, 429);
  assert.equal(outbound.length, 5);
});

test("gate-verify allows 20 attempts per IP, then answers 429 even to the right password", async () => {
  process.env.ALIGHT_PASSWORD = FAKE_PASSWORD;
  const headers = { "x-forwarded-for": freshIp() };
  for (let i = 0; i < 20; i++) {
    const r = await call(gateVerify, { method: "POST", headers, body: { password: `wrong-${i}` } });
    assert.deepEqual([r.status, r.body], [200, { ok: false }], `attempt ${i}`);
  }
  const r = await call(gateVerify, { method: "POST", headers, body: { password: FAKE_PASSWORD } });
  assert.deepEqual([r.status, r.body], [429, { ok: false }]);
});

test("youtube-search sends no CORS headers", async () => {
  process.env.ALIGHT_PASSWORD = FAKE_PASSWORD;
  for (const method of ["OPTIONS", "GET"]) {
    const r = await call(youtubeSearch, { method, query: { q: "x" } });
    assert.equal(Object.keys(r.headers).some((h) => h.startsWith("access-control-")), false, method);
  }
});

test("youtube-search results are never cacheable by a shared cache", async () => {
  process.env.ALIGHT_PASSWORD = FAKE_PASSWORD;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ items: [{ id: { videoId: "abc" }, snippet: { title: "t", channelTitle: "c" } }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })) as typeof fetch;
  const r = await call(youtubeSearch, { method: "GET", query: { q: "let it be" }, headers: { "x-forwarded-for": freshIp(), "x-alight-gate": FAKE_PASSWORD } });
  assert.equal(r.status, 200);
  const cc = r.headers["cache-control"] || "";
  assert.match(cc, /\bprivate\b|\bno-store\b/);
  assert.doesNotMatch(cc, /s-maxage|public/);
});

test("gate-verify with a password set rejects a wrong guess and accepts the right one", async () => {
  process.env.ALIGHT_PASSWORD = FAKE_PASSWORD;
  const bad = await call(gateVerify, { method: "POST", body: { password: "nope" } });
  assert.deepEqual([bad.status, bad.body], [200, { ok: false }]);
  const good = await call(gateVerify, { method: "POST", body: { password: FAKE_PASSWORD } });
  assert.deepEqual([good.status, good.body], [200, { ok: true }]);
});

// Other verbs must never return data or reach the backend, with or without a password.
// (A separate table from GATED: those rows expect the 503/401 gate answer, these expect
// 204 for a preflight or a 4xx/5xx.)
const OTHER_VERBS = ["OPTIONS", "HEAD", "PUT"];
const ENDPOINTS: { name: string; handler: Handler; query: Record<string, string> }[] = [
  { name: "/api/analyze", handler: analyze, query: {} },
  { name: "/api/youtube-search", handler: youtubeSearch, query: { q: "let it be" } },
  { name: "/api/gate-verify", handler: gateVerify, query: {} },
];

for (const mode of ["no password set", "password set, right header", "password set, no header"] as const) {
  test(`OPTIONS, HEAD and PUT: no 2xx with data and no outbound call (${mode})`, async () => {
    if (mode !== "no password set") process.env.ALIGHT_PASSWORD = FAKE_PASSWORD;
    const headers: Record<string, string> = mode === "password set, right header" ? { "x-alight-gate": FAKE_PASSWORD } : {};
    for (const { name, handler, query } of ENDPOINTS) {
      for (const method of OTHER_VERBS) {
        const body = { youtubeUrl: "https://youtu.be/dQw4w9WgXcQ", password: FAKE_PASSWORD };
        const r = await call(handler, { method, headers, query, body });
        // A preflight may answer 204 with no body; any other 2xx would be data.
        const okWithData = r.status >= 200 && r.status < 300 && r.body !== undefined;
        assert.equal(okWithData, false, `${method} ${name} (${mode}) answered ${r.status} with data`);
        assert.ok(r.status === 204 || r.status >= 300, `${method} ${name} (${mode}) answered ${r.status}`);
      }
    }
    assert.deepEqual(outbound, []);
  });
}

// Every function Vercel would deploy from api/: any .ts/.js/.mjs/.cjs outside a path
// segment that starts with "_" (Vercel ignores those) and that is not a test.
function deployedFunctions(dir: string, prefix = ""): string[] {
  const found: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith("_")) continue;
    if (e.isDirectory()) found.push(...deployedFunctions(`${dir}/${e.name}`, `${prefix}${e.name}/`));
    else if (/\.(ts|js|mjs|cjs)$/.test(e.name) && !/\.test\./.test(e.name)) found.push(`${prefix}${e.name}`);
  }
  return found.sort();
}

test("every api/ function is covered above (a new endpoint must be added here)", () => {
  const dir = fileURLToPath(new URL("..", import.meta.url));
  assert.deepEqual(deployedFunctions(dir), ["analyze.ts", "gate-verify.ts", "youtube-search.ts"]);
});
