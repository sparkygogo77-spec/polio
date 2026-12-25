/**
 * 🦵 LEGFIX (coordinator 70, 6 Dec 2026): a model's drawn legs reach the feet the world gives them.
 *
 * - 🕸 the orb weaver (sandbox, SPIDER's clips): the step engine plants its feet; each drawn leg (femur, tibia, silk,
 *   stone0-2: loose parts posed by the clip) is bent onto its planted foot.
 * - 🦀 the crab (and any legged creature) in the model view (J, 6 Dec, the crab on the slope: "its body is floating when
 *   its legs should be its support points and the ones on the other side should not set the height for its other half
 *   of the body it can be on multiple y levels"): the body sits at the middle of the ground under its feet, tipped with
 *   the slope, and every leg reaches its own ground (a lifted foot keeps its lift over the ground under it).
 *
 * Legs are found by their names: `<x>_legL2_femur` (loose parts, one parent) or `<x>_L2_up → _ca → _lo → _tip` (a chain
 * of joints). Arms (`AL`, `AR`) and the coxa beside a chain are left alone. Each leg is bent by FABRIK from the clip's own
 * pose, so the knees bend the way the clip bends them. Only three.js: Node tests load it as it is.
 */
import * as THREE from "three";

type Seg = { node: THREE.Object3D; a: THREE.Vector3; b: THREE.Vector3 };
export type LegChain = { name: string; side: "L" | "R"; n: number; segs: Seg[] };

const LEG = /(?:^|_)(?:leg)?([LR])(\d)(?:_([a-z]+\d*))?$/i;
const SKIP = /_mesh$|silk_?line|dragline|web|thread|strand/i;

function isAncestor(a: THREE.Object3D, b: THREE.Object3D): boolean {
  for (let p = b.parent; p; p = p.parent) if (p === a) return true;
  return false;
}

/** The vertices of a part's own meshes (not those of a later segment under it), in the part's own space. */
function ownPoints(node: THREE.Object3D, others: readonly THREE.Object3D[]): THREE.Vector3[] {
  node.updateWorldMatrix(true, true);
  const inv = node.matrixWorld.clone().invert(), out: THREE.Vector3[] = [], v = new THREE.Vector3();
  const walk = (o: THREE.Object3D) => {
    if (o !== node && others.includes(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry?.attributes.position) {
      const pos = m.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 1500));
      const to = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
      for (let i = 0; i < pos.count; i += step) out.push(v.fromBufferAttribute(pos, i).applyMatrix4(to).clone());
    }
    for (const c of o.children) walk(c);
  };
  walk(node);
  return out;
}

/** The long axis of a set of points (its two ends), by the covariance's main direction. */
function axisEnds(pts: readonly THREE.Vector3[]): [THREE.Vector3, THREE.Vector3] | null {
  if (pts.length < 2) return null;
  const m = new THREE.Vector3();
  for (const p of pts) m.add(p);
  m.divideScalar(pts.length);
  let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0;
  for (const p of pts) { const x = p.x - m.x, y = p.y - m.y, z = p.z - m.z; xx += x * x; xy += x * y; xz += x * z; yy += y * y; yz += y * z; zz += z * z; }
  let d = new THREE.Vector3(1, 0.7, 0.3).normalize();
  for (let i = 0; i < 40; i++) {
    const n = new THREE.Vector3(xx * d.x + xy * d.y + xz * d.z, xy * d.x + yy * d.y + yz * d.z, xz * d.x + yz * d.y + zz * d.z);
    if (n.lengthSq() < 1e-20) break;
    d = n.normalize();
  }
  let lo = Infinity, hi = -Infinity;
  for (const p of pts) { const t = p.clone().sub(m).dot(d); lo = Math.min(lo, t); hi = Math.max(hi, t); }
  return [m.clone().addScaledVector(d, lo), m.clone().addScaledVector(d, hi)];
}

