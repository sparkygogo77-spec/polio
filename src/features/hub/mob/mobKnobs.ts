"use client";
/**
 * 🐂 SANDLAB (J, 9 Dec: "access every single customizable opportunity from one page, color size hitbox damage, rigging,
 * range, senses, behaviors, relations"): one creature of the sandbox ("main" or a guest's id) as one set of knobs, so
 * the Every-setting page reads and changes the main model and a guest the same way. Every knob changes the creature
 * live, in the sandbox that keeps running.
 */
import * as THREE from "three";
import type { ModelStage } from "@/features/models/viewer";
import type { Mood } from "@/features/creatures/status";
import { damageBy, setMobDamage } from "@/features/creatures/mobDamage";

export type Role = "moves" | "rests" | "acts";
export const ROLE_WORDS: Record<Role, string> = { moves: "Walks with", rests: "Rests with", acts: "Acts with" };

export type Mob = {
  id: string; name: string; root: THREE.Object3D; clips: string[];
  size: number; hitbox: number; damage: number; hp: number; maxHp: number; pace: number; auto: boolean; mood: Mood; holding: string;
  roles: Record<Role, string[]> | null;
};

const r2 = (v: number) => Math.round(v * 100) / 100;
/** Each main model's own measured hit radius, kept the first time its hitbox is set (its mainR is then a multiple of it). */
const mainR0 = new WeakMap<THREE.Object3D, number>();

/** The creatures standing in this sandbox: the main one (while a world stands) then every guest. */
export function mobIds(st: ModelStage): { id: string; name: string }[] {
  const out: { id: string; name: string }[] = [];
  if (st.root) out.push({ id: "main", name: plain(st.world?.look.name || "Main model") });
  for (const g of st.guests) out.push({ id: g.id, name: plain(g.name) });
  return out;
}
const plain = (n: string) => n.replace(/\.(glb|gltf|bbmodel)$/i, "").replace(/[_-]+/g, " ").trim() || n;

export function mobOf(st: ModelStage, id: string): Mob | null {
  if (id === "main") {
    if (!st.root) return null;
    const L = st.life;
    return {
      id, name: plain(st.world?.look.name || "Main model"), root: st.root, clips: (st.world?.clips ?? st.clips).map((c) => c.name),
      size: r2(st.sizeNow()), hitbox: r2(st.mainR / (mainR0.get(st.root) ?? st.mainR)), damage: damageBy(id), hp: st.status.hp, maxHp: st.status.maxHp,
      pace: r2(st.paceNow()), auto: L?.auto ?? false, mood: st.status.mood, holding: st.holdingNow(),
      roles: L ? { moves: [...L.sort.moves], rests: [...L.sort.rests], acts: [...L.sort.acts] } : null,
    };
  }
  const g = st.guest(id);
  if (!g) return null;
  return {
    id, name: plain(g.name), root: g.root, clips: g.clips.map((c) => c.name),
    size: r2(g.size), hitbox: g.hitbox(), damage: damageBy(id), hp: g.status.hp, maxHp: g.status.maxHp,
    pace: r2(g.pace), auto: g.auto, mood: g.status.mood, holding: g.holding, roles: g.roles(),
  };
}

/** Every change goes through here: one creature, one knob, its new value. */
export function setKnob(st: ModelStage, id: string, k: "size" | "hitbox" | "damage" | "maxHp" | "pace", v: number): void {
  const g = id === "main" ? null : st.guest(id);
  if (id !== "main" && !g) return;
  if (k === "size") { if (g) g.setSize(v); else st.setSize(v); }
  else if (k === "hitbox") {
    if (g) g.hitbox(v);
    else if (st.root) { if (!mainR0.has(st.root)) mainR0.set(st.root, st.mainR); st.mainR = mainR0.get(st.root)! * Math.max(0.2, Math.min(4, v)); }
  } else if (k === "damage") setMobDamage(id, v);
  else if (k === "maxHp") {
    const s = g ? g.status : st.status, m = Math.max(1, Math.round(v));
    s.hp = s.dead ? 0 : Math.max(1, Math.round((s.hp / Math.max(1, s.maxHp)) * m)); s.maxHp = m;
  } else if (k === "pace") { if (g) g.pace = Math.max(0, v); else st.setPace(v); }
  st.wakeFights(); st.dirty = true;
}

