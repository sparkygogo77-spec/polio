/**
 * 🗺 MINIMAP (J, 3 Dec 00:21: "i want outlines on the silhouettes very mildly and transparently to indicate status over
 * the models here as well"): every creature of the sandbox gets a faint see-through glow round its edge in its status
 * colour (the behaviour pane's own: `MOODS` in `creatures/status.ts`, calm green, hunting gold, enraged red); a dead one
 * has none. Each mesh gets a shell on the same geometry (and bones) drawing only its rim, so nothing of the model's own
 * materials changes. Also what the corner minimap reads: where everyone stands, how big, and their status.
 */
import * as THREE from "three";
import { registerOutline } from "@/features/creatures/oneBody";
import { MOODS, type Status } from "@/features/creatures/status";
import type { Dot } from "@/features/creatures/minimap/power";
import { paintTop, type Rect } from "@/features/creatures/minimap/view";
import { colourOf, kindOf } from "@/features/creatures/place";
import { PlaceWorld } from "../placeWorld";
import { GenWorld } from "../genWorld";
import type { ModelStage } from "../viewer";

/** How strong the rim is at the very edge (J: "very mildly"); it fades to nothing toward the middle of the body. */
export const OUTLINE_STRENGTH = 0.42;

/** Its status colour, or null when it has none to show (dead). */
export function statusTint(s: Status): string | null {
  if (s.dead) return null;
  return MOODS.find((m) => m.mood === s.mood)?.tint ?? null;
}

const VERT = /* glsl */ `
#include <common>
#include <batching_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
varying vec3 vN;
varying vec3 vV;
void main() {
  #include <batching_vertex>
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  float nLen = length(transformedNormal);
  vN = nLen > 1e-6 ? transformedNormal / nLen : vec3(0.0);
  vV = -mvPosition.xyz;
}`;
const FRAG = /* glsl */ `
uniform vec3 tint;
uniform float strength;
varying vec3 vN;
varying vec3 vV;
void main() {
  /* no direction to go by (a flat-out normal, the eye on the surface): no rim there, rather than a broken dot */
  float nLen = length(vN);
  float vLen = length(vV);
  float edge = (nLen > 1e-6 && vLen > 1e-6) ? max(0.0, 1.0 - abs(dot(vN / nLen, vV / vLen))) : 0.0;
  gl_FragColor = vec4(tint, pow(edge, 2.6) * strength);
}`;

type Shelled = { mat: THREE.ShaderMaterial; shells: THREE.Mesh[]; tint: string | null };
const done = new WeakMap<THREE.Object3D, Shelled>();

function shellFor(o: THREE.Mesh, mat: THREE.ShaderMaterial): THREE.Mesh | null {
  if (!o.geometry?.attributes?.normal) return null;
  let s: THREE.Mesh;
  if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
    const k = o as THREE.SkinnedMesh, sk = new THREE.SkinnedMesh(k.geometry, mat);
    sk.bindMode = k.bindMode;
    sk.bind(k.skeleton, k.bindMatrix);
    s = sk;
  } else if ((o as THREE.InstancedMesh).isInstancedMesh) {
    const k = o as THREE.InstancedMesh, im = new THREE.InstancedMesh(k.geometry, mat, k.count);
    im.instanceMatrix = k.instanceMatrix;
    s = im;
  } else s = new THREE.Mesh(o.geometry, mat);
  s.morphTargetInfluences = o.morphTargetInfluences;
  s.morphTargetDictionary = o.morphTargetDictionary;
  s.userData.outlineShell = true;
  s.renderOrder = 2;
  s.castShadow = s.receiveShadow = false;
  s.frustumCulled = o.frustumCulled;
  s.raycast = () => {};
  o.add(s);
  registerOutline(o, s);
  return s;
}

function shell(root: THREE.Object3D): Shelled {
  const had = done.get(root);
  if (had) return had;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    uniforms: { tint: { value: new THREE.Color() }, strength: { value: OUTLINE_STRENGTH } },
  });
  mat.name = "status-outline";
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.outlineShell && (o.visible || o.userData.__anatomyBaseline?.visible)) meshes.push(o as THREE.Mesh); });
  const shells = meshes.map((o) => shellFor(o, mat)).filter((s): s is THREE.Mesh => !!s);
  const out = { mat, shells, tint: "" as string | null };
  done.set(root, out);
  return out;
}

/** A creature's rim let go of: its shells off the meshes and their one material freed. The meshes' own shapes, bones and
 *  places stay (the shells only borrowed them). Drawn again, it gets a new rim. */
export function disposeOutline(root: THREE.Object3D): void {
  const sh = done.get(root);
  if (!sh) return;
  done.delete(root);
  for (const s of sh.shells) s.removeFromParent();
  sh.shells.length = 0;
  sh.mat.dispose();
}

