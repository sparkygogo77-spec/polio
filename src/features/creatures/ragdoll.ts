/**
 * 🦖 BEHAVE (J, 8 Dec 01:58 on a dead crab: "I need proper dead physics and animations, how would this work in the
 * game? imrproper simulation?"): a creature that dies goes limp. Its model's parts become one physics body each
 * (⚙ PHYSICS's engine, Rapier underneath: `features/physics`), jointed where they hang off each other, with loose ball
 * joints; it falls from the pose it died in, under its own weight, onto the ground under it (and through water, where
 * it sinks or floats by its weight), its legs flopping as they land, and settles. Each frame its parts are put where
 * their bodies are. When everything has come to rest the engine is let go and the body stays as it lies.
 */
import * as THREE from "three";
import { corpseHits } from "./villagerFall";
import type { BonePose, BoneSpec, Creature, Physics, Vec3 } from "@/features/physics/api";

type Ground = (x: number, z: number) => number | null;
type Part = { node: THREE.Object3D; mid0: THREE.Vector3; world0: THREE.Matrix4; local0: THREE.Matrix4 };

/** The parts of a body that become bones: each node that holds meshes (a tiny one rides with the part it hangs off). */
export function partsOf(body: THREE.Object3D, skip: readonly THREE.Object3D[] = []): { node: THREE.Object3D; box: THREE.Box3 }[] {
  body.updateMatrixWorld(true);
  const all = new THREE.Box3().setFromObject(body), size = all.getSize(new THREE.Vector3()).length() || 1;
  const skipped = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (skip.includes(p)) return true; return false; };
  const boxes = new Map<THREE.Object3D, THREE.Box3>();
  body.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || /^wound/.test(m.parent?.name ?? "") || skipped(m) || !m.geometry) return;
    const owner = m.parent && m.parent !== body.parent ? m.parent : m;
    m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld);
    const was = boxes.get(owner); if (was) was.union(b); else boxes.set(owner, b);
  });
  /* A tiny part (an eye, a claw tip) rides with the part it hangs off. */
  const big = (b: THREE.Box3) => b.getSize(new THREE.Vector3()).length() > size * 0.04;
  for (const [n, b] of [...boxes]) {
    if (big(b) && !/_(?:stone\d+|silk|eyes)$/i.test(n.name)) continue;
    for (let p = n.parent; p; p = p.parent) { const pb = boxes.get(p); if (pb && p !== n) { pb.union(b); boxes.delete(n); break; } if (p === body) break; }
  }
  // If the torso is an empty pivot, do not attach all other legs to the
  // first limb in traversal order. Give their common parent a central body.
  if (!boxes.has(body) && boxes.size > 1) {
    const anchors: THREE.Vector3[] = [];
    for (const node of boxes.keys()) {
      let parent=node.parent;
      while(parent && parent!==body && !boxes.has(parent))parent=parent.parent;
      if(parent===body)anchors.push(node.getWorldPosition(new THREE.Vector3()));
    }
    if(anchors.length>=3){
      const jointBox=new THREE.Box3().setFromPoints(anchors);
      const middle=jointBox.getCenter(new THREE.Vector3()).clamp(all.min,all.max);
      const span=jointBox.getSize(new THREE.Vector3()).clampScalar(size*.09,size*.28);
      boxes.set(body,new THREE.Box3().setFromCenterAndSize(middle,span));
    }
  }
  return [...boxes].map(([node, box]) => ({ node, box }));
}

/** A part's bone: along its longest side through its middle, as thick as its thinnest side. */
function boneOf(box: THREE.Box3): { a: Vec3; b: Vec3; radius: number; mid: THREE.Vector3 } {
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const axis = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2, long = [s.x, s.y, s.z][axis]!, thin = Math.min(s.x, s.y, s.z);
  const radius = Math.max(0.03, Math.min(thin * 0.5, long * 0.45));
  const half = Math.max(0.01, long / 2 - radius);
  const a = c.toArray() as Vec3, b = c.toArray() as Vec3;
  a[axis] -= half; b[axis] += half;
  return { a, b, radius, mid: c };
}

export class Ragdoll {
  private releaseHit?: () => void;
  private restart?: Ragdoll;
  private parts: Part[] = [];
  private physics: Physics | null = null;
  private creature: Creature | null = null;
  /** Seconds it has been falling; how long everything has been still. */
  t = 0;
  private still = 0;
  private lastEnds = new Float64Array(0);
  settled = false;
  private size = 1;
  private y0 = 0;
  failed = "";
  /** Tests: the lowest point of its parts over the ground under it, and how far its parts moved against each other. */
  lowGap: number | null = null;

