import * as THREE from "three";

/**
 * 🐊 BITEFIGHT (J, 6 Dec: "the bodys break", the croc's body open in the middle): a long body made of loose parts (the
 * croc's `croc_seg_00…43` and its head, a snake's `_seg_N`, all siblings under one motion node) has no joints: each
 * part is placed by its own track. One clip keeps them touching (its maker posed them so), but two clips blended (a
 * 0.4 s fade from a hurt into a death roll, measured 0.32 blocks open) mix every part on its own, and the parts drift
 * apart; the head turned toward a foe turns about its own middle and leaves the neck. After the pose, the chain is
 * stitched back: from its middle outward, each part is moved (never turned) so the joint it had at rest with its
 * neighbour meets again. Legs and arms (the other loose parts) ride on the body part they touched at rest.
 * `undo` before the clip poses it again (a part without a position key keeps what was put on it).
 */
type Link = { a: THREE.Object3D; b: THREE.Object3D; pa: THREE.Vector3; pb: THREE.Vector3 };
type Rider = { o: THREE.Object3D; on: THREE.Object3D };

const SEG = /_seg_?(\d+)$/i;
const HEAD = /(^|_)(head|skull)$/i;
const TAIL = /(^|_)tail(_?tip)?$/i;
const SKIP = /silk|dragline|web|thread|strand|rope|blood|chunk|bubble|prop|cave|hammock|larder|lantern|fish|prey/i;

/** A part's box in its parent's space, at its pose now. */
function boxInParent(o: THREE.Object3D): THREE.Box3 {
  const b = new THREE.Box3(), m = new THREE.Matrix4(), inv = new THREE.Matrix4();
  o.updateWorldMatrix(true, true);
  inv.copy(o.parent!.matrixWorld).invert();
  o.traverse((c) => {
    const g = (c as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!(c as THREE.Mesh).isMesh || !g) return;
    if (!g.boundingBox) g.computeBoundingBox();
    m.multiplyMatrices(inv, c.matrixWorld);
    b.union(g.boundingBox!.clone().applyMatrix4(m));
  });
  return b;
}
/** Where the ray from the box's middle toward `to` leaves the box. */
function exitToward(b: THREE.Box3, to: THREE.Vector3): THREE.Vector3 {
  const c = b.getCenter(new THREE.Vector3()), d = to.clone().sub(c), h = b.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  let t = Infinity;
  for (const k of ["x", "y", "z"] as const) if (Math.abs(d[k]) > 1e-9) t = Math.min(t, h[k] / Math.abs(d[k]));
  return c.addScaledVector(d, Math.min(1, t));
}
/** A point of the parent's space as the part holds it (its own space). */
function toLocal(o: THREE.Object3D, p: THREE.Vector3): THREE.Vector3 {
  return p.clone().sub(o.position).applyQuaternion(o.quaternion.clone().invert()).divide(o.scale);
}
/** A point the part holds, in its parent's space as it is posed now. */
function toParent(o: THREE.Object3D, p: THREE.Vector3, out = new THREE.Vector3()): THREE.Vector3 {
  return out.copy(p).multiply(o.scale).applyQuaternion(o.quaternion).add(o.position);
}

/** The loose chain of a body: its `_seg_N` siblings in order, the head (and a tail) at the ends they touch. */
export function chainOf(body: THREE.Object3D): THREE.Object3D[] {
  const segs: THREE.Object3D[] = [];
  body.traverse((o) => { if (SEG.test(o.name)) segs.push(o); });
  segs.sort((a, b) => Number(SEG.exec(a.name)![1]) - Number(SEG.exec(b.name)![1]));
  if (segs.length < 4 || !segs.every((o) => o.parent === segs[0]!.parent)) return [];
  const parent = segs[0]!.parent!;
  const ends = parent.children.filter((o) => !segs.includes(o) && (HEAD.test(o.name) || TAIL.test(o.name)));
  const chain = [...segs];
  for (const e of ends) {
    const d0 = e.position.distanceTo(chain[0]!.position), d1 = e.position.distanceTo(chain[chain.length - 1]!.position);
    if (d0 <= d1) chain.unshift(e); else chain.push(e);
  }
  return chain;
}

