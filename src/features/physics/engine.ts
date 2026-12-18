/**
 * ⚙ PHYSICS: the engine behind `api.ts`. Rapier (Rust compiled to WebAssembly) does the solving; this file gives it
 * our units and our words: creatures from skeletons, ragdolls with joint limits, blocks, water, sight rays, the live
 * settings. Measured against cannon-es and a plain-JS engine of our own with 8 creatures on a block world: Rapier
 * 1.4 ms a step, ours 2.1 ms (and no turning bodies), cannon-es 22 ms and it dropped a creature through the floor.
 *
 * Load it only where it is used (`await import("@/features/physics/engine")`): Rapier is about 2 MB.
 * Runs in Node as it is (`tests/physics.mjs`).
 */
import RAPIER from "@dimforge/rapier3d-compat";
import type { Collider, ImpulseJoint, RigidBody, World } from "@dimforge/rapier3d-compat";
import { DEFAULT_SETTINGS, clampSetting, sizedBones } from "./api.ts";
import type {
  BodyId, BodySpec, BodyState, BonePose, BoneSpec, ColliderSpec, Creature, CreatureSpec, JointId, JointSpec, JointState,
  Physics, PhysicsEvent, Quat, RayHit, RayOptions, SettingKey, Settings, Stats, Vec3, Water,
} from "./api.ts";

/* ───────────────────────── Small maths ───────────────────────── */

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Vec3, or: Vec3 = [0, 1, 0]): Vec3 => { const l = len(a); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : or; };
const qmul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const dot4 = (a: Quat, b: Quat) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const qinv = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
const qrot = (q: Quat, v: Vec3): Vec3 => { const u: Vec3 = [q[0], q[1], q[2]], t = mul(cross(u, v), 2); return add(add(v, mul(t, q[3])), cross(u, t)); };
const qaxis = (axis: Vec3, angle: number): Quat => { const s = Math.sin(angle / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; };
const qnorm = (q: Quat): Quat => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
/** The shortest turn taking unit a to unit b. */
function qFromTo(a: Vec3, b: Vec3): Quat {
  const d = dot(a, b);
  if (d < -0.999999) { const o = unit(cross(Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], a)); return [o[0], o[1], o[2], 0]; }
  const c = cross(a, b); return qnorm([c[0], c[1], c[2], 1 + d]);
}
const qyaw = (h: number): Quat => qaxis([0, 1, 0], h);
const yawOf = (q: Quat) => { const v = qrot(q, [1, 0, 0]); return Math.atan2(-v[2], v[0]); };
const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const V = (v: { x: number; y: number; z: number }): Vec3 => [v.x, v.y, v.z];
const Q = (q: { x: number; y: number; z: number; w: number }): Quat => [q.x, q.y, q.z, q.w];
const xyz = (v: Vec3) => ({ x: v[0], y: v[1], z: v[2] });
const xyzw = (q: Quat) => ({ x: q[0], y: q[1], z: q[2], w: q[3] });

/** The fixed step: every `step(dt)` is cut into these. */
export const STEP = 1 / 60;
const MOST_STEPS = 5;
/** Rapier runs twice inside each step: at once a step, a ragdoll thrown down stairs had its joints pulled 0.18 block apart; at twice, 0.035. */
const SUB = 2;
/** Water's pull on what moves through it, per second at full depth. */
const WATER_DRAG = 4;
/** Rapier's joint axes by number (its enum is not exported): turning round the joint's own x, y, z. */
const ANG_X = 3, ANG_Y = 4, ANG_Z = 5;
/** A ball joint's swing is held per axis (a box, not a cone): this share of it each way keeps the corners inside. */
const SWING_SHARE = 0.75;

/**
 * Solid blocks merged into as few boxes as cover them exactly: runs along x, joined along z, then along y.
 * Returns [x0, y0, z0, x1, y1, z1] (max not included). Pure: `tests/physics.mjs` checks it covers every block once.
 */
export function boxesOf(solid: (x: number, y: number, z: number) => boolean, min: Vec3, max: Vec3): number[][] {
  const [x0, y0, z0] = min.map(Math.floor) as Vec3, [x1, y1, z1] = max.map(Math.ceil) as Vec3;
  let layerPrev = new Map<string, number[]>();
  const out: number[][] = [];
  for (let y = y0; y < y1; y++) {
    let rowPrev = new Map<string, number[]>();
    const layer: number[][] = [];
    for (let z = z0; z < z1; z++) {
      const row = new Map<string, number[]>();
      for (let x = x0; x < x1; x++) {
        if (!solid(x, y, z)) continue;
        let e = x + 1; while (e < x1 && solid(e, y, z)) e++;
        const k = x + ":" + e, before = rowPrev.get(k);
        if (before) { before[5] = z + 1; row.set(k, before); } else { const b = [x, y, z, e, y + 1, z + 1]; layer.push(b); row.set(k, b); }
        x = e;
      }
      rowPrev = row;
    }
    const now = new Map<string, number[]>();
    for (const b of layer) {
      const k = b[0] + ":" + b[2] + ":" + b[3] + ":" + b[5], before = layerPrev.get(k);
      if (before) { before[4] = y + 1; now.set(k, before); } else { out.push(b); now.set(k, b); }
    }
    layerPrev = now;
  }
  return out;
}

