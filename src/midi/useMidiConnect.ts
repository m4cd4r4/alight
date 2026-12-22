// The "connect a MIDI keyboard" flow: connect on load only where the player
// already allowed MIDI (the browser's permission prompt is never raised on its
// own), otherwise wait for a user gesture, which the prompt needs. With several
// keyboards and none remembered, the first is taken. Songs use useMidiAutoConnect
// with their own MIDI switch; Home's hero and Free play use useMidiConnect, which
// adds the Connect keyboard button.

import { useCallback, useEffect, useState } from "react";
import { heroMidiView, type HeroMidiView } from "../hero/midi-view.ts";
import { useMidiInput, type MidiInput } from "./useMidiInput.ts";

export interface MidiConnect {
  /** The underlying hook: onNote, status, inputs, heldNotes ... */
  midi: MidiInput;
  /** What the connect strip shows (button, busy, line, note). */
  view: HeroMidiView;
  /** The Connect keyboard button's handler: marks the try, then asks the browser. */
  connectClick: () => void;
}

/** Connects `midi` on load where MIDI is already allowed. True once the permission has been checked. */
export function useMidiAutoConnect({ connect, select, status, inputs, activeId }: MidiInput): boolean {
  const [permChecked, setPermChecked] = useState(false);

  useEffect(() => {
    let live = true;
    const done = () => live && setPermChecked(true);
    if (!navigator.permissions) {
      done();
      return () => {
        live = false;
      };
    }
    navigator.permissions
      .query({ name: "midi" as PermissionName })
      .then((s) => live && s.state === "granted" && connect())
      .catch(() => {})
      .then(done);
    return () => {
      live = false;
    };
  }, [connect]);

  // Several keyboards and none remembered: the hook waits for a pick; take the first.
  useEffect(() => {
    if (status === "ready" && activeId === null && inputs.length > 1) select(inputs[0].id);
  }, [status, activeId, inputs, select]);

  return permChecked;
}

export function useMidiConnect(): MidiConnect {
  const midi = useMidiInput();
  const { connect, status, activeId } = midi;
  const permChecked = useMidiAutoConnect(midi);
  const [tried, setTried] = useState(false);

  const view = heroMidiView({ status, hasDevice: activeId !== null, checked: permChecked, tried });
  const connectClick = useCallback(() => {
    setTried(true);
    connect();
  }, [connect]);

  return { midi, view, connectClick };
}
