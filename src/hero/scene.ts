// The Home hero's real-time scene: a row of frosted glass piano keys on a dark
// reflective floor, teal light from the left and amber from the right, faint
// light beams behind. Plain three.js, loaded as its own chunk after the doors
// paint (Hero.tsx imports it lazily). A lit key glows in its hand colour and
// dips. When a MIDI keyboard connects, the keys tip towards the player and one
// soft wave of light crosses them. The scene renders only while something moves, the tab is visible and
// the band is on screen, and dispose() releases the WebGL context.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { BLACK, BLACK_Y, BLACK_Z, easeWelcome, framing, WELCOME_MS, WHITE } from "./framing.ts";
import { glowAfterRelease, heroKeys, whiteCount, type HeroRange } from "./keys.ts";
import { beamTexture, disposeTree, floorAlphaTexture, radialTexture, studioEnvironment } from "./scene-parts.ts";

export interface HeroSceneOptions {
  range: HeroRange;
  /** Reduced motion: no idle shimmer; presses still light keys. */
  still: boolean;
  /** Hand colours as CSS hex (the dark-theme --hand-left / --hand-right). */
  left: string;
  right: string;
  /** Called once, after the first frame is on screen. */
  onFirstFrame?: () => void;
  /** The browser took the WebGL context away: the canvas is dead. */
  onLost?: () => void;
}

export interface HeroScene {
  /** Light (or release) a key by MIDI number; unknown notes are ignored. */
  setLit(midi: number, on: boolean): void;
  /** Tip the keys towards the player (a MIDI keyboard is connected), or lay them back. */
  setWelcome(on: boolean): void;
  /** The MIDI number of the key under a viewport point, or null. */
  pick(clientX: number, clientY: number): number | null;
  dispose(): void;
}

const FLOOR_Y = -WHITE.h / 2;
const PRESS_DIP = 0.07;
/** Brightness of the wave of light that crosses the keys as they tip up. */
const WAVE = 0.55;
/** The empty space and the floor share one colour, so no horizon shows. */
const BACKDROP = 0x060708;

interface KeyState {
  midi: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshPhysicalMaterial;
  restY: number;
  /** Body colour at rest. */
  body: THREE.Color;
  /** Idle tint, part way from teal to amber by position. */
  tint: THREE.Color;
  /** Glow colour when lit: the key's hand colour. */
  hand: THREE.Color;
  handSide: "left" | "right";
  black: boolean;
  held: boolean;
  releasedAt: number;
  glow: number;
}

declare global {
  interface Window {
    /** Dev-only counters: WebGL renderers created and disposed by the hero. */
    __alightHeroGL?: { created: number; disposed: number };
  }
}

function countGL(field: "created" | "disposed"): void {
  if (!import.meta.env.DEV) return;
  const c = (window.__alightHeroGL ??= { created: 0, disposed: 0 });
  c[field]++;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createHeroScene(canvas: HTMLCanvasElement, opts: HeroSceneOptions): HeroScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  countGL("created");
  try {
    return buildScene(renderer, canvas, opts);
  } catch (err) {
    // A scene that fails after the context exists must still give it back.
    renderer.dispose();
    renderer.forceContextLoss();
    countGL("disposed");
    throw err;
  }
}

