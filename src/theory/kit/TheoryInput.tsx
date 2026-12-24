// Sound, computer-key and MIDI input for every playable picture on a Theory page.
// One provider per page: it owns the app's piano (useHeroSound, so the first
// press unlocks audio) and one window key listener. Pictures register
// themselves; a key on the computer or a MIDI keyboard plays, of the keyboards at
// least half in view, the one pressed or focused last, or else the first. Mapping is the Home
// hero's (midiForCode), so the two feel alike.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import { midiForCode, noteName, shouldHandleKey, type HeroRange } from "../../hero/keys.ts";
import { MIDI_SOURCE } from "../../audio/sustain.ts";
import { useHeroSound } from "../../hero/useHeroSound.ts";
import type { MidiInput } from "../../midi/useMidiInput.ts";

/** What a playable keyboard tells the provider about itself. */
export interface KeysEntry {
  id: string;
  /** The range on screen now (the narrow one on a phone). */
  range: () => HeroRange;
  element: () => Element | null;
  press: (midi: number, source: string) => void;
  release: (source: string) => void;
}

export interface TheoryInput {
  /** Sound a note that no key holds (a chord pad, a note on a staff). */
  play: (midi: number) => void;
  /** A key goes down, on the input named; its release names the same one. */
  press: (midi: number, source: string) => void;
  release: (midi: number, source: string) => void;
  register: (entry: KeysEntry) => () => void;
  /** This keyboard was pressed or focused: computer keys and a MIDI keyboard play it while it is on screen. */
  touch: (id: string) => void;
}

const Ctx = createContext<TheoryInput | null>(null);

/** The page's input, or null where no provider is mounted (the key then stays silent). */
export function useTheoryInput(): TheoryInput | null {
  return useContext(Ctx);
}

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** Fraction of an element's height inside the viewport, 0 to 1. */
function visibleFraction(el: Element): number {
  const r = el.getBoundingClientRect();
  if (r.height <= 0) return 0;
  const seen = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
  return Math.max(0, seen) / r.height;
}

/** Each MIDI key is an input of its own to a picture; to the piano they are all one, which the pedal holds. */
const MIDI_KEY = "midi:";
const heardAs = (source: string) => (source.startsWith(MIDI_KEY) ? MIDI_SOURCE : source);

/** `midi`: the connected keyboard, where nothing else on the page plays it. */
export function TheoryInputProvider({ midi, children }: { midi?: MidiInput; children: ReactNode }) {
  const sound = useHeroSound();
  const entries = useRef(new Map<string, KeysEntry>());
  const last = useRef<string | null>(null);

  const play = useCallback((midi: number) => sound.ring(noteName(midi)), [sound]);
  const press = useCallback((midi: number, source: string) => sound.press(noteName(midi), heardAs(source)), [sound]);
  const release = useCallback((midi: number, source: string) => sound.release(noteName(midi), heardAs(source)), [sound]);
  const register = useCallback((entry: KeysEntry) => {
    entries.current.set(entry.id, entry);
    return () => {
      entries.current.delete(entry.id);
      if (last.current === entry.id) last.current = null;
    };
  }, []);
  const touch = useCallback((id: string) => {
    last.current = id;
  }, []);

  /** The keyboard that keys away from the screen play. */
  const target = useCallback((): KeysEntry | null => {
    // With a panel open over the page, only the keyboards in it play.
    const panel = document.querySelector("dialog[open]");
    const inView = [...entries.current.values()]
      .map((e) => ({ e, el: e.element() }))
      .filter((x): x is { e: KeysEntry; el: Element } => !!x.el && (!panel || panel.contains(x.el)) && visibleFraction(x.el) >= 0.5)
      .sort((a, b) => a.el.getBoundingClientRect().top - b.el.getBoundingClientRect().top);
    return (inView.find((x) => x.e.id === last.current) ?? inView[0])?.e ?? null;
  }, []);

  // A MIDI keyboard. A key outside the picture, or with no picture on screen, still sounds.
  const onNote = midi?.onNote;
  const activeId = midi?.activeId ?? null;
  // They change when the piano has loaded, which must not let go of a key that is down.
  const sounds = useRef({ press, release });
  sounds.current = { press, release };
  useEffect(() => {
    if (!onNote || activeId === null) return;
    const held = new Map<number, KeysEntry | null>();
    const up = (m: number) => {
      const entry = held.get(m);
      if (entry === undefined) return;
      held.delete(m);
      if (entry) entry.release(MIDI_KEY + m);
      else sounds.current.release(m, MIDI_KEY + m);
    };
    const off = onNote((ev) => {
      up(ev.midi);
      if (ev.type === "off") return;
      const entry = target();
      const range = entry?.range();
      const drawn = entry && range && ev.midi >= range.low && ev.midi <= range.high ? entry : null;
      held.set(ev.midi, drawn);
      if (drawn) drawn.press(ev.midi, MIDI_KEY + ev.midi);
      else sounds.current.press(ev.midi, MIDI_KEY + ev.midi);
    });
    // Unplugged, or the page is left: the releases will not come.
    return () => {
      off();
      [...held.keys()].forEach(up);
    };
  }, [onNote, activeId, target]);

  useEffect(() => {
    const held = new Map<string, { entry: KeysEntry; source: string }>();
    const down = (e: KeyboardEvent) => {
      const ok = shouldHandleKey({
        code: e.code,
        repeat: e.repeat,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        targetIsField: isField(e.target),
      });
      if (!ok) return;
      if (held.has(e.code)) return;
      const entry = target();
      if (!entry) return;
      const midi = midiForCode(e.code, entry.range());
      if (midi === null) return;
      const source = `code:${e.code}`;
      held.set(e.code, { entry, source });
      entry.press(midi, source);
    };
    const release = (code: string) => {
      const h = held.get(code);
      if (!h) return;
      held.delete(code);
      h.entry.release(h.source);
    };
    const up = (e: KeyboardEvent) => release(e.code);
    const blur = () => [...held.keys()].forEach(release);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      blur();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [target]);

  const value = useMemo(() => ({ play, press, release, register, touch }), [play, press, release, register, touch]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
