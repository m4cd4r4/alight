// Kit K: one keyboard picture, drawn flat in SVG from the hero's geometry.
// Plain keys at rest; colour on a key means "this key, this hand". When it is
// playable every key is a labelled button that sounds on the app's piano, any
// number at once. Styles are in src/styles/v2-theory.css (.th-key*).

import { useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Hand, HeroRange } from "../../hero/keys.ts";
import {
  BLACK_H,
  BLACK_W,
  CARD_PAD,
  KEY_FACE,
  KEY_H,
  isNarrowColumn,
  kitKeys,
  legibleSize,
  letterOf,
  spokenKey,
  widthOf,
  type KeyState,
  type KitKey,
} from "./keys-model.ts";
import { useTheoryInput } from "./TheoryInput.tsx";
import { ForceNarrow } from "./useNarrow.ts";

/** What an overlay needs to draw in a picture's top and bottom bands. */
export interface KeysGeometry {
  range: HeroRange;
  /** Height of the band above the keys; the keys start at y = top. */
  top: number;
  bottom: number;
  /** Width of the keys; the picture is `padX` wider on each side. */
  width: number;
  padX: number;
  /** The x range the picture covers, for keeping labels inside it. */
  bounds: readonly [number, number];
  /** The column is under 640px wide (a staff then draws at a 12px line gap). */
  narrow: boolean;
  keys: readonly KitKey[];
  keyOf: (midi: number) => KitKey | undefined;
  /** Rendered width over picture width, 1 or less: how much the picture is shrunk to fit its column. */
  scale: number;
}

export interface KeysProps {
  /** The picture's text alternative. */
  label: string;
  range: HeroRange;
  /** Used under 640px of column width. */
  narrowRange?: HeroRange;
  /** Set when a parent measures the column for several pictures at once. */
  narrow?: boolean;
  states?: Readonly<Record<number, KeyState>>;
  /** The hand that plays a key, where its pitch would say the other one. */
  hands?: Readonly<Record<number, Hand>>;
  /** Text on a key, by midi number. */
  names?: Readonly<Record<number, string>>;
  nameColor?: string;
  /** Black keys that carry two names, sharp then flat. */
  pairs?: Readonly<Record<number, readonly [string, string]>>;
  /** A pressed key shows its note name. */
  namesOnPress?: boolean;
  /** Finger chips, by midi number. */
  chips?: Readonly<Record<number, number>>;
  /** Keys drawn with an amber outline. */
  outline?: readonly number[];
  /** Band heights; a function when they depend on the narrow layout. */
  top?: number | ((narrow: boolean) => number);
  bottom?: number | ((narrow: boolean) => number);
  /** Extra picture width on each side of the keys (a staff wider than its keys). */
  padX?: number;
  overlay?: (g: KeysGeometry) => ReactNode;
  playable?: boolean;
  /** Keys held from outside (a pad, a tune), shown as pressed. */
  pressed?: ReadonlySet<number>;
  onPress?: (midi: number) => void;
  onRelease?: (midi: number) => void;
  /**
   * Keep the text on the keys readable when the picture is shrunk to fit a phone:
   * note names and finger chips are counter-scaled to at least 12px (chips 9px in
   * radius) on screen, as far as they fit their keys. The picture's own bands use
   * `geometry.scale` to do the same.
   */
  legible?: boolean;
}

/** The narrow column a server render (which cannot measure) assumes, px. */
const FORCED_NARROW_BOX = 326;

const WHITE_NAME_Y = 136;
const BLACK_NAME_Y = 80;