function buildScene(renderer: THREE.WebGLRenderer, canvas: HTMLCanvasElement, opts: HeroSceneOptions): HeroScene {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(BACKDROP, 1);

  const left = new THREE.Color(opts.left);
  const right = new THREE.Color(opts.right);
  const scene = new THREE.Scene();
  const envTarget = studioEnvironment(renderer, left, right);
  scene.environment = envTarget.texture;

  const camera = new THREE.PerspectiveCamera(22, 2, 0.1, 100);
  const span = whiteCount(opts.range);
  const keysGroup = new THREE.Group();
  scene.add(keysGroup);

  // --- keys -------------------------------------------------------------
  const whiteGeo = new RoundedBoxGeometry(WHITE.w, WHITE.h, WHITE.d, 4, 0.09);
  const blackGeo = new RoundedBoxGeometry(BLACK.w, BLACK.h, BLACK.d, 4, 0.08);
  const keys: KeyState[] = heroKeys(opts.range).map((k) => {
    const t = smooth(0.18, 0.82, k.x / span);
    const tint = left.clone().lerp(right, t);
    const hand = k.hand === "left" ? left : right;
    const mat = new THREE.MeshPhysicalMaterial({
      color: k.black ? 0x1d2024 : 0xa9b1b6,
      roughness: k.black ? 0.28 : 0.5,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: k.black ? 0.15 : 0.32,
      sheen: k.black ? 0 : 1,
      sheenRoughness: 0.6,
      sheenColor: tint,
      emissive: tint.clone(),
      emissiveIntensity: 0,
      envMapIntensity: k.black ? 1.2 : 0.9,
      transparent: true,
      opacity: k.black ? 0.95 : 0.8,
    });
    const mesh = new THREE.Mesh(k.black ? blackGeo : whiteGeo, mat);
    const x = k.x - span / 2;
    const restY = k.black ? BLACK_Y : 0;
    mesh.position.set(x, restY, k.black ? BLACK_Z : 0);
    mesh.renderOrder = k.black ? 3 : 2;
    mesh.userData.midi = k.midi;
    keysGroup.add(mesh);
    return {
      midi: k.midi,
      mesh,
      mat,
      restY,
      body: mat.color.clone(),
      tint,
      hand,
      handSide: k.hand,
      black: k.black,
      held: false,
      releasedAt: -Infinity,
      glow: 0,
    };
  });
  const byMidi = new Map(keys.map((k) => [k.midi, k]));

  // Reflection: the same keys mirrored under the floor, sharing materials so a
  // lit key lights its reflection too. A dark, partly clear floor sits on top.
  const mirror = new THREE.Group();
  for (const k of keys) {
    const m = new THREE.Mesh(k.mesh.geometry, k.mat);
    m.renderOrder = 0;
    mirror.add(m);
  }
  mirror.scale.y = -1;
  mirror.position.y = 2 * FLOOR_Y;
  scene.add(mirror);

  const floorAlpha = floorAlphaTexture();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(span + 120, 240),
    new THREE.MeshBasicMaterial({ color: BACKDROP, transparent: true, alphaMap: floorAlpha, depthWrite: false, toneMapped: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, FLOOR_Y - 0.002, 0);
  floor.renderOrder = 1;
  scene.add(floor);

  // Glow pools on the floor in front of each hand's lit keys.
  const poolTex = radialTexture();
  const pool = (color: THREE.Color) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 2.4),
      new THREE.MeshBasicMaterial({
        color,
        map: poolTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, FLOOR_Y + 0.003, WHITE.d / 2 + 0.9);
    mesh.renderOrder = 1.5;
    scene.add(mesh);
    return mesh;
  };
  const pools = { left: pool(left), right: pool(right) };

  // Light beams behind the keys, teal fanning on the left, amber on the right.
  const beamTex = beamTexture();
  const beams: { mesh: THREE.Mesh; base: number; phase: number }[] = [];
  const beamCount = span > 10 ? 7 : 4;
  for (let i = 0; i < beamCount; i++) {
    const f = i / (beamCount - 1);
    const color = left.clone().lerp(right, smooth(0.3, 0.7, f));
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 7),
      new THREE.MeshBasicMaterial({
        color,
        map: beamTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const x = (f - 0.5) * span * 0.9;
    mesh.position.set(x, 3.0, -WHITE.d / 2 - 1.6);
    mesh.rotation.z = -(f - 0.5) * 0.7;
    // After the floor (which writes no depth) so it never cuts the beams off.
    mesh.renderOrder = 1.2;
    scene.add(mesh);
    beams.push({ mesh, base: 0.1 + 0.05 * Math.sin(i * 2.3), phase: i * 1.7 });
  }

  // --- lights -----------------------------------------------------------
  scene.add(new THREE.HemisphereLight(0x9aa6b0, 0x000000, 0.12));
  const keyLight = (color: THREE.Color, x: number) => {
    const s = new THREE.SpotLight(color, 140, 30, 0.6, 0.9, 1.6);
    s.position.set(x, 6, -3);
    s.target.position.set(x * 0.6, 0, 0.8);
    scene.add(s, s.target);
  };
  keyLight(left, -span * 0.32);
  keyLight(right, span * 0.32);
  const front = new THREE.DirectionalLight(0xffffff, 0.22);
  front.position.set(0, 3, 10);
  scene.add(front);
  // One glow light per hand, moved to the lit keys; intensity follows the glow.
  const glowLights = {
    left: new THREE.PointLight(left, 0, 7, 1.5),
    right: new THREE.PointLight(right, 0, 7, 1.5),
  };
  scene.add(glowLights.left, glowLights.right);

  // --- framing ----------------------------------------------------------
  let width = 0;
  let height = 0;
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (w === width && h === height) return false;
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    aim();
    return true;
  };

  // The welcome: 0 is the low resting view, 1 the keys tipped to the player.
  const tip = { from: 0, to: 0, at: -Infinity, now: 0 };
  const aim = () => {
    const f = framing(width / height, span, tip.now);
    camera.aspect = width / height;
    camera.fov = f.fov;
    camera.position.set(0, f.y, f.z);
    camera.lookAt(0, f.lookY, 0);
    camera.updateProjectionMatrix();
  };

  // --- frame loop ---------------------------------------------------------
  let raf = 0;
  let running = false;
  let visible = !document.hidden;
  let onScreen = true;
  let firstFrame = false;
  let disposed = false;
  const start = performance.now();

  const step = (now: number): boolean => {
    let moving = !opts.still;
    const t = (now - start) / 1000;
    const p = Math.max(0, (now - tip.at) / WELCOME_MS);
    if (tip.now !== tip.to) {
      tip.now = p >= 1 ? tip.to : tip.from + (tip.to - tip.from) * easeWelcome(p);
      aim();
      moving = true;
    }
    // One wave, from the low keys to the high ones, on the way up only.
    const waving = tip.to === 1 && !opts.still && p < 1.25;
    if (waving) moving = true;
    const waveX = (p * 1.1 - 0.12) * span * 1.15 - span / 2;
    const sum = { left: { glow: 0, x: 0 }, right: { glow: 0, x: 0 } };
    for (const k of keys) {
      // Fast attack while held; after release the fade curve takes over.
      k.glow = k.held ? k.glow + (1 - k.glow) * 0.5 : Math.min(k.glow, glowAfterRelease(now - k.releasedAt));
      if (k.glow > 0.001 || k.held) moving = true;
      if (k.held && k.glow < 0.999) moving = true;
      const shimmer = opts.still ? 0 : 0.05 * Math.max(0, Math.sin(t * 0.7 - k.mesh.position.x * 0.32));
      const base = (k.black ? 0.05 : 0.32) + shimmer;
      k.mat.emissive.copy(k.tint).lerp(k.hand, k.glow);
      k.mat.color.copy(k.body).lerp(k.hand, k.glow);
      const d = k.mesh.position.x - waveX;
      const wave = waving ? WAVE * Math.exp(-(d * d) / 3.2) : 0;
      k.mat.emissiveIntensity = base + wave + k.glow * (k.black ? 1.6 : 1.1);
      k.mesh.position.y = k.restY - PRESS_DIP * Math.min(1, k.glow * 1.4) * (k.held ? 1 : 0.6);
      const s = sum[k.handSide];
      s.glow += k.glow;
      s.x += k.glow * k.mesh.position.x;
    }
    mirror.children.forEach((m, i) => m.position.copy(keys[i].mesh.position));
    for (const side of ["left", "right"] as const) {
      const s = sum[side];
      const g = Math.min(1, s.glow);
      const x = s.glow > 0 ? s.x / s.glow : 0;
      glowLights[side].intensity = g * 24;
      glowLights[side].position.set(x, 0.9, WHITE.d / 2 + 0.6);
      pools[side].position.x = x;
      (pools[side].material as THREE.MeshBasicMaterial).opacity = g * 0.8;
    }
    for (const b of beams) {
      const flicker = opts.still ? 0 : 0.04 * Math.sin(t * 0.45 + b.phase);
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, b.base + flicker);
    }
    renderer.render(scene, camera);
    if (!firstFrame) {
      firstFrame = true;
      opts.onFirstFrame?.();
    }
    return moving;
  };

  const loop = (now: number) => {
    raf = 0;
    if (disposed) return;
    resize();
    const moving = step(now);
    if (moving && visible && onScreen) raf = requestAnimationFrame(loop);
    else running = false;
  };
  const kick = () => {
    if (disposed || running || !visible || !onScreen) return;
    running = true;
    raf = requestAnimationFrame(loop);
  };

  const onVisibility = () => {
    visible = !document.hidden;
    if (visible) kick();
  };
  document.addEventListener("visibilitychange", onVisibility);
  const io = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    if (onScreen) kick();
  });
  io.observe(canvas);
  const onLost = () => {
    if (!disposed) opts.onLost?.();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  const ro = new ResizeObserver(() => {
    if (resize()) {
      if (running) return;
      // Re-render a still frame at the new size.
      running = true;
      raf = requestAnimationFrame(loop);
    }
  });
  ro.observe(canvas);
  resize();
  kick();

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  return {
    setLit(midi, on) {
      const k = byMidi.get(midi);
      if (!k) return;
      if (on) {
        k.held = true;
        // Lit at once, so a tap shorter than a frame still shows.
        k.glow = Math.max(k.glow, 0.85);
      } else if (k.held) {
        k.held = false;
        k.releasedAt = performance.now();
      }
      kick();
    },
    setWelcome(on) {
      const to = on ? 1 : 0;
      if (disposed || to === tip.to) return;
      tip.from = tip.now;
      tip.to = to;
      // Reduced motion: be there on the next frame.
      tip.at = opts.still ? -Infinity : performance.now();
      kick();
    },
    pick(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(keysGroup.children, false)[0];
      return hit ? (hit.object.userData.midi as number) : null;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      io.disconnect();
      ro.disconnect();
      disposeTree(scene);
      envTarget.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      countGL("disposed");
    },
  };
}
