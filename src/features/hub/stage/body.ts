/**
 * 🏠 HOMEHUB3: one model on the stage and the camera locked to it, shared by every place that shows a move: the grid
 * of every move (`MoveGrid.tsx`), a picture round's option, and a step box of the animation map (`LockedView.tsx`).
 *
 * J, 10 Dec 06:27: "the camera should be locked in position relative to it an overhead view of this stomping would
 * have been good with the possibility of rotating the model in center of me". Locked = the camera's place is the
 * body's middle on the ground plus one fixed offset, set again every frame with no smoothing, so it never swings
 * round the model; the floor's lines slide under it instead.
 */
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { bodyBox, lightFor } from "@/features/models/poseTile";
import { OVERHEAD, shotDir, shotDistance, shotFor, turned, type BoxSize, type Shot } from "./moveShots";

export const STAGE_FOV = 30;
const HEAD = /head|skull|jaw|snout|face|mouth|beak|fang|mandible|chelicer|nose/i;
/** 🦕 MODELFLOOR: a head that is not the body's own (the spider crab's prey shark) does not say where its front is. */
const NOT_ITS_OWN = /prey|chunk|fish|crab_bit|victim|carcass/i;

export type GridView = "best" | "overhead";

const files = new Map<string, Promise<GLTF>>();
/** A model file, fetched once per address and shared (every view clones it). */
export const loadModel = (url: string) => { let p = files.get(url); if (!p) { p = new GLTFLoader().loadAsync(url); p.catch(() => files.delete(url)); files.set(url, p); } return p; };

export type Body = {
  clip: string; shot: Shot; scene: THREE.Scene; root: THREE.Object3D; mixer: THREE.AnimationMixer; cam: THREE.PerspectiveCamera; seconds: number;
  grid: THREE.GridHelper; step: number; floor: number; midY: number; front: [number, number]; radius: number; head: THREE.Object3D | null;
  turn: { az: number; el: number }; seen: boolean; frames: number; rel: number[]; centre: number[]; dist: number; hollow: THREE.LineSegments | null; boxKey: string;
  /** 🔨 ANVILFORGE: where a thing that goes nowhere stands (a gun firing on the spot); null when the clip takes it somewhere. */
  still: [number, number] | null;
};
/** What flies off or flashes is not the body: the view never follows it. */
const LOOSE = /flash|casing|shell|bullet|beam|glow|swirl|smoke|spark/i;
function solidBox(root: THREE.Object3D): THREE.Box3 {
  const off: THREE.Object3D[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible && LOOSE.test(o.name + (o.parent?.name ?? ""))) { o.visible = false; off.push(o); } });
  const b = bodyBox(root);
  for (const o of off) o.visible = true;
  return b.isEmpty() ? bodyBox(root) : b;
}
/** How much of a kick on the spot the view takes: a little, so it is felt. */
export const JOLT = 0.08;