const worldOf = (node: THREE.Object3D, local: THREE.Vector3, out = new THREE.Vector3()) => out.copy(local).applyMatrix4(node.matrixWorld);

/** Where two parts touch (world): the middle of their nearest vertices (within a little of the nearest pair). */
function touchOf(a: THREE.Object3D, b: THREE.Object3D, others: readonly THREE.Object3D[]): THREE.Vector3 | null {
  const thin = (pts: THREE.Vector3[], n: number) => (pts.length <= n ? pts : pts.filter((_, i) => i % Math.ceil(pts.length / n) === 0));
  const pa = thin(ownPoints(a, others), 500).map((v) => v.applyMatrix4(a.matrixWorld));
  const pb = thin(ownPoints(b, others), 500).map((v) => v.applyMatrix4(b.matrixWorld));
  if (!pa.length || !pb.length) return null;
  let best = Infinity;
  for (const p of pa) for (const q of pb) best = Math.min(best, p.distanceToSquared(q));
  const size = Math.min(new THREE.Box3().setFromPoints(pa).getSize(new THREE.Vector3()).length(), new THREE.Box3().setFromPoints(pb).getSize(new THREE.Vector3()).length());
  const lim = (Math.sqrt(best) + size * 0.05) ** 2, m = new THREE.Vector3();
  let n = 0;
  for (const p of pa) for (const q of pb) if (p.distanceToSquared(q) <= lim) { m.add(p).add(q); n += 2; }
  return n ? m.divideScalar(n) : null;
}

