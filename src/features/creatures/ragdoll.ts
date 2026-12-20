/**
 * 🦖 BEHAVE (J, 8 Dec 01:58 on a dead crab: "I need proper dead physics and animations, how would this work in the
 * game? imrproper simulation?"): a creature that dies goes limp. Its model's parts become one physics body each
 * (⚙ PHYSICS's engine, Rapier underneath: `features/physics`), jointed where they hang off each other, with loose ball
 * joints; it falls from the pose it died in, under its own weight, onto the ground under it (and through water, where
 * it sinks or floats by its weight), its legs flopping as they land, and settles. Each frame its parts are put where
 * their bodies are. When everything has come to rest the engine is let go and the body stays as it lies.
 */
import * as THREE from "three";
import { corpseHits } from "./villagerFall.ts";
import {
  applySkeletonHit, applySkeletonImpact, boneClusters, boneForZone, boneIds, classifyMobKind,
  collapseSkeleton, createSkeleton, launchFragment, solveMobDeath, stepFragment,
  type BoneId, type DeathPlan, type Fragment, type Hit, type MobKind, type Scenario, type Vector,
} from "./boneBreak.ts";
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
  private water: Ground | null = null;
  private wetBones = new Set<BonePose["body"]>();
  private floor: Ground = () => 0;
  private skeleton?: SkeletonRig;
  private motion?: MobMotion;
  private dissolve?: () => MobMotion;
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
  static async start(id: string, root: THREE.Object3D, body: THREE.Object3D, skip: readonly THREE.Object3D[], ground: Ground, water: Ground | null, opts: FallOptions = {}): Promise<Ragdoll> {
    const r = new Ragdoll();
    try {
      const injury = injuries.get(root);
      injuries.delete(root);
      const kind = opts.kind ?? injury?.kind ?? classifyMobKind([id,root.name,body.name].join(" "));
      const hit = opts.hit ?? injury?.hit ?? { direction: opts.push };
      const scenario = opts.scenario ?? injury?.scenario ?? hit.weaponKind ?? "clean";
      const plan = solveMobDeath(kind, scenario, hit);
      r.floor = ground; r.water = water;
      if (plan.motion === "bones") {
        const rig = r.skeleton = injury?.rig ?? new SkeletonRig(body,root,skip);
        if (!injury?.rig) rig.state = plan.state;
        else if (opts.scenario === "wall-slam" || opts.scenario === "fall")
          rig.impact(hit.impactSpeed ?? 8,plan.direction,hit.hitZone ?? "chest");
        rig.collapse(plan.direction, scenario === "explosion" || scenario === "heavy" ? 6 : hit.impact ?? 1);
        const kick = (dir: THREE.Vector3, force: number) => {
          rig.kick(dir.toArray(),force);
          r.settled = false;
        };
        corpseHits.set(root,kick);
        r.releaseHit = () => { if (corpseHits.get(root) === kick) corpseHits.delete(root); };
        return r;
      }
      if (plan.motion !== "limp") {
        r.motion = new MobMotion(body,plan,skip);
        return r;
      }
      if (plan.dissolve) r.dissolve = () => new MobMotion(body,{ motion: "dissolve" },skip);
      const density = kind === "zombie" ? plan.density : opts.density ?? plan.density;
      const push = opts.push ?? (hit.direction ? new THREE.Vector3(...plan.direction).normalize().multiplyScalar(.24).toArray() : undefined);
      await r.build(id, root, body, skip, ground, water, { density, push });
      // Sleeping actors release Rapier. Rebuild at the *current* pose on demand,
      // keeping the original transforms for revival.
      const kick = async (dir: THREE.Vector3, force: number) => {
        if (r.restart || r.motion) return;
        const next = r.restart = new Ragdoll();
        const push = dir.clone().multiplyScalar(Math.min(2, force) * .12 * r.parts.length);
        push.y += .08 * r.parts.length;
        try {
          await next.build(id, root, body, skip, ground, water, { density, push: push.toArray() });
          if (r.restart !== next) return;
          const originals = new Map(r.parts.map(p => [p.node, p.local0]));
          for (const p of next.parts) p.local0 = originals.get(p.node) ?? p.local0;
          r.let();
          r.parts = next.parts;
          r.wetBones.clear(); r.physics = next.physics; r.creature = next.creature;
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
    /* The ground under it and round it, as a height field. */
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
    // The bank may be dry at the origin. Water is sampled per bone after each step.
    /* The bones in world space (feet at the origin, heading 0): their rest pose is the pose it died in. */
    this.size = s.length() || 1; this.y0 = all.min.y;
    this.creature = p.addCreature({ id, at: [0, 0, 0], heading: 0, bones, density: opts.density ?? 0.95 });
    this.creature.ragdoll(true, { impulse: opts.push ?? [0.05 * bones.length, 0, 0.02 * bones.length] });
  }

  private edgeForces(p: Physics, poses: BonePose[], dt: number) {
    const contactPoint = new THREE.Vector3();
    const samples = poses.flatMap(({body,a,b}) => {
      const state = p.body(body);
      if (!state) return [];
      return [a,state.at,b].map(at => ({body,state,at, floor:this.floor(at[0],at[2]) ?? -Infinity}));
    });
    const bank = Math.max(...samples.map(s => s.floor));
    let total = 0, hanging = 0;
    const over = new THREE.Vector3(), supported = new THREE.Vector3();
    for (const {at,state,floor} of samples) {
      total += state.mass;
      const free = bank-floor > .35;
      if (free) hanging += state.mass;
      (free ? over : supported).addScaledVector(contactPoint.fromArray(at),state.mass);
    }
    const tipping = hanging > total*.45 && hanging < total-1e-6;
    if (tipping) over.divideScalar(hanging).sub(supported.divideScalar(total-hanging)).setY(0).normalize();
    for (const {body,at,state,floor} of samples) {
      const top = this.water?.(at[0],at[2]);
      if (top != null && at[1] <= top && top > floor) {
        const [x,y,z] = state.vel;
        const splash = this.wetBones.has(body) ? 0 : Math.max(0,-y)*.4;
        this.wetBones.add(body);
        p.push(body,[-x*dt, (8.8-3*y)*dt/3+splash,-z*dt].map(v=>v*state.mass) as Vec3,at);
      } else if (tipping && bank-floor > .35 && at[1] > floor+.1) {
        // Apply gravity at the unsupported endpoint so the supported end pivots.
        const k = state.mass*dt/3;
        p.push(body,[over.x*5*k,-9*k,over.z*5*k],at);
      }
    }
  }

  /** One frame: the engine steps and every part is put where its body is. */
  step(dt: number) {
    if (!(dt > 0) || this.settled) return;
    const elapsed = Math.min(dt, 0.1);
    if (this.motion || this.skeleton) {
      this.t += elapsed;
      this.settled = this.motion ? this.motion.step(this.t,elapsed,this.floor) : !this.skeleton!.step(elapsed,this.floor);
      return;
    }
    const p = this.physics, c = this.creature;
    if (!p || !c) return;
    const count = Math.ceil(elapsed * 60);
    for (let i = 0; i < count; i++) p.step(elapsed / count);
    this.t += elapsed;
    const poses = c.bones(), root = poses[0];
    this.edgeForces(p, poses, elapsed);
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
    if (this.still > 1.2 || this.t >= 15 - 1e-6) {
      this.let();
      if (this.dissolve) { this.motion = this.dissolve(); this.t = 0; }
      else this.settled = true;
    }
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
  cancel() {
    this.releaseHit?.(); this.restart = undefined; this.let();
    this.skeleton?.undo(); this.skeleton = undefined;
    this.motion?.undo(); this.motion = undefined;
  }
  private let() { this.physics?.dispose(); this.physics = null; this.creature = null; }

  /** The parts back as they were when it died (it comes back to life). */
  undo() {
    this.cancel();
    for (const p of this.parts) { p.node.matrix.copy(p.local0); p.node.matrix.decompose(p.node.position, p.node.quaternion, p.node.scale); }
    this.parts = [];
  }
}


// Wounds runs before hurt(). Transfer the same rig to a fatal fall, so a
// shoulder already lying on the ground cannot be spawned a second time.
export type Injury = { kind: MobKind; scenario: Scenario; hit: Hit; rig?: SkeletonRig };
export const injuries = new WeakMap<THREE.Object3D, Injury>();
type FallOptions = { density?: number; push?: Vec3; kind?: MobKind; scenario?: Scenario; hit?: Hit };
const cube = new THREE.BoxGeometry();
const ivory = new THREE.MeshLambertMaterial({ color: 0xe6e0cd });

type Loose = { group: THREE.Group; flight: Fragment; meshes: THREE.Mesh[] };
function toss(meshes: THREE.Mesh[], parent: THREE.Object3D, index: number, dir: Vector, power: number): Loose {
  const bounds = new THREE.Box3(), group = new THREE.Group(), copies: THREE.Mesh[] = [];
  group.name = "bone_cluster";
  for (const m of meshes) {
    const copy = new THREE.Mesh(m.geometry, m.material);
    copy.name = m.name;
    m.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
    group.add(copy); copies.push(copy);
    m.visible = false;
  }
  const mid = bounds.setFromObject(group).getCenter(new THREE.Vector3());
  for (const piece of group.children) piece.position.sub(mid);
  group.updateMatrixWorld(true);
  group.matrixAutoUpdate = false;
  group.matrix.makeTranslation(mid).premultiply(parent.matrixWorld.clone().invert());
  parent.add(group);
  group.updateMatrixWorld(true);
  return { group, meshes: copies, flight: launchFragment(mid.toArray(), dir, index, power) };
}

function advanceLoose(piece: Loose, dt: number, ground: Ground) {
  const { flight, group, meshes } = piece;
  if (flight.settled) return;
  const rotation = new THREE.Matrix4(), transform = new THREE.Matrix4(), angles = new THREE.Euler();
  stepFragment(flight, dt, f => {
    rotation.makeRotationFromEuler(angles.set(...f.rotation, "YXZ"));
    const [x,,z] = f.position;
    // The corner of a combined bounding box can be empty space between
    // ribs. Use the lowest actual support vertex of each oriented box.
    let low = Infinity;
    for (const m of meshes) {
      const e = transform.multiplyMatrices(rotation,m.matrix).elements;
      const { min, max } = m.geometry.boundingBox!;
      low = Math.min(low, e[13] + e[1]*(e[1]>0?min.x:max.x) + e[5]*(e[5]>0?min.y:max.y) + e[9]*(e[9]>0?min.z:max.z));
    }
    return (ground(x,z) ?? 0) - low;
  });
  rotation.makeRotationFromEuler(angles.set(...flight.rotation, "YXZ")).setPosition(...flight.position);
  group.matrix.copy(group.parent!.matrixWorld).invert().multiply(rotation);
  group.updateMatrixWorld(true);
}

export class SkeletonRig {
  state = createSkeleton();
  private pieces = new Map<THREE.Mesh, BoneId>();
  private replacements: THREE.Mesh[] = [];
  private originals: THREE.Mesh[] = [];
  private loose: Loose[] = [];
  private parent: THREE.Object3D;

  constructor(body: THREE.Object3D, parent: THREE.Object3D, skip: readonly THREE.Object3D[] = []) {
    this.parent = parent;
    body.updateWorldMatrix(true,true);
    const meshes: THREE.Mesh[] = [];
    body.traverseVisible(m => {
      if (!(m instanceof THREE.Mesh)) return;
      for (let p: THREE.Object3D | null = m; p; p = p.parent)
        if (skip.includes(p) || /^wound/.test(p.name)) return;
      meshes.push(m);
    });
    const authored = new Set(meshes.map(m => boneForZone(m.name || m.parent?.name || "")));
    for (const m of meshes) {
      const name = m.name || m.parent?.name || "";
      const id = boneForZone(name, m.position.x >= 0);
      this.originals.push(m);
      // Solid imported parts have no individual rib/forearm surfaces. Split
      // just these boxes in their own local frame, retaining authored detail elsewhere.
      const solid = m.geometry.type === "BoxGeometry" && !m.children.length && m.parent;
      const chest = /chest|ribcage|torso|body/i.test(name) && !meshes.some(o => /rib.*\d/i.test(o.name));
      const lower = id.replace("_upper","_lower") as BoneId;
      const limb = /^(arm|leg).*upper/.test(id) && !authored.has(lower) && !/upper/i.test(name);
      const head = id === "skull" && !authored.has("jaw") && /head|skull/i.test(name);
      if (!solid || !(chest || limb || head)) { this.pieces.set(m,id); continue; }
      m.geometry.computeBoundingBox();
      const size = m.geometry.boundingBox!.getSize(new THREE.Vector3());
      const mid = m.geometry.boundingBox!.getCenter(new THREE.Vector3());
      const add = (part: BoneId, x: number, y: number, w: number, h: number, d = 1) => {
        const block = new THREE.Mesh(cube, ivory);
        block.name = part;
        block.position.set(x*size.x, y*size.y, 0).add(mid).applyMatrix4(m.matrix);
        block.quaternion.copy(m.quaternion);
        block.scale.set(w,h,d).multiply(size).multiply(m.scale);
        m.parent!.add(block); block.updateMatrixWorld(true);
        this.pieces.set(block, part); this.replacements.push(block);
      };
      if (chest) {
        add("spine_upper", 0,.15,.15,.5,.5);
        add("neck",0,.45,.18,.1,.45);
        add("spine_lower",0,-.2,.15,.2,.45);
        add("pelvis",0,-.4,.78,.2,.8);
        for (const side of [-1,1]) for (let row=1; row<=3; row++)
          add(boneForZone("chest",side>0,row), side*.28,.495-row*.17,.42,.092,.86);
      } else if (limb) {
        add(id,0,.25,1,.5); add(lower,0,-.25,.9,.5,.9);
      } else {
        add("skull",0,.1,1,.8); add("jaw",0,-.4,.85,.2,.9);
      }
      m.visible = false;
    }
  }

  hit(hit: Hit) {
    const result = applySkeletonHit(this.state,hit);
    this.release(hit.direction ?? [0,0,1], result.heavy ? 6 : hit.impact ?? 1);
    return result;
  }
  impact(speed: number, normal: Vector, zone: string) {
    applySkeletonImpact(this.state,speed,normal,zone);
    if (this.state.collapsed) this.release(normal, speed*.35);
  }
  collapse(direction: Vector, power: number) {
    collapseSkeleton(this.state);
    this.release(direction, power);
  }
  private release(direction: Vector, power: number) {
    this.parent.updateWorldMatrix(true,false);
    for (const ids of boneClusters(this.state)) {
      if (!this.state.collapsed && ids.includes("pelvis")) continue;
      const parts: THREE.Mesh[] = [];
      for (const [mesh,id] of this.pieces) {
        if (!mesh.visible || !ids.includes(id)) continue;
        mesh.updateWorldMatrix(true,false);
        parts.push(mesh);
      }
      if (parts.length) {
        const piece = toss(parts,this.parent,boneIds.indexOf(ids[0]!),direction,power);
        this.loose.push(piece);
      }
    }
  }
  step(dt: number, floor: Ground) {
    for (const piece of this.loose) advanceLoose(piece,dt,floor);
    return this.loose.some(p => !p.flight.settled);
  }
  kick(dir: Vector, force: number) {
    this.loose.forEach(({flight},i) => {
      const next = launchFragment(flight.position,dir,i,Math.min(3,force));
      Object.assign(flight,next,{ rotation: flight.rotation });
    });
  }
  undo() {
    for (const {group} of this.loose) group.removeFromParent();
    for (const m of this.replacements) m.removeFromParent();
    for (const m of this.originals) m.visible = true;
    this.loose = [];
  }
}

type SpecialPlan = Exclude<DeathPlan, { motion: "bones" | "limp" }> | { motion: "dissolve" };
const effectColors = { ash: 0x383331, puff: 0xb7c6ac, dust: 0x94795e, iron: 0x696963, violet: 0xb844ff };
type Effect = keyof typeof effectColors;

/** Roll around the original pose. Recompute contact from the lowest visible
 * corner each frame, including curled legs and changes to a creeper's volume. */
class MobMotion {
  private body: THREE.Object3D;
  private plan: SpecialPlan;
  private home: THREE.Matrix4;
  private legs: { node: THREE.Object3D; q: THREE.Quaternion; side: number }[] = [];
  private meshes: THREE.Mesh[] = [];
  private arms: Loose[] = [];
  private parent: THREE.Object3D;
  private particles?: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private box = new THREE.Box3();
  private part = new THREE.Box3();
  private char?: THREE.MeshLambertMaterial;
  private skins = new Map<THREE.Mesh, THREE.Mesh["material"]>();
  private height: number;
  private origin = new THREE.Vector3();

  constructor(body: THREE.Object3D, plan: SpecialPlan, skip: readonly THREE.Object3D[]) {
    this.plan = plan; this.body = body; this.parent = body.parent ?? body;
    body.updateWorldMatrix(true,true);
    this.home = body.matrix.clone();
    const arms: THREE.Mesh[][] = [[],[]];
    body.traverseVisible(node => {
      let leg = false, arm = false;
      for (let p: THREE.Object3D | null = node; p && p !== body; p = p.parent) {
        if (skip.includes(p) || /^wound/.test(p.name)) return;
        arm ||= /arm|shoulder|elbow|hand/i.test(p.name);
        leg ||= p !== node && /leg|femur/i.test(p.name);
      }
      if (plan.motion === "curl" && !leg && /leg|femur/i.test(node.name)) {
        this.legs.push({ node, q: node.quaternion.clone(), side: Math.sign(node.position.x) || (/left|leg_?l/i.test(node.name) ? 1 : -1) });
      }
      if (!(node instanceof THREE.Mesh)) return;
      if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
      if (plan.motion === "topple" && plan.crack && arm)
        arms[node.getWorldPosition(new THREE.Vector3()).x < body.matrixWorld.elements[12] ? 0 : 1]!.push(node);
      this.meshes.push(node);
    });
    this.measure();
    this.height = this.box.getSize(new THREE.Vector3()).y || 1;
    for (const [i,parts] of arms.entries()) if (parts.length) {
      const piece = toss(parts,this.parent,i,[i*2-1,0,0],2);
      piece.group.name = "iron_arm";
      this.arms.push(piece);
    }
  }

  private measure() {
    this.body.updateWorldMatrix(true,true);
    this.box.makeEmpty();
    for (const m of this.meshes) if (m.visible) this.box.union(this.part.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld));
  }

  private scatter(kind: Effect, age: number) {
    const count = kind === "puff" ? 9 : 28;
    if (!this.particles) {
      this.box.getCenter(this.origin);
      if (kind === "dust" || kind === "iron") this.origin.y = this.box.min.y;
      const fx = this.particles = new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial({ color: effectColors[kind] }),count);
      fx.name = "death_" + kind;
      fx.frustumCulled = false; fx.raycast = () => {};
      this.parent.add(fx);
    }
    const fx = this.particles, m = new THREE.Matrix4(), inv = this.parent.matrixWorld.clone().invert();
    const t = Math.min(1,age/.85), h = this.height;
    for (let i=0;i<count;i++) {
      const a = i*2.4, radius = h*(.08 + t*(.2 + (i%5)*.07));
      const lift = kind === "ash" ? -.45*t*t : kind === "violet" ? (i%9-4)*.16*t : .24*t;
      const size = h*(kind === "ash" ? .085 : .045)*(1-t);
      m.makeScale(size,size,size).setPosition(this.origin.x+radius*Math.cos(a),this.origin.y+h*(lift+.13*Math.sin(Math.PI*t)),this.origin.z+radius*Math.sin(a));
      fx.setMatrixAt(i,m.premultiply(inv));
    }
    fx.instanceMatrix.needsUpdate = true;
    fx.visible = t < 1;
  }

  step(t: number, dt: number, ground: Ground) {
    const p = this.plan, body = this.body;
    const duration = p.motion === "topple" ? p.duration : p.motion === "curl" ? .6 : .48;
    const u = Math.min(1,t/duration), ease = u*u*(3-2*u);
    this.home.decompose(body.position,body.quaternion,body.scale);
    let lift = 0;
    if (p.motion === "curl") {
      body.rotateZ(p.roll*ease);
      lift = .27*Math.sin(Math.PI*u);
      for (const [i,leg] of this.legs.entries()) {
        const twitch = .32*Math.sin(p.twitch*t+i)*Math.exp(-3*t);
        leg.node.quaternion.copy(leg.q);
        leg.node.rotateZ(-leg.side*(2.12*ease+twitch));
      }
    } else if (p.motion === "topple") {
      const bounce = Math.max(0,t-duration);
      body.rotateZ(-p.side*(Math.PI/2*ease - Math.sin(bounce*19)*Math.exp(-bounce*7)*.12));
      if (p.crack) body.scale.y *= 1-.31*ease;
      for (const a of this.arms) advanceLoose(a,dt,ground);
    } else if (p.motion === "slump") {
      body.rotateX(ease*1.39);
      body.scale.y *= 1-.34*ease;
    } else if (p.motion === "ash") {
      body.scale.multiplyScalar(1+p.swell*Math.min(1,2*u));
      if (u >= .5) {
        if (!this.char) {
          this.char = new THREE.MeshLambertMaterial({color:effectColors.ash});
          for (const m of this.meshes) { this.skins.set(m,m.material); m.material = this.char; }
        }
        body.scale.y *= Math.max(.001,2-2*u);
      }
    }
    this.measure();
    if (p.motion !== "dissolve" && !this.box.isEmpty()) {
      const at = this.box.getCenter(new THREE.Vector3());
      const y = ground(at.x,at.z);
      if (y !== null) {
        const shift = new THREE.Vector3(0,y-this.box.min.y+lift*this.height,0);
        this.box.translate(shift);
        if (body.parent) shift.applyMatrix3(new THREE.Matrix3().setFromMatrix4(body.parent.matrixWorld).invert());
        body.position.add(shift); body.updateMatrixWorld(true);
      }
    }
    if (p.motion === "dissolve" || (p.motion === "ash" && u >= .5)) {
      this.scatter(p.motion === "ash" ? "ash" : "violet",p.motion === "ash" ? t-duration*.5 : t);
      if (u >= 1 || p.motion === "dissolve") for (const m of this.meshes) m.visible = false;
    } else if (p.motion === "slump") this.scatter("puff",t);
    else if (p.motion === "topple" && u >= 1 && (p.thud || p.crack)) this.scatter(p.thud ? "dust" : "iron",t-duration);
    return t >= duration+1.45 && this.arms.every(a=>a.flight.settled);
  }

  undo() {
    this.home.decompose(this.body.position,this.body.quaternion,this.body.scale);
    for (const {node,q} of this.legs) node.quaternion.copy(q);
    for (const m of this.meshes) m.visible = true;
    for (const [m,skin] of this.skins) m.material = skin;
    this.char?.dispose();
    for (const a of this.arms) a.group.removeFromParent();
    this.particles?.removeFromParent(); this.particles?.material.dispose(); this.particles?.dispose();
    this.body.updateMatrixWorld(true);
  }
}
