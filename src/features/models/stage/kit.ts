/** 🧩 STAGESPLIT: the renderer pool (🐢 STUTTER's kits), moved out of `viewer.ts` unchanged. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { gradientSky, REVIEW_BLOOM, TrueLight } from "../float/light";
import { Sun } from "../engine/sun";
import { SOLID } from "./common";

/**
 * 🐢 STUTTER (J, 28 Nov 2026: "check the builder for stutters … if i go model to model"): what a stage needs from the GPU
 * (the WebGL renderer and its context, the sky the model is lit by, a floating model's glow passes, and the shaders all of
 * them compiled) cost most of a second to make again on every step to the next model. A stage that closes hands them to
 * the next one instead: one spare kit of each kind is kept, and any more let go of the GPU at once.
 */
export type Kit = { renderer: THREE.WebGLRenderer; env: THREE.Texture; light: TrueLight | null; floating: boolean; sun: Sun };
export const spare: Kit[] = [];
export function makeKit(floating: boolean): Kit {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: floating, premultipliedAlpha: true });
  /* ⚙ ENGINE: the sun's shadows, drawn again only when something that casts moved (engine/sun.ts). */
  /* 🔮 FABLEVIEW: on the live site a program's log is not read back after every link (three.js does by default, and each
     read waits for that program: 0.9 s of a sandbox's opening). A local dev build still reads them, so a broken shader shows. */
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const env = environmentFor(renderer, floating);
  return { renderer, env, light: floating ? new TrueLight(renderer) : null, floating, sun: new Sun() };
}
/** These textures are generated on the GPU, so a restored context needs a fresh one. */
export function environmentFor(renderer: THREE.WebGLRenderer, floating: boolean) {
  if (floating) return gradientSky(renderer);
  const pm = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  try { return pm.fromScene(room, 0.04).texture; }
  finally { room.dispose(); pm.dispose(); }
}
export function takeKit(floating: boolean): Kit {
  const at = spare.findIndex((k) => k.floating === floating);
  if (at < 0) return makeKit(floating);
  const kit = spare.splice(at, 1)[0]!;
  if (kit.light) Object.assign(kit.light.bloom, REVIEW_BLOOM);
  return kit;
}
export function giveKit(kit: Kit) {
  const r = kit.renderer;
  r.setRenderTarget(null);
  r.setAnimationLoop(null);
  r.renderLists.dispose();
  r.clear();
  r.domElement.remove();
  if (!r.getContext().isContextLost() && !spare.some((k) => k.floating === kit.floating)) { spare.push(kit); return; }
  kit.light?.dispose();
  kit.sun.dispose();
  kit.env.dispose();
  r.dispose();
  r.forceContextLoss();
}
/** Everything a scene holds on the GPU (geometries, materials and their pictures), let go of. */
export function freeScene(obj: THREE.Object3D, keep?: THREE.Texture) {
  const mats = new Set<THREE.Material>();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material;
    if (mat) for (const x of Array.isArray(mat) ? mat : [mat]) mats.add(x);
    (o as THREE.SkinnedMesh).skeleton?.dispose();
  });
  for (const mat of mats) {
    if (mat === SOLID) continue;
    for (const v of Object.values(mat)) if (v instanceof THREE.Texture && v !== keep && v !== (mat as THREE.MeshStandardMaterial).envMap) v.dispose(); /* 💎 LIGHTLAB: what metal mirrors is shared */
    mat.dispose();
  }
}
