// What the hero's MIDI strip shows, decided from the useMidiInput state. Pure so
// it can be tested without rendering. The strings live in home-copy.ts.

import type { MidiStatus } from "../midi/useMidiInput.ts";

export interface HeroMidiInput {
  status: MidiStatus;
  /** A keyboard is bound (the hook's activeId is set). */
  hasDevice: boolean;
  /** The "already granted?" check has finished, so auto-connect had its chance. */
  checked: boolean;
  /** The player pressed Connect keyboard at least once. */
  tried: boolean;
}

export interface HeroMidiView {
  /** Show the Connect keyboard button. */
  showButton: boolean;
  /** The button is waiting on the browser's permission prompt. */
  busy: boolean;
  /** Which line sits under the title. */
  line: "invite" | "connected";
  /** A muted note under the line, or none. */
  note: "blocked" | "noKeyboard" | null;
}

export function heroMidiView({ status, hasDevice, checked, tried }: HeroMidiInput): HeroMidiView {
  const connected = status === "ready" && hasDevice;
  if (connected) return { showButton: false, busy: false, line: "connected", note: null };
  // No Web MIDI (Safari, Firefox): nothing to offer, the line still reads fine.
  if (status === "unsupported") return { showButton: false, busy: false, line: "invite", note: null };
  const note =
    status === "denied" ? "blocked" : status === "ready" && tried ? "noKeyboard" : null;
  return {
    // Wait for the granted-permission check so a returning player never sees the button flash.
    showButton: checked,
    busy: status === "requesting",
    line: "invite",
    note,
  };
}
