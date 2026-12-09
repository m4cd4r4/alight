// The grand piano is recorded in velocity layers. The engine strikes at only a
// few velocities, so it asks smplr for just the layers those fall in. This runs
// the real smplr loader against a stub AudioContext and a stub fetch (no sample
// files, no network, no audio device) to count what is requested, and checks
// that every key still plays the same sample at every velocity the app uses.

import assert from "node:assert/strict";
import test from "node:test";
import { SplendidGrandPiano } from "smplr";
import { GRAND_NOTES_TO_LOAD, STRIKE_VELOCITY } from "./instruments.ts";

interface Tagged extends ArrayBuffer {
  url?: string;
}

function stubNode(): unknown {
  const param = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} };
  return new Proxy(function () {}, {
    get: (_t, key) => (key === "gain" || key === "frequency" || key === "detune" || key === "pan" ? param : () => stubNode()),
    set: () => true,
  });
}

function load(notesToLoad?: typeof GRAND_NOTES_TO_LOAD) {
  const requested: string[] = [];
  const buffers: { url?: string }[] = [];
  const base: Record<string | symbol, unknown> = {
    currentTime: 0,
    sampleRate: 48000,
    state: "running",
    destination: stubNode(),
    decodeAudioData: async (ab: Tagged) => ({ url: ab.url, duration: 1, length: 1, numberOfChannels: 1, sampleRate: 48000 }),
    createBufferSource: () => {
      const src: Record<string, unknown> = { start() {}, stop() {}, connect() {}, disconnect() {}, addEventListener() {}, playbackRate: { value: 1 }, detune: { value: 0 } };
      return new Proxy(src, {
        set(target, key, value) {
          target[key as string] = value;
          if (key === "buffer") buffers.push(value as { url?: string });
          return true;
        },
      });
    },
  };
  const ctx = new Proxy(base, {
    get: (target, key) => (key in target ? target[key] : typeof key === "string" && key.startsWith("create") ? stubNode : undefined),
  }) as unknown as AudioContext;
  const storage = {
    fetch: async (url: string) => {
      requested.push(url);
      const ab: Tagged = new ArrayBuffer(8);
      ab.url = url;
      return { ok: true, status: 200, arrayBuffer: async () => ab } as unknown as Response;
    },
  };
  const piano = new SplendidGrandPiano(ctx, { baseUrl: "/samples", formats: ["ogg"], storage, ...(notesToLoad ? { notesToLoad } : {}) });
  return {
    requested,
    ready: piano.load.then(() => piano),
    /** The sample url a strike at this note and velocity plays. */
    sampleFor(piano: SplendidGrandPiano, note: number, velocity: number): string[] {
      buffers.length = 0;
      piano.start({ note, velocity, time: 0 });
      return buffers.map((b) => b.url ?? "");
    },
  };
}

test("the grand loads only the velocity layers the app strikes with", async () => {
  const all = load();
  await all.ready;
  const narrow = load(GRAND_NOTES_TO_LOAD);
  await narrow.ready;
  console.log(`sample requests before first sound: all layers ${all.requested.length}, strike layers ${narrow.requested.length}`);
  assert.ok(narrow.requested.length < all.requested.length / 2, `${narrow.requested.length} of ${all.requested.length} requests`);
});

test("every key plays the same sample at every strike velocity, with the layers trimmed", async () => {
  const all = load();
  const narrow = load(GRAND_NOTES_TO_LOAD);
  const [full, trimmed] = await Promise.all([all.ready, narrow.ready]);
  for (const velocity of Object.values(STRIKE_VELOCITY)) {
    for (let note = 0; note < 128; note++) {
      const want = all.sampleFor(full, note, velocity);
      assert.ok(want.length > 0, `note ${note} at velocity ${velocity} plays a sample`);
      assert.deepEqual(narrow.sampleFor(trimmed, note, velocity), want, `note ${note} at velocity ${velocity}`);
    }
  }
});