export function Keys({
  label,
  range,
  narrowRange,
  narrow: narrowProp,
  states,
  hands,
  names,
  nameColor,
  pairs,
  namesOnPress,
  chips,
  outline,
  top: topProp = 0,
  bottom: bottomProp = 0,
  padX = 0,
  overlay,
  playable,
  pressed,
  onPress,
  onRelease,
  legible,
}: KeysProps) {
  const id = useId();
  const input = useTheoryInput();
  const wrap = useRef<HTMLDivElement>(null);
  const [measured, setNarrow] = useState(false);
  const [boxW, setBoxW] = useState(0);
  const forced = useContext(ForceNarrow);
  const narrow = narrowProp ?? forced ?? measured;
  const [held, setHeld] = useState<Readonly<Record<string, number>>>({});
  const heldRef = useRef<Record<string, number>>({});

  // The picture card is 16 wider than the picture on each side.
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      setNarrow(isNarrowColumn(el.clientWidth + 2 * CARD_PAD));
      setBoxW(el.clientWidth);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const active = narrow && narrowRange ? narrowRange : range;
  const keys = useMemo(() => kitKeys(active), [active]);
  const width = widthOf(active);
  const top = typeof topProp === "function" ? topProp(narrow) : topProp;
  const bottom = typeof bottomProp === "function" ? bottomProp(narrow) : bottomProp;
  const vbW = width + 2 * padX;
  const scale = boxW > 0 ? Math.min(1, boxW / vbW) : narrow ? Math.min(1, FORCED_NARROW_BOX / vbW) : 1;

  // Latest props for the stable press and release below.
  const live = useRef({ onPress, onRelease, input, active });
  live.current = { onPress, onRelease, input, active };

  const press = useCallback((midi: number, source: string) => {
    heldRef.current = { ...heldRef.current, [source]: midi };
    setHeld(heldRef.current);
    live.current.input?.press(midi, source);
    live.current.onPress?.(midi);
  }, []);
  const release = useCallback((source: string) => {
    const midi = heldRef.current[source];
    if (midi === undefined) return;
    const next = { ...heldRef.current };
    delete next[source];
    heldRef.current = next;
    setHeld(next);
    live.current.input?.release(midi, source);
    live.current.onRelease?.(midi);
  }, []);

  useEffect(() => {
    if (!playable || !input) return;
    return input.register({
      id,
      range: () => live.current.active,
      element: () => wrap.current,
      press,
      release,
    });
  }, [playable, input, id, press, release]);

  const down = new Set<number>(Object.values(held));
  pressed?.forEach((m) => down.add(m));
  const geometry: KeysGeometry = {
    range: active,
    top,
    bottom,
    width,
    padX,
    bounds: [-padX, width + padX],
    narrow,
    keys,
    keyOf: (midi) => keys.find((k) => k.midi === midi),
    scale,
  };

  const draw = (k: KitKey) => {
    const state = states?.[k.midi] ?? "rest";
    const isDown = down.has(k.midi);
    const w = k.black ? BLACK_W : KEY_FACE;
    const h = k.black ? BLACK_H : KEY_H;
    const text = names?.[k.midi] ?? (namesOnPress && isDown ? letterOf(k.midi) : undefined);
    const pair = pairs?.[k.midi];
    const chip = chips?.[k.midi];
    // Counter-scaled where the picture asks (`legible`): names at least 12px on screen,
    // chips at least 9px in radius with 12px numbers, as far as they fit the key.
    const nameSize = legible ? legibleSize(k.black ? 9.5 : 15, 12, scale) : k.black ? 9.5 : 15;
    const chipR = legible ? legibleSize(k.black ? 9 : 12, 9, scale, k.black ? 11 : 18) : k.black ? 9 : 12;
    const chipFont = legible ? legibleSize(k.black ? 11 : 14, 12, scale, 1.5 * chipR) : k.black ? 11 : 14;
    // A bigger chip grows upwards, so it never reaches the note name at the foot of the key.
    const chipY = (k.black ? 56 : 104) - (chipR - (k.black ? 9 : 12));
    const buttonProps = playable
      ? {
          role: "button",
          tabIndex: 0,
          "aria-label": `Play ${spokenKey(k.midi)}`,
          onPointerDown: (e: React.PointerEvent) => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            input?.touch(id);
            press(k.midi, `p:${e.pointerId}`);
          },
          onPointerUp: (e: React.PointerEvent) => release(`p:${e.pointerId}`),
          onPointerLeave: (e: React.PointerEvent) => release(`p:${e.pointerId}`),
          onPointerCancel: (e: React.PointerEvent) => release(`p:${e.pointerId}`),
          onFocus: () => input?.touch(id),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            if (!e.repeat) press(k.midi, `k:${k.midi}`);
          },
          onKeyUp: (e: React.KeyboardEvent) => {
            if (e.key === "Enter" || e.key === " ") release(`k:${k.midi}`);
          },
          onBlur: () => release(`k:${k.midi}`),
        }
      : {};
    return (
      <g
        key={k.midi}
        className="th-key"
        data-hand={hands?.[k.midi] ?? k.hand}
        data-black={k.black || undefined}
        data-state={state}
        data-down={isDown || undefined}
        data-outline={outline?.includes(k.midi) || undefined}
        {...buttonProps}
      >
        <rect className="th-key-face" x={k.cx - w / 2} y={0} width={w} height={h} rx={k.black ? 4 : 6} />
        {state === "soft" ? (
          <rect className="th-key-soft" x={k.cx - w / 2} y={0} width={w} height={h} rx={k.black ? 4 : 6} />
        ) : null}
        {text ? (
          <text
            className="th-key-name"
            x={k.cx}
            y={k.black ? BLACK_NAME_Y : WHITE_NAME_Y}
            textAnchor="middle"
            fontSize={nameSize}
            style={nameColor && state !== "mark" && !isDown ? { fill: nameColor } : undefined}
          >
            {text}
          </text>
        ) : null}
        {pair ? (
          <>
            <text className="th-key-name" x={k.cx} y={58} textAnchor="middle" fontSize={9.5}>
              {pair[0]}
            </text>
            <text className="th-key-name" x={k.cx} y={76} textAnchor="middle" fontSize={9.5}>
              {pair[1]}
            </text>
          </>
        ) : null}
        {chip !== undefined ? (
          <>
            <circle className="th-key-chip" cx={k.cx} cy={chipY} r={chipR} />
            <text className="th-key-chip-n" x={k.cx} y={chipY + chipFont * 0.36} textAnchor="middle" fontSize={chipFont}>
              {chip}
            </text>
          </>
        ) : null}
      </g>
    );
  };

  return (
    <div className="th-keys" ref={wrap}>
      <svg
        className="th-keys-svg"
        viewBox={`${-padX} 0 ${width + 2 * padX} ${top + KEY_H + bottom}`}
        style={{ maxWidth: width + 2 * padX }}
        role={playable ? "group" : "img"}
        aria-label={label}
        focusable="false"
      >
        <g transform={`translate(0 ${top})`}>
          {keys.filter((k) => !k.black).map(draw)}
          {keys.filter((k) => k.black).map(draw)}
          {/* y = 0 is the top of the keys: the top band is negative, the bottom band runs past 150. */}
          {overlay ? <g className="th-overlay">{overlay(geometry)}</g> : null}
        </g>
      </svg>
    </div>
  );
}
