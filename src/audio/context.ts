// The shared audio graph for Alight: ONE AudioContext for the whole app, a
// master gain the volume slider drives (so the slider finally reaches the
// sampler, not just the recording <audio>), and one shared convolver reverb fed
// by a runtime-generated impulse - zero audio assets. Instruments connect dry to
// the master and send a little to the reverb, so master volume governs both.
//
// The context is created lazily on the first user gesture (browser autoplay
// policy); nothing here runs on import.

export interface AudioGraph {
  ctx: AudioContext;
  /** Instruments connect here (dry); the volume slider drives its gain. */
  master: GainNode;
  /** Shared reverb; instruments send to it at their own wet level. -> master. */
  reverb: ConvolverNode;
}

let graph: AudioGraph | null = null;
// Remembered so a volume set before the context exists is applied on creation.
let volume = 1;

// A short decaying-noise impulse, generated at runtime. ~1.6s exponential decay -
// enough to round off the sampler's dry edge without smearing the chord changes.
function buildImpulse(ctx: AudioContext, seconds = 1.6, decay = 3): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(seconds * rate));
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return buffer;
}

/** Create the graph on first use (must originate from a gesture), or return it. */
export function getGraph(): AudioGraph {
  if (graph) return graph;
  const ctx = new AudioContext({ latencyHint: "interactive" });
  const master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.destination);
  const reverb = ctx.createConvolver();
  reverb.buffer = buildImpulse(ctx);
  reverb.connect(master);
  graph = { ctx, master, reverb };
  bindVisibility();
  return graph;
}

export function hasGraph(): boolean {
  return graph !== null;
}

/** Resume + the iOS/Safari silent-buffer kick. Safe to call repeatedly. */
export function unlock(): void {
  const { ctx } = getGraph();
  if (ctx.state === "suspended") void ctx.resume();
  // A one-sample silent buffer unblocks WebAudio on iOS Safari after a gesture.
  try {
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    /* already running */
  }
}

/** Master volume, 0..1 - the slider's home; reaches every instrument. */
export function setVolume(v: number): void {
  volume = Math.min(1, Math.max(0, v));
  if (graph) graph.master.gain.value = volume;
}

// A passive analyser tap on the master bus, created on first read. Lets a view
// drive genuinely audio-reactive visuals (the landing's Beat 2 bars) off the
// real output level rather than a faked waveform.
let analyser: AnalyserNode | null = null;
let levelBuf: Uint8Array<ArrayBuffer> | null = null;

/** Current master-output level, 0..1 (RMS of the time-domain signal). 0 with no graph. */
export function outputLevel(): number {
  if (!graph) return 0;
  if (!analyser) {
    analyser = graph.ctx.createAnalyser();
    analyser.fftSize = 256;
    graph.master.connect(analyser); // a sink tap; no onward connection needed
    levelBuf = new Uint8Array(new ArrayBuffer(analyser.fftSize));
  }
  analyser.getByteTimeDomainData(levelBuf!);
  let sum = 0;
  for (let i = 0; i < levelBuf!.length; i++) {
    const v = (levelBuf![i] - 128) / 128;
    sum += v * v;
  }
  return Math.min(1, Math.sqrt(sum / levelBuf!.length) * 2.4);
}

// If the OS suspended the context (tab hidden, screen lock), resume on return so
// the next chord is not silently dropped.
let boundVisibility = false;
function bindVisibility(): void {
  if (boundVisibility || typeof document === "undefined") return;
  boundVisibility = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && graph?.ctx.state === "suspended") {
      void graph.ctx.resume();
    }
  });
}
