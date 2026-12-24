// Live MIDI keyboard input as a small hook, shaped like useChordPiano: lazy
// (no access request until the user opts in), degrades to "unsupported" with no
// error where Web MIDI is absent (Safari, Firefox-default, plain HTTP), and
// hot-plug aware. It owns the MIDIAccess for its lifetime and only rebinds the
// per-input listener; it never re-requests access.

import { useCallback, useEffect, useRef, useState } from "react";
import { keys } from "../audio/engine.ts";
import { MIDI_SOURCE } from "../audio/sustain.ts";
import { decodeMidi, decodePedal, type MidiNote } from "./decode.ts";

export type MidiStatus = "unsupported" | "idle" | "requesting" | "ready" | "denied";

export interface MidiInputPort {
  id: string;
  name: string;
}

export interface MidiNoteEvent extends MidiNote {
  /** event.timeStamp - performance.now-aligned, the timing source for scoring. */
  time: number;
}

export interface MidiInput {
  /** Request access + start listening. Lazy and idempotent, like piano.prime(). */
  connect: () => void;
  /** Stop listening and release the access object. */
  disconnect: () => void;
  status: MidiStatus;
  /** Connected input ports, for a device picker. */
  inputs: MidiInputPort[];
  /** The bound input id, or null. */
  activeId: string | null;
  select: (id: string) => void;
  /** Notes held right now, sharp-spelled scientific pitch (e.g. "C#4"). */
  heldNotes: ReadonlySet<string>;
  /** Subscribe to raw note events (scorer / sampler). Returns an unsubscribe. */
  onNote: (cb: (ev: MidiNoteEvent) => void) => () => void;
}

const STORAGE_KEY = "alight:midi-input";

/** The keyboard is gone, so its key and pedal releases will never come. */
function letGo() {
  keys.releaseAll(MIDI_SOURCE);
  keys.pedal(false);
}

const isSupported = () =>
  typeof navigator !== "undefined" && typeof navigator.requestMIDIAccess === "function";

function readRemembered(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Selection policy: keep the current device if still connected; else the
 * remembered one; else auto-pick when exactly one is connected; else none
 * (0 or many - wait for an explicit pick).
 */
function pickInput(
  connected: MIDIInput[],
  currentId: string | null,
  rememberedId: string | null,
): MIDIInput | null {
  if (currentId) {
    const stay = connected.find((i) => i.id === currentId);
    if (stay) return stay;
  }
  if (rememberedId) {
    const remembered = connected.find((i) => i.id === rememberedId);
    if (remembered) return remembered;
  }
  return connected.length === 1 ? connected[0] : null;
}

export function useMidiInput(): MidiInput {
  const [status, setStatus] = useState<MidiStatus>(() => (isSupported() ? "idle" : "unsupported"));
  const [inputs, setInputs] = useState<MidiInputPort[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [heldNotes, setHeldNotes] = useState<ReadonlySet<string>>(() => new Set());

  const accessRef = useRef<MIDIAccess | null>(null);
  const boundRef = useRef<MIDIInput | null>(null);
  const subscribersRef = useRef(new Set<(ev: MidiNoteEvent) => void>());

  const handleMessage = useCallback((e: MIDIMessageEvent) => {
    if (!e.data) return;
    const pedal = decodePedal(e.data);
    if (pedal !== null) keys.pedal(pedal);
    const note = decodeMidi(e.data);
    if (!note) return;
    setHeldNotes((prev) => {
      const next = new Set(prev);
      if (note.type === "on") next.add(note.note);
      else next.delete(note.note);
      return next;
    });
    const ev: MidiNoteEvent = { ...note, time: e.timeStamp };
    for (const cb of subscribersRef.current) cb(ev);
  }, []);

  const unbind = useCallback(() => {
    if (!boundRef.current) return;
    boundRef.current.onmidimessage = null;
    boundRef.current = null;
    letGo();
  }, []);

  const bind = useCallback(
    (input: MIDIInput) => {
      unbind();
      input.onmidimessage = handleMessage;
      boundRef.current = input;
      setActiveId(input.id);
      try {
        localStorage.setItem(STORAGE_KEY, input.id);
      } catch {
        /* storage unavailable - device just won't be remembered next time */
      }
    },
    [handleMessage, unbind],
  );

  const refresh = useCallback(() => {
    const access = accessRef.current;
    if (!access) return;
    const all = Array.from(access.inputs.values());
    const connected = all.filter((i) => i.state === "connected");
    setInputs(connected.map((i) => ({ id: i.id, name: i.name || "MIDI device" })));

    const chosen = pickInput(connected, boundRef.current?.id ?? null, readRemembered());
    if (chosen) {
      if (chosen.id !== boundRef.current?.id) bind(chosen);
    } else if (boundRef.current && boundRef.current.state !== "connected") {
      // The active device was unplugged - fall back to the on-screen keyboard.
      unbind();
      setActiveId(null);
      setHeldNotes(new Set());
    }
  }, [bind, unbind]);

  const connect = useCallback(() => {
    if (!isSupported()) {
      setStatus("unsupported");
      return;
    }
    if (accessRef.current) {
      setStatus("ready");
      refresh();
      return;
    }
    setStatus("requesting");
    navigator
      .requestMIDIAccess({ sysex: false, software: false })
      .then((access) => {
        accessRef.current = access;
        access.onstatechange = () => refresh();
        setStatus("ready");
        refresh();
      })
      .catch(() => setStatus("denied"));
  }, [refresh]);

  const disconnect = useCallback(() => {
    unbind();
    if (accessRef.current) accessRef.current.onstatechange = null;
    accessRef.current = null;
    setActiveId(null);
    setInputs([]);
    setHeldNotes(new Set());
    setStatus(isSupported() ? "idle" : "unsupported");
  }, [unbind]);

  const select = useCallback(
    (id: string) => {
      const access = accessRef.current;
      if (!access) return;
      const input = access.inputs.get(id);
      if (input && input.state === "connected") bind(input);
    },
    [bind],
  );

  const onNote = useCallback((cb: (ev: MidiNoteEvent) => void) => {
    const subs = subscribersRef.current;
    subs.add(cb);
    return () => void subs.delete(cb);
  }, []);

  // Teardown: drop the per-input and access listeners so nothing leaks.
  useEffect(
    () => () => {
      unbind();
      if (accessRef.current) accessRef.current.onstatechange = null;
      accessRef.current = null;
    },
    [unbind],
  );

  return { connect, disconnect, status, inputs, activeId, select, heldNotes, onNote };
}
