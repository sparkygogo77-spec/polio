"use client";
/**
 * 🧭 SANDUI (J, 11 Dec 2026: "can i stay in a sandbox and everything newly created from a chat instantly is imported into
 * the sandbox and is generated from its feet up like it teleported in, also i cant see the invisibility transformation of
 * the lizardman").
 *
 * `beamIn`: a creature that joins the sandbox is built from its feet up: a cut rises from its lowest point to its top
 * over ~1.4 s (nothing above the cut is drawn), a glowing ring rides the cut, and a pale column stands over it while it
 * comes. `cloak`: the same cut the other way (his pick B of the cloak round, "feet up to head"): the body goes from the
 * feet up, the eyes last; `cloak(…, false)` brings it back from the head down.
 *
 * Each mesh draws through its own copy of its material while a cut is on it (the file's materials can be shared with
 * another copy of the same model), and gets its own material back when the cut is done.
 */
import * as THREE from "three";

/** What a stage gives us: its scene and renderer, and the way to ask for a new picture. */
export type Beamable = { scene: THREE.Scene; renderer: THREE.WebGLRenderer; dirty: boolean };

export const BEAM_MS = 1400;
export const CLOAK_MS = 1100;
const RING = 0x7fe8ff;

/** 0..1 eased (slow start, quick middle, soft landing), for the cut's height. */
export const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** The cut's height for a body from `lo` to `hi` at progress `p` (a little past each end, so no sliver is left). */
export const cutAt = (lo: number, hi: number, p: number) => lo - 0.02 + (hi - lo + 0.04) * ease(p);

type Held = { mesh: THREE.Mesh; was: THREE.Material | THREE.Material[]; own: THREE.Material[] };
type Cut = { mid: THREE.Vector3; at0: THREE.Vector3; root: THREE.Object3D; plane: THREE.Plane; held: Held[]; fx: THREE.Group; kind: "in" | "cloak" | "uncloak"; start: number; ms: number; lo: number; hi: number; done?: () => void };

const tmp = new THREE.Vector3();
const cuts = new Map<THREE.Object3D, Cut>();
/** Who is cloaked now (its cut stays on it while it is). */
const cloaked = new WeakSet<THREE.Object3D>();
let raf = 0;
let stages = new Set<Beamable>();

function boxOf(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(root, false);
}

/** Every mesh of `root` draws through a copy of its material carrying `plane`. */
function hold(root: THREE.Object3D, plane: THREE.Plane): Held[] {
  const out: Held[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const was = mesh.material;
    const list = Array.isArray(was) ? was : [was];
    const own = list.map((m) => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.clippingPlanes = [plane]; c.clipShadows = true; return c; });
    mesh.material = Array.isArray(was) ? own : own[0]!;
    out.push({ mesh, was, own });
  });
  return out;
}
function letGo(h: Held[]) {
  for (const x of h) {
    /* recoloured while the cut was on: the recolour holds the copy now (and puts it back itself) */
    if (x.mesh.material !== (Array.isArray(x.was) ? x.own : x.own[0])) continue;
    x.mesh.material = x.was;
    for (const m of x.own) m.dispose();
  }
}

