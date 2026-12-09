// The V2 accent system: one accent color drives every active state (lit keys,
// filled grid cells, knob arcs, primary buttons). The player-facing colour
// picker is gone (owner decision, home redesign): the app always uses the
// default "Sun" accent and ignores any `alight:accent` left in storage from the
// old picker. The other presets stay exported for the dev-only kit gallery,
// which can still switch them for the session (never persisted). Applied as CSS
// custom properties on <html> so plain CSS consumes it with var(--accent).

import { useSyncExternalStore } from "react";

export interface Accent {
  id: string;
  label: string;
  /** The accent color itself. */
  color: string;
  /** Text/glyph color that passes contrast ON the accent. */
  ink: string;
}

export const ACCENTS: readonly Accent[] = [
  { id: "sun", label: "Sun", color: "#f2c94c", ink: "#1a1608" },
  { id: "ember", label: "Ember red", color: "#ef5350", ink: "#ffffff" },
  { id: "sky", label: "Sky blue", color: "#4fa3f7", ink: "#0a1622" },
  { id: "bubblegum", label: "Bubblegum", color: "#f27ab1", ink: "#2a0d1c" },
  { id: "baby", label: "Baby blue", color: "#9cc9f5", ink: "#0e1a26" },
  { id: "mint", label: "Mint", color: "#5fd4a2", ink: "#0b1f16" },
  { id: "violet", label: "Violet", color: "#a78bfa", ink: "#170f2a" },
  { id: "tangerine", label: "Tangerine", color: "#f5923e", ink: "#241102" },
];

let current: Accent = ACCENTS[0];
const subs = new Set<() => void>();

function apply(a: Accent): void {
  const root = document.documentElement;
  root.style.setProperty("--accent", a.color);
  root.style.setProperty("--accent-ink", a.ink);
  root.style.setProperty("--accent-soft", `color-mix(in srgb, ${a.color} 18%, transparent)`);
  root.style.setProperty("--accent-glow", `color-mix(in srgb, ${a.color} 35%, transparent)`);
  root.dataset.accent = a.id;
}

if (typeof document !== "undefined") apply(current);

export function getAccent(): Accent {
  return current;
}

export function setAccent(id: string): void {
  const next = ACCENTS.find((a) => a.id === id);
  if (!next || next === current) return;
  current = next;
  apply(next);
  subs.forEach((f) => f());
}

function subscribe(f: () => void): () => void {
  subs.add(f);
  return () => void subs.delete(f);
}

export function useAccent(): { accent: Accent; setAccent: (id: string) => void } {
  const accent = useSyncExternalStore(subscribe, getAccent, getAccent);
  return { accent, setAccent };
}