  /** Starts it: the engine loads (once a page), the body is built from its parts and goes limp. */
  static async start(id: string, root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[], ground: Ground, water: Ground | null, opts: { density?: number; push?: Vec3 } = {}): Promise<Ragdoll> {
    const r = new Ragdoll();
    try {
      await r.build(id, root, body, skip, ground, water, opts);
      // Sleeping actors release Rapier. Rebuild at the *current* pose on demand,
      // keeping the original transforms for revival.
      const kick = async (dir: THREE.Vector3, force: number) => {
        if (!r.settled || r.restart) return;
        const next = r.restart = new Ragdoll();
        const push = dir.clone().multiplyScalar(Math.min(2, force) * .12 * r.parts.length);
        push.y += .08 * r.parts.length;
        try {
          await next.build(id, root, body, skip, ground, water, { ...opts, push: push.toArray() });
          if (r.restart !== next) return;
          const originals = new Map(r.parts.map(p => [p.node, p.local0]));
          for (const p of next.parts) p.local0 = originals.get(p.node) ?? p.local0;
          r.parts = next.parts;
          r.physics = next.physics; r.creature = next.creature;
          next.physics = null;
          r.y0 = next.y0; r.size = next.size;
          r.t = r.still = 0; r.lastEnds = new Float64Array(0);
          r.settled = false;
        } catch { /* A fully dismembered model can have no parts left. */ }
        finally { next.let(); r.restart = undefined; }
      };
      corpseHits.set(root, kick);
      r.releaseHit = () => { if (corpseHits.get(root) === kick) corpseHits.delete(root); };
    } catch (e) { r.let(); r.failed = (e as Error).message; }
    return r;
  }

