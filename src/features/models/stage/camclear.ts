/**
 * 🎥 SANDCAM (J, 10 Dec 2026, on 🧫 SIMTEST's run: "test in the simulation its still massively buggy"): the sandbox
 * camera is never inside a body, a block or under the world, and 1st person sees from the creature's own eyes.
 *
 * - Every frame (not while you fly or walk: that camera is the player's own): the camera comes out of every creature
 *   (its own body capsules, the ones the fights touch with), outward along the line from what it looks at, so the
 *   creature stays in sight. A block (ground, a tree's logs and leaves, a place's walls) between what it looks at and
 *   the camera brings the camera in front of that block, as the game's third person does; the distance J chose comes
 *   back as soon as the way is clear. Still inside something after that: up into open air.
 * - The game cameras (1st, 3rd back, 3rd front) ride the creature whose pane is open: 1st at its eyes looking the way
 *   its head looks (the head itself hidden), 3rd at the game's 4 blocks, further for a big creature (Godzilla's 41-block
 *   radius put "4 blocks behind" inside his neck).
 * Each function runs as a ModelStage method (`this` is the stage), as the other stage files do.
 */
import * as THREE from "three";
import { CHUNK, treesOf } from "@/features/creatures/terrain";
import { GenWorld } from "../genWorld";
import { FIRST_FOV, THIRD, type FollowCode } from "./common";
import { chosenFov } from "@/features/playtest/fov";
import type { ModelStage } from "../viewer";
import type { World } from "@/features/world/world";

/** How far the camera stays off flesh and blocks (blocks). */
const PAD = 0.35;
/** Steps along a line, in blocks. */
const STEP = 0.5;

