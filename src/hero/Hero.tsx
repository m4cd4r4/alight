// The hero band above Home's four doors: a row of frosted glass piano keys,
// lit teal on the left and amber on the right, under a real-text headline.
// Mouse, touch, computer keys (tracker layout) and a MIDI keyboard light a key
// and play it on the app's own piano. A MIDI note past the end of the board plays
// at its own pitch and lights the same note in the nearest octave shown (shownKey).
//
// This file stays in the main bundle and is light: the headline and a still
// render of the scene (public/hero) paint with the doors. The three.js scene
// (scene.ts, its own chunk) loads on the visitor's first move, touch, scroll or
// key (ARM_EVENTS) and fades in over the still, so a phone that only looks never
// pays for it. A tap on the still is replayed on the scene's first frame.
// Reduced motion gets a still scene; no WebGL, or a scene that fails to start or is
// lost, gets HeroStatic (the still renders, still playable). Nothing here may throw
// into the doors: every failure falls back.
//
// When a MIDI keyboard connects, the line under the headline fades away and the keys
// tip towards the player. That is the whole message on screen; screen readers get a line.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useMidiConnect } from "../midi/useMidiConnect.ts";
import { HOME_COPY } from "../v2/home-copy.ts";
import { HeroStatic } from "./HeroStatic.tsx";
import {
  ARM_EVENTS,
  chooseHeroMode,
  isTapFresh,
  midiForCode,
  noteName,
  posterFor,
  rangeFor,
  shouldHandleKey,
  shownKey,
  shownKeys,
  type HeroMode,
} from "./keys.ts";
import type { HeroScene } from "./scene.ts";
import { MIDI_SOURCE } from "../audio/sustain.ts";
import { PlayIcon } from "../v2/icons.tsx";
import { useHeroSound } from "./useHeroSound.ts";

/** The dark-theme hand colours, used when a CSS colour can't be resolved. */
const FALLBACK = { left: "#3894a8", right: "#f5a166" };

/** Resolve any CSS colour (the tokens are oklch) to hex through a 1px canvas. */
function toHex(css: string, fallback: string): string {
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx || !css) return fallback;
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  } catch {
    return fallback;
  }
}

function initialMode(): HeroMode {
  const webgl = typeof window !== "undefined" && "WebGLRenderingContext" in window;
  const reducedMotion =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  return chooseHeroMode({ webgl, reducedMotion });
}

/** Matches the phone layout in v2-home.css, where the band is too short for the button over the keys. */
const PHONE_QUERY = "(max-width: 760px)";

function usePhone(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.matchMedia?.(PHONE_QUERY).matches === true);
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE_QUERY);
    if (!mq) return;
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export interface HeroResume {
  /** Where it goes: "Lesson 3: Au Clair de la Lune". */
  label: string;
  onResume: () => void;
}