  private async build(id: string, root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[], ground: Ground, water: Ground | null, opts: { density?: number; push?: Vec3 }) {
    root.updateMatrixWorld(true);
    const found = partsOf(body, skip);
    if (!found.length) throw new Error("no parts");
    /* Parents before children (a part's parent is the nearest part it hangs off; none: the biggest part). */
    const depth = (o: THREE.Object3D) => { let d = 0; for (let p = o.parent; p; p = p.parent) d++; return d; };
    found.sort((x, y) => depth(x.node) - depth(y.node) || y.box.getSize(new THREE.Vector3()).length() - x.box.getSize(new THREE.Vector3()).length());
    const index = new Map(found.map((f, i) => [f.node, i]));
    const bones: BoneSpec[] = found.map((f, i) => {
      let parent = i === 0 ? -1 : 0;
      for (let p = f.node.parent; p && i > 0; p = p.parent) { const k = index.get(p); if (k !== undefined && k < i) { parent = k; break; } }
      const b = boneOf(f.box);
      // The solver anchors at endpoint A. Mirror the capsule when the joint
      // sits at its other end, especially on opposing legs and claws.
      const pivot = f.node.getWorldPosition(new THREE.Vector3());
      if (parent >= 0 && pivot.distanceToSquared(new THREE.Vector3(...b.b)) < pivot.distanceToSquared(new THREE.Vector3(...b.a))) {
        [b.a,b.b] = [b.b,b.a];
      }
      /* Where it hangs off its parent: its own node (its joint), loose: a dead limb swings almost free. */
      return { name: f.node.name || `part${i}`, parent, a: b.a, b: b.b, radius: b.radius, joint: "ball", balanceMass: i === 0, swing: 1.3, twist: 0.9 };
    });
    this.parts = found.map((f) => ({ node: f.node, mid0: boneOf(f.box).mid, world0: f.node.matrixWorld.clone(), local0: f.node.matrix.clone() }));
    const { createPhysics } = await import("@/features/physics/engine");
    const p = await createPhysics({jointStiffness: 0.04});
    this.physics = p;
    /* The ground under it and round it, as a height field; the water's surface as one box. */
    const all = new THREE.Box3(); for (const f of found) all.union(f.box);
    const s = all.getSize(new THREE.Vector3()), span = Math.max(s.x, s.z) * 1.6 + 4, cx = (all.min.x + all.max.x) / 2, cz = (all.min.z + all.max.z) / 2;
    const n = 48, cell = (span * 2) / (n - 1), heights = new Float32Array(n * n), ox = cx - span, oz = cz - span;
    let low = Infinity;
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const g = ground(ox + x * cell, oz + z * cell) ?? all.min.y - 50; heights[z * n + x] = g; low = Math.min(low, g); }
    p.setHeights({ origin: [ox, oz], cell, nx: n, nz: n, heights });
    /* A floor under the lowest ground too: a thin height field lets a bone through that starts under it. */
    p.setGround(low);
    /* No bone starts in the ground (a pose that dips a foot in): the whole body is lifted clear first. */
    let lift = 0;
    for (const b of bones) for (const e of [b.a, b.b]) { const g = ground(e[0], e[2]); if (g !== null) lift = Math.max(lift, g - (e[1] - b.radius) + 0.02); }
    if (lift > 0) for (const b of bones) { b.a[1] += lift; b.b[1] += lift; }
    const top = water?.(cx, cz) ?? null;
    if (top !== null) p.setWater([{ min: [ox, low - 2, oz], max: [ox + span * 2, top, oz + span * 2] }]);
    /* The bones in world space (feet at the origin, heading 0): their rest pose is the pose it died in. */
    this.size = s.length() || 1; this.y0 = all.min.y;
    this.creature = p.addCreature({ id, at: [0, 0, 0], heading: 0, bones, density: opts.density ?? 0.95 });
    this.creature.ragdoll(true, { impulse: opts.push ?? [0.05 * bones.length, 0, 0.02 * bones.length] });
  }

  /** One frame: the engine steps and every part is put where its body is. */
  step(dt: number) {
    const p = this.physics, c = this.creature;
    if (!p || !c || this.settled) return;
    if (!(dt > 0)) return;
    const elapsed = Math.min(dt, 0.1);
    const count = Math.ceil(elapsed * 60);
    for (let i = 0; i < count; i++) p.step(elapsed / count);
    this.t += elapsed;
    const poses = c.bones(), root = poses[0];
    let moving = Math.hypot(...c.vel());
    // A resting torso can still have a swinging limb. Sample all endpoints from
    // one physics snapshot and sleep only once the whole skeleton is quiet.
    const first = this.lastEnds.length !== poses.length * 6;
    if (first) this.lastEnds = new Float64Array(poses.length * 6);
    let next = 0;
    for (const pose of poses) {
      for (const end of [pose.a, pose.b]) {
        for (const value of end) {
          if (!first) moving = Math.max(moving, Math.abs(value - this.lastEnds[next]!) / elapsed);
          this.lastEnds[next++] = value;
          if (!Number.isFinite(value)) moving = Infinity;
        }
      }
      if (!pose.rot.every(Number.isFinite)) moving = Infinity;
    }
    if (!root || !Number.isFinite(moving) || Math.hypot(...c.vel()) > 60 || root.a[1] - this.y0 > this.size * 2) {
      this.failed = "the physics could not hold its joints"; this.undo(); return;
    }
    this.apply(poses);
    this.still = !first && moving < 0.05 ? this.still + elapsed : 0;
    if (this.still > 1.2 || this.t >= 15 - 1e-6) { this.settled = true; this.let(); }
  }

  private apply(poses: BonePose[]) {
    const m = new THREE.Matrix4(), inv = new THREE.Matrix4(), q = new THREE.Quaternion();
    this.parts.forEach((part, i) => {
      const pose = poses[i]; if (!pose) return;
      /* Now = (its body now) × (its body at death)⁻¹ × (the part at death). */
      const mid = new THREE.Vector3((pose.a[0] + pose.b[0]) / 2, (pose.a[1] + pose.b[1]) / 2, (pose.a[2] + pose.b[2]) / 2);
      q.set(pose.rot[0], pose.rot[1], pose.rot[2], pose.rot[3]);
      m.compose(mid, q, new THREE.Vector3(1, 1, 1)).multiply(inv.makeTranslation(-part.mid0.x, -part.mid0.y, -part.mid0.z)).multiply(part.world0);
      const parent = part.node.parent;
      if (parent) { parent.updateMatrixWorld(true); m.premultiply(inv.copy(parent.matrixWorld).invert()); }
      m.decompose(part.node.position, part.node.quaternion, part.node.scale);
      part.node.updateMatrixWorld(true);
    });
  }

  /** Lets the engine go (the body stays where it lies). */
  cancel() { this.releaseHit?.(); this.restart = undefined; this.let(); }
  private let() { this.physics?.dispose(); this.physics = null; this.creature = null; }

  /** The parts back as they were when it died (it comes back to life). */
  undo() {
    this.cancel();
    for (const p of this.parts) { p.node.matrix.copy(p.local0); p.node.matrix.decompose(p.node.position, p.node.quaternion, p.node.scale); }
    this.parts = [];
  }
}
