// Microphone input for an ACOUSTIC piano, shaped like useMidiInput: lazy (no
// getUserMedia until the user opts in), never throws, degrades to
// "unsupported" where there is no mediaDevices/AudioContext (old browsers,
// plain HTTP on a LAN address), and releases the stream the moment it is
// turned off or the view unmounts.
//
// Privacy: audio is analysed in memory one frame at a time (an AnalyserNode
// read every HOP_MS) and turned into 12 pitch-class numbers. Nothing is
// recorded, stored, logged or sent anywhere, and the mic is never connected
// to the speakers.
//
// It is "chroma" matching, not transcription: it knows the target chord and
// asks which of its note NAMES are sounding (src/mic/chroma.ts + match.ts).
//
// heldNotes mapping (plugs straight into the keyboards' `playedNotes`):
// - a target note judged heard -> that exact target note name -> the lit key
//   rings green (is-correct). When the target has a note name in two octaves
//   (the bass and the right hand share the root), only the key whose register
//   the note was heard in goes green (match.ts registerMatch);
// - an extra pitch class (loud, not in the chord) -> ONE key of that class,
//   the visible one nearest the middle of the shown range(s)
//   (keyForPitchClass). It is never a target, so it rings red (is-wrong).

import { useCallback, useEffect, useRef, useState } from "react";
import { Note } from "tonal";
import { getGraph, unlock } from "../audio/context.ts";
import { computeChroma } from "./chroma.ts";
import { createMatcher, keyForPitchClass, pitchClassIndex, toPlayedNotes, type KeyRange, type MatchConfig } from "./match.ts";

export type MicStatus = "unsupported" | "idle" | "requesting" | "ready" | "denied";

export interface MicNoteEvent {
  /** A target note name when a target class was struck, else the key shown red. */
  note: string;
  /** Whether the struck class is in the target. */
  correct: boolean;
  time: number;
}

export interface MicInput {
  connect: () => void;
  disconnect: () => void;
  status: MicStatus;
  /** True for the first ~1 s after the mic opens, while it listens to the room. */
  calibrating: boolean;
  /** See the mapping note at the top of this file. */
  heldNotes: ReadonlySet<string>;
  /** Struck-note events (onsets), for the Lessons runner. Returns an unsubscribe. */
  onNote: (cb: (ev: MicNoteEvent) => void) => () => void;
}

/** Analysis hop. 20 frames a second; calibration is 20 frames (~1 s). */
export const HOP_MS = 50;
/** ~170-186 ms window at 48/44.1 kHz: enough resolution to split bass semitones' partials. */
export const FFT_SIZE = 8192;

const isSupported = () =>
  typeof navigator !== "undefined" &&
  !!navigator.mediaDevices &&
  typeof navigator.mediaDevices.getUserMedia === "function" &&
  typeof AudioContext !== "undefined";

const setKey = (s: ReadonlySet<string>) => [...s].sort().join(",");

interface Live {
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  analyser: AnalyserNode;
  timer: ReturnType<typeof setInterval>;
}

/**
 * @param target the notes the app is asking for right now (e.g. PlayView's nowNotes).
 * @param ranges the keyboard range(s) on screen, for placing a wrong-note key.
 * @param config matcher settings, read when the mic opens (SINGLE_NOTE for one note at a time).
 */
