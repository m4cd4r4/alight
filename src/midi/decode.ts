// Pure MIDI-byte decoder: turn a raw MIDIMessageEvent payload into the one
// thing Alight cares about - a note on/off whose name is spelled exactly the
// way the voicing engine and keyboards spell it (Note.fromMidiSharps). Anything
// that is not a note message (CC, pitch-bend, clock, aftertouch) is ignored.
// React-free and unit-tested under node --test.

import { Note } from "tonal";

export type MidiNoteType = "on" | "off";

export interface MidiNote {
  type: MidiNoteType;
  /** Sharp-spelled scientific pitch, e.g. "C4" / "C#4" - matches Note.fromMidiSharps. */
  note: string;
  /** MIDI note number 0..127. */
  midi: number;
  /** 0..127. A 0 on a note-on is a release (running-status note-off). */
  velocity: number;
}

const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;
const CONTROL = 0xb0;
const SUSTAIN_PEDAL = 64;

/**
 * Decode one MIDI message. Returns a note event for note-on / note-off -
 * including the running-status note-on-with-velocity-0 that many controllers
 * send instead of a real note-off - or null for any message we don't act on.
 * The channel (low nibble of the status byte) is ignored; we accept all 16.
 */
export function decodeMidi(data: Uint8Array | readonly number[]): MidiNote | null {
  if (data.length < 3) return null;
  const status = data[0] & 0xf0;
  const midi = data[1];
  const velocity = data[2];
  if (status === NOTE_ON && velocity > 0) {
    return { type: "on", note: Note.fromMidiSharps(midi), midi, velocity };
  }
  if (status === NOTE_OFF || (status === NOTE_ON && velocity === 0)) {
    return { type: "off", note: Note.fromMidiSharps(midi), midi, velocity };
  }
  return null;
}

/** The sustain pedal: true down, false up, null for any other message. Half-way counts as down. */
export function decodePedal(data: Uint8Array | readonly number[]): boolean | null {
  if (data.length < 3 || (data[0] & 0xf0) !== CONTROL || data[1] !== SUSTAIN_PEDAL) return null;
  return data[2] >= 64;
}