/**
 * 🐊 BITEFIGHT (tests): the widest opening along a loose chain as posed now, in world blocks: for each pair of
 * neighbours, how far the nearer one's joint-side corners are from the other's own box (0 = touching or overlapping).
 */
const nearCorners = new WeakMap<THREE.Object3D, THREE.Vector3[]>();
export function chainOpening(chain: readonly THREE.Object3D[]): { gap: number; at: string } {
  let gap = 0, at = "";
  if (chain.length < 2) return { gap, at };
  chain[0]!.parent?.updateWorldMatrix(true, true);
  const own = (o: THREE.Object3D) => {
    let v = nearCorners.get(o);
    if (!v) {
      v = [];
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      const p = g?.attributes.position;
      if (p) for (let i = 0; i < p.count; i++) v.push(new THREE.Vector3().fromBufferAttribute(p, i));
      nearCorners.set(o, v);
    }
    return v;
  };
  const box = (o: THREE.Object3D) => { const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (!g) return null; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox!; };
  const inv = new THREE.Matrix4(), m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const sep = (a: THREE.Object3D, b: THREE.Object3D) => {
    const bb = box(b), vs = own(a);
    if (!bb || !vs.length) return 0;
    inv.copy(b.matrixWorld).invert(); m.multiplyMatrices(inv, a.matrixWorld);
    let d = Infinity;
    for (const x of vs) { d = Math.min(d, bb.distanceToPoint(v.copy(x).applyMatrix4(m))); if (d === 0) break; }
    return d * b.getWorldScale(s).x;
  };
  for (let i = 0; i + 1 < chain.length; i++) {
    const g = Math.min(sep(chain[i]!, chain[i + 1]!), sep(chain[i + 1]!, chain[i]!));
    if (g > gap) { gap = g; at = `${chain[i]!.name}/${chain[i + 1]!.name}`; }
  }
  return { gap, at };
}

/**
 * 🐊 BITEFIGHT (tests): every pair of a body's parts that touch as the file made it (any rig: loose parts or jointed),
 * so its openings can be measured as it lives (`pairsOpening`). Read once, at rest.
 */
/** Joined by the rig: siblings (a loose chain), or parent and child (a part's  counts as its node). */
function linked(a: THREE.Object3D, b: THREE.Object3D): boolean {
  const own = (x: THREE.Object3D) => (/_mesh$/i.test(x.name) && x.parent && !(x.parent as THREE.Mesh).isMesh ? x.parent : x);
  const p = own(a), q = own(b);
  return p.parent === q.parent || p.parent === q || q.parent === p;
}
export function touchingPairs(body: THREE.Object3D, most = 4000): THREE.Object3D[][] {
  body.updateWorldMatrix(true, true);
  const parts: { o: THREE.Object3D; b: THREE.Box3 }[] = [];
  body.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || SKIP.test(o.name) || !m.visible) return;
    const b = new THREE.Box3().setFromObject(o);
    if (!b.isEmpty() && b.getSize(new THREE.Vector3()).lengthSq() > 1e-8) parts.push({ o, b });
  });
  /* its joint: the bigger part it overlaps most (a forearm to its arm, not to the belly it brushes; an ear to its head) */
  const vol = (b: THREE.Box3) => { const v = b.getSize(new THREE.Vector3()); return v.x * v.y * v.z; };
  const out: THREE.Object3D[][] = [];
  for (let i = 0; i < parts.length && out.length < most; i++) {
    const p = parts[i]!, pv = vol(p.b);
    let best: THREE.Object3D | null = null, most2 = 0;
    for (let j = 0; j < parts.length; j++) {
      const q = parts[j]!, qv = vol(q.b);
      if (i === j || qv < pv || (qv === pv && j < i) || !linked(p.o, q.o)) continue;
      const x = p.b.clone().expandByScalar(0.01).intersect(q.b.clone().expandByScalar(0.01));
      const k = x.isEmpty() ? 0 : vol(x);
      if (k > most2) { most2 = k; best = q.o; }
    }
    if (best && chainOpening([p.o, best]).gap < 0.01) out.push([p.o, best]);
  }
  return out;
}
export function pairsOpening(pairs: readonly THREE.Object3D[][]): { gap: number; at: string } {
  let gap = 0, at = "";
  for (const [a, b] of pairs) {
    if (!a!.visible || !b!.visible) continue;
    const o = chainOpening([a!, b!]);
    if (o.gap > gap) { gap = o.gap; at = o.at; }
  }
  return { gap, at };
}

