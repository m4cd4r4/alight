// Piano sample sources for the beginner mic evaluation. Each source turns
// (MIDI note, dynamic layer, detune) into mono PCM at the evaluation sample
// rate, pitch-shifted by resampling from the nearest recorded sample (what a
// sampler does). Levels are normalised per source once, so a medium C4 has the
// same loudness from every source and the room conditions mean the same thing.
//
// - splendid: the Splendid Grand samples the app itself plays
//   (public/samples, `npm run fetch:samples`). Four recorded layers; soft = PP,
//   medium = Mf, loud = FF. File octaves are one lower than scientific pitch
//   ("Mf C4" is MIDI 72), per smplr's SplendidGrandPiano layer map.
// - freepats: FreePats Upright Piano KW (CC0), parsed from its .sfz. Two
//   recorded layers: soft and medium use the low layer (vL; soft is the same
//   recording 8 dB quieter), loud uses the high layer (vH). Loops, filters and
//   release envelopes in the .sfz are NOT applied: each recording plays once to
//   its end (the shortest used, A4vH, lasts 2.96 s) with a 20 ms fade-out.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { Note } from "tonal";
import { SAMPLE_DIR } from "../samples.ts";
import { ensureFreepats, ensureVcsl, vcslFiles } from "../fixtures.ts";

export type Layer = "soft" | "medium" | "loud";
export const LAYERS: Layer[] = ["soft", "medium", "loud"];

export interface PianoSource {
  id: string;
  label: string;
  /** What each layer is, for the docs. */
  layers: Record<Layer, string>;
  /** Mono PCM for one struck note (level-normalised, detune in cents). */
  note(midi: number, layer: Layer, detune: number): Float32Array;
}

export function hasFfmpeg(): boolean {
  try {
    return spawnSync("ffmpeg", ["-version"], { encoding: "utf8" }).status === 0;
  } catch {
    return false;
  }
}

export function decodeMono(file: string, sampleRate: number, seconds?: number): Float32Array {
  const args = ["-v", "error", "-i", file];
  if (seconds) args.push("-t", String(seconds));
  args.push("-f", "f32le", "-ac", "1", "-ar", String(sampleRate), "pipe:1");
  const r = spawnSync("ffmpeg", args, { maxBuffer: 1 << 29 });
  if (r.status !== 0) throw new Error(`ffmpeg failed on ${file}: ${r.stderr}`);
  const buf = r.stdout as Buffer;
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

interface Region {
  lo: number;
  hi: number;
  center: number;
  file: string;
}

/** Resample `pcm` by `ratio` (>1 = higher pitch), with a 20 ms fade at the end. */
function shift(pcm: Float32Array, ratio: number, sampleRate: number): Float32Array {
  const len = Math.max(0, Math.floor((pcm.length - 2) / ratio));
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const x = i * ratio;
    const k = Math.floor(x);
    out[i] = pcm[k] + (pcm[k + 1] - pcm[k]) * (x - k);
  }
  const fade = Math.min(len, Math.round(0.02 * sampleRate));
  for (let i = 0; i < fade; i++) out[len - 1 - i] *= i / fade;
  return out;
}

function makeSource(
  id: string,
  label: string,
  layers: Record<Layer, string>,
  regions: Record<Layer, Region[]>,
  layerGain: Record<Layer, number>,
  sampleRate: number,
): PianoSource {
  const cache = new Map<string, Float32Array>();
  const decode = (file: string) => {
    let pcm = cache.get(file);
    if (!pcm) {
      pcm = decodeMono(file, sampleRate);
      cache.set(file, pcm);
    }
    return pcm;
  };
  const pick = (midi: number, layer: Layer): Region => {
    const rs = regions[layer];
    const inside = rs.find((r) => midi >= r.lo && midi <= r.hi);
    if (inside) return inside;
    return rs.reduce((a, b) => (Math.abs(b.center - midi) < Math.abs(a.center - midi) ? b : a));
  };
  let norm = 1;
  const raw = (midi: number, layer: Layer, detune: number) => {
    const r = pick(midi, layer);
    const ratio = Math.pow(2, (midi - r.center) / 12 + detune / 1200);
    const out = shift(decode(r.file), ratio, sampleRate);
    const g = norm * layerGain[layer];
    for (let i = 0; i < out.length; i++) out[i] *= g;
    return out;
  };
  // Normalise: a medium C4 has RMS 0.1 (-20 dBFS) over its first 300 ms
  // after the attack. Soft/loud keep their recorded difference from medium.
  const ref = raw(60, "medium", 0);
  let start = 0;
  let peak = 0;
  for (let i = 0; i < Math.min(ref.length, sampleRate); i++) if (Math.abs(ref[i]) > peak) peak = Math.abs(ref[i]);
  while (start < ref.length && Math.abs(ref[start]) < 0.1 * peak) start++;
  let sq = 0;
  const n = Math.round(0.3 * sampleRate);
  for (let i = start; i < start + n && i < ref.length; i++) sq += ref[i] * ref[i];
  norm = 0.1 / Math.sqrt(sq / n);
  return { id, label, layers, note: raw };
}

