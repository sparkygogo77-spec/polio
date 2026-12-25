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
/** `i`: where `on` is in the chain. */
type Rider = { o: THREE.Object3D; on: THREE.Object3D; i: number };
/** What a part was moved by since the last `undo` (`on`), kept for the next frame's. */
type Put = { o: THREE.Object3D; d: THREE.Vector3; on: boolean };
/** A clip that plays now: its turns for each part of the chain; `at`: its time and weight. */
type Play = { r: (THREE.Interpolant | null)[]; at: Float64Array };
const NONE: (THREE.Interpolant | null)[] = [];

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

/**
 * A clip's turn for one part at `at[0]`, in the track's own buffer. The usual kinds (straight between two keys, or held
 * from one key to the next) are worked out here with three's own sums (Interpolant.evaluate, Quaternion.slerpFlat), to the last bit: handed to three, the time
 * and the share between the keys are each boxed as a new number for every part, some 5 kB a frame for a croc.
 */
function sample(f: THREE.Interpolant, at: Float64Array): ArrayLike<number> {
  const held = f instanceof THREE.DiscreteInterpolant;
  if (!held && !(f instanceof THREE.QuaternionLinearInterpolant)) return f.evaluate(at[0]!) as ArrayLike<number>;
  const T = f.parameterPositions as Float32Array, V = f.sampleValues as Float32Array, out = f.resultBuffer as Float32Array;
  const time = at[0]!, last = T.length - 1;
  /* the first key after this time */
  let lo = 0, hi = T.length;
  while (lo < hi) { const m = (lo + hi) >>> 1; if (time < T[m]!) hi = m; else lo = m + 1; }
  if (held || lo === 0 || lo > last) {
    const o = lo === 0 ? 0 : (lo - 1) * 4;
    out[0] = V[o]!; out[1] = V[o + 1]!; out[2] = V[o + 2]!; out[3] = V[o + 3]!;
    return out;
  }
  const b = lo * 4, a = b - 4, t0 = T[lo - 1]!;
  let x = V[a]!, y = V[a + 1]!, z = V[a + 2]!, w = V[a + 3]!;
  let x1 = V[b]!, y1 = V[b + 1]!, z1 = V[b + 2]!, w1 = V[b + 3]!;
  if (w !== w1 || x !== x1 || y !== y1 || z !== z1) {
    let t = (time - t0) / (T[lo]! - t0), s = 1 - t, dot = x * x1 + y * y1 + z * z1 + w * w1;
    if (dot < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; dot = -dot; }
    const near = dot >= 0.9995;
    if (!near) { const theta = Math.acos(dot), sin = Math.sin(theta); s = Math.sin(s * theta) / sin; t = Math.sin(t * theta) / sin; }
    x = x * s + x1 * t; y = y * s + y1 * t; z = z * s + z1 * t; w = w * s + w1 * t;
    if (near) { const k = 1 / Math.sqrt(x * x + y * y + z * z + w * w); x *= k; y *= k; z *= k; w *= k; }
  }
  out[0] = x; out[1] = y; out[2] = z; out[3] = w;
  return out;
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
  /* All that a frame needs is made once and used again: these grow to the body's parts and the clips that blend, no more. */
  private put: Put[] = [];
  private putOf = new Map<THREE.Object3D, Put>();
  /** How far `apply` moved each part of the chain. */
  private moved: THREE.Vector3[] = [];
  private plays: Play[] = [];
  /** Each part's blended turn (four numbers each), and whether this frame has one for it. */
  private done = new Float64Array(0);
  private has: boolean[] = [];
  private _a = new THREE.Vector3();
  private _b = new THREE.Vector3();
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
    this.moved = ch.map(() => new THREE.Vector3());
    this.done = new Float64Array(ch.length * 4);
    this.has = ch.map(() => false);
    /* the other loose parts beside the chain (legs, arms) ride on the chain part nearest them at rest */
    const parent = ch[0]!.parent!;
    for (const o of parent.children) {
      if (ch.includes(o) || SKIP.test(o.name)) continue;
      const c = boxInParent(o);
      if (c.isEmpty()) continue;
      const at = c.getCenter(new THREE.Vector3());
      let best = -1, far = Infinity;
      boxes.forEach((b, i) => { const d = b.distanceToPoint(at); if (d < far) { far = d; best = i; } });
      if (best >= 0) this.riders.push({ o, on: ch[best]!, i: best });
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
    let n = 0;
    for (let k = 0; k < plays.length; k++) if (plays[k]!.weight > 0.001) n++;
    if (n < 2) return;
    if (!this.rest.length) return;
    n = 0;
    for (let k = 0; k < plays.length; k++) {
      const p = plays[k]!;
      if (!(p.weight > 0.001)) continue;
      const to = (this.plays[n++] ??= { r: NONE, at: new Float64Array(2) });
      to.r = this.reads.get(p.clip) ?? this.read(p.clip); to.at[0] = p.time; to.at[1] = p.weight;
    }
    this.has.fill(false);
    this.turn(this.mid, -1, n);
    for (let i = this.mid + 1; i < ch.length; i++) this.turn(i, this.has[i - 1] ? i - 1 : -1, n);
    for (let i = this.mid - 1; i >= 0; i--) this.turn(i, this.has[i + 1] ? i + 1 : -1, n);
    /* a clip that is gone is not held on to from here */
    for (let k = 0; k < n; k++) this.plays[k]!.r = NONE;
  }
  /** A clip's turns for each part of the chain, found the first time it blends. */
  private read(clip: THREE.AnimationClip): (THREE.Interpolant | null)[] {
    const r = this.chain.map((o) => { const t = clip.tracks.find((k) => k.name === `${THREE.PropertyBinding.sanitizeNodeName(o.name)}.quaternion`); return t ? (t as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant() : null; });
    this.reads.set(clip, r);
    return r;
  }
  /**
   * Part `i` turned by the first `n` plays, each taken the way round that is nearer part `ref`'s turn (its neighbour's;
   * -1 = none). The sums stay in plain numbers here: one handed to a call or back from it can be a new thing in memory.
   */
  private turn(i: number, ref: number, n: number) {
    const done = this.done, rest = this.rest[i]!, j = ref * 4;
    let x = 0, y = 0, z = 0, w = 0, all = 0;
    /* the plays, then (k = n) the part at rest for the weight they leave */
    for (let k = 0; k <= n; k++) {
      let qx: number, qy: number, qz: number, qw: number, s: number;
      if (k < n) {
        const p = this.plays[k]!, f = p.r[i];
        if (!f) continue;
        const v = sample(f, p.at);
        qx = v[0]!; qy = v[1]!; qz = v[2]!; qw = v[3]!; s = p.at[1]!; all += s;
      } else {
        if (!(all < 1)) break;
        qx = rest.x; qy = rest.y; qz = rest.z; qw = rest.w; s = 1 - all;
      }
      /* with no neighbour's turn, the way round of the sum so far (nothing yet: 0, as it is) */
      const dot = ref >= 0 ? qx * done[j]! + qy * done[j + 1]! + qz * done[j + 2]! + qw * done[j + 3]! : qx * x + qy * y + qz * z + qw * w;
      if (dot < 0) s = -s;
      x += qx * s; y += qy * s; z += qz * s; w += qw * s;
    }
    const sq = x * x + y * y + z * z + w * w;
    if (sq < 1e-12) return;
    const l = 1 / Math.sqrt(sq), o = i * 4;
    done[o] = x * l; done[o + 1] = y * l; done[o + 2] = z * l; done[o + 3] = w * l;
    this.chain[i]!.quaternion.fromArray(done, o);
    this.has[i] = true;
  }
  /** Takes off what the last stitch moved (before the clip poses it again). */
  undo() { for (let i = 0; i < this.put.length; i++) { const p = this.put[i]!; if (p.on) { p.o.position.sub(p.d); p.on = false; } } }
  private move(o: THREE.Object3D, d: THREE.Vector3) {
    if (d.x * d.x + d.y * d.y + d.z * d.z < 1e-12) return;
    o.position.add(d);
    let p = this.putOf.get(o);
    if (!p) { p = { o, d: new THREE.Vector3(), on: false }; this.putOf.set(o, p); this.put.push(p); }
    if (p.on) p.d.add(d); else { p.d.copy(d); p.on = true; }
  }
  /** Joins the chain again as posed now, from its middle outward; legs and arms follow the part they ride on. */
  apply() {
    if (!this.links.length || !this.on) return;
    const a = this._a, b = this._b;
    this.moved[this.mid]!.set(0, 0, 0);
    /* toward the last part: link i joins part i+1 to part i */
    for (let i = this.mid; i < this.links.length; i++) {
      const l = this.links[i]!, d = toParent(l.a, l.pa, a).sub(toParent(l.b, l.pb, b));
      this.move(l.b, d); this.moved[i + 1]!.copy(d);
    }
    /* toward the first part: link i joins part i to part i+1 */
    for (let i = this.mid - 1; i >= 0; i--) {
      const l = this.links[i]!, d = toParent(l.b, l.pb, a).sub(toParent(l.a, l.pa, b));
      this.move(l.a, d); this.moved[i]!.copy(d);
    }
    for (let i = 0; i < this.riders.length; i++) { const r = this.riders[i]!; this.move(r.o, this.moved[r.i]!); }
  }
  /** After the head was turned (`HeadLook`): only its own joint is met again. */
  rejoin(o: THREE.Object3D | null) {
    if (!o || !this.on) return;
    let l: Link | null = null;
    for (const x of this.links) if (x.a === o || x.b === o) { l = x; break; }
    if (!l) return;
    const own = l.a === o ? l.pa : l.pb, other = l.a === o ? l.b : l.a, at = l.a === o ? l.pb : l.pa;
    const d = toParent(other, at, this._a).sub(toParent(o, own, this._b));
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