export function useMicInput(target: readonly string[], ranges: readonly KeyRange[], config?: Partial<MatchConfig>): MicInput {
  const [status, setStatus] = useState<MicStatus>(() => (isSupported() ? "idle" : "unsupported"));
  const [calibrating, setCalibrating] = useState(false);
  const [heldNotes, setHeldNotes] = useState<ReadonlySet<string>>(() => new Set());

  const targetRef = useRef(target);
  targetRef.current = target;
  const rangesRef = useRef(ranges);
  rangesRef.current = ranges;
  const configRef = useRef(config);
  configRef.current = config;

  const liveRef = useRef<Live | null>(null);
  // Bumped on every connect/disconnect so a getUserMedia that resolves after
  // the user already turned the mic off is released, not adopted.
  const genRef = useRef(0);
  const heldKeyRef = useRef("");
  const calibratingRef = useRef(false);
  const subscribersRef = useRef(new Set<(ev: MicNoteEvent) => void>());

  const release = useCallback(() => {
    const live = liveRef.current;
    liveRef.current = null;
    if (!live) return;
    clearInterval(live.timer);
    try {
      live.source.disconnect();
      live.analyser.disconnect();
    } catch {
      /* already disconnected */
    }
    for (const track of live.stream.getTracks()) {
      try {
        track.stop();
      } catch {
        /* already stopped */
      }
    }
  }, []);

  const clearHeld = useCallback(() => {
    heldKeyRef.current = "";
    setHeldNotes(new Set());
  }, []);

  const connect = useCallback(() => {
    if (!isSupported()) {
      setStatus("unsupported");
      return;
    }
    if (liveRef.current) {
      setStatus("ready");
      return;
    }
    const gen = ++genRef.current;
    setStatus("requesting");
    let ctx: AudioContext;
    try {
      // Same AudioContext as the sampler (src/audio/context.ts); this click is
      // the user gesture that lets it start.
      ctx = getGraph().ctx;
      unlock();
    } catch {
      setStatus("unsupported");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        audio: {
          // Voice-call processing destroys pitch content: echo cancellation
          // and noise suppression eat sustained tones, AGC pumps the level.
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      })
      .then((stream) => {
        if (gen !== genRef.current) {
          // Turned off (or unmounted) while the permission prompt was up.
          for (const t of stream.getTracks()) t.stop();
          return;
        }
        try {
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = FFT_SIZE;
          analyser.smoothingTimeConstant = 0;
          // Analyser only: deliberately NOT connected to ctx.destination.
          source.connect(analyser);
          const buf = new Float32Array(new ArrayBuffer(FFT_SIZE * 4));
          const matcher = createMatcher(configRef.current);
          calibratingRef.current = true;
          setCalibrating(true);
          const tick = () => {
            try {
              analyser.getFloatTimeDomainData(buf);
              const tgt = targetRef.current;
              const targetPcs = tgt.map(pitchClassIndex).filter((p) => p >= 0);
              const targetMidis = tgt.map((n) => Note.midi(n)).filter((m): m is number => m != null);
              const frame = computeChroma(buf, ctx.sampleRate, { targetPitchClasses: targetPcs, targetMidis });
              const result = matcher.push(frame.chroma, tgt, frame);
              if (result.calibrating !== calibratingRef.current) {
                calibratingRef.current = result.calibrating;
                setCalibrating(result.calibrating);
              }
              const played = toPlayedNotes(result, rangesRef.current);
              const key = setKey(played);
              if (key !== heldKeyRef.current) {
                heldKeyRef.current = key;
                setHeldNotes(played);
              }
              if (result.onsets.length && subscribersRef.current.size) {
                const now = typeof performance !== "undefined" ? performance.now() : Date.now();
                for (const pcName of result.onsets) {
                  const pc = pitchClassIndex(pcName);
                  const hit = tgt.find((n) => pitchClassIndex(n) === pc);
                  const note = hit ?? keyForPitchClass(pc, rangesRef.current);
                  if (!note) continue;
                  const ev: MicNoteEvent = { note, correct: !!hit, time: now };
                  for (const cb of subscribersRef.current) cb(ev);
                }
              }
            } catch {
              /* one bad frame never takes the mic down */
            }
          };
          const timer = setInterval(tick, HOP_MS);
          liveRef.current = { stream, source, analyser, timer };
          setStatus("ready");
        } catch {
          for (const t of stream.getTracks()) t.stop();
          setStatus("denied");
        }
      })
      .catch(() => {
        if (gen === genRef.current) setStatus("denied");
      });
  }, []);

  const disconnect = useCallback(() => {
    genRef.current++;
    release();
    clearHeld();
    calibratingRef.current = false;
    setCalibrating(false);
    setStatus(isSupported() ? "idle" : "unsupported");
  }, [release, clearHeld]);

  const onNote = useCallback((cb: (ev: MicNoteEvent) => void) => {
    const subs = subscribersRef.current;
    subs.add(cb);
    return () => void subs.delete(cb);
  }, []);

  // Unmount: stop the tracks so the browser's mic indicator goes off.
  useEffect(
    () => () => {
      genRef.current++;
      release();
    },
    [release],
  );

  return { connect, disconnect, status, calibrating, heldNotes, onNote };
}