export function setAuto(st: ModelStage, id: string, on: boolean): void {
  const g = id === "main" ? null : st.guest(id);
  if (g) { g.auto = on; return; }
  if (st.life) st.life.auto = on;
}
export function setMobMood(st: ModelStage, id: string, m: Mood): void { const g = id === "main" ? null : st.guest(id); if (g) g.setMood(m); else st.setMood(m); }
export function holdClip(st: ModelStage, id: string, name: string): void { const g = id === "main" ? null : st.guest(id); if (g) g.hold(name); else st.holdClip(name); st.dirty = true; }
export function letLive(st: ModelStage, id: string): void { const g = id === "main" ? null : st.guest(id); if (g) g.letLive(); else st.letLive(); }

/** The clip a creature uses first for walking, resting or acting (J: "swap relevant animations"). */
export function prefer(st: ModelStage, id: string, role: Role, name: string): boolean {
  const g = id === "main" ? null : st.guest(id);
  if (g) return g.prefer(role, name);
  const l = st.life?.sort[role];
  if (!l || !(st.world?.clips ?? st.clips).some((c) => c.name === name)) return false;
  const i = l.indexOf(name); if (i >= 0) l.splice(i, 1); l.unshift(name);
  return true;
}

/* ---------- colour ---------- */
type Kept = { mats: THREE.Material[] | THREE.Material; own: THREE.Material[] | THREE.Material };
const TINTS = new WeakMap<THREE.Object3D, { hex: string; amount: number }>();
/** Its colour, mixed into every one of its materials by `amount` (0 = as the file has it). Its own copies of the materials, so a twin keeps its own. */
export function tintMob(root: THREE.Object3D, hex: string, amount: number): void {
  const want = new THREE.Color(hex), a = Math.max(0, Math.min(1, amount));
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.material) return;
    let kept = m.userData.sandlabTint as Kept | undefined;
    if (!kept) {
      const own = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
      kept = { mats: m.material, own }; m.userData.sandlabTint = kept; m.material = own;
    }
    const pairs = Array.isArray(kept.own) ? kept.own.map((x, i) => [x, (kept!.mats as THREE.Material[])[i]!] as const) : [[kept.own, kept.mats as THREE.Material] as const];
    for (const [mine, was] of pairs) {
      const c = (mine as THREE.MeshStandardMaterial).color, w = (was as THREE.MeshStandardMaterial).color;
      if (c && w) c.copy(w).lerp(want, a);
    }
  });
  TINTS.set(root, { hex, amount: a });
}
export const tintOf = (root: THREE.Object3D) => TINTS.get(root) ?? { hex: "#ff3b3b", amount: 0 };

/* ---------- rigging ---------- */
export function rigOfMob(root: THREE.Object3D): { bones: string[]; meshes: number; skinned: boolean } {
  const bones: string[] = []; let meshes = 0, skinned = false;
  root.traverse((o) => { if ((o as THREE.Bone).isBone) bones.push(o.name || "bone"); if ((o as THREE.Mesh).isMesh) meshes++; if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned = true; });
  return { bones, meshes, skinned };
}

/* ---------- helpers drawn in the sandbox: its bones, its hitbox ring, the hollow size box ---------- */
const DRAWN = new WeakMap<ModelStage, Map<string, THREE.Object3D>>();
function drawn(st: ModelStage) { let m = DRAWN.get(st); if (!m) DRAWN.set(st, (m = new Map())); return m; }
function drop(st: ModelStage, key: string) {
  const o = drawn(st).get(key); if (!o) return;
  o.removeFromParent(); o.traverse((x) => { const l = x as THREE.LineSegments; l.geometry?.dispose(); (l.material as THREE.Material | undefined)?.dispose?.(); });
  drawn(st).delete(key); st.dirty = true;
}
/** The skeleton and hitbox ring of a creature that left (another version took its place). */
export function dropHelpers(st: ModelStage, id: string): void { drop(st, `bones:${id}`); drop(st, `hit:${id}`); }
export const shownHelper = (st: ModelStage, key: string) => drawn(st).has(key);

export function showBones(st: ModelStage, id: string, on: boolean): void {
  const key = `bones:${id}`; drop(st, key);
  const m = mobOf(st, id); if (!on || !m) return;
  const h = new THREE.SkeletonHelper(m.root); h.name = "sandlab_bones";
  (h.material as THREE.LineBasicMaterial).depthTest = false; h.renderOrder = 999;
  st.scene.add(h); drawn(st).set(key, h); st.dirty = true;
}

/** Its hit radius as a red ring on the ground where it stands, kept there by `followHelpers`. */
export function showHitbox(st: ModelStage, id: string, on: boolean): void {
  const key = `hit:${id}`; drop(st, key);
  if (!on) return;
  const pts = Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); });
  const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xff4040, depthTest: false }));
  ring.name = "sandlab_hitbox"; ring.renderOrder = 999; ring.userData.mob = id;
  st.scene.add(ring); drawn(st).set(key, ring); followHelpers(st);
}

