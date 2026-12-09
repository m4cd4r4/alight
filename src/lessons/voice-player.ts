// Plays recorded lesson lines through the app's shared AudioContext, one after
// another. Lines with no clip are skipped, so with no clips every call resolves
// at once and nothing sounds.
//
// Three kinds, so lines do not trip over each other:
// - "praise" ("Nice!") always starts at once, cutting off whatever is playing.
// - "line" (a prompt) cuts off other lines, but waits for praise to finish.
// - "feedback" (a wrong-note line) is dropped while another one is still playing,
//   so a run of wrong presses does not restart it over and over.

import { getGraph, hasGraph } from "../audio/context.ts";
import { clipUrl } from "./voice-clips.ts";
import type { Line } from "./voice-lines.ts";

export type VoiceKind = "line" | "praise" | "feedback";

interface Playing {
  kind: VoiceKind;
  done: Promise<void>;
}

// How long after a clip ends the mic keeps ignoring what it hears (room echo).
const MIC_TAIL_MS = 250;

const buffers = new Map<string, Promise<AudioBuffer | null>>();
const sources = new Set<AudioBufferSourceNode>();
let playing: Playing | null = null;
let seq = 0;
let lastEnd = 0;

function load(url: string): Promise<AudioBuffer | null> {
  let buf = buffers.get(url);
  if (!buf) {
    buf = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))))
      .then((data) => getGraph().ctx.decodeAudioData(data))
      .catch(() => null);
    buffers.set(url, buf);
  }
  return buf;
}

function playBuffer(buffer: AudioBuffer): Promise<void> {
  const { ctx, master } = getGraph();
  return new Promise((resolve) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(master);
    src.onended = () => {
      sources.delete(src);
      lastEnd = performance.now();
      resolve();
    };
    sources.add(src);
    src.start();
  });
}

/** Silence any clip and cancel anything queued. */
export function stopVoice(): void {
  seq++;
  for (const src of sources) src.stop();
}

/** True while a clip is sounding (and briefly after), so the mic can ignore it. */
export const speaking = (): boolean => sources.size > 0 || performance.now() - lastEnd < MIC_TAIL_MS;

/** True when at least one of these lines has a recorded clip. */
export const hasClip = (lines: Line[]): boolean => lines.some((l) => clipUrl(l) !== null);

/** Fetch and decode these lines' clips ahead of time. Call after a tap (needs the AudioContext). */
export function preloadVoice(lines: Line[]): void {
  if (!hasGraph()) return;
  for (const line of lines) {
    const url = clipUrl(line);
    if (url) void load(url);
  }
}

/** Say these lines in order. Resolves when they finish, are cut off, or have no clips. */
export function say(lines: Line[], kind: VoiceKind = "line"): Promise<void> {
  const urls = lines.map(clipUrl).filter((u): u is string => u !== null);
  // The AudioContext only exists after a tap; before that there is nothing to say.
  if (urls.length === 0 || !hasGraph()) return Promise.resolve();

  const prev = playing;
  if (prev && kind === "feedback" && prev.kind === "feedback") return prev.done;
  const waitFor = prev && prev.kind === "praise" && kind === "line" ? prev.done : null;
  if (!waitFor) stopVoice();
  const token = ++seq;

  const me: Playing = { kind, done: Promise.resolve() };
  me.done = (async () => {
    if (waitFor) await waitFor;
    const { ctx } = getGraph();
    const running = () => ctx.state === "running";
    if (!running()) {
      // Resume needs a recent tap; give up quietly rather than wait for one.
      await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 300))]);
      if (!running()) return;
    }
    for (const url of urls) {
      const buffer = await load(url);
      if (token !== seq) return;
      if (buffer) await playBuffer(buffer);
      if (token !== seq) return;
    }
  })().finally(() => {
    if (playing === me) playing = null;
  });
  playing = me;
  return me.done;
}