/** The ring that rides the cut and the pale column round the body while it comes. */
function effects(box: THREE.Box3, kind: Cut["kind"]): THREE.Group {
  const g = new THREE.Group();
  g.name = "__sandui-beam";
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const r = Math.max(0.35, Math.max(size.x, size.z) * 0.62);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, Math.max(0.03, r * 0.05), 8, 48), new THREE.MeshBasicMaterial({ color: kind === "in" ? RING : 0xb8ffcf, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = Math.PI / 2;
  ring.name = "ring";
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 40), new THREE.MeshBasicMaterial({ color: kind === "in" ? RING : 0xb8ffcf, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2;
  disc.name = "disc";
  g.add(ring, disc);
  if (kind === "in") {
    const h = Math.max(0.5, size.y) * 1.6;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 1.05, h, 32, 1, true), new THREE.MeshBasicMaterial({ color: RING, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    col.position.y = box.min.y + h / 2 - mid.y;
    col.name = "column";
    g.add(col);
  }
  g.position.set(mid.x, mid.y, mid.z);
  g.renderOrder = 997;
  return g;
}

function frame() {
  raf = 0;
  const now = performance.now();
  for (const c of [...cuts.values()]) {
    const p = Math.min(1, (now - c.start) / c.ms);
    /* the body walks or settles while it comes: the cut and the ring go with it */
    const d = c.root.getWorldPosition(tmp).sub(c.at0);
    c.fx.position.set(c.mid.x + d.x, c.mid.y + d.y, c.mid.z + d.z);
    /* in: the body shows below the cut (the plane keeps what is under it); cloak: the feet go first (it keeps what is above) */
    const y = (c.kind === "uncloak" ? cutAt(c.lo, c.hi, 1 - p) : cutAt(c.lo, c.hi, p)) + d.y;
    c.plane.constant = c.kind === "in" ? y : -y;
    const ring = c.fx.getObjectByName("ring"), disc = c.fx.getObjectByName("disc"), col = c.fx.getObjectByName("column");
    const local = y - c.fx.position.y;
    if (ring) ring.position.y = local;
    if (disc) disc.position.y = local;
    const fade = p < 0.85 ? 1 : 1 - (p - 0.85) / 0.15;
    for (const o of [ring, disc, col]) if (o) ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (o === ring ? 0.95 : o === disc ? 0.22 : 0.16) * fade;
    if (p >= 1) finish(c);
  }
  for (const s of stages) s.dirty = true;
  if (cuts.size) raf = requestAnimationFrame(frame);
  else stages = new Set();
}

function finish(c: Cut) {
  cuts.delete(c.root);
  c.fx.removeFromParent();
  c.fx.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  if (c.kind === "cloak") {
    /* cloaked: nothing of the body is drawn; the cut stays at the top until it comes back */
    c.plane.constant = -(c.hi + 1);
    cloaked.add(c.root);
    cuts.delete(c.root);
    kept.set(c.root, c);
  } else letGo(c.held);
  c.done?.();
}
/** The cuts left on cloaked bodies, to take off when they come back. */
const kept = new Map<THREE.Object3D, Cut>();

function start(stage: Beamable, root: THREE.Object3D, kind: Cut["kind"], ms: number, done?: () => void): boolean {
  const box = boxOf(root);
  if (box.isEmpty()) return false;
  const old = cuts.get(root);
  if (old) { old.fx.removeFromParent(); letGo(old.held); cuts.delete(root); }
  stage.renderer.localClippingEnabled = true;
  const keptCut = kept.get(root);
  kept.delete(root);
  const plane = keptCut?.plane ?? new THREE.Plane(new THREE.Vector3(0, kind === "in" ? -1 : 1, 0), 0);
  const held = keptCut?.held ?? hold(root, plane);
  const fx = effects(box, kind);
  stage.scene.add(fx);
  const c: Cut = { mid: fx.position.clone(), at0: root.getWorldPosition(new THREE.Vector3()), root, plane, held, fx, kind, start: performance.now(), ms, lo: box.min.y, hi: box.max.y, ...(done ? { done } : {}) };
  c.plane.constant = kind === "in" ? box.min.y - 0.02 : kind === "cloak" ? -(box.min.y - 0.02) : -(box.max.y + 0.02);
  cuts.set(root, c);
  stages.add(stage);
  stage.dirty = true;
  if (!raf) raf = requestAnimationFrame(frame);
  return true;
}

let beams = 0;
/** How many bodies have been built in from their feet (tests read it). */
export const beamCount = () => beams;

/** A body joins: built from its feet up. */
export function beamIn(stage: Beamable, root: THREE.Object3D, done?: () => void): boolean {
  if (cloaked.has(root)) return false;
  const ok = start(stage, root, "in", BEAM_MS, done);
  if (ok) beams++;
  return ok;
}

/** Invisible from the feet up (on), or back from the head down (off). */
export function cloak(stage: Beamable, root: THREE.Object3D, on: boolean): boolean {
  if (on === cloaked.has(root)) return false;
  if (on) return start(stage, root, "cloak", CLOAK_MS);
  cloaked.delete(root);
  return start(stage, root, "uncloak", CLOAK_MS);
}
export const isCloaked = (root: THREE.Object3D) => cloaked.has(root);
/** Whether a cut is running on a body now (tests read it). */
export const beaming = (root: THREE.Object3D) => cuts.get(root)?.kind ?? null;
