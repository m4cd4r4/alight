// Renders the still images the Home hero shows before its 3D scene loads
// (public/hero/poster-wide.webp and poster-narrow.webp), and the two with the keys
// tipped towards the player (-tipped), for a browser with no 3D. Rerun after changing
// the scene (src/hero/scene.ts) so the still and the live scene match.
//
// Usage: node scripts/hero-poster.mjs <cdpBase> <appBase>
//   cdpBase  a Chromium-family browser's debug endpoint, e.g. http://127.0.0.1:9236
//   appBase  a running dev server, e.g. http://localhost:5192
//
// It opens / at a desktop and a phone size with reduced motion (no idle
// shimmer, so the still is the scene at rest), arms the scene with a pointer
// move outside the band, waits for its first frame, and saves the canvas as WebP.
// The pixels come from the canvas itself: a screenshot would be in the colours of
// the monitor in use. The tipped ones are taken with a pretend MIDI keyboard.
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [cdp, base] = process.argv.slice(2);
if (!cdp || !base) {
  console.error("usage: node scripts/hero-poster.mjs <cdpBase> <appBase>");
  process.exit(2);
}
const outDir = fileURLToPath(new URL("../public/hero/", import.meta.url));
mkdirSync(outDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t = await (await fetch(`${cdp}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d);
    pending.delete(d.id);
  }
};
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    pending.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result?.result?.value;

await send("Page.enable");
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });

const wide = { w: 1440, h: 900, dpr: 1.5, quality: 80 };
const narrow = { w: 390, h: 844, dpr: 2, quality: 78 };
const shots = [
  { name: "poster-wide", ...wide },
  { name: "poster-narrow", ...narrow },
  { name: "poster-wide-tipped", ...wide, midi: true },
  { name: "poster-narrow-tipped", ...narrow, midi: true },
];
/** Keep the drawn frame, so it can be read back. */
const KEEP_FRAME = `(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, o) {
    return get.call(this, type, /webgl/.test(type) ? { ...o, preserveDrawingBuffer: true } : o);
  };
})()`;
/** One MIDI keyboard, already allowed, that never plays. */
const PRETEND_MIDI = `(() => {
  const input = { id: "pretend", name: "Pretend", state: "connected", onmidimessage: null };
  navigator.requestMIDIAccess = async () => ({ inputs: new Map([[input.id, input]]), onstatechange: null });
  const query = navigator.permissions.query.bind(navigator.permissions);
  navigator.permissions.query = (d) => (d.name === "midi" ? Promise.resolve({ state: "granted" }) : query(d));
})()`;
let failed = false;
await send("Page.addScriptToEvaluateOnNewDocument", { source: KEEP_FRAME });
for (const s of shots) {
  if (s.midi) await send("Page.addScriptToEvaluateOnNewDocument", { source: PRETEND_MIDI });
  await send("Emulation.setDeviceMetricsOverride", { width: s.w, height: s.h, deviceScaleFactor: s.dpr, mobile: s.w < 600 });
  await send("Page.navigate", { url: `${base}/` });
  for (let i = 0; i < 40 && !(await ev("!!document.querySelector('.v2-hero')")); i++) await sleep(250);
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 2, y: 2 });
  let shown = false;
  for (let i = 0; i < 60 && !(shown = await ev("!!document.querySelector('.v2-hero-canvas.is-shown')")); i++) await sleep(250);
  if (!shown) {
    console.error(`${s.name}: the scene never showed`);
    failed = true;
    continue;
  }
  await sleep(1800); // let the 0.6 s fade finish, and the keys tip
  const still = JSON.parse(
    await ev(`(() => {
      const c = document.querySelector(".v2-hero-canvas");
      return JSON.stringify({ w: c.width, h: c.height, url: c.toDataURL("image/webp", ${s.quality / 100}) });
    })()`),
  );
  const file = `${outDir}${s.name}.webp`;
  writeFileSync(file, Buffer.from(still.url.split(",")[1], "base64"));
  console.log(`${s.name}: ${still.w}x${still.h} px, ${statSync(file).size} bytes`);
}
ws.close();
await fetch(`${cdp}/json/close/${t.id}`);
process.exitCode = failed ? 1 : 0;