/** The generated world's trees as solid cells, worked out once per chunk (the World itself knows only the ground). */
const treeCells = new WeakMap<GenWorld, Map<string, Set<string>>>();
function treeAt(gen: GenWorld, x: number, y: number, z: number): boolean {
  let byChunk = treeCells.get(gen);
  if (!byChunk) { byChunk = new Map(); treeCells.set(gen, byChunk); }
  const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), key = `${cx},${cz}`;
  let cells = byChunk.get(key);
  if (!cells) {
    if (byChunk.size > 80) byChunk.clear();
    cells = new Set();
    for (const t of treesOf(gen.ground, cx, cz, gen.seed)) for (const [a, b, c] of [...t.logs, ...t.leaves]) cells.add(`${a},${b},${c}`);
    byChunk.set(key, cells);
  }
  return cells.size > 0 && cells.has(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`);
}

/** True where the camera may not be: a solid block, a tree (unless `trees` is false), or under the ground. `w`: this stage's World, when the
 *  caller asks along a line and has it already. */
export function solidAt(this: ModelStage, p: THREE.Vector3, trees = true, w: World | null = null): boolean {
  if (!this.world) return false;
  w ??= this.oneWorld();
  if (w.solid(p.x, p.y, p.z)) return true;
  const top = w.heightAt(p.x, p.z);
  if (Number.isFinite(top) && p.y < top) return true;
  return trees && this.gen instanceof GenWorld && treeAt(this.gen, p.x, p.y, p.z);
}

const seg = new THREE.Vector3(), rel = new THREE.Vector3(), near = new THREE.Vector3();
/** The creature whose flesh (its body capsules, padded) holds this point, or null. `skip`: one left out (1st person's own). */
export function inBody(this: ModelStage, p: THREE.Vector3, skip: string | null = null): string | null {
  if (!this.world) return null;
  for (const id of ["main", ...this.guests.map((g) => g.id)]) {
    if (id === skip) continue;
    const c = this.creatureOf(id), s = c ? this.shapeNow(id) : null;
    if (!c || !s) continue;
    const at = c.at;
    /* far off its centre: not inside (most frames, most creatures) */
    if (Math.hypot(p.x - at.x, p.z - at.z) > c.r * 3 + 8) continue;
    for (const [ax, ay, az, bx, by, bz, r] of s.shape.caps) {
      const a = near.set(at.x + ax, at.y + ay, at.z + az);
      seg.set(bx - ax, by - ay, bz - az);
      rel.copy(p).sub(a);
      const L2 = seg.lengthSq(), t = L2 > 1e-9 ? Math.max(0, Math.min(1, rel.dot(seg) / L2)) : 0;
      if (rel.addScaledVector(seg, -t).lengthSq() < (r + PAD) * (r + PAD)) return id;
    }
  }
  return null;
}

const keep = new WeakMap<ModelStage, { want: number; last: number }>();
const p0 = new THREE.Vector3(), dir = new THREE.Vector3();
/**
 * Each frame of a sandbox: the camera out of bodies and blocks (see the top of this file). Returns what moved it
 * ("body", "block", "up") or null.
 */
export function clearCamera(this: ModelStage): string | null {
  if (!this.world || this.flyer?.on) return null;
  const cam = this.camera.position, t = this.controls.target, w = this.oneWorld();
  /* 1st person is the creature's own eyes (its head is hidden); only never under the ground (a creature that walks
     through a tree trunk keeps its eyes: lifting them out of the trunk put 1st person two blocks over the croc). */
  if (this.follow === "1P") { let up = 0; while (up < 40 && this.solidAt(cam, false, w)) { cam.y += STEP; up++; } if (up) this.dirty = true; return up ? "up" : null; }
  const st = keep.get(this) ?? { want: 0, last: -1 };
  keep.set(this, st);
  dir.copy(cam).sub(t);
  const L = dir.length();
  if (L < 1e-4) dir.set(0, 1, 0); else dir.divideScalar(L);
  /* J zoomed or a game camera put it somewhere new: that distance is the one wanted now. */
  if (Math.abs(L - st.last) > 1e-3 || this.follow) st.want = L;
  const want = Math.max(L, st.want);
  p0.copy(t).addScaledVector(dir, want);
  let why: string | null = want > L + 1e-3 ? "block" : null;
  /* 1. out of every creature, outward along the line from what it looks at */
  if (this.inBody(p0)) {
    let d = want, n = 0;
    while (n++ < 600 && this.inBody(p0.copy(t).addScaledVector(dir, d))) d += STEP;
    why = "body";
  }
  /* 2. the game's third person: a block between what it looks at and the camera brings the camera in front of it.
     Never nearer than the orbit lets it be (the orbit would push it back out, into that block): then up instead (3). */
  if (!this.solidAt(t, true, w)) {
    const far = p0.distanceTo(t), least = this.follow ? 0.15 : this.controls.minDistance + 0.05;
    for (let d = STEP; d <= far; d += STEP) {
      if (this.solidAt(near.copy(t).addScaledVector(dir, d), true, w)) { const at = d - STEP - PAD; if (at >= least) { p0.copy(t).addScaledVector(dir, at); why = "block"; } break; }
    }
  }
  /* 3. still inside something: straight up into open air */
  let n = 0;
  while (n < 400 && (this.solidAt(p0, true, w) || this.inBody(p0))) { p0.y += STEP; n++; }
  if (n) why = "up";
  if (p0.distanceToSquared(cam) > 1e-8) { cam.copy(p0); this.camera.lookAt(t); this.dirty = true; }
  st.last = cam.distanceTo(t);
  return why;
}

/** Tests: where the camera is against the bodies, blocks and ground, and whether the creature followed is in the view. */
export function cameraCheck(this: ModelStage) {
  const cam = this.camera.position.clone();
  const w = this.world ? this.oneWorld() : null;
  const id = this.followId && this.followId !== "main" && this.guest(this.followId) ? this.followId : "main";
  const c = this.creatureOf(id);
  this.camera.updateMatrixWorld();
  let seen = false;
  if (c) {
    const s = this.shapeNow(id);
    const pts = s ? s.shape.caps.map(([ax, ay, az, bx, by, bz]) => new THREE.Vector3(c.at.x + (ax + bx) / 2, c.at.y + (ay + by) / 2, c.at.z + (az + bz) / 2)) : [c.at.clone()];
    seen = pts.some((p) => { const v = p.clone().project(this.camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 && v.z > -1; });
  }
  const r = (v: number) => Math.round(v * 100) / 100;
  return {
    camera: cam.toArray().map(r), target: this.controls.target.toArray().map(r), follow: this.follow, followId: id,
    inBody: this.inBody(cam, this.follow === "1P" ? id : null), inBlock: this.solidAt(cam),
    ground: w ? r(w.heightAt(cam.x, cam.z)) : null, above: w ? r(cam.y - w.heightAt(cam.x, cam.z)) : null, seen,
    eyes: c ? this.shapeNow(id)?.shape.eyes.map((e) => e.at.map(r)) ?? null : null,
    flying: !!this.flyer?.on,
  };
}

/**
 * The game cameras in a sandbox: on the creature whose pane is open. False when there is no sandbox creature (a take
 * outside a sandbox keeps the old head-and-body camera).
 */
export function rideCreature(this: ModelStage, code: FollowCode): boolean {
  if (!this.world) return false;
  const id = this.followId && (this.followId === "main" || this.guest(this.followId)) ? this.followId : "main";
  const c = this.creatureOf(id);
  if (!c) return false;
  /* its eyes now, with its head shown (the cached shape may have been read with the head shrunk away) */
  this.shapes.delete(id);
  const s = this.shapeNow(id, true);
  if (!s || !s.shape.eyes.length) return false;
  const eye = new THREE.Vector3();
  for (const e of s.shape.eyes) eye.add(new THREE.Vector3(...e.at));
  eye.divideScalar(s.shape.eyes.length);
  const h = c.heading + c.headYaw, p = code === "1P" ? Math.max(-1.2, Math.min(1.2, s.shape.pitch)) : 0;
  const fwd = new THREE.Vector3(Math.sin(h) * Math.cos(p), Math.sin(p), Math.cos(h) * Math.cos(p));
  /* the game's view: 1st person at the chosen field of view (Quake Pro's 110° unless J chose another), 70° in 3rd */
  const lens = code === "1P" ? chosenFov() ?? FIRST_FOV : 70;
  if (Math.abs(this.camera.fov - lens) > 0.01 || this.camera.near > 0.05) { this.camera.fov = lens; this.camera.near = 0.05; this.camera.updateProjectionMatrix(); }
  if (code === "1P") {
    this.camera.position.copy(eye);
    this.controls.target.copy(eye).add(fwd);
  } else {
    /* the game's 4 blocks, or far enough to see a big one whole; a little above its eyes */
    const d = Math.max(THIRD, c.r * 1.6);
    const level = new THREE.Vector3(fwd.x, 0, fwd.z).normalize();
    this.camera.position.copy(eye).addScaledVector(level, code === "3P-BACK" ? -d : d).add(new THREE.Vector3(0, d * 0.18, 0));
    this.controls.target.copy(eye);
  }
  this.camera.lookAt(this.controls.target);
  /* blocks and other bodies in the way (3rd person); never under the ground */
  this.clearCamera();
  this.isDirty = true;
  this.onChange();
  return true;
}

/** The root of the creature the game cameras ride (its head is the one hidden in 1st person). */
export function followRoot(this: ModelStage): THREE.Object3D | null {
  if (this.world && this.followId && this.followId !== "main") { const g = this.guest(this.followId); if (g) return g.root; }
  return this.root;
}