type Sample = { p: Vec3; r: number; vol: number; mass: number };
type BodyRec = { id: BodyId; rb: RigidBody; owner?: string; name?: string; samples: Sample[]; inertia: number; wet: boolean; reach: number; noWater?: boolean };
type ColRec = { body: BodyId | null; owner?: string; tag?: string; sensor?: boolean };
type JointRec = {
  id: JointId; spec: JointSpec; j: ImpulseJoint; a: BodyRec; b: BodyRec;
  /** inv(qa)·qb at rest; the child's rest line and the hinge axis in a's frame; the anchor in b's frame. */
  rel0: Quat; dirA: Vec3; axisA: Vec3; anchorB: Vec3;
  /** Its limits are in Rapier's solver (firm under load); else they are held by `holdJoints`, softly. */
  native: boolean;
};
type Want = { vel: Vec3; y?: number; y0?: number };
type CreatureRec = {
  spec: CreatureSpec; alive: BodyId | null; bones: BodyId[]; jointIds: (JointId | null)[]; want: Want; heading: number; q0: Quat; origin: Vec3;
  api: Creature;
};

function volumeOf(c: ColliderSpec): number {
  const s = c.shape;
  if (s.kind === "ball") return (4 / 3) * Math.PI * s.radius ** 3;
  if (s.kind === "capsule") return Math.PI * s.radius ** 2 * len(sub(s.b, s.a)) + (4 / 3) * Math.PI * s.radius ** 3;
  return 8 * s.half[0] * s.half[1] * s.half[2];
}
/** Points that stand for the collider in water: where, how big, how much of it each is. */
function samplesOf(c: ColliderSpec): Sample[] {
  const s = c.shape, vol = volumeOf(c), d = c.density ?? 1;
  if (s.kind === "ball") return [{ p: s.at ?? [0, 0, 0], r: s.radius, vol, mass: vol * d }];
  if (s.kind === "capsule") {
    const n = Math.max(2, Math.min(5, Math.ceil(len(sub(s.b, s.a)) / (2 * s.radius)) + 1));
    return Array.from({ length: n }, (_, i) => ({ p: add(s.a, mul(sub(s.b, s.a), i / (n - 1))), r: s.radius, vol: vol / n, mass: (vol * d) / n }));
  }
  const out: Sample[] = [], r = Math.min(...s.half), q = s.rot ?? [0, 0, 0, 1], at = s.at ?? [0, 0, 0];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1])
    out.push({ p: add(at, qrot(q, [sx * (s.half[0] - r / 2), sy * (s.half[1] - r / 2), sz * (s.half[2] - r / 2)])), r: r / 2, vol: vol / 8, mass: (vol * d) / 8 });
  return out;
}