/** The app's own Splendid Grand samples, or null if not vendored / no ffmpeg. */
export function loadSplendid(sampleRate: number): PianoSource | null {
  if (!existsSync(SAMPLE_DIR) || !hasFfmpeg()) return null;
  const files = readdirSync(SAMPLE_DIR).filter((f) => f.endsWith(".ogg"));
  const prefixes: Record<Layer, RegExp> = { soft: /^pp /i, medium: /^mf /i, loud: /^ff /i };
  const regions = {} as Record<Layer, Region[]>;
  for (const layer of ["soft", "medium", "loud"] as Layer[]) {
    regions[layer] = [];
    for (const f of files) {
      if (!prefixes[layer].test(f)) continue;
      const name = f.replace(/\.ogg$/, "").split(" ")[1].replace("s", "#");
      const m = name.match(/^([A-G]#?)(-?\d+)$/);
      if (!m) continue;
      const midi = Note.midi(`${m[1]}${parseInt(m[2], 10) + 1}`);
      if (midi != null) regions[layer].push({ lo: midi, hi: midi, center: midi, file: path.join(SAMPLE_DIR, f) });
    }
    if (regions[layer].length === 0) return null;
  }
  // Nearest recorded sample per note (regions are single keys here).
  for (const layer of LAYERS) {
    const rs = regions[layer];
    for (const r of rs) {
      r.lo = r.center;
      r.hi = r.center;
    }
  }
  return makeSource(
    "splendid",
    "Splendid Grand (the app's own samples)",
    { soft: "PP layer", medium: "Mf layer", loud: "FF layer" },
    regions,
    { soft: 1, medium: 1, loud: 1 },
    sampleRate,
  );
}

/** Parse the opcodes of an .sfz into regions, with group-level lovel/hivel. */
function parseSfz(text: string, dir: string): { lovel: number; hivel: number; region: Region }[] {
  const out: { lovel: number; hivel: number; region: Region }[] = [];
  let group: Record<string, string> = {};
  let cur: Record<string, string> | null = null;
  const flush = () => {
    if (!cur) return;
    const all = { ...group, ...cur };
    const key = all.key != null ? Number(all.key) : null;
    const lo = Number(all.lokey ?? key);
    const hi = Number(all.hikey ?? key);
    const center = Number(all.pitch_keycenter ?? key);
    out.push({
      lovel: Number(all.lovel ?? 0),
      hivel: Number(all.hivel ?? 127),
      region: { lo, hi, center, file: path.join(dir, all.sample.replace(/\\/g, "/")) },
    });
    cur = null;
  };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\/\/.*$/, "").trim();
    if (!line) continue;
    for (const tok of line.split(/\s+(?=<|\w+=)/)) {
      if (tok === "<group>") {
        flush();
        group = {};
        cur = null;
        continue;
      }
      if (tok === "<region>") {
        flush();
        cur = {};
        continue;
      }
      if (tok.startsWith("<")) {
        flush();
        continue;
      }
      const eq = tok.indexOf("=");
      if (eq < 0) continue;
      const k = tok.slice(0, eq);
      const v = tok.slice(eq + 1);
      if (cur) cur[k] = v;
      else group[k] = v;
    }
  }
  flush();
  return out;
}

/**
 * VCSL Yamaha upright (CC0; downloads on first use), or null without ffmpeg.
 * Three recorded layers: soft = vl1, medium = vl2, loud = vl3. Recorded every
 * C and G only, so a note is pitch-shifted by up to 3.5 semitones from the
 * nearest recording.
 */
export async function loadVcsl(sampleRate: number): Promise<PianoSource | null> {
  if (!hasFfmpeg()) return null;
  const dir = await ensureVcsl(() => {});
  const regions = { soft: [], medium: [], loud: [] } as Record<Layer, Region[]>;
  const layerOf: Record<string, Layer> = { vl1: "soft", vl2: "medium", vl3: "loud" };
  for (const f of vcslFiles()) {
    const m = f.match(/_Sus_([A-G]#?)(\d)_(vl\d)_/);
    if (!m) continue;
    // File octave + 1 = scientific pitch (see fixtures.ts VCSL).
    const midi = Note.midi(`${m[1]}${Number(m[2]) + 1}`)!;
    regions[layerOf[m[3]]].push({ lo: midi, hi: midi, center: midi, file: path.join(dir, f) });
  }
  return makeSource(
    "vcsl",
    "VCSL Upright Piano, Yamaha (CC0)",
    { soft: "vl1 layer", medium: "vl2 layer", loud: "vl3 layer" },
    regions,
    { soft: 1, medium: 1, loud: 1 },
    sampleRate,
  );
}

/** Any source by id. */
export async function loadSource(id: string, sampleRate: number): Promise<PianoSource | null> {
  if (id === "splendid") return loadSplendid(sampleRate);
  if (id === "freepats") return loadFreepats(sampleRate);
  if (id === "vcsl") return loadVcsl(sampleRate);
  return null;
}

/** FreePats Upright Piano KW (downloads on first use), or null without ffmpeg. */
export async function loadFreepats(sampleRate: number): Promise<PianoSource | null> {
  if (!hasFfmpeg()) return null;
  const sfz = await ensureFreepats(() => {});
  const regions = parseSfz(readFileSync(sfz, "utf8"), path.dirname(sfz));
  const low = regions.filter((r) => r.hivel <= 80).map((r) => r.region);
  const high = regions.filter((r) => r.lovel >= 81).map((r) => r.region);
  if (!low.length || !high.length) return null;
  return makeSource(
    "freepats",
    "FreePats Upright Piano KW (CC0)",
    { soft: "low layer (vL), 8 dB quieter", medium: "low layer (vL)", loud: "high layer (vH)" },
    { soft: low, medium: low, loud: high },
    { soft: Math.pow(10, -8 / 20), medium: 1, loud: 1 },
    sampleRate,
  );
}