/** `resume`: there is something to go back to, so a Resume button stands where the headline was. */
export function Hero({ resume }: { resume: HeroResume | null }) {
  const bandRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<HeroScene | null>(null);
  const [mode, setMode] = useState<HeroMode>(initialMode);
  const [armed, setArmed] = useState(false);
  const [shown, setShown] = useState(false);
  const [width, setWidth] = useState(() => (typeof window === "undefined" ? 1024 : window.innerWidth));
  /** Notes held now, at their own pitch. The ref feeds the scene, the state the stills. */
  const heldRef = useRef(new Set<number>());
  const [held, setHeld] = useState<ReadonlySet<number>>(() => new Set());
  const range = rangeFor(width);
  const lit = useMemo(() => shownKeys(held, range), [held, range]);
  const { press: strike, release: letGo, warm } = useHeroSound();
  const midiConnect = useMidiConnect();
  const midi = midiConnect.midi;
  const connected = midiConnect.view.line === "connected";
  const connectedRef = useRef(connected);
  connectedRef.current = connected;
  const phone = usePhone();
  /** A tap on the still while the scene loads; replayed on its first frame. */
  const pendingTap = useRef<{ x: number; y: number; pointerId: number; at: number; up: boolean } | null>(null);
  const firstFrameRef = useRef<() => void>(() => {});

  // Arm on the first sign of a visitor; the scene effect below then loads.
  useEffect(() => {
    if (armed || mode === "static") return;
    const arm = () => setArmed(true);
    const opts = { passive: true, capture: true } as const;
    ARM_EVENTS.forEach((t) => window.addEventListener(t, arm, opts));
    return () => ARM_EVENTS.forEach((t) => window.removeEventListener(t, arm, opts));
  }, [armed, mode]);

  useLayoutEffect(() => {
    const band = bandRef.current;
    if (!band) return;
    setWidth(band.clientWidth);
    const ro = new ResizeObserver(() => setWidth(band.clientWidth));
    ro.observe(band);
    return () => ro.disconnect();
  }, []);

  // Load and start the scene once armed; rebuild it when the visible range
  // changes (phone <-> wide).
  useEffect(() => {
    if (mode === "static" || !armed) return;
    const canvas = canvasRef.current;
    const band = bandRef.current;
    if (!canvas || !band) return;
    let cancelled = false;
    let scene: HeroScene | null = null;
    let welcomeTimer = 0;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 120));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(() => {
      import("./scene.ts")
        .then(({ createHeroScene }) => {
          if (cancelled) return;
          const style = getComputedStyle(band);
          scene = createHeroScene(canvas, {
            range,
            still: mode === "3d-still",
            left: toHex(style.getPropertyValue("--hand-left").trim(), FALLBACK.left),
            right: toHex(style.getPropertyValue("--hand-right").trim(), FALLBACK.right),
            onLost: () => {
              if (!cancelled) setMode("static");
            },
            onFirstFrame: () => {
              if (cancelled) return;
              setShown(true);
              // Connected before the scene was up: welcome once the still has faded.
              if (connectedRef.current) welcomeTimer = window.setTimeout(() => scene?.setWelcome(connectedRef.current), 500);
              firstFrameRef.current();
            },
          });
          sceneRef.current = scene;
        })
        .catch(() => {
          if (!cancelled) setMode("static");
        });
    });
    return () => {
      cancelled = true;
      cancelIdle(handle as number);
      window.clearTimeout(welcomeTimer);
      scene?.dispose();
      sceneRef.current = null;
      setShown(false);
    };
  }, [mode, range, armed]); // rangeFor returns one of two constant objects

  // Tip the keys on connect, lay them back on unplug. Connecting also loads the scene.
  useEffect(() => {
    if (connected) setArmed(true);
    if (shown) sceneRef.current?.setWelcome(connected);
    // `shown` is read, not watched: a connection that beat the scene waits for its first frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);

  // The scene keeps its own lit keys; React state is only for the stills.
  const isStatic = mode === "static";
  const press = useCallback(
    (m: number, source = "tap") => {
      strike(noteName(m), source);
      heldRef.current.add(m);
      sceneRef.current?.setLit(shownKey(m, range), true);
      if (isStatic) setHeld(new Set(heldRef.current));
    },
    [strike, isStatic, range],
  );
  const release = useCallback(
    (m: number, source = "tap") => {
      letGo(noteName(m), source);
      heldRef.current.delete(m);
      // Another octave of the same note may still be holding this key down.
      const key = shownKey(m, range);
      if (!shownKeys(heldRef.current, range).has(key)) sceneRef.current?.setLit(key, false);
      if (isStatic) setHeld(new Set(heldRef.current));
    },
    [letGo, isStatic, range],
  );

  // Computer keys. A held code remembers its note, so a release lands even if
  // the range changed in between; leaving the window releases everything.
  useEffect(() => {
    const held = new Map<string, number>();
    const down = (e: KeyboardEvent) => {
      if (!shouldHandleKey({ ...e, code: e.code, targetIsField: isField(e.target) })) return;
      const m = midiForCode(e.code, range);
      if (m === null || held.has(e.code)) return;
      held.set(e.code, m);
      press(m);
    };
    const up = (e: KeyboardEvent) => {
      const m = held.get(e.code);
      if (m === undefined) return;
      held.delete(e.code);
      release(m);
    };
    const blur = () => {
      held.forEach((m) => release(m));
      held.clear();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      blur();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [range, press, release]);

  // MIDI: connect on load only where the player already allowed it; Home never
  // raises the browser's permission prompt on its own. First-timers press the
  // Connect keyboard button, which is the user gesture the prompt needs. The
  // flow itself lives in useMidiConnect, shared with the Free play screen.
  const { onNote } = midi;
  const midiView = midiConnect.view;
  const onConnectKeyboard = () => {
    setArmed(true);
    warm();
    midiConnect.connectClick();
  };
  // A MIDI note also wakes the scene: a returning player may play without touching the page.
  useEffect(
    () =>
      onNote((ev) => {
        if (ev.type === "on") {
          setArmed(true);
          press(ev.midi, MIDI_SOURCE);
        } else release(ev.midi, MIDI_SOURCE);
      }),
    [onNote, press, release],
  );

  // Pointer on the canvas: press the key under it; a held mouse or pen glides
  // across keys. Touch keeps vertical scrolling (touch-action: pan-y).
  const pointerKey = useRef(new Map<number, number>());

  // The scene's first frame: play a tap that landed on the still, if recent.
  // Held: it stays down until pointerup; already lifted: a short tap.
  firstFrameRef.current = () => {
    const tap = pendingTap.current;
    pendingTap.current = null;
    if (!tap || !isTapFresh(tap.at, performance.now())) return;
    const m = sceneRef.current?.pick(tap.x, tap.y) ?? null;
    if (m === null) return;
    press(m);
    if (tap.up) window.setTimeout(() => release(m), 180);
    else pointerKey.current.set(tap.pointerId, m);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    if (!sceneRef.current) {
      warm();
      pendingTap.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId, at: performance.now(), up: false };
      return;
    }
    const m = sceneRef.current.pick(e.clientX, e.clientY);
    if (m === null) return;
    if (e.pointerType !== "touch") e.currentTarget.setPointerCapture(e.pointerId);
    pointerKey.current.set(e.pointerId, m);
    press(m);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const m = sceneRef.current?.pick(e.clientX, e.clientY) ?? null;
    e.currentTarget.style.cursor = m === null ? "" : "pointer";
    const was = pointerKey.current.get(e.pointerId);
    if (was === undefined || e.pointerType === "touch" || m === null || m === was) return;
    release(was);
    pointerKey.current.set(e.pointerId, m);
    press(m);
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pendingTap.current?.pointerId === e.pointerId) pendingTap.current.up = true;
    const was = pointerKey.current.get(e.pointerId);
    if (was === undefined) return;
    pointerKey.current.delete(e.pointerId);
    release(was);
  };

  const midiControls =
    midiView.showButton || midiView.note ? (
      <>
        {midiView.showButton && (
          <button type="button" className="v2-hero-midi" onClick={onConnectKeyboard} disabled={midiView.busy}>
            {midiView.busy ? HOME_COPY.hero.connecting : HOME_COPY.hero.connect}
          </button>
        )}
        {midiView.note && (
          <p className="v2-hero-note" role="status">
            {midiView.note === "blocked" ? HOME_COPY.hero.blocked : HOME_COPY.hero.noKeyboard}
          </p>
        )}
      </>
    ) : null;

  const band = (
    <section className="v2-hero" aria-labelledby="v2-hero-h" ref={bandRef}>
      {mode === "static" ? (
        <HeroStatic range={range} lit={lit} welcome={connected} onPress={press} onRelease={release} />
      ) : (
        <img
          className="v2-hero-poster"
          src={import.meta.env.BASE_URL + posterFor(range)}
          alt=""
          aria-hidden="true"
          // React 18 only passes the lowercase attribute through without a warning.
          {...{ fetchpriority: "high" }}
          draggable={false}
        />
      )}
      {mode !== "static" && (
        <canvas
          ref={canvasRef}
          className={shown ? "v2-hero-canvas is-shown" : "v2-hero-canvas"}
          aria-hidden="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onLostPointerCapture={onPointerEnd}
        />
      )}
      <div className="v2-hero-copy">
        <h1 className={resume ? "v2-sr-only" : "v2-hero-h"} id="v2-hero-h">
          {HOME_COPY.hero.title}
        </h1>
        {resume ? (
          <button type="button" className="v2-hero-resume" onClick={resume.onResume}>
            <span className="v2-hero-resume-play" aria-hidden="true">
              <PlayIcon size={24} />
            </span>
            <span className="v2-hero-resume-text">
              <span className="v2-hero-resume-word">{HOME_COPY.hero.resume}</span>
              <span className="v2-hero-resume-to">{resume.label}</span>
            </span>
          </button>
        ) : (
          <p className={connected ? "v2-hero-line is-gone" : "v2-hero-line"} aria-hidden={connected}>
            {HOME_COPY.hero.line}
          </p>
        )}
        <p className="v2-sr-only" role="status">
          {connected ? HOME_COPY.hero.connected : ""}
        </p>
        {!phone && midiControls}
      </div>
    </section>
  );
  if (!phone || !midiControls) return band;
  return (
    <>
      {band}
      <div className="v2-hero-midi-row">{midiControls}</div>
    </>
  );
}