/** The legs of a model, each from its hip to its foot. Read in the pose the model is in now (any pose works). */
export function findLegs(root: THREE.Object3D, skip: readonly THREE.Object3D[] = []): LegChain[] {
  root.updateMatrixWorld(true);
  const groups = new Map<string, THREE.Object3D[]>();
  root.traverse((o) => {
    if (SKIP.test(o.name)) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (skip.includes(p)) return;
    const m = LEG.exec(o.name);
    if (!m) return;
    const k = `${m[1]!.toUpperCase()}${m[2]}`;
    groups.set(k, [...(groups.get(k) ?? []), o]);
  });
  const centre = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3());
  const out: LegChain[] = [];
  for (const [k, list] of groups) {
    /* drop a member that sits inside another member (a part's own mesh node) */
    const members = list.filter((o) => !list.some((p) => p !== o && isAncestor(p, o) && !LEG.exec(o.name)?.[3]));
    let order: THREE.Object3D[];
    const chained = members.filter((o) => members.some((p) => p !== o && isAncestor(o, p)));
    if (chained.length) {
      /* a chain of joints: the longest line of members from parent to child */
      const tops = members.filter((o) => !members.some((p) => p !== o && isAncestor(p, o)));
      let best: THREE.Object3D[] = [];
      const grow = (o: THREE.Object3D, path: THREE.Object3D[]) => {
        const next = members.filter((p) => p.parent === o || (isAncestor(o, p) && !members.some((q) => q !== p && q !== o && isAncestor(o, q) && isAncestor(q, p))));
        if (!next.length) { if (path.length > best.length) best = path; return; }
        for (const n of next) grow(n, [...path, n]);
      };
      for (const t of tops) grow(t, [t]);
      order = best;
    } else {
      /* loose parts: from the one nearest the body outwards, each next the nearest to the last */
      const at = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
      const left = [...members];
      left.sort((a, b) => at(a).distanceTo(centre) - at(b).distanceTo(centre));
      order = [left.shift()!];
      while (left.length) {
        const last = at(order.at(-1)!);
        left.sort((a, b) => at(a).distanceTo(last) - at(b).distanceTo(last));
        order.push(left.shift()!);
      }
    }
    if (order.length < 2) continue;
    const segs: Seg[] = [];
    for (let i = 0; i < order.length; i++) {
      const node = order[i]!, next = order[i + 1], prev = order[i - 1];
      if (next && isAncestor(node, next)) {
        /* a joint: from its own origin to the next joint's origin */
        const b = next.getWorldPosition(new THREE.Vector3()).applyMatrix4(node.matrixWorld.clone().invert());
        segs.push({ node, a: new THREE.Vector3(), b });
        continue;
      }
      const ends = axisEnds(ownPoints(node, order));
      if (!ends) { segs.push({ node, a: new THREE.Vector3(), b: new THREE.Vector3() }); continue; }
      let [a, b] = ends;
      const w = (v: THREE.Vector3) => worldOf(node, v);
      if (prev && isAncestor(prev, node)) {
        /* the last joint of a chain: it starts at its own origin and ends at its far end */
        const far = a.lengthSq() > b.lengthSq() ? a : b;
        segs.push({ node, a: new THREE.Vector3(), b: far });
        continue;
      }
      /* a loose part: its near end is the one toward the part before it (or away from the part after it) */
      if (next) { const n = next.getWorldPosition(new THREE.Vector3()); if (w(a).distanceTo(n) < w(b).distanceTo(n)) [a, b] = [b, a]; }
      else if (prev) { const p = prev.getWorldPosition(new THREE.Vector3()); if (w(b).distanceTo(p) < w(a).distanceTo(p)) [a, b] = [b, a]; }
      segs.push({ node, a, b });
    }
    /* 🦑 CREATURESIM (J, 7 Dec: "disconnections of the spiders joints"): two loose parts join where their meshes touch,
       not at the middle of their long axes' ends (a blocky leg's axis ends sat up to a tenth of a leg off the touch, so
       a bend turned each part about a different point and the leg came apart). */
    for (let i = 1; i < segs.length; i++) {
      const p = segs[i - 1]!, s = segs[i]!;
      if (isAncestor(p.node, s.node) || isAncestor(s.node, p.node)) continue;
      const m = touchOf(p.node, s.node, order);
      if (!m) continue;
      p.b = m.clone().applyMatrix4(p.node.matrixWorld.clone().invert());
      s.a = m.clone().applyMatrix4(s.node.matrixWorld.clone().invert());
    }
    out.push({ name: k, side: k[0] as "L" | "R", n: Number(k.slice(1)), segs });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** A leg's joints as posed now (hip … foot). A joint between two loose parts is the middle of their ends. */
export function jointsOf(leg: LegChain): THREE.Vector3[] {
  const j: THREE.Vector3[] = [];
  leg.segs.forEach((s, i) => {
    s.node.updateWorldMatrix(true, false);
    const a = worldOf(s.node, s.a);
    if (i === 0) j.push(a);
    else j[i]!.add(a).multiplyScalar(0.5);
    j.push(worldOf(s.node, s.b));
  });
  return j;
}
/** Where a leg's foot is drawn now. */
export function footOf(leg: LegChain): THREE.Vector3 {
  const s = leg.segs.at(-1)!;
  s.node.updateWorldMatrix(true, false);
  return worldOf(s.node, s.b);
}

/* Scratch for the per-frame maths, used within one step and never kept or handed out. `setWorld` writes _m, _inv, _p, _q
   and _s, so its callers pass it others. */
const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _dir = new THREE.Vector3(), _tmp = new THREE.Vector3(), _v0 = new THREE.Vector3(), _turn = new THREE.Quaternion();
const UP: Readonly<THREE.Vector3> = new THREE.Vector3(0, 1, 0);

/** FABRIK: moves the joints `p` in place so the last reaches `to` (as near as the leg's length allows), the first kept. */
function fabrik(p: THREE.Vector3[], to: THREE.Vector3, len: readonly number[]): THREE.Vector3[] {
  const base = _v0.copy(p[0]!), end = p[p.length - 1]!;
  let total = 0;
  for (const l of len) total += l;
  if (base.distanceTo(to) >= total) {
    _dir.copy(to).sub(base).normalize();
    for (let i = 1; i < p.length; i++) p[i]!.copy(p[i - 1]!).addScaledVector(_dir, len[i - 1]!);
    return p;
  }
  for (let it = 0; it < 24 && (it === 0 || end.distanceTo(to) > 1e-4); it++) {
    end.copy(to);
    for (let i = p.length - 2; i >= 0; i--) { _dir.copy(p[i]!).sub(p[i + 1]!).normalize(); p[i]!.copy(p[i + 1]!).addScaledVector(_dir, len[i]!); }
    p[0]!.copy(base);
    for (let i = 1; i < p.length; i++) { _dir.copy(p[i]!).sub(p[i - 1]!).normalize(); p[i]!.copy(p[i - 1]!).addScaledVector(_dir, len[i - 1]!); }
  }
  return p;
}

/** Turn and move one part in the world (its own scale kept). Only its local pose is written: its matrices and those under it wait for the caller. */
function setWorld(node: THREE.Object3D, pos: THREE.Vector3, quat: THREE.Quaternion) {
  node.updateWorldMatrix(true, false); /* a part above it may just have moved */
  node.matrixWorld.decompose(_p, _q, _s);
  _m.compose(pos, quat, _s);
  if (node.parent) _m.premultiply(_inv.copy(node.parent.matrixWorld).invert());
  _m.decompose(node.position, node.quaternion, _p);
}

type Kept = { pos: THREE.Vector3; quat: THREE.Quaternion; putPos: THREE.Vector3; putQuat: THREE.Quaternion };

/** A model's legs, bent onto targets each frame, and put back before the clip poses them again. */
export class LegReach {
  private kept = new Map<THREE.Object3D, Kept>();
  readonly legs: LegChain[];
  constructor(legs: LegChain[]) { this.legs = legs; }
  static of(root: THREE.Object3D, skip: readonly THREE.Object3D[] = []): LegReach { return new LegReach(findLegs(root, skip)); }
  get on() { return this.legs.length >= 4; }
  /** Put back what the last bend put on (only what the clip has not posed again since). */
  undo() {
    for (const [o, k] of this.kept) {
      if (o.position.equals(k.putPos)) o.position.copy(k.pos);
      if (o.quaternion.equals(k.putQuat)) o.quaternion.copy(k.quat);
    }
    this.kept.clear();
  }
  /**
   * 🔬 PHYSAUDIT (J, 9 Dec: "the spiders two arms that twitch forward"): with a frame time, each bent leg starts from
   * its own last bend (kept in its parent's space, so walking and turning carry it) and eases toward the clip's pose
   * over `follow` seconds, instead of starting from the clip's pose afresh. The orb weaver's front legs are its longest,
   * so they fold hardest onto the engine's feet (foot at about 0.42 of the leg's length from the hip), and a folded
   * leg's knees go wherever its start pose sends them: the clip's own one-frame jolts (the idle's left front thigh
   * jumps 12° at its loop seam; the walk's front thighs reach about 900°/s) flicked both front legs forward. The foot
   * still lands exactly on its target; only the knees are eased.
   */
  follow = 0.12;
  /** How long the clip's own pose of a bent leg's parts takes to settle (seconds): its jolts are spread over it. */
  calmFor = 0.08;
  private last = new Map<LegChain, THREE.Vector3[]>();
  private calm = new Map<THREE.Object3D, { q: THREE.Quaternion; p: THREE.Vector3 }>();
  /** The clip's pose of each part of a leg, eased from the last frame's (a seam or one-frame jolt becomes a short sweep). `jointsOf` brings the matrices up to date. */
  private calmClip(leg: LegChain, dt: number) {
    const a = this.calmFor > 0 ? 1 - Math.exp(-Math.max(0, dt) / this.calmFor) : 1;
    for (const { node } of leg.segs) {
      const was = this.calm.get(node);
      if (was) { node.quaternion.copy(was.q.slerp(node.quaternion, a)); node.position.copy(was.p.lerp(node.position, a)); }
      else this.calm.set(node, { q: node.quaternion.clone(), p: node.position.clone() });
    }
  }
  /** Bend leg i so its foot is at targets[i] (null: leave it as the clip has it). With dt, knees are eased (above). */
  reach(targets: readonly (THREE.Vector3 | null | undefined)[], dt?: number) {
    /* 🔬 PHYSAUDIT2: a frame with no time (a seek, a scrub) starts the easing afresh, so the next frame does not sweep from a stale bend */
    if (dt === undefined) { this.last.clear(); this.calm.clear(); }
    this.legs.forEach((leg, i) => {
      const to = targets[i];
      if (!to) { this.last.delete(leg); for (const sg of leg.segs) this.calm.delete(sg.node); return; }
      if (dt !== undefined) this.calmClip(leg, dt);
      const was = jointsOf(leg), last = leg.segs.length - 1;
      const space = leg.segs[0]!.node.parent;
      const kept = dt !== undefined && space ? this.last.get(leg) : undefined;
      const eased = kept && kept.length === was.length ? kept : null;
      if (eased) space!.updateWorldMatrix(true, false);
      const a = this.follow > 0 && dt !== undefined ? 1 - Math.exp(-Math.max(0, dt) / this.follow) : 1;
      /* the hip stays the clip's; every other joint from its last bend toward the clip's pose */
      const seed = was.map((p, n) => (n === 0 || !eased ? p.clone() : eased[n]!.clone().applyMatrix4(space!.matrixWorld).lerp(p, a)));
      /* the bones' lengths are the clip's (a blended start would shrink them) */
      const now = fabrik(seed, to, leg.segs.map((_, n) => was[n + 1]!.distanceTo(was[n]!)));
      if (dt !== undefined && space) {
        _inv.copy(space.matrixWorld).invert();
        if (eased) eased.forEach((v, n) => v.copy(now[n]!).applyMatrix4(_inv));
        else this.last.set(leg, now.map((p) => p.clone().applyMatrix4(_inv)));
      }
      /* every part as it stands before any is moved (a chain's child moves with its parent) */
      const before = leg.segs.map((s) => { const p = new THREE.Vector3(), q = new THREE.Quaternion(); s.node.matrixWorld.decompose(p, q, _s); return { p, q }; });
      leg.segs.forEach((s, k) => {
        const o = s.node;
        if (!this.kept.has(o)) this.kept.set(o, { pos: o.position.clone(), quat: o.quaternion.clone(), putPos: new THREE.Vector3(), putQuat: new THREE.Quaternion() });
        /* each part turns with its bone (joint k to joint k+1) about the joint it hangs from; the last about the foot */
        const from = _dir.copy(was[k + 1]!).sub(was[k]!), want = _tmp.copy(now[k + 1]!).sub(now[k]!);
        if (from.lengthSq() < 1e-12 || want.lengthSq() < 1e-12) return;
        _turn.setFromUnitVectors(from.normalize(), want.normalize());
        const j = k === last ? k + 1 : k;
        _v0.copy(before[k]!.p).sub(was[j]!).applyQuaternion(_turn).add(now[j]!);
        setWorld(o, _v0, _turn.multiply(before[k]!.q));
      });
      /* the matrices once, from the top of each chain (a loose part is its own top) */
      leg.segs.forEach((s, k) => { if (k === 0 || !isAncestor(leg.segs[k - 1]!.node, s.node)) s.node.updateMatrixWorld(true); });
      for (const s of leg.segs) { const k = this.kept.get(s.node)!; k.putPos.copy(s.node.position); k.putQuat.copy(s.node.quaternion); }
    });
  }
  feet(): THREE.Vector3[] { return this.legs.map(footOf); }
  /** The shortest leg's length from hip to foot (as posed now, in the world). */
  shortest(): number { return Math.min(...this.legs.map((l) => { const j = jointsOf(l); return j.slice(1).reduce((s, p, n) => s + p.distanceTo(j[n]!), 0); })); }
}

/**
 * Which drawn leg each engine leg takes: the one whose drawn foot is nearest that leg's foot, each drawn leg once
 * (-1: none left). Asked once, while both stand (their feet spread wide apart, unlike their hips).
 */
export function pairByFoot(reach: LegReach, feet: readonly THREE.Vector3[]): number[] {
  const have = reach.feet(), pairs: [number, number, number][] = [];
  feet.forEach((h, i) => have.forEach((d, j) => pairs.push([h.distanceTo(d), i, j])));
  pairs.sort((a, b) => a[0] - b[0]);
  const out = feet.map(() => -1), taken = new Set<number>();
  for (const [, i, j] of pairs) if (out[i] === -1 && !taken.has(j)) { out[i] = j; taken.add(j); }
  return out;
}

/**
 * Which drawn leg each engine leg takes, by the drawn legs' names: L1..L4 / R1..R4 front to back are the engine's legs
 * k 0..3 on the side where that row's hips are (nearest the engine's feet on a side). Nearest foot when the names do
 * not cover the engine's legs (a clip pose can cross a front pair's feet; the names never do).
 */
export function pairLegs(reach: LegReach, legs: readonly { side: number; k: number }[], feet: readonly THREE.Vector3[]): number[] {
  const mean = (ps: readonly THREE.Vector3[]) => ps.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(Math.max(1, ps.length));
  const lHip = mean(reach.legs.filter((l) => l.side === "L").map((l) => jointsOf(l)[0]!));
  const sideFeet = (s: number) => mean(feet.filter((_, i) => legs[i]!.side === s));
  const lSide = legs.some((l) => l.side === 1) && lHip.distanceTo(sideFeet(1)) < lHip.distanceTo(sideFeet(-1)) ? 1 : -1;
  const out = legs.map((l) => reach.legs.findIndex((d) => d.side === (l.side === lSide ? "L" : "R") && d.n - 1 === l.k));
  return out.every((j) => j >= 0) && new Set(out).size === out.length ? out : pairByFoot(reach, feet);
}

type Ground = (x: number, z: number) => number | null;
/**
 * 🦀 Stand a legged model on the ground under its feet (after the clip has posed it and its root is at its spot):
 * tipped with the ground under its feet, raised or lowered to the middle of it, every foot bent onto its own ground (a
 * foot the clip lifts keeps that lift over the ground under it). Returns the largest gap of a foot the clip has down.
 */
export class LegStand {
  readonly reach: LegReach;
  private yaw = new THREE.Quaternion();
  private put: THREE.Quaternion | null = null;
  /** The most it tips (radians). */
  maxTilt = 0.6;
  constructor(root: THREE.Object3D, skip: readonly THREE.Object3D[] = []) { this.reach = LegReach.of(root, skip); }
  get on() { return this.reach.on; }
  undo(root: THREE.Object3D) {
    this.reach.undo();
    if (this.put && root.quaternion.equals(this.put)) root.quaternion.copy(this.yaw);
    this.put = null;
  }
  private lastFeet: THREE.Vector3[] | null = null;
  private lastLift: number[] = [];
  /** 🔬 PHYSAUDIT2: with the frame time (seconds) the knees are eased as LegReach.reach does for the orb weaver, and the feet's spots as below; without it, as before. */
  stand(root: THREE.Object3D, ground: Ground, dt?: number): number | null {
    this.undo(root);
    /* feet() brings the matrices from the root to each foot up to date; the rest of the model's wait until the root is placed */
    const clip = this.reach.feet();
    const floor = Math.min(...clip.map((p) => p.y));
    const lift = clip.map((p) => Math.max(0, p.y - floor));
    const under = (p: THREE.Vector3) => ground(p.x, p.z);
    const g0 = clip.map(under);
    const known = clip.map((p, i) => [p, g0[i]] as const).filter(([, g]) => g !== null) as [THREE.Vector3, number][];
    if (known.length < 3) { root.updateMatrixWorld(true); return null; }
    /* tip: the plane through the ground under the feet (least squares y = a x + b z + c) */
    this.yaw.copy(root.quaternion);
    const c = _v0.set(0, 0, 0);
    for (const [p] of known) c.add(p);
    c.divideScalar(known.length);
    let sxx = 0, sxz = 0, szz = 0, sxy = 0, szy = 0, gm = 0;
    for (const [, g] of known) gm += g;
    gm /= known.length;
    for (const [p, g] of known) { const x = p.x - c.x, z = p.z - c.z, y = g - gm; sxx += x * x; sxz += x * z; szz += z * z; sxy += x * y; szy += z * y; }
    const det = sxx * szz - sxz * sxz;
    if (Math.abs(det) > 1e-9) {
      const a = (sxy * szz - szy * sxz) / det, b = (szy * sxx - sxy * sxz) / det;
      const n = _dir.set(-a, 1, -b).normalize();
      const ang = Math.min(this.maxTilt, n.angleTo(UP));
      if (ang > 1e-4) {
        root.quaternion.premultiply(_turn.setFromAxisAngle(_tmp.crossVectors(UP, n).normalize(), ang));
        /* keep the feet's middle where it was across the ground */
        const now = this.reach.feet(), c1 = _tmp.set(0, 0, 0), c2 = _v0.set(0, 0, 0);
        for (const p of now) c2.add(p);
        c2.divideScalar(now.length);
        for (const p of clip) c1.add(p);
        c1.divideScalar(clip.length);
        root.position.x += c1.x - c2.x; root.position.z += c1.z - c2.z;
        this.put = root.quaternion.clone();
      }
    }
    /* height: the middle of where its feet must reach */
    let feet = this.reach.feet(), dy = 0, n = 0;
    feet.forEach((p, i) => { const g = under(p); if (g !== null) { dy += g + lift[i]! - p.y; n++; } });
    if (n) root.position.y += dy / n;
    root.updateMatrixWorld(true); /* placed: the whole model once */
    feet = this.reach.feet();
    /* 🔬 PHYSAUDIT2: a guest's feet go where the clip puts them, so a clip's one-frame jolt (a loop seam) moves the
       targets too, and easing the knees alone leaves the thighs flicking. With dt each foot's spot (in the body's space,
       so walking and turning carry it) and its lift ease toward the clip's over the same time the clip's pose does. */
    if (dt !== undefined && this.lastFeet?.length === feet.length) {
      const a = this.reach.calmFor > 0 ? 1 - Math.exp(-Math.max(0, dt) / this.reach.calmFor) : 1;
      _inv.copy(root.matrixWorld).invert();
      feet.forEach((p, i) => { p.copy(this.lastFeet![i]!.lerp(p.applyMatrix4(_inv), a)).applyMatrix4(root.matrixWorld); });
      lift.forEach((l, i) => { lift[i] = this.lastLift[i]! + (l - this.lastLift[i]!) * a; });
    }
    if (dt !== undefined) {
      _inv.copy(root.matrixWorld).invert();
      if (this.lastFeet?.length === feet.length) this.lastFeet.forEach((v, i) => v.copy(feet[i]!).applyMatrix4(_inv));
      else this.lastFeet = feet.map((p) => p.clone().applyMatrix4(_inv));
      this.lastLift = lift;
    } else this.lastFeet = null;
    const targets = feet.map((p, i) => { const g = under(p); return g === null ? null : p.setY(g + lift[i]!); });
    this.reach.reach(targets, dt);
    let worst = 0;
    this.reach.feet().forEach((p, i) => { const g = under(p); if (g !== null && lift[i]! < 0.05) worst = Math.max(worst, Math.abs(p.y - g)); });
    return worst;
  }
}