export type SizeBox = { w: number; h: number; d: number };
export const SIZEBOX_KEY = "polio.newmodel.sizebox.v1";
export function readSizeBox(): SizeBox { try { const v = JSON.parse(localStorage.getItem(SIZEBOX_KEY) ?? "null") as SizeBox | null; if (v && v.w > 0 && v.h > 0 && v.d > 0) return v; } catch { /* fine */ } return { w: 2, h: 2, d: 3 }; }
export function keepSizeBox(b: SizeBox): void { try { localStorage.setItem(SIZEBOX_KEY, JSON.stringify(b)); } catch { /* this visit only */ } }

/** J, 10 Dec: "a 3d hollow selection box to size new models": a wire box (blocks) standing beside the creature. */
export function showSizeBox(st: ModelStage, id: string, b: SizeBox | null): void {
  const key = "sizebox"; drop(st, key);
  if (!b) return;
  const g = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(b.w, b.h, b.d)), new THREE.LineBasicMaterial({ color: 0x7fe8ff }));
  g.name = "sandlab_sizebox"; g.userData.mob = id; g.userData.box = b;
  st.scene.add(g); drawn(st).set(key, g); followHelpers(st);
}

/** The ring and the box follow their creature (called a few times a second while the page is open). */
export function followHelpers(st: ModelStage): void {
  for (const [key, o] of drawn(st)) {
    const id = o.userData.mob as string | undefined;
    if (!id) continue;
    const at = st.whereIs(id), m = mobOf(st, id);
    if (!at || !m) continue;
    if (key.startsWith("hit:")) { const r = st.radiusOf(id); o.position.set(at[0], at[1] + 0.05, at[2]); o.scale.set(r, 1, r); }
    else if (key === "sizebox") {
      const b = o.userData.box as SizeBox, box = bodyBox(m.root);
      const side = box ? (box.max.x - box.min.x) / 2 + b.w / 2 + 0.5 : b.w;
      o.position.set(at[0] + side, at[1] + b.h / 2, at[2]);
    }
  }
  st.dirty = true;
}

/** Its body's box: visible meshes only, none shrunk away by the clip (a prey, a shed skin kept at scale 0.001 until its moment). */
function bodyBox(root: THREE.Object3D): THREE.Box3 | null {
  root.updateMatrixWorld(true);
  const out = new THREE.Box3(), part = new THREE.Box3(), sc = new THREE.Vector3(), rs = root.getWorldScale(new THREE.Vector3()).x || 1;
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry || o.name.startsWith("sandlab_")) return;
    if (o.getWorldScale(sc).x / rs < 0.02) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    part.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld); out.union(part);
  });
  return isFinite(out.max.x) ? out : null;
}

/** The creature's own size in blocks (its box now), for "Fit the box to it". */
export function boxOfMob(st: ModelStage, id: string): SizeBox | null {
  const m = mobOf(st, id); if (!m) return null;
  const b = bodyBox(m.root); if (!b) return null;
  const s = b.getSize(new THREE.Vector3());
  return { w: r2(s.x), h: r2(s.y), d: r2(s.z) };
}

/* ---------- relations: sides ---------- */
export type Side = "none" | "own" | "A" | "B";
/** J's picks, kept here: the sandbox drops its sides when fewer than two are left (a fight over), his picks stay. */
const SIDES = new WeakMap<ModelStage, Map<string, Side>>();
function sides(st: ModelStage) { let m = SIDES.get(st); if (!m) SIDES.set(st, (m = new Map())); return m; }
export const sideOf = (st: ModelStage, id: string): Side => sides(st).get(id) ?? "none";
/** Its side in the sandbox: once two sides or more are picked, the sandbox's own sides take them and the fight starts. */
export function setSide(st: ModelStage, id: string, s: Side): void {
  const m = sides(st);
  if (s === "none") m.delete(id); else m.set(id, s);
  const here = new Set(mobIds(st).map((x) => x.id));
  const picked = [...m].filter(([k]) => here.has(k)).map(([k, v]) => [k, v === "own" ? k : v] as const);
  st.teams.clear();
  if (new Set(picked.map(([, v]) => v)).size >= 2) { for (const [k, v] of picked) st.teams.set(k, v); st.teamLeft = 0; st.stepTeams(1); }
  st.wakeFights();
}