export class Stitch {
  readonly chain: THREE.Object3D[];
  private links: Link[] = [];
  private riders: Rider[] = [];
  private put = new Map<THREE.Object3D, THREE.Vector3>();
  private mid = 0;
  /** Tests only (`globalThis.__polioBodyPairs` set before it loads): its touching parts at rest, any rig. */
  readonly pairs: THREE.Object3D[][];
  constructor(body: THREE.Object3D) {
    this.pairs = (globalThis as { __polioBodyPairs?: boolean }).__polioBodyPairs ? touchingPairs(body) : [];
    this.chain = chainOf(body);
    const ch = this.chain;
    if (!ch.length) return;
    const boxes = ch.map(boxInParent);
    for (let i = 0; i + 1 < ch.length; i++) {
      const ca = boxes[i]!.getCenter(new THREE.Vector3()), cb = boxes[i + 1]!.getCenter(new THREE.Vector3());
      const joint = exitToward(boxes[i]!, cb).add(exitToward(boxes[i + 1]!, ca)).multiplyScalar(0.5);
      this.links.push({ a: ch[i]!, b: ch[i + 1]!, pa: toLocal(ch[i]!, joint), pb: toLocal(ch[i + 1]!, joint) });
    }
    this.mid = Math.floor(ch.length / 2);
    this.rest = ch.map((o) => o.quaternion.clone());
    /* the other loose parts beside the chain (legs, arms) ride on the chain part nearest them at rest */
    const parent = ch[0]!.parent!;
    for (const o of parent.children) {
      if (ch.includes(o) || SKIP.test(o.name)) continue;
      const c = boxInParent(o);
      if (c.isEmpty()) continue;
      const at = c.getCenter(new THREE.Vector3());
      let best = -1, far = Infinity;
      boxes.forEach((b, i) => { const d = b.distanceToPoint(at); if (d < far) { far = d; best = i; } });
      if (best >= 0) this.riders.push({ o, on: ch[best]! });
    }
  }
  /** Tests: `globalThis.__polioNoStitch = true` shows the body as it was before (the gap measured red). */
  get on() { return this.chain.length > 0 && !(globalThis as { __polioNoStitch?: boolean }).__polioNoStitch; }
  private rest: THREE.Quaternion[] = [];
  private reads = new WeakMap<THREE.AnimationClip, (THREE.Interpolant | null)[]>();
  /**
   * Two clips blended turn each part the short way between them, on its own: a body rolled near half a turn (the
   * death roll) has neighbours on both sides of that half, and they go round opposite ways, twisted apart. Here
   * every part's turns are blended again, each clip's turn taken the same way round as its neighbour's (from the
   * middle out), so neighbours stay together. `plays`: the clips running now, at their time and weight.
   */
  blend(plays: readonly { clip: THREE.AnimationClip; time: number; weight: number }[]) {
    const ch = this.chain;
    if (!this.on) return;
    const on = plays.filter((p) => p.weight > 0.001);
    if (on.length < 2) return;
    if (!this.rest.length) return;
    const ins = on.map((p) => {
      let r = this.reads.get(p.clip);
      if (!r) {
        r = ch.map((o) => { const t = p.clip.tracks.find((k) => k.name === `${THREE.PropertyBinding.sanitizeNodeName(o.name)}.quaternion`); return t ? (t as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant() : null; });
        this.reads.set(p.clip, r);
      }
      return { r, time: p.time, weight: p.weight };
    });
    const q = new THREE.Quaternion(), sum = new THREE.Quaternion(), done: THREE.Quaternion[] = [];
    const one = (i: number, ref: THREE.Quaternion | null) => {
      sum.set(0, 0, 0, 0);
      let w = 0;
      for (const p of ins) {
        const f = p.r[i];
        if (!f) continue;
        const v = f.evaluate(p.time);
        q.set(v[0]!, v[1]!, v[2]!, v[3]!);
        add(q, p.weight);
        w += p.weight;
      }
      if (w < 1) add(q.copy(this.rest[i]!), 1 - w);
      if (sum.lengthSq() < 1e-12) return;
      sum.normalize();
      ch[i]!.quaternion.copy(sum);
      done[i] = sum.clone();
      function add(x: THREE.Quaternion, k: number) {
        const r = ref ?? (sum.lengthSq() > 0 ? sum : null);
        const s = r && x.dot(r) < 0 ? -k : k;
        sum.x += x.x * s; sum.y += x.y * s; sum.z += x.z * s; sum.w += x.w * s;
      }
    };
    one(this.mid, null);
    for (let i = this.mid + 1; i < ch.length; i++) one(i, done[i - 1] ?? null);
    for (let i = this.mid - 1; i >= 0; i--) one(i, done[i + 1] ?? null);
  }
  /** Takes off what the last stitch moved (before the clip poses it again). */
  undo() { for (const [o, d] of this.put) o.position.sub(d); this.put.clear(); }
  private move(o: THREE.Object3D, d: THREE.Vector3) {
    if (d.lengthSq() < 1e-12) return;
    o.position.add(d);
    const had = this.put.get(o);
    if (had) had.add(d); else this.put.set(o, d.clone());
  }
  /** Joins the chain again as posed now, from its middle outward; legs and arms follow the part they ride on. */
  apply() {
    if (!this.links.length || !this.on) return;
    const moved = new Map<THREE.Object3D, THREE.Vector3>();
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    /* toward the last part: link i joins part i+1 to part i */
    for (let i = this.mid; i < this.links.length; i++) {
      const l = this.links[i]!, d = toParent(l.a, l.pa, a).sub(toParent(l.b, l.pb, b));
      this.move(l.b, d); moved.set(l.b, d.clone());
    }
    /* toward the first part: link i joins part i to part i+1 */
    for (let i = this.mid - 1; i >= 0; i--) {
      const l = this.links[i]!, d = toParent(l.b, l.pb, a).sub(toParent(l.a, l.pa, b));
      this.move(l.a, d); moved.set(l.a, d.clone());
    }
    for (const r of this.riders) { const d = moved.get(r.on); if (d) this.move(r.o, d); }
  }
  /** After the head was turned (`HeadLook`): only its own joint is met again. */
  rejoin(o: THREE.Object3D | null) {
    if (!o || !this.on) return;
    const l = this.links.find((x) => x.a === o || x.b === o);
    if (!l) return;
    const own = l.a === o ? l.pa : l.pb, other = l.a === o ? l.b : l.a, at = l.a === o ? l.pb : l.pa;
    const d = toParent(other, at, new THREE.Vector3()).sub(toParent(o, own, new THREE.Vector3()));
    this.move(o, d);
    for (const r of this.riders) if (r.on === o) this.move(r.o, d);
  }
  /** The widest opening between neighbours now, in the parent's units (tests: 0 = whole). */
  widest(): number {
    let w = 0;
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (const l of this.links) w = Math.max(w, toParent(l.a, l.pa, a).distanceTo(toParent(l.b, l.pb, b)));
    return w;
  }
}