/** Starts the engine (loads Rapier once). */
export async function createPhysics(start: Partial<Settings> = {}): Promise<Physics> {
  await RAPIER.init();
  const settings: Settings = { ...DEFAULT_SETTINGS };
  for (const k of Object.keys(start) as SettingKey[]) settings[k] = clampSetting(k, start[k]!);
  const world: World = new RAPIER.World({ x: 0, y: -settings.gravity, z: 0 });
  world.timestep = STEP / SUB;
  const queue = new RAPIER.EventQueue(true);
  const bodies = new Map<BodyId, BodyRec>(), byHandle = new Map<number, BodyRec>(), cols = new Map<number, ColRec>();
  const joints = new Map<JointId, JointRec>(), creatures = new Map<string, CreatureRec>();
  const loose = new Set<Collider>(); // colliders that follow the live friction / bounce settings
  const listeners = new Set<(e: PhysicsEvent) => void>();
  let wetAny = false, nextId = 1, acc = 0, stepMs = 0, steps = 0, dirty = true, waters: Water[] = [];
  let ground: Collider | null = null, blocks: RigidBody | null = null, heights: Collider | null = null, boxCount = 0;
  const emit = (e: PhysicsEvent) => { for (const fn of listeners) fn(e); };
  /* Bodies of one owner never collide with each other (a ragdoll's own bones). */
  const hooks = {
    filterContactPair(c1: number, c2: number) { const a = cols.get(c1)?.owner, b = cols.get(c2)?.owner; return a !== undefined && a === b ? null : RAPIER.SolverFlags.COMPUTE_IMPULSE; },
    filterIntersectionPair() { return true; },
  };

  function colliderDesc(c: ColliderSpec) {
    const s = c.shape;
    let d;
    if (s.kind === "ball") d = RAPIER.ColliderDesc.ball(s.radius).setTranslation(...(s.at ?? [0, 0, 0]));
    else if (s.kind === "box") d = RAPIER.ColliderDesc.cuboid(...s.half).setTranslation(...(s.at ?? [0, 0, 0])).setRotation(xyzw(s.rot ?? [0, 0, 0, 1]));
    else {
      const ab = sub(s.b, s.a), l = len(ab), mid = mul(add(s.a, s.b), 0.5);
      d = l < 1e-5 ? RAPIER.ColliderDesc.ball(s.radius).setTranslation(...mid)
        : RAPIER.ColliderDesc.capsule(l / 2, s.radius).setTranslation(...mid).setRotation(xyzw(qFromTo([0, 1, 0], unit(ab))));
    }
    return d.setDensity(c.density ?? 1).setFriction(c.friction ?? settings.friction).setRestitution(c.bounce ?? settings.bounciness).setSensor(!!c.sensor);
  }

  function addBody(spec: BodySpec): BodyId {
    const desc = spec.kind === "fixed" ? RAPIER.RigidBodyDesc.fixed() : spec.kind === "kinematic" ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.dynamic();
    desc.setTranslation(...spec.at).setRotation(xyzw(spec.rot ?? [0, 0, 0, 1])).setLinvel(...(spec.vel ?? [0, 0, 0]))
      .setLinearDamping(spec.linearDamping ?? 0).setAngularDamping(spec.angularDamping ?? 0.05).setGravityScale(spec.gravityScale ?? 1).setCcdEnabled(!!spec.bullet);
    const rb = world.createRigidBody(desc), id = nextId++;
    const rec: BodyRec = { id, rb, owner: spec.owner, name: spec.name, samples: [], inertia: 0, wet: false, reach: 0 };
    for (const c of spec.colliders) {
      const d = colliderDesc(c);
      if (spec.owner !== undefined) d.setActiveHooks(RAPIER.ActiveHooks.FILTER_CONTACT_PAIRS);
      if (spec.events) d.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
      const col = world.createCollider(d, rb);
      cols.set(col.handle, { body: id, owner: spec.owner, tag: c.tag, sensor: !!c.sensor });
      if (c.friction === undefined && c.bounce === undefined) loose.add(col);
      if (!c.sensor) for (const s of samplesOf(c)) { rec.samples.push(s); rec.reach = Math.max(rec.reach, len(s.p) + s.r); }
    }
    rec.inertia = Math.max(1e-6, rec.samples.reduce((m, s) => m + s.mass, 0) * (rec.reach * rec.reach / 3 + 1e-3));
    bodies.set(id, rec); byHandle.set(rb.handle, rec); dirty = true;
    return id;
  }
  function removeBody(id: BodyId) {
    const rec = bodies.get(id); if (!rec) return;
    for (const [jid, j] of joints) if (j.a === rec || j.b === rec) joints.delete(jid);
    for (let i = 0; i < rec.rb.numColliders(); i++) { const c = rec.rb.collider(i); cols.delete(c.handle); loose.delete(c); }
    byHandle.delete(rec.rb.handle); bodies.delete(id); world.removeRigidBody(rec.rb); dirty = true;
  }
  const stateOf = (rec: BodyRec): BodyState => ({ at: V(rec.rb.translation()), rot: Q(rec.rb.rotation()), vel: V(rec.rb.linvel()), spin: V(rec.rb.angvel()), asleep: rec.rb.isSleeping(), mass: rec.rb.mass() });
  function setBody(id: BodyId, to: Partial<Pick<BodyState, "at" | "rot" | "vel" | "spin">>) {
    const rb = bodies.get(id)?.rb; if (!rb) return;
    if (to.at) rb.setTranslation(xyz(to.at), true);
    if (to.rot) rb.setRotation(xyzw(to.rot), true);
    if (to.vel) rb.setLinvel(xyz(to.vel), true);
    if (to.spin) rb.setAngvel(xyz(to.spin), true);
    dirty = true;
  }

  /* ── Joints ── */
  function addJoint(spec: JointSpec): JointId {
    const a = bodies.get(spec.a), b = bodies.get(spec.b);
    if (!a || !b) throw new Error("physics: a joint needs two bodies that exist");
    const qa = Q(a.rb.rotation()), qb = Q(b.rb.rotation());
    const la = qrot(qinv(qa), sub(spec.at, V(a.rb.translation()))), lb = qrot(qinv(qb), sub(spec.at, V(b.rb.translation())));
    const axisW: Vec3 = spec.kind === "hinge" ? unit(spec.axis) : [0, 1, 0];
    /* The rest line of a ball joint: from the joint out along the child (to its centre). */
    const dirW = unit(sub(V(b.rb.translation()), spec.at), axisW);
    /* Limits inside the solver need both bodies turned the same way when the joint is made (a ragdoll's bones are). */
    const same = Math.abs(dot4(qa, qb)) > 0.9999, limitedBall = spec.kind === "ball" && (spec.swing !== undefined || spec.twist !== undefined);
    let data, native = spec.kind !== "ball";
    if (spec.kind === "ball" && limitedBall && same) { data = RAPIER.JointData.generic(xyz(la), xyz(lb), xyz(qrot(qinv(qa), dirW)), RAPIER.JointAxesMask.X | RAPIER.JointAxesMask.Y | RAPIER.JointAxesMask.Z); native = true; }
    else if (spec.kind === "ball") data = RAPIER.JointData.spherical(xyz(la), xyz(lb));
    else if (spec.kind === "fixed") data = RAPIER.JointData.fixed(xyz(la), xyzw(qinv(qa)), xyz(lb), xyzw(qinv(qb)));
    else {
      data = RAPIER.JointData.revolute(xyz(la), xyz(lb), xyz(qrot(qinv(qa), axisW)));
    }
    const j = world.createImpulseJoint(data, a.rb, b.rb, true);
    if (spec.kind === "hinge" && (spec.min !== undefined || spec.max !== undefined)) (j as unknown as { setLimits(min: number, max: number): void }).setLimits(spec.min ?? -Math.PI, spec.max ?? Math.PI);
    j.setContactsEnabled(false);
    if (spec.kind === "ball" && native) {
      const raw = (j as unknown as { rawSet: { jointSetLimits(h: number, axis: number, min: number, max: number): void } }).rawSet, sw = (spec.swing ?? Math.PI) * SWING_SHARE, tw = spec.twist ?? Math.PI;
      if (tw < Math.PI) raw.jointSetLimits(j.handle, ANG_X, -tw, tw);
      if (sw < Math.PI * SWING_SHARE) { raw.jointSetLimits(j.handle, ANG_Y, -sw, sw); raw.jointSetLimits(j.handle, ANG_Z, -sw, sw); }
    }
    const id = nextId++;
    joints.set(id, { id, spec, j, a, b, native, rel0: qmul(qinv(qa), qb), dirA: qrot(qinv(qa), dirW), axisA: qrot(qinv(qa), axisW), anchorB: lb });
    return id;
  }
  function removeJoint(id: JointId) { const j = joints.get(id); if (!j) return; world.removeImpulseJoint(j.j, true); joints.delete(id); }
  /** How far b has turned from rest, seen from a: its swing off the rest line and its twist round it. */
  function bend(j: JointRec) {
    const qa = Q(j.a.rb.rotation()), delta = qnorm(qmul(qmul(qinv(qa), Q(j.b.rb.rotation())), qinv(j.rel0)));
    const line = j.spec.kind === "hinge" ? j.axisA : j.dirA, now = qrot(delta, line);
    const swing = Math.acos(Math.max(-1, Math.min(1, dot(line, now))));
    const twist = wrap(2 * Math.atan2(delta[0] * line[0] + delta[1] * line[1] + delta[2] * line[2], delta[3]));
    return { qa, delta, line, now, swing, twist };
  }
  function jointState(j: JointRec): JointState {
    const b = bend(j), s = j.spec;
    if (s.kind === "ball") return { kind: "ball", swing: b.swing, twist: b.twist, angle: 0, over: Math.max(0, b.swing - (s.swing ?? Math.PI), Math.abs(b.twist) - (s.twist ?? Math.PI)) };
    if (s.kind === "hinge") return { kind: "hinge", swing: b.swing, twist: 0, angle: b.twist, over: Math.max(0, (s.min ?? -Math.PI) - b.twist, b.twist - (s.max ?? Math.PI)) };
    return { kind: "fixed", swing: b.swing, twist: b.twist, angle: 0, over: 0 };
  }
  /** Changes the two bodies' relative spin by dw (world), each taking the share its weight allows. */
  function spinApart(j: JointRec, dw: Vec3) {
    const aMoves = j.a.rb.isDynamic(), ia = j.a.inertia, ib = j.b.inertia, sb = aMoves ? ia / (ia + ib) : 1;
    j.b.rb.setAngvel(xyz(add(V(j.b.rb.angvel()), mul(dw, sb))), true);
    if (aMoves) j.a.rb.setAngvel(xyz(sub(V(j.a.rb.angvel()), mul(dw, 1 - sb))), true);
  }
  /** After each step: ball joints kept inside their swing and twist, and every joint sprung towards rest by its stiffness. */
  function holdJoints() {
    for (const j of joints.values()) {
      const s = j.spec; if (s.kind === "fixed") continue;
      if (j.a.rb.isSleeping() && j.b.rb.isSleeping()) continue;
      const stiff = s.stiffness ?? settings.jointStiffness;
      const limited = !j.native && s.kind === "ball" && (s.swing !== undefined || s.twist !== undefined);
      if (!limited && stiff <= 0) continue;
      const b = bend(j), wrel = sub(V(j.b.rb.angvel()), V(j.a.rb.angvel()));
      /* Past a limit by `over`, turning round n: the spin that way is stopped and turned back. (Never by moving the
         bone itself: put back by hand each step, a ragdoll lost its grip on the ground and slid for ever.) */
      const back = (n: Vec3, over: number) => { const sp = dot(wrel, n), want = -Math.min(over * 0.3 / STEP, 6); if (sp > want) spinApart(j, mul(n, want - sp)); };
      const lineW = qrot(b.qa, b.line), nowW = qrot(b.qa, b.now);
      if (limited && s.kind === "ball") {
        if (s.swing !== undefined && b.swing > s.swing) back(unit(cross(lineW, nowW), [1, 0, 0]), b.swing - s.swing);
        if (s.twist !== undefined && Math.abs(b.twist) > s.twist) back(mul(nowW, Math.sign(b.twist)), Math.abs(b.twist) - s.twist);
      }
      if (stiff > 0) {
        /* A spring back to rest, and a brake on the joint's own spin. */
        const w = Math.max(-1, Math.min(1, b.delta[3])), ang = wrap(2 * Math.acos(w)), ax = unit([b.delta[0], b.delta[1], b.delta[2]], [0, 0, 0]);
        const axisW = qrot(b.qa, ax), now = sub(V(j.b.rb.angvel()), V(j.a.rb.angvel()));
        spinApart(j, add(mul(axisW, -stiff * stiff * 240 * ang * STEP), mul(now, -Math.min(1, stiff * 14 * STEP))));
      }
    }
  }

  /* ── Water ── */
  function soak() {
    const rho = settings.waterDensity, g = settings.gravity;
    for (const rec of bodies.values()) {
      const rb = rec.rb; if (!rb.isDynamic() || rec.noWater || !rec.samples.length) continue;
      const p = V(rb.translation());
      let near: Water | null = null;
      for (const w of waters) if (p[1] - rec.reach < w.max[1] && p[1] + rec.reach > w.min[1] && p[0] + rec.reach > w.min[0] && p[0] - rec.reach < w.max[0] && p[2] + rec.reach > w.min[2] && p[2] - rec.reach < w.max[2]) { near = w; break; }
      if (rec.wet) rb.resetForces(false);
      if (!near) { if (rec.wet) { rec.wet = false; emit({ type: "splash", into: false, body: rec.id, owner: rec.owner, at: p, speed: len(V(rb.linvel())) }); } continue;
      }
      if (rb.isSleeping()) continue;
      const q = Q(rb.rotation()), v = V(rb.linvel()), w = V(rb.angvel());
      let under = 0;
      for (const s of rec.samples) {
        const off = qrot(q, s.p), at = add(p, off);
        if (at[0] < near.min[0] || at[0] > near.max[0] || at[2] < near.min[2] || at[2] > near.max[2] || at[1] + s.r < near.min[1]) continue;
        const frac = Math.max(0, Math.min(1, (near.max[1] - (at[1] - s.r)) / (2 * s.r)));
        if (frac <= 0) continue;
        under += frac;
        const pv = add(v, cross(w, off)), k = Math.min(0.5 * s.mass, WATER_DRAG * STEP * frac * rho * s.vol); // drag is the water's weight, not the body's
        rb.addForceAtPoint({ x: (-pv[0] * k) / STEP, y: (-pv[1] * k) / STEP + rho * g * s.vol * frac, z: (-pv[2] * k) / STEP }, xyz(at), true);
      }
      const wet = under > 0;
      if (wet !== rec.wet) { rec.wet = wet; emit({ type: "splash", into: wet, body: rec.id, owner: rec.owner, at: [p[0], near.max[1], p[2]], speed: len(v) }); }
      if (wet) wetAny = true;
      if (wet) rb.setAngvel(xyz(mul(w, 1 - Math.min(0.5, 2 * STEP * (under / rec.samples.length)))), true);
    }
  }

  /* ── Creatures ── */
  const capOf = (b: BoneSpec, density: number): ColliderSpec => ({ shape: { kind: "capsule", a: b.a, b: b.b, radius: b.radius }, density, friction: 0, bounce: 0, tag: b.tag ?? b.name });
  function stand(c: CreatureRec, at: Vec3, heading: number, vel: Vec3 = [0, 0, 0]) {
    const d = c.spec.density ?? 0.95;
    c.alive = addBody({ kind: "dynamic", at, rot: qyaw(heading), vel, owner: c.spec.id, name: c.spec.id, bullet: true, events: true, angularDamping: 0, colliders: sizedBones(c.spec.bones).map((b) => capOf(b, d)) });
    bodies.get(c.alive)!.rb.lockRotations(true, true);
    c.heading = heading;
  }
  function limp(c: CreatureRec, hit?: { impulse: Vec3; at?: Vec3 }) {
    const rec = bodies.get(c.alive!)!, at = V(rec.rb.translation()), vel = V(rec.rb.linvel()), q0 = qyaw(c.heading), d = c.spec.density ?? 0.95;
    removeBody(c.alive!); c.alive = null; c.q0 = q0; c.origin = at;
    c.bones = sizedBones(c.spec.bones).map((b) => {
      const mid = mul(add(b.a, b.b), 0.5), half = mul(sub(b.b, b.a), 0.5);
      return addBody({ kind: "dynamic", at: add(at, qrot(q0, mid)), rot: q0, vel, owner: c.spec.id, name: b.name, events: true, angularDamping: 0.4, linearDamping: 0.02,
        colliders: [{ shape: { kind: "capsule", a: mul(half, -1), b: half, radius: b.radius }, density: d, tag: b.tag ?? b.name }] });
    });
    // Thick bounding capsules on an imported rig can give its extremities
    // many times the trunk's mass. Keep the hub stable under simultaneous pulls.
    if (c.spec.bones[0]?.balanceMass) {
      for (const id of c.bones) {
        const rb=bodies.get(id)!.rb;
        rb.setAngularDamping(5);
        rb.setLinearDamping(.6);
      }
      const loads = c.bones.map(()=>0);
      for (let i=c.bones.length-1; i>=0; i--) {
        const rb=bodies.get(c.bones[i]!)!.rb;
        const parent=c.spec.bones[i]!.parent;
        const mass=Math.max(rb.mass(),loads[i]!);
        if (mass>rb.mass()) rb.setAdditionalMass(mass-rb.mass(),true);
        if (parent>=0 && parent<i) loads[parent]=loads[parent]!+mass;
      }
    }
    c.jointIds = sizedBones(c.spec.bones).map((b, i) => {
      if (b.parent < 0 || b.parent >= i) return null;
      const A = c.bones[b.parent]!, B = c.bones[i]!, where = add(at, qrot(q0, b.a)), kind = b.joint ?? "ball";
      if (kind === "hinge") return addJoint({ kind: "hinge", a: A, b: B, at: where, axis: qrot(q0, b.axis ?? [0, 0, 1]), min: b.min ?? -1.2, max: b.max ?? 1.2 });
      if (kind === "fixed") return addJoint({ kind: "fixed", a: A, b: B, at: where });
      return addJoint({ kind: "ball", a: A, b: B, at: where, swing: b.swing ?? 0.9, twist: b.twist ?? 0.6 });
    });
    if (hit) {
      /* A blow carries the whole body (every bone gains the same speed), the bone it lands on twice that: a thin
         tail struck alone would leave at 70 blocks a second. */
      const massOf = (id: BodyId) => bodies.get(id)!.samples.reduce((m, s) => m + s.mass, 0), total = c.bones.reduce((m, id) => m + massOf(id), 0) || 1;
      const near = hit.at ? c.bones.reduce((best, id) => (len(sub(V(bodies.get(id)!.rb.translation()), hit.at!)) < len(sub(V(bodies.get(best)!.rb.translation()), hit.at!)) ? id : best)) : -1;
      for (const id of c.bones) push(id, mul(hit.impulse, (massOf(id) / total) * (id === near ? 2 : 1)));
    }
  }
  function rise(c: CreatureRec) {
    const root = bodies.get(c.bones[0]!)!, p = V(root.rb.translation()), heading = yawOf(qmul(Q(root.rb.rotation()), qinv(c.q0))) + c.heading;
    let low = Infinity; for (const id of c.bones) { const r = bodies.get(id)!; low = Math.min(low, r.rb.translation().y - r.reach); }
    for (const id of c.bones) removeBody(id);
    c.bones = []; c.jointIds = [];
    stand(c, [p[0], low, p[2]], heading);
  }
  function addCreature(spec: CreatureSpec): Creature {
    if (creatures.has(spec.id)) removeCreature(spec.id);
    const c = { spec, alive: null, bones: [], jointIds: [], want: { vel: [0, 0, 0] }, heading: spec.heading ?? 0, q0: qyaw(0), origin: spec.at } as unknown as CreatureRec;
    stand(c, spec.at, spec.heading ?? 0);
    const rbOf = () => bodies.get(c.alive ?? c.bones[0]!)!.rb;
    c.api = {
      id: spec.id,
      get ragdolled() { return c.alive === null; },
      place(at, heading) { if (c.alive === null) rise(c); setBody(c.alive!, { at, rot: qyaw(heading ?? c.heading), vel: [0, 0, 0] }); c.heading = heading ?? c.heading; },
      move(vel, heading, y) {
        c.want = { vel, y };
        if (c.alive !== null && heading !== undefined && heading !== c.heading) { c.heading = heading; bodies.get(c.alive)!.rb.setRotation(xyzw(qyaw(heading)), true); }
      },
      at: () => { if (c.alive !== null) return V(rbOf().translation()); const p = V(rbOf().translation()); return p; },
      heading: () => (c.alive !== null ? c.heading : yawOf(qmul(Q(rbOf().rotation()), qinv(c.q0))) + c.heading),
      vel: () => V(rbOf().linvel()),
      grounded: () => { const p = V(rbOf().translation()); return !!raycast(add(p, [0, 0.25, 0]), [0, -1, 0], 0.4, { skipOwners: [spec.id] }); },
      ragdoll(on, hit) { if (on === (c.alive === null)) return; if (on) limp(c, hit); else rise(c); emit({ type: "ragdoll", owner: spec.id, on }); },
      bones: (): BonePose[] => sizedBones(c.spec.bones).map((b, i) => {
        if (c.alive !== null) { const rb = rbOf(), p = V(rb.translation()), q = Q(rb.rotation()); return { name: b.name, a: add(p, qrot(q, b.a)), b: add(p, qrot(q, b.b)), rot: q, body: c.alive }; }
        const rb = bodies.get(c.bones[i]!)!.rb, p = V(rb.translation()), q = Q(rb.rotation()), half = qrot(q, mul(sub(b.b, b.a), 0.5));
        return { name: b.name, a: sub(p, half), b: add(p, half), rot: q, body: c.bones[i]! };
      }),
      joints: () => c.jointIds.filter((j): j is JointId => j !== null).map((j) => jointState(joints.get(j)!)),
      reshape(bones) {
        c.spec = { ...c.spec, bones }; if (c.alive === null) return;
        const rb = rbOf(), at = V(rb.translation()), vel = V(rb.linvel()); removeBody(c.alive); stand(c, at, c.heading, vel);
      },
      resize(bone, scale) { c.api.reshape(c.spec.bones.map((b) => (b.name === bone ? { ...b, scale } : b))); },
      bodies: () => (c.alive !== null ? [c.alive] : [...c.bones]),
    };
    creatures.set(spec.id, c);
    return c.api;
  }
  function removeCreature(id: string) {
    const c = creatures.get(id); if (!c) return;
    if (c.alive !== null) removeBody(c.alive); for (const b of c.bones) removeBody(b);
    creatures.delete(id);
  }
  function walk() {
    for (const c of creatures.values()) {
      if (c.alive === null) continue;
      const rec = bodies.get(c.alive)!, rb = rec.rb, v = rb.linvel(), w = c.want;
      if (w.y !== undefined) { const p = rb.translation(); rb.setGravityScale(0, false); rec.noWater = true; rb.setTranslation({ x: p.x, y: w.y, z: p.z }, true); rb.setLinvel({ x: w.vel[0], y: 0, z: w.vel[2] }, true); }
      else { w.y0 = w.vel[1] > 0 ? undefined : rb.translation().y; rb.setGravityScale(1, false); rec.noWater = false; rb.setLinvel({ x: w.vel[0], y: w.vel[1] > 0 && Math.abs(v.y) < 0.5 ? w.vel[1] : v.y, z: w.vel[2] }, true); }
    }
  }

  /**
   * A living creature is never lifted by another one: round bodies would ride up over each other (they did: two
   * walked down a corridor and one climbed over). Ground may still lift it (a slope, a step).
   */
  function keepDown() {
    for (const c of creatures.values()) {
      const y0 = c.want.y0; if (c.alive === null || y0 === undefined || c.want.y !== undefined) continue;
      const rb = bodies.get(c.alive)!.rb, p = rb.translation(); if (p.y <= y0 + 1e-5) continue;
      let lifted = false;
      for (let i = 0; i < rb.numColliders() && !lifted; i++) world.contactPairsWith(rb.collider(i), (o: Collider) => { const r = cols.get(o.handle); if (r?.owner !== undefined && r.owner !== c.spec.id) lifted = true; });
      if (!lifted) continue;
      const v = rb.linvel(); rb.setTranslation({ x: p.x, y: y0, z: p.z }, true); rb.setLinvel({ x: v.x, y: Math.min(0, v.y), z: v.z }, true);
    }
  }

  /* ── The still world ── */
  const still = (c: Collider) => { cols.set(c.handle, { body: null }); loose.add(c); dirty = true; return c; };
  const drop = (c: Collider | null) => { if (c) { cols.delete(c.handle); loose.delete(c); world.removeCollider(c, true); dirty = true; } };
  function setBlocks(solid: (x: number, y: number, z: number) => boolean, min: Vec3, max: Vec3) {
    if (blocks) { for (let i = 0; i < blocks.numColliders(); i++) { const c = blocks.collider(i); cols.delete(c.handle); loose.delete(c); } world.removeRigidBody(blocks); }
    blocks = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const boxes = boxesOf(solid, min, max); boxCount = boxes.length;
    for (const [x0, y0, z0, x1, y1, z1] of boxes as [number, number, number, number, number, number][])
      still(world.createCollider(RAPIER.ColliderDesc.cuboid((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2).setTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).setFriction(settings.friction).setRestitution(settings.bounciness), blocks));
    for (const b of bodies.values()) b.rb.wakeUp();
  }

  /* ── Looking ── */
  function raycast(from: Vec3, dir: Vec3, range: number, opts: RayOptions = {}): RayHit | null {
    if (dirty) { world.updateSceneQueries(); dirty = false; }
    const d = unit(dir), ray = new RAPIER.Ray(xyz(from), xyz(d)), skip = opts.skipOwners;
    const hit = world.castRayAndGetNormal(ray, range, true, undefined, undefined, undefined, undefined, (c: Collider) => {
      /* (Rapier 0.12's own "no sensors" flag also drops every moving body, so sensors are left out here.) */
      const r = cols.get(c.handle); if (!r) return true;
      return !(r.sensor && !opts.sensors) && !(opts.skipBody !== undefined && r.body === opts.skipBody) && !(skip && r.owner !== undefined && skip.includes(r.owner));
    }) as unknown as { collider: Collider; toi?: number; timeOfImpact?: number; normal: { x: number; y: number; z: number } } | null;
    if (!hit) return null;
    const t = hit.toi ?? hit.timeOfImpact ?? 0, r = cols.get(hit.collider.handle);
    return { point: add(from, mul(d, t)), normal: V(hit.normal), distance: t, body: r?.body ?? null, owner: r?.owner, tag: r?.tag };
  }
  function push(id: BodyId, impulse: Vec3, at?: Vec3) { const rb = bodies.get(id)?.rb; if (!rb) return; if (at) rb.applyImpulseAtPoint(xyz(impulse), xyz(at), true); else rb.applyImpulse(xyz(impulse), true); }

  function one() {
    world.gravity = { x: 0, y: -settings.gravity, z: 0 };
    walk();
    if (waters.length && settings.waterDensity > 0) soak(); else if (wetAny) { for (const b of bodies.values()) if (b.wet) { b.rb.resetForces(true); b.wet = false; } wetAny = false; }
    for (let i = 0; i < SUB; i++) world.step(queue, hooks);
    keepDown();
    holdJoints();
    if (listeners.size) queue.drainCollisionEvents((h1: number, h2: number, started: boolean) => {
      const a = cols.get(h1), b = cols.get(h2);
      emit({ type: "touch", started, a: a?.body ?? null, b: b?.body ?? null, ownerA: a?.owner, ownerB: b?.owner, tagA: a?.tag, tagB: b?.tag });
    }); else queue.clear();
    dirty = false; steps++;
  }

  const api: Physics = {
    settings,
    set(key, value) {
      settings[key] = clampSetting(key, value);
      if (key === "friction") for (const c of loose) c.setFriction(settings.friction);
      if (key === "bounciness") for (const c of loose) c.setRestitution(settings.bounciness);
      for (const b of bodies.values()) b.rb.wakeUp();
    },
    addBody, removeBody, setBody,
    body: (id) => { const r = bodies.get(id); return r ? stateOf(r) : null; },
    moveKinematic(id, at, rot) { const rb = bodies.get(id)?.rb; if (!rb) return; rb.setNextKinematicTranslation(xyz(at)); if (rot) rb.setNextKinematicRotation(xyzw(rot)); },
    push,
    addJoint, removeJoint,
    joint: (id) => { const j = joints.get(id); return j ? jointState(j) : null; },
    setGround(y) { drop(ground); ground = y === null ? null : still(world.createCollider(RAPIER.ColliderDesc.cuboid(4096, 4, 4096).setTranslation(0, y - 4, 0).setFriction(settings.friction).setRestitution(settings.bounciness))); },
    setBlocks,
    setHeights(f) {
      drop(heights); heights = null; if (!f) return;
      /* Rapier wants the grid by columns (x), each column its z run, centred on its middle. */
      const rows = f.nz - 1, colsN = f.nx - 1, data = new Float32Array(f.nx * f.nz);
      for (let x = 0; x < f.nx; x++) for (let z = 0; z < f.nz; z++) data[x * f.nz + z] = f.heights[z * f.nx + x] ?? 0;
      heights = still(world.createCollider(RAPIER.ColliderDesc.heightfield(rows, colsN, data, { x: colsN * f.cell, y: 1, z: rows * f.cell })
        .setTranslation(f.origin[0] + (colsN * f.cell) / 2, 0, f.origin[1] + (rows * f.cell) / 2).setFriction(settings.friction).setRestitution(settings.bounciness)));
    },
    setWater(w) { for (const b of bodies.values()) if (b.wet) b.rb.resetForces(true); waters = w.map((x) => ({ min: [...x.min] as Vec3, max: [...x.max] as Vec3 })); for (const b of bodies.values()) b.rb.wakeUp(); },
    addCreature, removeCreature,
    creature: (id) => creatures.get(id)?.api ?? null,
    step(dt) {
      const t0 = performance.now(); acc += Math.max(0, dt) * settings.timeScale;
      let n = 0; while (acc >= STEP - 1e-9 && n < MOST_STEPS) { one(); acc -= STEP; n++; }
      if (n === MOST_STEPS) acc = 0;
      if (n) stepMs = (performance.now() - t0) / n;
      return n;
    },
    raycast,
    clear(from, to, opts) { const d = sub(to, from), l = len(d); return l < 1e-6 || !raycast(from, d, l, opts); },
    on(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    stats: (): Stats => ({ bodies: bodies.size, colliders: cols.size, joints: joints.size, creatures: creatures.size, boxes: boxCount, stepMs, steps }),
    dispose() { listeners.clear(); bodies.clear(); cols.clear(); joints.clear(); creatures.clear(); queue.free(); world.free(); },
  };
  return api;
}
