// Real piano audio for the mic DSP tests: the Splendid Grand samples the app
// itself plays (vendored by `npm run fetch:samples` into public/samples),
// decoded to mono PCM with ffmpeg. Used by scripts/mic/eval.ts and the
// skippable real-sample test in src/mic/mic.test.ts. Returns null (caller
// skips) when the samples or ffmpeg are not available.

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Note } from "tonal";

/** Adds a note (MIDI) into `out` from sample `start`, detuned by `detune` cents. */
export type Render = (out: Float32Array, midi: number, start: number, detune: number) => void;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SAMPLE_DIR = path.join(root, "public", "samples");

function hasFfmpeg(): boolean {
  try {
    return spawnSync("ffmpeg", ["-version"], { encoding: "utf8" }).status === 0;
  } catch {
    return false;
  }
}

/**
 * One velocity layer (default mf), pitch-shifted from the nearest sampled note
 * by resampling - which is what smplr does at playback. File octaves are one
 * lower than scientific pitch ("MF C4" is MIDI 72), per smplr's
 * SplendidGrandPiano layer map.
 */
export function loadSampleRenderer(sampleRate: number, layer: RegExp = /^m[fF] /i): Render | null {
  if (!existsSync(SAMPLE_DIR) || !hasFfmpeg()) return null;
  const files = readdirSync(SAMPLE_DIR).filter((f) => f.endsWith(".ogg") && layer.test(f));
  const byMidi = new Map<number, string>();
  for (const f of files) {
    const name = f.replace(/\.ogg$/, "").split(" ")[1].replace("s", "#");
    const m = name.match(/^([A-G]#?)(-?\d+)$/);
    if (!m) continue;
    const midi = Note.midi(`${m[1]}${parseInt(m[2], 10) + 1}`);
    if (midi != null) byMidi.set(midi, f);
  }
  if (byMidi.size === 0) return null;
  const cache = new Map<string, Float32Array>();
  const decode = (file: string): Float32Array => {
    const hit = cache.get(file);
    if (hit) return hit;
    const r = spawnSync(
      "ffmpeg",
      ["-v", "error", "-i", path.join(SAMPLE_DIR, file), "-f", "f32le", "-ac", "1", "-ar", String(sampleRate), "pipe:1"],
      { maxBuffer: 1 << 28 },
    );
    if (r.status !== 0) throw new Error(`ffmpeg failed on ${file}: ${r.stderr}`);
    const buf = r.stdout as Buffer;
    const pcm = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    cache.set(file, pcm);
    return pcm;
  };
  const keys = [...byMidi.keys()];
  return (out, midi, start, detune) => {
    const src = keys.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
    const pcm = decode(byMidi.get(src)!);
    const ratio = Math.pow(2, (midi - src) / 12 + detune / 1200);
    for (let i = start, j = 0; i < out.length; i++, j++) {
      const x = j * ratio;
      const k = Math.floor(x);
      if (k + 1 >= pcm.length) break;
      out[i] += 0.5 * (pcm[k] + (pcm[k + 1] - pcm[k]) * (x - k));
    }
  };
}