/** A copy of the model playing `clip` ("" = standing still) on its own floor, with its best shot worked out. */
export function makeBody(gltf: GLTF, clip: string): Body {
  const root = cloneSkinned(gltf.scene);
  const mixer = new THREE.AnimationMixer(root);
  const c = gltf.animations.find((a) => a.name === clip) ?? null;
  const action = c ? mixer.clipAction(c).setLoop(THREE.LoopRepeat, Infinity).play() : null;
  const scene = new THREE.Scene();
  scene.add(root);
  mixer.setTime(0);
  const rest = solidBox(root);
  const size = rest.getSize(new THREE.Vector3()), mid = rest.getCenter(new THREE.Vector3());
  let head: THREE.Object3D | null = null;
  root.traverse((o) => { if (!head && HEAD.test(o.name) && !NOT_ITS_OWN.test(o.name)) head = o; });
  const hp = head ? (head as THREE.Object3D).getWorldPosition(new THREE.Vector3()) : null;
  let fx = hp ? hp.x - mid.x : 0, fz = hp ? hp.z - mid.z : 0;
  if (Math.hypot(fx, fz) < 1e-6) { fx = c && size.x > size.z ? 1 : 0; fz = fx ? 0 : 1; }
  const fl = Math.hypot(fx, fz); fx /= fl; fz /= fl;
  /* The move's reach: the widest the body gets anywhere in the clip, so nothing leaves the picture. */
  let radius = size.length() / 2;
  /* 🔨 ANVILFORGE (J, 12 Dec, on a 1911 firing over and over: "the pistol firing constantly is shaking the camera way too
     much"): the view was set on the middle of everything every frame, the thrown case and the flash with it. A move
     that stays on the spot is now looked at from one place. */
  let strays = 0;
  if (c && action) for (let k = 1; k <= 16; k++) { mixer.setTime((c.duration * k) / 17); const b = solidBox(root); if (b.isEmpty()) continue; radius = Math.max(radius, b.getSize(new THREE.Vector3()).length() / 2); const m = b.getCenter(new THREE.Vector3()); strays = Math.max(strays, Math.hypot(m.x - mid.x, m.z - mid.z)); }
  const still: [number, number] | null = strays < 0.35 * size.length() ? [mid.x, mid.z] : null;
  mixer.setTime(0);
  lightFor(scene, rest);
  const step = Math.max(0.25, Math.pow(2, Math.round(Math.log2(Math.max(size.x, size.z, 0.5) / 4))));
  const grid = new THREE.GridHelper(step * 48, 48, 0x7f8fc0, 0x3a4466);
  (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.55;
  grid.position.y = rest.min.y;
  scene.add(grid);
  const cam = new THREE.PerspectiveCamera(STAGE_FOV, 1, 0.01, 1e4);
  return { clip, shot: shotFor(clip), scene, root, mixer, cam, seconds: c?.duration ?? 0, grid, step, floor: rest.min.y, midY: mid.y, front: [fx, fz], radius, head, turn: { az: 0, el: 0 }, seen: true, frames: 0, rel: [0, 0, 0], centre: [0, 0], dist: 0, hollow: null, boxKey: "", still };
}

/** The body's own size at rest, in blocks: wide = across its front, long = along it. */
export function sizeOfBody(m: Body): BoxSize {
  const s = bodyBox(m.root).getSize(new THREE.Vector3()), alongX = Math.abs(m.front[0]) > 0.7;
  return { w: alongX ? s.z : s.x, h: s.y, d: alongX ? s.x : s.z };
}

const v = new THREE.Vector3(), target = new THREE.Vector3(), hv = new THREE.Vector3();
const r3 = (x: number) => Math.round(x * 1000) / 1000;

/**
 * Puts the camera where this frame's body is (and the hollow sizing box round it). `aspect` = width / height of the
 * picture; a tall picture stands the camera further back so the reach still fits its width. False when there is no body.
 */
export function aimBody(m: Body, view: GridView, box: BoxSize | null, tint: string, aspect = 1): boolean {
  /* The sizing box: hollow (edges only), feet on the floor, its length along the model's front. */
  const key = box ? `${box.w}x${box.h}x${box.d}` : "";
  if (key !== m.boxKey) {
    if (m.hollow) { m.scene.remove(m.hollow); m.hollow.geometry.dispose(); (m.hollow.material as THREE.Material).dispose(); m.hollow = null; }
    if (box) {
      const geo = new THREE.BoxGeometry(box.w, box.h, box.d);
      m.hollow = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: new THREE.Color(tint) }));
      geo.dispose();
      m.hollow.rotation.y = Math.atan2(m.front[0], m.front[1]);
      m.scene.add(m.hollow);
    }
    m.boxKey = key;
  }
  const b = m.still ? solidBox(m.root) : bodyBox(m.root);
  if (b.isEmpty()) return false;
  b.getCenter(v);
  if (m.still) { v.x = m.still[0] + (v.x - m.still[0]) * JOLT; v.z = m.still[1] + (v.z - m.still[1]) * JOLT; }
  target.set(v.x, m.midY, v.z);
  if (m.hollow && box) m.hollow.position.set(v.x, m.floor + box.h / 2, v.z);
  const shot = view === "overhead" ? OVERHEAD : m.shot;
  let reach = m.radius;
  if (shot.aim === "head" && m.head) { m.head.getWorldPosition(hv); target.lerp(hv, 0.6); reach *= 0.62; }
  if (box) reach = Math.max(reach, Math.hypot(box.w, box.h, box.d) / 2);
  const a = turned(shot, m.turn);
  const d = shotDir(a.az, a.el, m.front[0], m.front[1]);
  m.dist = shotDistance(reach, STAGE_FOV, shot.fill) / Math.min(1, Math.max(0.2, aspect));
  m.cam.position.set(target.x + d[0] * m.dist, target.y + d[1] * m.dist, target.z + d[2] * m.dist);
  /* From above, the head is at the top of the picture. */
  if (a.el > 70) m.cam.up.set(m.front[0], 0, m.front[1]); else m.cam.up.set(0, 1, 0);
  m.cam.lookAt(target);
  m.cam.aspect = aspect; m.cam.near = m.dist / 50; m.cam.far = m.dist * 20; m.cam.updateProjectionMatrix();
  /* The floor's lines stay under the body however far it walks. */
  m.grid.position.x = Math.round(v.x / m.step) * m.step; m.grid.position.z = Math.round(v.z / m.step) * m.step;
  m.rel = [m.cam.position.x - target.x, m.cam.position.y - target.y, m.cam.position.z - target.z].map(r3);
  m.centre = [r3(v.x), r3(v.z)];
  return true;
}

export function freeBody(m: Body) {
  m.mixer.stopAllAction();
  m.grid.geometry.dispose(); (m.grid.material as THREE.Material).dispose();
  if (m.hollow) { m.hollow.geometry.dispose(); (m.hollow.material as THREE.Material).dispose(); }
}

/** A drag turns the model: round with left and right, over the top with up and down. Returns nothing; `m()` is read live. */
export function dragTurn(m: () => Body | null | undefined) {
  return (e: { preventDefault: () => void; stopPropagation?: () => void; currentTarget: HTMLElement; pointerId: number; clientX: number; clientY: number }) => {
    if (!m()) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    let x = e.clientX, y = e.clientY;
    const move = (ev: PointerEvent) => { const b = m(); if (!b) return; b.turn.az -= (ev.clientX - x) * 0.6; b.turn.el = Math.max(-100, Math.min(100, b.turn.el + (ev.clientY - y) * 0.4)); x = ev.clientX; y = ev.clientY; el.setAttribute("data-turned", "1"); };
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  };
}
