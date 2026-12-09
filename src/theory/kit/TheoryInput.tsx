// Sound and computer-key input for every playable picture on a Theory page.
// One provider per page: it owns the app's piano (useHeroSound, so the first
// press unlocks audio) and one window key listener. Pictures register
// themselves; a computer key plays the keyboard pressed or focused last, or,
// with none, the first keyboard at least half in view. Mapping is the Home
// hero's (midiForCode), so the two feel alike.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import { midiForCode, noteName, shouldHandleKey, type HeroRange } from "../../hero/keys.ts";
import { useHeroSound } from "../../hero/useHeroSound.ts";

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
  /** Sound one key on the app's piano. */
  play: (midi: number) => void;
  register: (entry: KeysEntry) => () => void;
  /** This keyboard was pressed or focused: computer keys play it from now on. */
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

export function TheoryInputProvider({ children }: { children: ReactNode }) {
  const sound = useHeroSound();
  const entries = useRef(new Map<string, KeysEntry>());
  const last = useRef<string | null>(null);

  const play = useCallback((midi: number) => sound.play(noteName(midi)), [sound]);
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

  useEffect(() => {
    const held = new Map<string, { entry: KeysEntry; source: string }>();
    const target = (): KeysEntry | null => {
      const lastEntry = last.current ? entries.current.get(last.current) : undefined;
      if (lastEntry) return lastEntry;
      const inView = [...entries.current.values()]
        .map((e) => ({ e, el: e.element() }))
        .filter((x): x is { e: KeysEntry; el: Element } => !!x.el && visibleFraction(x.el) >= 0.5)
        .sort((a, b) => a.el.getBoundingClientRect().top - b.el.getBoundingClientRect().top);
      return inView[0]?.e ?? null;
    };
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
  }, []);

  const value = useMemo(() => ({ play, register, touch }), [play, register, touch]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
