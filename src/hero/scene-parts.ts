// Building blocks for the hero scene that hold no state: canvas-drawn gradient
// textures and the coloured studio environment the glass reflects. Kept apart
// from scene.ts so that file stays about the keys and the frame loop.

import * as THREE from "three";

/** A canvas texture drawn once; the caller owns dispose(). */
function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft round spot: white centre to clear edge (glow pools on the floor). */
export function radialTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.45)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
}

/**
 * A light beam: bright at the foot, gone by the top, soft at both sides.
 * Drawn on a plane whose bottom edge sits behind the keys.
 */
export function beamTexture(): THREE.CanvasTexture {
  return canvasTexture(64, 256, (ctx) => {
    const v = ctx.createLinearGradient(0, 256, 0, 0);
    v.addColorStop(0, "rgba(255,255,255,0.9)");
    v.addColorStop(0.35, "rgba(255,255,255,0.35)");
    v.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 64, 256);
    ctx.globalCompositeOperation = "destination-in";
    const h = ctx.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, "rgba(0,0,0,0)");
    h.addColorStop(0.5, "rgba(0,0,0,1)");
    h.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = h;
    ctx.fillRect(0, 0, 64, 256);
  });
}

/**
 * Floor alpha: the floor is a dark sheet over a mirrored copy of the keys.
 * Near the keys it lets some of the reflection through; towards the viewer it
 * closes up, so the reflection fades out downwards as in the reference.
 * (Read as an alphaMap: the green channel is the opacity.)
 */
export function floorAlphaTexture(): THREE.CanvasTexture {
  const tex = canvasTexture(4, 256, (ctx) => {
    // Canvas y=0 maps to the far edge (uv.y = 1 at the top of the texture).
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "rgb(255,255,255)");
    g.addColorStop(0.47, "rgb(250,250,250)");
    g.addColorStop(0.5, "rgb(185,185,185)");
    g.addColorStop(0.53, "rgb(215,215,215)");
    g.addColorStop(0.6, "rgb(255,255,255)");
    g.addColorStop(1, "rgb(255,255,255)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
  });
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * The environment the glass reflects: a near-black room with a teal panel on
 * the left, an amber panel on the right and a dim strip overhead, so the key
 * bevels pick up the two hand colours. Rendered once to a PMREM target; the
 * caller disposes the target (its texture goes with it).
 */
export function studioEnvironment(
  renderer: THREE.WebGLRenderer,
  left: THREE.Color,
  right: THREE.Color,
): THREE.WebGLRenderTarget {
  const room = new THREE.Scene();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const add = (geo: THREE.BufferGeometry, color: THREE.Color, intensity: number, place: (m: THREE.Mesh) => void) => {
    const mat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(intensity), side: THREE.BackSide });
    const mesh = new THREE.Mesh(geo, mat);
    place(mesh);
    room.add(mesh);
    geos.push(geo);
    mats.push(mat);
  };
  add(new THREE.BoxGeometry(20, 20, 20), new THREE.Color(0x050608), 1, () => {});
  add(new THREE.PlaneGeometry(6, 8), left, 2.2, (m) => {
    m.position.set(-9.5, 2, -2);
    m.rotation.y = Math.PI / 2;
    (m.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
  });
  add(new THREE.PlaneGeometry(6, 8), right, 2.2, (m) => {
    m.position.set(9.5, 2, -2);
    m.rotation.y = -Math.PI / 2;
    (m.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
  });
  add(new THREE.PlaneGeometry(14, 2), new THREE.Color(0xffffff), 0.5, (m) => {
    m.position.set(0, 9.5, 0);
    m.rotation.x = Math.PI / 2;
    (m.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
  });
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.03);
  pmrem.dispose();
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  return target;
}

/** Dispose every geometry, material and texture under a root. */
export function disposeTree(root: THREE.Object3D): void {
  const seen = new Set<object>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !seen.has(mesh.geometry)) {
      seen.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
    for (const m of mats) {
      if (seen.has(m)) continue;
      seen.add(m);
      for (const value of Object.values(m)) {
        if (value instanceof THREE.Texture && !seen.has(value)) {
          seen.add(value);
          value.dispose();
        }
      }
      m.dispose();
    }
  });
}