/** Each creature's body and status: the main one, then the guests (for tests; a frame walks them itself). */
function bodies(st: ModelStage): { id: string; root: THREE.Object3D; status: Status }[] {
  const out: { id: string; root: THREE.Object3D; status: Status }[] = [];
  if (st.world && st.root && !st.mainIsItem()) out.push({ id: "main", root: st.root, status: st.status });
  for (const g of st.guests) out.push({ id: g.id, root: g.root, status: g.status });
  return out;
}

/** Off-switch per stage (J may want the plain models back); on by default in the sandbox. */
const offFor = new WeakSet<ModelStage>();

/** One creature's rim set to its status now; the view redrawn only when it changed. */
function updateBody(root: THREE.Object3D, status: Status, on: boolean, st: ModelStage): void {
  const sh = on ? shell(root) : done.get(root);
  if (!sh) return;
  const t = on ? statusTint(status) : null;
  if (t === sh.tint) return;
  sh.tint = t;
  if (t) (sh.mat.uniforms.tint!.value as THREE.Color).set(t);
  for (const s of sh.shells) {
    s.userData.outlineOn = !!t;
    s.visible = !!t && !s.parent?.userData.__anatomyHidden;
  }
  st.dirty = true;
}
/** Shells made for new creatures and every rim set to its creature's status now. */
export function stepOutlines(st: ModelStage): void {
  const on = !offFor.has(st);
  if (st.world && st.root && !st.mainIsItem()) updateBody(st.root, st.status, on, st);
  for (const g of st.guests) updateBody(g.root, g.status, on, st);
}
export function setOutlines(st: ModelStage, on: boolean): void {
  if (on) offFor.delete(st); else offFor.add(st);
  stepOutlines(st);
}
/** For tests: each creature's rim colour (null: none shown) and how many shells it has. */
export function outlineState(st: ModelStage): { on: boolean; bodies: { id: string; tint: string | null; shells: number; meshes: number }[] } {
  return {
    on: !offFor.has(st),
    bodies: bodies(st).map((b) => {
      const sh = done.get(b.root);
      let meshes = 0;
      b.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.outlineShell) meshes++; });
      return { id: b.id, tint: sh?.tint ?? null, shells: sh?.shells.filter((s) => s.visible).length ?? 0, meshes };
    }),
  };
}

/** What the minimap draws: every creature where it stands, its size and status, and where the camera looks from. */
/** 🗺 MAP2: the generated ground the map shows: its square, a key that changes when the ground does, and a picture of it from above (one pixel a block). */
export type MapWorld = { key: string; rect: Rect; paint: () => { w: number; h: number; data: Uint8ClampedArray } };
function worldOf(st: ModelStage): MapWorld | null {
  const g = st.gen;
  if (g instanceof GenWorld) {
    const rect = g.extent();
    return rect ? { key: `${g.ground}${g.seed}|${rect.x0},${rect.z0},${rect.x1},${rect.z1}`, rect, paint: () => paintTop(g.ground, rect, g.seed) } : null;
  }
  if (g instanceof PlaceWorld) {
    const p = g.place, rect = { x0: -p.ox, z0: -p.oz, x1: p.w - p.ox, z1: p.d - p.oz };
    return { key: `place${g.place.f.id}`, rect, paint: () => {
      const data = new Uint8ClampedArray(p.w * p.d * 4);
      for (let k = 0; k < p.d; k++) for (let i = 0; i < p.w; i++) {
        let hex = "#6f8f4f";
        for (let j = p.h - 1; j >= 0; j--) { const n = p.name(i, j, k); if (kindOf(n) === "air") continue; hex = kindOf(n) === "water" ? "#3a74c9" : colourOf(n); break; }
        const o = (k * p.w + i) * 4; data[o] = parseInt(hex.slice(1, 3), 16); data[o + 1] = parseInt(hex.slice(3, 5), 16); data[o + 2] = parseInt(hex.slice(5, 7), 16); data[o + 3] = 255;
      }
      return { w: p.w, h: p.d, data };
    } };
  }
  return null;
}

export function minimapNow(st: ModelStage): { dots: Dot[]; cam: { x: number; z: number; tx: number; tz: number }; world: MapWorld | null } | null {
  const w = st.world;
  if (!w) return null;
  const dots: Dot[] = [];
  const s = st.status;
  /* 🔨 ANVIL: an item rules nothing: it is not on the map of who does */
  if (!st.mainIsItem()) dots.push({ id: "main", name: st.mainName(), x: w.base.x, z: w.base.z, r: st.mainR * st.sized, mood: s.mood, hp: s.hp, maxHp: s.maxHp, dead: s.dead, heading: st.life?.heading ?? 0 });
  for (const g of st.guests) dots.push({ id: g.id, name: g.name, x: g.base.x, z: g.base.z, r: g.radius, mood: g.status.mood, hp: g.status.hp, maxHp: g.status.maxHp, dead: g.status.dead, heading: g.heading });
  const c = st.camera.position, t = st.controls.target;
  return { dots, cam: { x: c.x, z: c.z, tx: t.x, tz: t.z }, world: worldOf(st) };
}
