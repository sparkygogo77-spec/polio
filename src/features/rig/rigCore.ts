/**
 * 🦴 RIGBENCH (J, 3 Dec 2026: "create rigging software … the model viewer sandbox we have now should be our rigging
 * workspace, make it full fledged but as comprehensive and intuitive as any beginner would want it to be").
 *
 * The rig itself, with no page and no drawing: the bones of a model, posing one (with its left/right twin), joint
 * limits, reach (IK), keys that become a clip, weights and the brush, and one undo list for all of it.
 * It imports only three, so tests run it in Node with no browser (tests/rigbench.mjs).
 */
import * as THREE from "three";

/** Degrees a joint may turn away from its rest pose, round its own x, y and z. */
export type Limit = { min: [number, number, number]; max: [number, number, number] };
/** One key: a time and the whole pose (10 numbers a bone: place 3, turn 4, size 3). */
export type Key = { t: number; pose: Float32Array };
/** One moving bone of a clip, ready for three or for the .glb writer. */
export type ClipTrack = { bone: number; path: "rotation" | "translation"; times: Float32Array; values: Float32Array };
export type RigClip = { name: string; duration: number; tracks: ClipTrack[] };
type Step = { label: string; undo: () => void; redo: () => void };

const SIDE_END = /^(.*?)([._\- ])([LlRr])((?:[._]\d+)?)$/;
const SIDE_START = /^([LlRr])([._\- ])(.*)$/;
const SIDE_WORD = /(left|right)/i;
/** A side letter stuck on a word, as in J's own models: "spider_legL1_femur". */
const SIDE_MID = /^(.*?[a-z])([LR])(\d*)(?=[._\- ]|$)(.*)$/;
const swap = (c: string) => (c === "L" ? "R" : c === "R" ? "L" : c === "l" ? "r" : "l");
const swapWord = (w: string) => {
  const to = w.toLowerCase() === "left" ? "right" : "left";
  return w === w.toUpperCase() ? to.toUpperCase() : w[0] === w[0]!.toUpperCase() ? to[0]!.toUpperCase() + to.slice(1) : to;
};

/** Which side a bone's name says it is on. */
export function sideOf(name: string): "L" | "R" | null {
  const e = SIDE_END.exec(name);
  if (e) return e[3]!.toUpperCase() as "L" | "R";
  const s = SIDE_START.exec(name);
  if (s) return s[1]!.toUpperCase() as "L" | "R";
  const w = SIDE_WORD.exec(name);
  if (w) return w[1]!.toLowerCase() === "left" ? "L" : "R";
  const m = SIDE_MID.exec(name);
  return m ? (m[2] as "L" | "R") : null;
}

/** The name of the same bone on the other side ("upper_arm.L" gives "upper_arm.R"), or null for a middle bone. */
export function mirrorName(name: string): string | null {
  const e = SIDE_END.exec(name);
  if (e) return `${e[1]}${e[2]}${swap(e[3]!)}${e[4]}`;
  const s = SIDE_START.exec(name);
  if (s) return `${swap(s[1]!)}${s[2]}${s[3]}`;
  const w = SIDE_WORD.exec(name);
  if (w) return name.replace(SIDE_WORD, swapWord(w[1]!));
  const m = SIDE_MID.exec(name);
  return m ? `${m[1]}${swap(m[2]!)}${m[3]}${m[4]}` : null;
}

/** A bone's name in plain words: "DEF-upper_arm.L" reads "Left upper arm". */
export function plainName(name: string): string {
  let n = name.replace(/^(mixamorig\d*[:_]?|DEF[-_]|ORG[-_]|MCH[-_]|Bip\d*[ _]|Armature[_/|])/i, "");
  const side = sideOf(n);
  const e = SIDE_END.exec(n), s = SIDE_START.exec(n);
  if (e) n = `${e[1]}${e[4]}`;
  else if (s) n = s[3]!;
  else if (side && SIDE_WORD.test(n)) n = n.replace(SIDE_WORD, "");
  else if (side) { const m = SIDE_MID.exec(n)!; n = `${m[1]} ${m[3]}${m[4]}`; }
  n = n.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[._\-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  if (!n) n = "bone";
  const out = side ? `${side === "L" ? "left" : "right"} ${n}` : n;
  return out[0]!.toUpperCase() + out.slice(1);
}

const N = 10;
const RAD = Math.PI / 180;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
const m1 = new THREE.Matrix4();
const e1 = new THREE.Euler();

/** What Auto-rig found and set, in numbers the panel says in plain words. */
export type RigReport = { limbs: number; joints: number; stiff: number; hidden: number; pairs: number; limits: number; linked: number; rest: string | null };
type Box = { box: THREE.Box3; dims: THREE.Vector3; long: number; len: number; slim: boolean; own: boolean };

/** A turn track's value at time `t` (blended between its keys). */
function quatAt(track: THREE.KeyframeTrack, t: number, out: THREE.Quaternion): THREE.Quaternion {
  const ts = track.times, v = track.values, n = ts.length;
  if (n === 1 || t <= ts[0]!) return out.fromArray(v, 0);
  if (t >= ts[n - 1]!) return out.fromArray(v, (n - 1) * 4);
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ts[mid]! <= t) lo = mid; else hi = mid; }
  return out.fromArray(v, lo * 4).slerp(q3.fromArray(v, hi * 4), (t - ts[lo]!) / Math.max(1e-9, ts[hi]! - ts[lo]!));
}

export class Rig {
  readonly root: THREE.Object3D;
  /** What is posed: the skeleton's bones, or, in a model with no skeleton (J's block creatures), its moving parts. */
  readonly bones: THREE.Object3D[] = [];
  kind: "skeleton" | "parts" = "skeleton";
  readonly meshes: THREE.SkinnedMesh[] = [];
  /** Each bone's parent in `bones` (-1: none) and its twin on the other side (-1: a middle bone). */
  readonly parent: number[] = [];
  readonly twin: number[] = [];
  /** Rest pose, bone by bone (the pose the mesh was bound in), in the same 10-number shape as a key. */
  readonly rest: Float32Array;
  private restWorldQ: THREE.Quaternion[] = [];
  private parentRestQ: THREE.Quaternion[] = [];
  /** 0, 1 or 2: the axis left and right mirror across (found from the twins' rest places; x when it cannot tell). */
  mirrorAxis = 0;
  mirror = true;
  limits = new Map<number, Limit>();
  limitsOn = true;
  keys: Key[] = [];
  selected = -1;
  private done: Step[] = [];
  private undone: Step[] = [];
  private held: Float32Array | null = null;
  private has = new Set<THREE.Object3D>();
  /**
   * 🦴 RIGFEEL: the limb map. J's block creatures are FLAT files: every leg piece is a loose sibling with its place
   * in the middle of the piece, so a turn spun one box round its middle and nothing followed (J, 3 Dec: "am i wrong
   * in assuming that my turning would have began a turn from the joint forward and it staying connected?").
   * `link` is the bone each bone hangs on (the file's own parent until Auto-rig finds a better one), `pivot` its
   * joint and `tail` its far end (both in the bone's own space), `stiff` a piece that never bends at its joint (it
   * is one bone with the piece before it), `hidden` a prop too small to see (a web line, a wound, kept at 0.001).
   */
  readonly link: number[] = [];
  readonly pivot: THREE.Vector3[] = [];
  readonly tail: (THREE.Vector3 | null)[] = [];
  readonly stiff: boolean[] = [];
  readonly hidden: boolean[] = [];
  /** Set by Auto-rig: what it found. */
  rigged: RigReport | null = null;
  private restRel: THREE.Quaternion[] = [];
  private restPos: THREE.Vector3[] = [];
  private kids: number[][] = [];
  private carry: number[][] = [];
  private boxes: (Box | null)[] = [];
  private prefix = "";
  /** The most each bone bends beside the bone it hangs on, in any of the model's clips (degrees; -1: no clip says). */
  readonly bend: number[] = [];
  /** Called after anything changes (a pose, a key, an undo): the view redraws. */
  onChange: () => void = () => {};

  constructor(root: THREE.Object3D) {
    this.root = root;
    root.updateWorldMatrix(true, true);
    const bind = new Map<THREE.Object3D, THREE.Matrix4>();
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh || !m.skeleton) return;
      this.meshes.push(m);
      m.skeleton.bones.forEach((b, i) => {
        if (!b || bind.has(b)) return;
        const inv = m.skeleton.boneInverses[i];
        bind.set(b, inv ? inv.clone().invert() : b.matrixWorld.clone());
        this.bones.push(b);
      });
    });
    root.traverse((o) => { const b = o as THREE.Bone; if (b.isBone && !bind.has(b)) this.bones.push(b); });
    if (!this.bones.length) {
      /* No skeleton: every part that holds some of the model is posed like a bone, round its own pivot. Its rest
         pose is the pose it is in now. A mesh sitting exactly on its parent's pivot is that part's skin, not a part. */
      this.kind = "parts";
      const holds = new Set<THREE.Object3D>();
      root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.name.startsWith("rig-")) for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) holds.add(p); });
      /* The same for a whole bundle of skins (a part drawn in several materials loads as a group of meshes, all
         sitting on the part's pivot): 🦴 RIGFEEL, J's spider read as 466 parts for its 61. */
      const onPivot = (o: THREE.Object3D) => o.position.lengthSq() < 1e-10 && Math.abs(o.quaternion.w) > 0.999999;
      const bundle = (o: THREE.Object3D): boolean => onPivot(o) && o.children.every((c) => !holds.has(c) || bundle(c));
      for (const o of holds) {
        let skin = false;
        for (let p: THREE.Object3D | null = o; p && p !== root && !skin; p = p.parent) skin = p.parent !== root && bundle(p);
        if (!skin) this.bones.push(o);
      }
    }
    /* Parents first, so a rest pose can be built going down. */
    const depth = (b: THREE.Object3D) => { let d = 0; for (let p = b.parent; p; p = p.parent) d++; return d; };
    this.bones.sort((a, b) => depth(a) - depth(b));
    const at = new Map(this.bones.map((b, i) => [b, i] as const));
    this.rest = new Float32Array(this.bones.length * N);
    const restP: THREE.Vector3[] = [];
    this.bones.forEach((b, i) => {
      const pi = (b.parent && at.get(b.parent)) ?? -1;
      this.parent[i] = pi;
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      const mine = bind.get(b), theirs = pi >= 0 ? bind.get(this.bones[pi]!) : undefined;
      if (mine && theirs) m1.copy(theirs).invert().multiply(mine).decompose(p, q, s);
      else { p.copy(b.position); q.copy(b.quaternion); s.copy(b.scale); }
      this.rest.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z], i * N);
      const wq = new THREE.Quaternion(), wp = new THREE.Vector3();
      if (mine) mine.decompose(wp, wq, v1);
      else if (pi >= 0) { wq.copy(this.restWorldQ[pi]!).multiply(q); wp.copy(p).applyQuaternion(this.restWorldQ[pi]!).add(restP[pi]!); }
      else { wq.copy(q); wp.copy(p); }
      this.restWorldQ[i] = wq;
      restP[i] = wp;
      this.parentRestQ[i] = pi >= 0 ? this.restWorldQ[pi]! : wq.clone().multiply(q.clone().invert());
    });
    this.has = new Set(this.bones);
    const byName = new Map(this.bones.map((b, i) => [b.name, i] as const));
    this.bones.forEach((b, i) => { const m = mirrorName(b.name); this.twin[i] = m ? byName.get(m) ?? -1 : -1; });
    /* The mirror axis: the one where each left bone's rest place is its right twin's, flipped. */
    const err = [0, 0, 0];
    let pairs = 0;
    this.twin.forEach((j, i) => {
      if (j <= i) return;
      pairs++;
      for (let a = 0; a < 3; a++) { v1.copy(restP[j]!); v1.setComponent(a, -v1.getComponent(a)); err[a]! += v1.distanceTo(restP[i]!); }
    });
    if (pairs) this.mirrorAxis = Math.max(0, err.indexOf(Math.min(...err)));
    this.restPos = restP;
    this.bones.forEach((_, i) => {
      this.link[i] = this.parent[i]!;
      this.pivot[i] = new THREE.Vector3();
      this.tail[i] = null;
      this.stiff[i] = false;
      this.hidden[i] = false;
      this.restRel[i] = this.restQ(i, new THREE.Quaternion());
    });
    this.relink();
    /* A word every name starts with ("spider_") says nothing: plain names leave it out. */
    const first = this.bones[0]?.name ?? "";
    if (this.bones.length >= 4) for (let c = first.length - 1; c > 1; c--) {
      if (!/[._\- ]/.test(first[c]!)) continue;
      const p = first.slice(0, c + 1);
      if (this.bones.filter((b) => b.name.startsWith(p) && b.name.length > p.length).length >= this.bones.length * 0.9) { this.prefix = p; break; }
    }
  }

  get count() { return this.bones.length; }
  name(i: number) { return this.bones[i]?.name ?? ""; }
  plain(i: number) { const n = this.name(i); return plainName(this.prefix && n.startsWith(this.prefix) && n.length > this.prefix.length ? n.slice(this.prefix.length) : n); }
  /** The bones that hang on bone `i` (by the limb map). */
  children(i: number) { return this.kids[i] ?? []; }
  private relink() {
    this.kids = this.bones.map(() => []);
    this.link.forEach((p, k) => { if (p >= 0) this.kids[p]!.push(k); });
    /* What a bone must carry by hand when it turns: the bones linked to it that the file does not hang on it. */
    const walk = (i: number, out: number[]) => { for (const c of this.kids[i]!) { if (this.flat(c)) out.push(c); walk(c, out); } return out; };
    this.carry = this.bones.map((_, i) => walk(i, []));
  }
  /** A bone the limb map hangs on another bone than the file does. */
  private flat(i: number) { return this.link[i] !== this.parent[i]; }
  /** The bones that swing along when bone `i` turns (everything after it in its limb). */
  after(i: number): number[] { const out: number[] = []; const walk = (k: number) => { for (const c of this.kids[k] ?? []) { out.push(c); walk(c); } }; if (i >= 0) walk(i); return out; }
  /** A bone drawn and picked as a joint (not a hidden prop, not a stiff piece of the bone before it). */
  shown(i: number) { return !this.hidden[i] && !this.stiff[i]; }
  /** Every joint: the bones J can pick. */
  joints(): number[] { return this.bones.map((_, i) => i).filter((i) => this.shown(i)); }
  /** The joint a piece belongs to: itself, or the first bending bone before it. */
  jointOf(i: number): number { let k = i; while (k >= 0 && !this.shown(k)) k = this.hidden[k] ? -1 : this.link[k]!; return k; }
  /** Where a bone's joint is in the world: the point it turns round. */
  jointAt(i: number, out: THREE.Vector3): THREE.Vector3 { return out.copy(this.pivot[i]!).applyMatrix4(this.bones[i]!.matrixWorld); }
  /** Where a bone's far end is in the world (a bone with no far end: its own place). */
  tipAt(i: number, out: THREE.Vector3): THREE.Vector3 { const t = this.tail[i]; return t ? out.copy(t).applyMatrix4(this.bones[i]!.matrixWorld) : out.setFromMatrixPosition(this.bones[i]!.matrixWorld); }
  private worldQ(o: THREE.Object3D | null, out: THREE.Quaternion) { if (o) o.getWorldQuaternion(out); else out.identity(); return out; }
  /** The frame a bone's turn is measured in: the bone it hangs on. */
  private frameQ(i: number, out: THREE.Quaternion) { const l = this.link[i]!; return this.flat(i) && l >= 0 ? this.worldQ(this.bones[l]!, out) : this.worldQ(this.bones[i]!.parent, out); }
  /** A bone's turn beside the bone it hangs on. */
  private rel(i: number, out: THREE.Quaternion) {
    const b = this.bones[i]!;
    if (!this.flat(i)) return out.copy(b.quaternion);
    const w = this.worldQ(b, new THREE.Quaternion());
    return this.frameQ(i, out).invert().multiply(w);
  }
  /** The way a bone points at rest, in the world as its limb is posed now (the frame its limits are drawn in). */
  restTurn(i: number, out: THREE.Quaternion) { return this.frameQ(i, out).multiply(this.restRel[i]!); }
  private linkRestQ(i: number) { const l = this.link[i]!; return this.flat(i) && l >= 0 ? this.restWorldQ[l]! : this.parentRestQ[i]!; }
  /** A world turn of bone `i` round its joint; everything after it comes along, still joined. No limits, no twin. */
  private swingRaw(i: number, R: THREE.Quaternion) {
    const b = this.bones[i]!;
    b.updateWorldMatrix(true, false);
    const P = this.jointAt(i, new THREE.Vector3()), pq = new THREE.Quaternion(), wq = new THREE.Quaternion(), wp = new THREE.Vector3();
    const move = (o: THREE.Object3D) => {
      o.updateWorldMatrix(true, false);
      this.worldQ(o.parent, pq); o.getWorldQuaternion(wq);
      wp.setFromMatrixPosition(o.matrixWorld).sub(P).applyQuaternion(R).add(P);
      o.quaternion.copy(pq.invert()).multiply(R).multiply(wq).normalize();
      if (o.parent) o.parent.worldToLocal(wp);
      o.position.copy(wp);
    };
    move(b);
    for (const k of this.carry[i]!) move(this.bones[k]!);
    b.updateWorldMatrix(false, true);
    for (const k of this.carry[i]!) this.bones[k]!.updateWorldMatrix(false, true);
  }
  /** Puts bone `i` at a turn (beside the bone it hangs on), round its joint. */
  private aim(i: number, rel: THREE.Quaternion) {
    const b = this.bones[i]!;
    if (!this.flat(i) && !this.carry[i]!.length && this.pivot[i]!.lengthSq() === 0) { b.quaternion.copy(rel); b.updateWorldMatrix(false, true); return; }
    const target = this.frameQ(i, new THREE.Quaternion()).multiply(rel);
    this.swingRaw(i, target.multiply(this.worldQ(b, new THREE.Quaternion()).invert()));
  }
  /** Keeps a turn inside the joint's limits (changes `rel`); true when it had to. */
  private fit(i: number, rel: THREE.Quaternion): boolean {
    const l = this.limitsOn ? this.limits.get(i) : undefined;
    if (!l) return false;
    const rest = this.restRel[i]!;
    e1.setFromQuaternion(q1.copy(rest).invert().multiply(rel), "XYZ");
    const t = [e1.x / RAD, e1.y / RAD, e1.z / RAD];
    let out = false;
    for (let a = 0; a < 3; a++) { const c = Math.min(l.max[a]!, Math.max(l.min[a]!, t[a]!)); if (c !== t[a]) { t[a] = c; out = true; } }
    if (out) rel.copy(rest).multiply(q1.setFromEuler(e1.set(t[0]! * RAD, t[1]! * RAD, t[2]! * RAD, "XYZ")));
    return out;
  }
  private pose(i: number, rel: THREE.Quaternion, twin = this.mirror) {
    this.fit(i, rel);
    this.aim(i, rel);
    if (twin) this.copyToTwin(i);
    this.touch();
  }
  /** Moves bones (and nothing else) by a step in the world. */
  private moveRaw(list: number[], v: THREE.Vector3) {
    const wp = new THREE.Vector3();
    for (const k of list) {
      const o = this.bones[k]!;
      o.updateWorldMatrix(true, false);
      wp.setFromMatrixPosition(o.matrixWorld).add(v);
      if (o.parent) o.parent.worldToLocal(wp);
      o.position.copy(wp);
      o.updateWorldMatrix(false, true);
    }
  }
  /** A step in the world, as its mirror image on the other side. */
  private flipV(v: THREE.Vector3) {
    const rq = this.worldQ(this.root, new THREE.Quaternion());
    v.applyQuaternion(q1.copy(rq).invert());
    v.setComponent(this.mirrorAxis, -v.getComponent(this.mirrorAxis));
    return v.applyQuaternion(rq);
  }
  /** Resizes one bone, its joint staying where it is and what hangs on it staying joined. */
  private scaleRaw(k: number, sx: number, sy: number, sz: number) {
    const b = this.bones[k]!;
    if (Math.abs(b.scale.x - sx) + Math.abs(b.scale.y - sy) + Math.abs(b.scale.z - sz) < 1e-9) return;
    b.updateWorldMatrix(true, false);
    const P0 = this.jointAt(k, new THREE.Vector3());
    const grips = this.kids[k]!.filter((c) => this.flat(c)).map((c) => ({ c, at: b.worldToLocal(this.jointAt(c, new THREE.Vector3())) }));
    b.scale.set(sx, sy, sz);
    b.updateWorldMatrix(false, true);
    const d = P0.sub(this.jointAt(k, new THREE.Vector3()));
    if (d.lengthSq() > 1e-18) this.moveRaw([k], d);
    for (const g of grips) {
      const step = b.localToWorld(g.at).sub(this.jointAt(g.c, new THREE.Vector3()));
      if (step.lengthSq() > 1e-18) this.moveRaw([g.c, ...this.carry[g.c]!], step);
    }
  }
  indexOf(name: string) { return this.bones.findIndex((b) => b.name === name); }

  /* ---- the pose ---- */
  snapshot(): Float32Array {
    const a = new Float32Array(this.bones.length * N);
    this.bones.forEach((b, i) => a.set([b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w, b.scale.x, b.scale.y, b.scale.z], i * N));
    return a;
  }
  restore(a: Float32Array) {
    this.bones.forEach((b, i) => {
      const o = i * N;
      b.position.set(a[o]!, a[o + 1]!, a[o + 2]!);
      b.quaternion.set(a[o + 3]!, a[o + 4]!, a[o + 5]!, a[o + 6]!);
      b.scale.set(a[o + 7]!, a[o + 8]!, a[o + 9]!);
    });
    this.touch();
  }
  private touch() { this.root.updateWorldMatrix(true, true); this.onChange(); }
  private restQ(i: number, out: THREE.Quaternion) { const o = i * N; return out.set(this.rest[o + 3]!, this.rest[o + 4]!, this.rest[o + 5]!, this.rest[o + 6]!); }
  private restP(i: number, out: THREE.Vector3) { const o = i * N; return out.set(this.rest[o]!, this.rest[o + 1]!, this.rest[o + 2]!); }

  /** Start of one change (a drag, a press): `commit` then makes it one step to undo. */
  begin() { this.held = this.snapshot(); }
  commit(label: string) {
    const before = this.held, after = this.snapshot();
    this.held = null;
    if (!before || before.every((v, i) => Math.abs(v - after[i]!) < 1e-7)) return false;
    this.push({ label, undo: () => this.restore(before), redo: () => this.restore(after) });
    return true;
  }
  push(s: Step) { this.done.push(s); if (this.done.length > 200) this.done.shift(); this.undone = []; }
  undo(): string | null { const s = this.done.pop(); if (!s) return null; s.undo(); this.undone.push(s); this.onChange(); return s.label; }
  redo(): string | null { const s = this.undone.pop(); if (!s) return null; s.redo(); this.done.push(s); this.onChange(); return s.label; }
  get canUndo() { return this.done.length; }
  get canRedo() { return this.undone.length; }
  get lastStep() { return this.done[this.done.length - 1]?.label ?? null; }

  /** After a bone was moved (by the handle or by numbers): keep it inside its limits and move its twin. */
  settle(i: number, twin = this.mirror) {
    this.clamp(i);
    if (twin) this.copyToTwin(i);
    this.touch();
  }
  /** Turns a bone by degrees round its own x, y, z (from where it is), round its joint; what hangs on it follows. */
  turn(i: number, x: number, y: number, z: number) {
    if (!this.bones[i]) return;
    const rel = this.rel(i, new THREE.Quaternion()).multiply(q1.setFromEuler(e1.set(x * RAD, y * RAD, z * RAD, "XYZ")));
    this.pose(i, rel);
  }
  /** How far a bone is turned from rest (beside the bone it hangs on), in degrees round its own x, y, z. */
  turned(i: number): [number, number, number] {
    if (!this.bones[i]) return [0, 0, 0];
    const rel = this.rel(i, new THREE.Quaternion());
    e1.setFromQuaternion(q1.copy(this.restRel[i]!).invert().multiply(rel), "XYZ");
    return [e1.x / RAD, e1.y / RAD, e1.z / RAD];
  }
  /** Sets how far a bone is turned from rest, in degrees. */
  setTurned(i: number, x: number, y: number, z: number) {
    if (!this.bones[i]) return;
    const rel = new THREE.Quaternion().copy(this.restRel[i]!).multiply(q1.setFromEuler(e1.set(x * RAD, y * RAD, z * RAD, "XYZ")));
    this.pose(i, rel);
  }
  /** A turn in the world (a drag on the handle or on the part itself): the bone swings round its joint. */
  swing(i: number, R: THREE.Quaternion, twin = this.mirror) {
    const b = this.bones[i];
    if (!b) return;
    const target = new THREE.Quaternion().copy(R).multiply(this.worldQ(b, new THREE.Quaternion()));
    this.pose(i, this.frameQ(i, new THREE.Quaternion()).invert().multiply(target), twin);
  }
  /** A step in the world: the bone moves and takes what hangs on it along (its twin the mirror step). */
  shift(i: number, v: THREE.Vector3, twin = this.mirror) {
    if (!this.bones[i]) return;
    this.moveRaw([i, ...this.carry[i]!], v);
    const j = twin ? this.twin[i] ?? -1 : -1;
    if (j >= 0) this.moveRaw([j, ...this.carry[j]!], this.flipV(v.clone()));
    this.touch();
  }
  private clamp(i: number) {
    if (!this.bones[i]) return;
    const rel = this.rel(i, new THREE.Quaternion());
    if (this.fit(i, rel)) this.aim(i, rel);
  }
  private flipQ(q: THREE.Quaternion) { const a = this.mirrorAxis; if (a !== 0) q.x = -q.x; if (a !== 1) q.y = -q.y; if (a !== 2) q.z = -q.z; return q; }
  /** Poses the twin on the other side as this bone's mirror image. */
  copyToTwin(i: number) {
    const j = this.twin[i] ?? -1, b = this.bones[i], t = this.bones[j];
    if (j < 0 || !b || !t) return;
    const rp = this.linkRestQ(i), rm = this.linkRestQ(j);
    /* The turn away from rest, said in the model's own space, flipped, then said in the twin's parent's space. */
    const d = this.rel(i, new THREE.Quaternion()).multiply(q2.copy(this.restRel[i]!).invert());
    d.premultiply(rp).multiply(q3.copy(rp).invert());
    this.flipQ(d);
    d.premultiply(q3.copy(rm).invert()).multiply(rm);
    d.multiply(this.restRel[j]!).normalize();
    /* The same resize, measured from each one's own rest size. */
    const s = [0, 1, 2].map((c) => (this.rest[j * N + 7 + c]! * b.scale.getComponent(c)) / (this.rest[i * N + 7 + c] || 1));
    this.scaleRaw(j, s[0]!, s[1]!, s[2]!);
    this.fit(j, d);
    this.aim(j, d);
    if (!this.flat(i) && !this.flat(j)) {
      v1.copy(b.position).sub(this.restP(i, v2)).applyQuaternion(rp);
      v1.setComponent(this.mirrorAxis, -v1.getComponent(this.mirrorAxis));
      t.position.copy(v1.applyQuaternion(q3.copy(rm).invert())).add(this.restP(j, v2));
    }
  }
  /** How big a bone (and what hangs on it) is beside its rest size: 1 = as made. Along its own x, y, z. */
  sized(i: number): [number, number, number] {
    const b = this.bones[i], o = i * N + 7;
    return b ? [b.scale.x / (this.rest[o] || 1), b.scale.y / (this.rest[o + 1] || 1), b.scale.z / (this.rest[o + 2] || 1)] : [1, 1, 1];
  }
  /** Resizes a bone to `x` times its rest size (one number: all three ways the same). */
  setSized(i: number, x: number, y = x, z = x) {
    const b = this.bones[i], o = i * N + 7;
    if (!b) return;
    const fit = (v: number) => Math.min(20, Math.max(0.05, v));
    this.scaleRaw(i, this.rest[o]! * fit(x), this.rest[o + 1]! * fit(y), this.rest[o + 2]! * fit(z));
    this.settle(i);
  }
  /** The bones whose size is not their rest size now (a saved take writes these into the file). */
  resized(): { bone: number; scale: [number, number, number] }[] {
    const out: { bone: number; scale: [number, number, number] }[] = [];
    this.bones.forEach((b, i) => { if (this.sized(i).some((f) => Math.abs(f - 1) > 1e-4)) out.push({ bone: i, scale: [b.scale.x, b.scale.y, b.scale.z] }); });
    return out;
  }
  /**
   * The hitbox: one capsule a bone, as the model is now (pose and sizes counted in), in the model's own space (its
   * root at 0, unturned). The shape ⚙ PHYSICS takes (`BoneSpec` in physics/api.ts: name, parent, a, b, radius), so
   * `creature.reshape(rig.hitboxes())` makes the solid body match what J resized. A part's capsule wraps its own
   * meshes; a skeleton's bone runs to its first child, a fifth as thick as it is long.
   */
  hitboxes(): { name: string; parent: number; a: [number, number, number]; b: [number, number, number]; radius: number }[] {
    this.root.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    const box = new THREE.Box3(), part = new THREE.Box3(), size = new THREE.Vector3(), mid = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    const arr = (v: THREE.Vector3) => v.toArray() as [number, number, number];
    /* Hidden props are no part of the body; each capsule hangs on the bone the limb map says. */
    const live = this.bones.map((_, i) => i).filter((i) => !this.hidden[i]);
    const slot = new Map(live.map((i, k) => [i, k] as const));
    const up = (i: number) => { let p = this.link[i]!; while (p >= 0 && this.hidden[p]) p = this.link[p]!; return p >= 0 ? slot.get(p)! : -1; };
    return live.map((i) => this.hitbox(i, up(i), inv, box, part, size, mid, a, b, arr));
  }
  private hitbox(i: number, parent: number, inv: THREE.Matrix4, box: THREE.Box3, part: THREE.Box3, size: THREE.Vector3, mid: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, arr: (v: THREE.Vector3) => [number, number, number]) {
    const bone = this.bones[i]!;
    {
      let radius = 0;
      if (this.kind === "parts") {
        /* Its own meshes only (what hangs on a child part belongs to that part), measured in the model's space. */
        box.makeEmpty();
        const own = (o: THREE.Object3D) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.geometry) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); part.copy(m.geometry.boundingBox!).applyMatrix4(m1.multiplyMatrices(inv, m.matrixWorld)); box.union(part); }
          for (const c of o.children) if (!this.has.has(c)) own(c);
        };
        own(bone);
        if (!box.isEmpty()) {
          box.getSize(size); box.getCenter(mid);
          const long = size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2;
          const across = [0, 1, 2].filter((c) => c !== long).map((c) => size.getComponent(c));
          radius = Math.max(1e-4, (across[0]! + across[1]!) / 4);
          const half = Math.max(0, size.getComponent(long) / 2 - radius);
          a.copy(mid); b.copy(mid);
          a.setComponent(long, mid.getComponent(long) - half); b.setComponent(long, mid.getComponent(long) + half);
          return { name: bone.name, parent, a: arr(a), b: arr(b), radius };
        }
      }
      a.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inv);
      const kid = this.children(i)[0];
      if (kid !== undefined) b.setFromMatrixPosition(this.bones[kid]!.matrixWorld).applyMatrix4(inv); else b.copy(a);
      const s = this.sized(i);
      radius = Math.max(1e-4, a.distanceTo(b) * 0.2 * ((s[0] + s[1] + s[2]) / 3 || 1));
      return { name: bone.name, parent, a: arr(a), b: arr(b), radius };
    }
  }
  /** One bone back to its rest pose (its twin too while Mirror is on). */
  resetBone(i: number) {
    this.begin();
    for (const k of this.mirror && (this.twin[i] ?? -1) >= 0 ? [i, this.twin[i]!] : [i]) {
      const b = this.bones[k], o = k * N;
      if (!b) continue;
      if (this.flat(k) || this.carry[k]!.length) {
        /* A bone in a limb goes back to its rest turn and size where its joint is now; the limb stays joined. */
        this.scaleRaw(k, this.rest[o + 7]!, this.rest[o + 8]!, this.rest[o + 9]!);
        this.aim(k, this.restRel[k]!.clone());
        continue;
      }
      b.position.set(this.rest[o]!, this.rest[o + 1]!, this.rest[o + 2]!);
      b.quaternion.set(this.rest[o + 3]!, this.rest[o + 4]!, this.rest[o + 5]!, this.rest[o + 6]!);
      b.scale.set(this.rest[o + 7]!, this.rest[o + 8]!, this.rest[o + 9]!);
    }
    this.touch();
    return this.commit(`Reset ${this.plain(i)}`);
  }
  resetAll() { this.begin(); this.restore(this.rest); return this.commit("Rest pose"); }

  /* ---- limits ---- */
  setLimit(i: number, l: Limit | null) {
    const was = this.limits.get(i) ?? null, pose = this.snapshot();
    const put = (v: Limit | null) => { if (v) this.limits.set(i, v); else this.limits.delete(i); };
    put(l);
    const j = this.mirror ? this.twin[i] ?? -1 : -1, wasJ = j >= 0 ? this.limits.get(j) ?? null : null;
    if (j >= 0) put2(this.limits, j, l);
    this.clamp(i); if (j >= 0) this.clamp(j);
    this.touch();
    const after = this.snapshot();
    this.push({ label: l ? `Limit ${this.plain(i)}` : `Free ${this.plain(i)}`,
      undo: () => { put(was); if (j >= 0) put2(this.limits, j, wasJ); this.restore(pose); },
      redo: () => { put(l); if (j >= 0) put2(this.limits, j, l); this.restore(after); } });
  }

  /* ---- reach (IK) ---- */
  /** The bones a reach on bone `i` bends: its parents, nearest first (a head takes its whole neck; a limb two bones). */
  chain(i: number, length = 0): number[] {
    if (this.rigged) { const j = this.limb(i).joints; return length > 0 ? j.slice(0, length) : j; }
    const out: number[] = [];
    const n = this.name(i).toLowerCase();
    const want = length > 0 ? length : /head|skull/.test(n) ? 0 : /tail|tentacle|tip|end/.test(n) ? 4 : 2;
    for (let p = this.parent[i] ?? -1; p >= 0; p = this.parent[p]!) {
      if (want === 0) { if (out.length && !/neck|spine\.?0*[4-9]/.test(this.name(p).toLowerCase())) break; }
      else if (out.length >= want) break;
      /* A bone that several limbs hang on (hips, a spider's body) is not part of one limb. */
      if (length <= 0 && out.length && this.children(p).length > 1) break;
      out.push(p);
    }
    return out;
  }
  /** The bones on bone `i` that are part of the body (hidden props left out). */
  private seen(i: number) { return this.kids[i]!.filter((k) => !this.hidden[k]); }
  /** The limb a bone is part of: the bone at its far end, and its joints from that end up to the body. */
  limb(i: number): { tip: number; joints: number[] } {
    let tip = i;
    for (let ks = this.seen(tip); ks.length === 1; ks = this.seen(tip)) tip = ks[0]!;
    const joints: number[] = [];
    for (let p = tip; p >= 0; p = this.link[p]!) {
      /* A bone several limbs hang on (a spider's body, hips) is not part of one limb. */
      if (p !== tip && this.seen(p).length > 1) break;
      if (this.shown(p)) joints.push(p);
    }
    /* The last one up is what the whole creature hangs on when nothing branched: leave it be. */
    if (joints.length > 1 && this.link[joints[joints.length - 1]!]! < 0) joints.pop();
    return { tip, joints };
  }
  /** What the three rings do to this bone, in plain words (round its own x, y, z). */
  axisWords(i: number): [string, string, string] {
    const b = this.bones[i], out: [string, string, string] = ["Tilt", "Twist", "Swing"];
    if (!b) return out;
    const dir = new THREE.Vector3();
    const t = this.tail[i], kid = this.kids[i]?.find((k) => !this.flat(k));
    if (t) dir.copy(t).sub(this.pivot[i]!);
    else if (kid !== undefined) dir.copy(this.bones[kid]!.position);
    if (dir.lengthSq() < 1e-12) return out;
    const long = [0, 1, 2].reduce((m, c) => (Math.abs(dir.getComponent(c)) > Math.abs(dir.getComponent(m)) ? c : m), 0);
    const wq = this.worldQ(b, new THREE.Quaternion()), others = [0, 1, 2].filter((c) => c !== long);
    /* The ring whose axle stands more upright swings the limb side to side; the other lifts it. */
    const upright = others.map((c) => Math.abs(new THREE.Vector3().setComponent(c, 1).applyQuaternion(wq).y));
    out[long] = "Twist";
    out[others[0]!] = upright[0]! >= upright[1]! ? "Swing" : "Lift";
    out[others[1]!] = upright[0]! >= upright[1]! ? "Lift" : "Swing";
    return out;
  }

  /* ---- Auto-rig ---- */
  /**
   * J (3 Dec): "the spider here is difficult, I think that should be left to you". Works out the rig from the model
   * itself: which piece hangs on which (from where their ends meet), each joint, the pieces that never bend (from
   * the model's own clips), how far each joint may turn (from the clips too, with room to spare), left and right
   * pairs, props too small to see, and a rest pose (the idle clip's first frame). After it, turning a bone swings
   * the whole limb after it, and a drag on a foot bends the leg.
   */
  autoRig(opts: { clips?: THREE.AnimationClip[] } = {}): RigReport {
    const n = this.bones.length, clips = opts.clips ?? [];
    const byName = new Map(this.bones.map((b, i) => [b.name, i] as const)), byId = new Map(this.bones.map((b, i) => [b.uuid, i] as const));
    const trackOf = (t: THREE.KeyframeTrack) => { const dot = t.name.lastIndexOf("."), node = t.name.slice(0, dot); return { bone: byName.get(node) ?? byId.get(node) ?? -1, path: t.name.slice(dot + 1) }; };
    /* 1. Rest: a model of loose parts is caught mid-step when Rig opens; its idle clip's first frame is the calm pose. */
    let rest: string | null = null;
    if (this.kind === "parts") {
      const idle = clips.find((c) => /idle|rest|stand|bind|t.?pose/i.test(c.name));
      if (idle) {
        for (const t of idle.tracks) {
          const { bone, path } = trackOf(t), b = this.bones[bone];
          if (!b) continue;
          if (path === "quaternion") b.quaternion.fromArray(t.values, 0).normalize();
          else if (path === "position") b.position.fromArray(t.values, 0);
          else if (path === "scale") b.scale.fromArray(t.values, 0);
        }
        rest = idle.name;
      }
      /* Turns packed small in the file come back a hair off length 1: a bone that never moved must not read as turned. */
      for (const b of this.bones) b.quaternion.normalize();
      this.root.updateWorldMatrix(true, true);
      const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert(), rq = this.worldQ(this.root, new THREE.Quaternion()).invert();
      this.rest.set(this.snapshot());
      this.bones.forEach((b, i) => {
        this.restWorldQ[i] = this.worldQ(b, new THREE.Quaternion()).premultiply(rq);
        this.restPos[i] = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv);
      });
      this.bones.forEach((b, i) => { const p = this.parent[i]!; this.parentRestQ[i] = p >= 0 ? this.restWorldQ[p]! : this.worldQ(b.parent, new THREE.Quaternion()).premultiply(rq); });
    }
    /* 2. Each part's own box (in its own space), how long it is, and whether it is a slim piece with two ends. */
    const part = new THREE.Box3(), ws = new THREE.Vector3();
    this.boxes = this.bones.map((bone) => {
      const box = new THREE.Box3(), inv = new THREE.Matrix4().copy(bone.matrixWorld).invert();
      let own = false;
      const add = (o: THREE.Object3D, top: boolean, mine: boolean) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.geometry && !(m as unknown as THREE.SkinnedMesh).isSkinnedMesh && o.visible) {
          if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
          box.union(part.copy(m.geometry.boundingBox!).applyMatrix4(m1.multiplyMatrices(inv, m.matrixWorld)));
          if (mine) own = true;
        }
        for (const c of o.children) add(c, false, mine && !this.has.has(c));
        void top;
      };
      add(bone, true, true);
      if (box.isEmpty()) return null;
      bone.getWorldScale(ws);
      const dims = box.getSize(new THREE.Vector3()).multiply(ws);
      const long = dims.x >= dims.y && dims.x >= dims.z ? 0 : dims.y >= dims.z ? 1 : 2;
      const across = Math.max(...[0, 1, 2].filter((c) => c !== long).map((c) => dims.getComponent(c)));
      return { box, dims, long, len: dims.getComponent(long), slim: own && dims.getComponent(long) >= across * 1.4, own };
    });
    const biggest = Math.max(1e-9, ...this.boxes.map((b) => (b?.own ? b.len : 0)));
    this.bones.forEach((b, i) => { const x = this.boxes[i]; this.hidden[i] = this.kind === "parts" && (!b.visible || (!!x && x.len < biggest * 0.02)); });
    /* 3. Loose siblings become limbs: a piece hangs on the piece its end touches, growing out from the body. */
    this.bones.forEach((_, i) => { this.link[i] = this.parent[i]!; this.pivot[i]!.set(0, 0, 0); this.tail[i] = null; this.stiff[i] = false; });
    let linked = 0;
    if (this.kind === "parts") {
      const groups = new Map<THREE.Object3D | null, number[]>();
      this.bones.forEach((b, i) => { if (this.hidden[i] || !this.boxes[i]) return; const g = groups.get(b.parent) ?? []; g.push(i); groups.set(b.parent, g); });
      const ends = (i: number): THREE.Vector3[] => {
        const x = this.boxes[i]!;
        if (!x.own) return [new THREE.Vector3()];
        const mid = x.box.getCenter(new THREE.Vector3()), half = x.box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
        /* A slim piece has two ends; a stubby one may be joined at any face (pairs of opposite faces, in order). */
        const out: THREE.Vector3[] = [];
        for (const a of x.slim ? [x.long] : [0, 1, 2]) for (const s of [-1, 1]) out.push(mid.clone().setComponent(a, mid.getComponent(a) + s * half.getComponent(a)));
        return out;
      };
      const p = new THREE.Vector3(), near = new THREE.Vector3();
      /* How far a point in the world is from a part's box. */
      const gap = (at: THREE.Vector3, w: number) => { const o = this.bones[w]!; o.worldToLocal(p.copy(at)); this.boxes[w]!.box.clampPoint(p, near); return o.localToWorld(near).distanceTo(at); };
      for (const g of groups.values()) {
        if (g.length < 3) continue;
        const E = new Map(g.map((i) => [i, ends(i).map((e) => ({ local: e, world: this.bones[i]!.localToWorld(e.clone()) }))] as const));
        const reach = (u: number, w: number) => { let best = Infinity, at = 0; E.get(u)!.forEach((e, k) => { const d = gap(e.world, w); if (d < best) { best = d; at = k; } }); return { d: best, at }; };
        /* The body: the part most others touch (the bigger one on a tie). */
        const vol = (i: number) => { const d = this.boxes[i]!.dims; return d.x * d.y * d.z; };
        let core = g[0]!, most = -1;
        for (const w of g) {
          const touch = g.filter((u) => u !== w && reach(u, w).d < this.boxes[u]!.len * 0.25).length;
          if (touch > most || (touch === most && vol(w) > vol(core))) { most = touch; core = w; }
        }
        /* 🦀 RIGSCROLL: the pieces hang on a part that is itself a body (the spider crab's crab_root holds its shell and
           every hip): that part is the body, so a hip hangs on it, not on the claw beside it. */
        const holder = this.bones.indexOf(this.bones[g[0]!]!.parent as THREE.Object3D);
        if (holder >= 0 && !this.hidden[holder] && this.boxes[holder]?.own && g.filter((u) => reach(u, holder).d < this.boxes[u]!.len * 0.35).length * 2 >= g.length) core = holder;
        const depth = new Map<number, number>([[core, 0]]), free = new Set(g.filter((i) => i !== core));
        while (free.size) {
          let pick: { u: number; w: number; at: number; score: number } | null = null;
          for (const u of free) for (const [w, dw] of depth) {
            const len = this.boxes[u]!.len, r = reach(u, w);
            if (r.d > len * 0.35) continue;
            /* On a near tie the piece nearer the body wins: legs meet at the body and touch each other there. */
            let score = r.d / len + dw * 0.08;
            /* Ends meet ends: a piece far from the far end of the one it would hang on belongs elsewhere. */
            if (this.tail[w]) score += (E.get(u)![r.at]!.world.distanceTo(this.tipAt(w, p)) / len) * 0.3;
            /* Names that start alike ("legL1_tibia", "legL1_silk") are one limb. */
            const nu = this.name(u), nw = this.name(w);
            let same = 0;
            while (same < nu.length && nu[same] === nw[same]) same++;
            score -= (same / Math.max(nu.length, nw.length)) * 0.1;
            if (!pick || score < pick.score) pick = { u, w, at: r.at, score };
          }
          if (!pick) break;
          const { u, w, at } = pick, es = E.get(u)!;
          this.link[u] = w;
          this.pivot[u]!.copy(es[at]!.local);
          this.tail[u] = es.length > 1 ? es[at ^ 1]!.local.clone() : null;
          depth.set(u, depth.get(w)! + 1);
          free.delete(u);
          linked++;
        }
      }
    }
    this.relink();
    this.bones.forEach((_, i) => {
      const l = this.link[i]!;
      this.restRel[i] = this.flat(i) && l >= 0 ? new THREE.Quaternion().copy(this.restWorldQ[l]!).invert().multiply(this.restWorldQ[i]!) : this.restQ(i, new THREE.Quaternion());
    });
    /* 4. From the model's own clips: a piece that never bends beside the piece it hangs on is stiff (one bone with
       it), and a joint may turn as far as the clips ever turn it, with room to spare. */
    const turns = clips.map((c) => { const m = new Map<number, THREE.KeyframeTrack>(); for (const t of c.tracks) { const k = trackOf(t); if (k.bone >= 0 && k.path === "quaternion") m.set(k.bone, t); } return m; });
    let limits = 0;
    this.limits.clear();
    const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), first = new THREE.Quaternion(), e = new THREE.Euler();
    this.bones.forEach((_, i) => {
      if (this.hidden[i]) return;
      const l = this.link[i]!, flat = this.flat(i) && l >= 0;
      if (flat && this.bones[l]!.parent !== this.bones[i]!.parent) return;
      const lo = [0, 0, 0], hi = [0, 0, 0];
      let seen = 0, bends = false, most = 0;
      for (const m of turns) {
        const mine = m.get(i), theirs = flat ? m.get(l) : undefined;
        if (!mine && !theirs) continue;
        const times = new Set<number>([...(mine?.times ?? []), ...(theirs?.times ?? [])]);
        for (const t of times) {
          if (mine) quatAt(mine, t, qa); else this.restQ(i, qa);
          if (flat) { if (theirs) quatAt(theirs, t, qb); else this.restQ(l, qb); qa.premultiply(qb.invert()); }
          if (!seen) first.copy(qa);
          else { const deg = 2 * Math.acos(Math.min(1, Math.abs(first.dot(qa)))) / RAD; if (deg > most) most = deg; if (deg > 3) bends = true; }
          e.setFromQuaternion(qb.copy(this.restRel[i]!).invert().multiply(qa), "XYZ");
          [e.x, e.y, e.z].forEach((v, a) => { lo[a] = Math.min(lo[a]!, v / RAD); hi[a] = Math.max(hi[a]!, v / RAD); });
          seen++;
        }
      }
      this.bend[i] = seen ? most : -1;
      /* The model has clips and none ever moves this piece (eyes on a head): it is part of what it sits on. */
      if (!seen) { if (clips.length && this.kind === "parts" && l >= 0) this.stiff[i] = true; return; }
      if (flat && !bends && this.tail[l]) { this.stiff[i] = true; return; }
      if (!bends || (this.kind === "parts" && !flat)) return;
      const lim: Limit = { min: [0, 0, 0], max: [0, 0, 0] };
      for (let a = 0; a < 3; a++) {
        const span = hi[a]! - lo[a]!, pad = Math.max(25, span * 0.5);
        const free = span > 240;
        lim.min[a] = free ? -180 : Math.max(-180, Math.floor((lo[a]! - pad) / 5) * 5);
        lim.max[a] = free ? 180 : Math.min(180, Math.ceil((hi[a]! + pad) / 5) * 5);
      }
      this.limits.set(i, lim);
      limits++;
    });
    /* 5. Left and right pairs the names did not say: the same piece at the mirror place. */
    let pairs = 0;
    const open = this.bones.map((_, i) => i).filter((i) => !this.hidden[i] && this.twin[i]! < 0 && this.boxes[i]?.own);
    if (!this.twin.some((j) => j >= 0) && open.length > 1) {
      const mid = new THREE.Vector3();
      for (const i of open) mid.add(this.restPos[i]!);
      mid.multiplyScalar(1 / open.length);
      const match = (a: number) => {
        const got: [number, number][] = [], used = new Set<number>();
        for (const i of open) {
          if (used.has(i)) continue;
          const len = this.boxes[i]!.len;
          v1.copy(this.restPos[i]!); v1.setComponent(a, 2 * mid.getComponent(a) - v1.getComponent(a));
          if (v1.distanceTo(this.restPos[i]!) < len * 0.2) continue;
          const j = open.find((k) => k !== i && !used.has(k) && Math.abs(this.boxes[k]!.len - len) < len * 0.15 && this.restPos[k]!.distanceTo(v1) < len * 0.2);
          if (j === undefined) continue;
          used.add(i); used.add(j); got.push([i, j]);
        }
        return got;
      };
      const best = [0, 1, 2].map(match).reduce((m, g) => (g.length > m.length ? g : m));
      if (best.length) this.mirrorAxis = [0, 1, 2].find((a) => match(a).length === best.length)!;
      for (const [i, j] of best) { this.twin[i] = j; this.twin[j] = i; }
    }
    this.twin.forEach((j, i) => { if (j > i && !this.hidden[i]) pairs++; });
    this.relink();
    if (this.selected >= 0) this.selected = this.jointOf(this.selected);
    const tips = this.bones.map((_, i) => i).filter((i) => !this.hidden[i] && !this.seen(i).length && !!this.tail[i] && this.limb(i).joints.length >= 2);
    this.rigged = { limbs: tips.length, joints: this.joints().length, stiff: this.stiff.filter(Boolean).length, hidden: this.hidden.filter(Boolean).length, pairs, limits, linked, rest };
    this.done = []; this.undone = [];
    this.touch();
    return this.rigged;
  }

  /** Bones worth a reach handle: feet, hands, the head, tail tips; in a rig with no such names, the ends of limbs. */
  handles(): number[] {
    if (this.rigged) return this.bones.map((_, i) => i).filter((i) => !this.hidden[i] && !this.seen(i).length && !!this.tail[i] && this.limb(i).joints.length >= 2).slice(0, 32);
    const named = this.bones.map((b, i) => (/foot|ankle|paw|hoof|hand|wrist|head|claw/i.test(b.name) && !/toe|finger|thumb|ik|pole|heel/i.test(b.name) && this.chain(i).length ? i : -1)).filter((i) => i >= 0);
    if (named.length) return named.slice(0, 24);
    return this.bones.map((_, i) => i).filter((i) => !this.children(i).length && this.chain(i).length >= 2).slice(0, 16);
  }
  /**
   * Bends the chain above bone `i` so that bone reaches `target` (a place in the world). Returns how far it still is.
   * Each joint turns a little toward the target in turn, nearest first, and stays inside its limits.
   */
  reach(i: number, target: THREE.Vector3, length = 0, rounds = 60): number {
    const chain = this.chain(i, length);
    /* A rigged limb reaches with its far end (the foot's tip), whichever of its parts was taken hold of. */
    const end = this.rigged ? this.limb(i).tip : i;
    if (!this.bones[i] || !chain.length) return Infinity;
    const top = this.bones[chain[chain.length - 1]!]!;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), R = new THREE.Quaternion(), rel = new THREE.Quaternion(), w = new THREE.Quaternion();
    let left = Infinity;
    top.updateWorldMatrix(true, true);
    for (let r = 0; r < rounds; r++) {
      for (const k of chain) {
        this.jointAt(k, a);
        this.tipAt(end, b).sub(a);
        c.copy(target).sub(a);
        if (b.lengthSq() < 1e-12 || c.lengthSq() < 1e-12) continue;
        R.setFromUnitVectors(b.normalize(), c.normalize());
        /* A world turn, said beside the bone the joint hangs on, held inside its limits. */
        this.frameQ(k, rel).invert().multiply(R).multiply(this.worldQ(this.bones[k]!, w)).normalize();
        this.fit(k, rel);
        this.aim(k, rel);
      }
      left = this.tipAt(end, v4).distanceTo(target);
      if (left < 1e-4) break;
    }
    if (this.mirror) for (const k of chain) this.copyToTwin(k);
    this.touch();
    return left;
  }

  /* ---- keys and the clip ---- */
  get duration() { return this.keys.length ? this.keys[this.keys.length - 1]!.t : 0; }
  /** Keeps the pose as it is now as a key at time `t` (a key already there is replaced). */
  setKey(t: number) {
    const was = this.keys.slice();
    const k: Key = { t: Math.max(0, Math.round(t * 1000) / 1000), pose: this.snapshot() };
    this.keys = [...this.keys.filter((x) => Math.abs(x.t - k.t) > 1e-3), k].sort((a, b) => a.t - b.t);
    const now = this.keys.slice();
    this.push({ label: `Key at ${k.t.toFixed(2)} s`, undo: () => { this.keys = was; }, redo: () => { this.keys = now; } });
    this.onChange();
    return this.keys.indexOf(k);
  }
  dropKey(at: number) {
    const was = this.keys.slice();
    if (!was[at]) return;
    const now = was.filter((_, i) => i !== at);
    this.keys = now;
    this.push({ label: "Key removed", undo: () => { this.keys = was; }, redo: () => { this.keys = now; } });
    this.onChange();
  }
  moveKey(at: number, t: number) {
    const was = this.keys.slice(), k = was[at];
    if (!k) return;
    const now = [...was.filter((_, i) => i !== at), { t: Math.max(0, Math.round(t * 1000) / 1000), pose: k.pose }].sort((a, b) => a.t - b.t);
    this.keys = now;
    this.push({ label: "Key moved", undo: () => { this.keys = was; }, redo: () => { this.keys = now; } });
    this.onChange();
  }
  /** The pose at time `t`, blended between the keys either side. */
  poseAt(t: number): Float32Array | null {
    const ks = this.keys;
    if (!ks.length) return null;
    if (t <= ks[0]!.t) return ks[0]!.pose;
    if (t >= ks[ks.length - 1]!.t) return ks[ks.length - 1]!.pose;
    let i = 1;
    while (ks[i]!.t < t) i++;
    const a = ks[i - 1]!, b = ks[i]!, f = (t - a.t) / Math.max(1e-6, b.t - a.t);
    const out = new Float32Array(a.pose.length);
    for (let o = 0; o < out.length; o += N) {
      for (const k of [0, 1, 2, 7, 8, 9]) out[o + k] = a.pose[o + k]! + (b.pose[o + k]! - a.pose[o + k]!) * f;
      q1.fromArray(a.pose, o + 3).slerp(q2.fromArray(b.pose, o + 3), f).toArray(out, o + 3);
    }
    return out;
  }
  /** Shows the clip at time `t` on the model (no undo step: it is a look, not a change). */
  show(t: number) { const p = this.poseAt(t); if (p) this.restore(p); }
  /** The keys as a clip: only the bones that move away from rest are written. */
  clip(name: string): RigClip {
    const ks = this.keys.length === 1 ? [this.keys[0]!, { t: 1 / 24, pose: this.keys[0]!.pose }] : this.keys;
    const t0 = ks[0]?.t ?? 0;
    const times = Float32Array.from(ks, (k) => k.t - t0);
    const tracks: ClipTrack[] = [];
    const moves = (o: number, n: number, eps: number) => ks.some((k) => { for (let c = 0; c < n; c++) if (Math.abs(k.pose[o + c]! - this.rest[o + c]!) > eps) return true; return false; });
    this.bones.forEach((_, i) => {
      const o = i * N;
      /* q and -q are the same turn: compare by the dot with rest. */
      const turns = ks.some((k) => Math.abs(Math.abs(q1.fromArray(k.pose, o + 3).dot(q2.fromArray(this.rest, o + 3))) - 1) > 1e-6);
      if (turns) {
        const v = new Float32Array(ks.length * 4);
        ks.forEach((k, n) => {
          q1.fromArray(k.pose, o + 3).normalize();
          /* The short way round from the key before. */
          if (n && q1.dot(q2.fromArray(v, (n - 1) * 4)) < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w);
          q1.toArray(v, n * 4);
        });
        tracks.push({ bone: i, path: "rotation", times, values: v });
      }
      if (moves(o, 3, 1e-6)) {
        const v = new Float32Array(ks.length * 3);
        ks.forEach((k, n) => v.set(k.pose.subarray(o, o + 3), n * 3));
        tracks.push({ bone: i, path: "translation", times, values: v });
      }
    });
    return { name, duration: times.length ? times[times.length - 1]! : 0, tracks };
  }
  /** The same clip for three (to play it in the viewer). */
  threeClip(name: string): THREE.AnimationClip {
    const c = this.clip(name);
    return new THREE.AnimationClip(c.name, c.duration, c.tracks.map((t) => {
      const id = this.bones[t.bone]!.uuid;
      return t.path === "rotation" ? new THREE.QuaternionKeyframeTrack(`${id}.quaternion`, t.times, t.values) : new THREE.VectorKeyframeTrack(`${id}.position`, t.times, t.values);
    }));
  }

  /* ---- weights ---- */
  /** Where bone `i` sits in a mesh's own bone list (-1: this mesh does not use it). */
  slot(mesh: THREE.SkinnedMesh, i: number) { return mesh.skeleton.bones.indexOf(this.bones[i] as THREE.Bone); }
  /** How much each point of a mesh follows bone `i` (0 to 1). */
  weights(mesh: THREE.SkinnedMesh, i: number): Float32Array {
    const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, s = this.slot(mesh, i);
    const out = new Float32Array(sw?.count ?? 0);
    if (!si || !sw || s < 0) return out;
    for (let v = 0; v < out.length; v++) for (let c = 0; c < 4; c++) if (si.getComponent(v, c) === s) out[v]! += sw.getComponent(v, c);
    return out;
  }
  /** Where each point of a mesh is right now, in the world (the pose counted in). */
  posed(mesh: THREE.SkinnedMesh): Float32Array {
    const n = mesh.geometry.attributes.position?.count ?? 0, out = new Float32Array(n * 3);
    mesh.updateWorldMatrix(true, false);
    mesh.skeleton.bones.forEach((b) => b.updateWorldMatrix(false, false));
    for (let v = 0; v < n; v++) mesh.getVertexPosition(v, v1).applyMatrix4(mesh.matrixWorld).toArray(out, v * 3);
    return out;
  }
  /**
   * One dab of the brush: points within `radius` of `centre` follow bone `i` more (or less), strongest in the middle.
   * A point keeps its four strongest bones and they always add up to 1. Returns how many points changed.
   */
  paint(mesh: THREE.SkinnedMesh, i: number, centre: THREE.Vector3, radius: number, strength: number, posed = this.posed(mesh)): number {
    const si = mesh.geometry.attributes.skinIndex as THREE.BufferAttribute | undefined, sw = mesh.geometry.attributes.skinWeight as THREE.BufferAttribute | undefined, s = this.slot(mesh, i);
    if (!si || !sw || s < 0) return 0;
    let changed = 0;
    const idx = [0, 0, 0, 0], w = [0, 0, 0, 0];
    for (let v = 0; v < sw.count; v++) {
      const d = Math.hypot(posed[v * 3]! - centre.x, posed[v * 3 + 1]! - centre.y, posed[v * 3 + 2]! - centre.z);
      if (d > radius) continue;
      const push = strength * (1 - (d / radius) ** 2);
      for (let c = 0; c < 4; c++) { idx[c] = si.getComponent(v, c); w[c] = sw.getComponent(v, c); }
      let c = idx.findIndex((x, k) => x === s && w[k]! > 0);
      if (c < 0) {
        if (push <= 0) continue;
        c = w.indexOf(Math.min(...w));
        idx[c] = s; w[c] = 0;
      }
      const target = Math.min(1, Math.max(0, w[c]! + push));
      const others = w.reduce((a, x, k) => (k === c ? a : a + x), 0);
      /* The rest share what is left, in the proportions they had. */
      for (let k = 0; k < 4; k++) if (k !== c) w[k] = others > 1e-9 ? (w[k]! / others) * (1 - target) : 0;
      w[c] = others > 1e-9 ? target : 1;
      for (let k = 0; k < 4; k++) { si.setComponent(v, k, idx[k]!); sw.setComponent(v, k, w[k]!); }
      changed++;
    }
    if (changed) { si.needsUpdate = true; sw.needsUpdate = true; }
    return changed;
  }
  /** A brush stroke as one undo step: call before the first dab, and `endStroke` after the last. */
  beginStroke(mesh: THREE.SkinnedMesh) {
    const si = mesh.geometry.attributes.skinIndex as THREE.BufferAttribute, sw = mesh.geometry.attributes.skinWeight as THREE.BufferAttribute;
    return { mesh, si: (si.array as Uint16Array).slice(), sw: (sw.array as Float32Array).slice() };
  }
  endStroke(start: ReturnType<Rig["beginStroke"]>, label = "Brush stroke") {
    const si = start.mesh.geometry.attributes.skinIndex as THREE.BufferAttribute, sw = start.mesh.geometry.attributes.skinWeight as THREE.BufferAttribute;
    const afterI = (si.array as Uint16Array).slice(), afterW = (sw.array as Float32Array).slice();
    const put = (a: ArrayLike<number>, b: ArrayLike<number>) => { (si.array as Uint16Array).set(a); (sw.array as Float32Array).set(b); si.needsUpdate = true; sw.needsUpdate = true; this.painted.add(start.mesh); };
    this.painted.add(start.mesh);
    this.push({ label, undo: () => put(start.si, start.sw), redo: () => put(afterI, afterW) });
    this.onChange();
  }
  /** Meshes whose weights the brush has changed (a saved take writes them). */
  painted = new Set<THREE.SkinnedMesh>();

  /* ---- finding a bone under the pointer ---- */
  /** The bone nearest a point on screen (pixels from the view's top left), or -1 when none is within `reach` pixels. */
  pick(camera: THREE.Camera, x: number, y: number, width: number, height: number, reach = 16): number {
    let best = -1, bestD = reach;
    const at = (o: THREE.Object3D, out: THREE.Vector3) => { out.setFromMatrixPosition(o.matrixWorld).project(camera); const z = out.z; out.set((out.x + 1) / 2 * width, (1 - out.y) / 2 * height, z); return z > -1 && z < 1; };
    const on = (p: THREE.Vector3, out: THREE.Vector3) => { out.copy(p).project(camera); const z = out.z; out.set((out.x + 1) / 2 * width, (1 - out.y) / 2 * height, z); return z > -1 && z < 1; };
    const p3 = new THREE.Vector3();
    this.bones.forEach((b, i) => {
      if (!this.shown(i) || !on(this.jointAt(i, p3), v1)) return;
      let d = Math.hypot(v1.x - x, v1.y - y);
      /* Along the bone too (to its far end, or to each child), a little further off so a joint wins over a bone through it. */
      const ends: (THREE.Object3D | null)[] = this.tail[i] ? [null] : b.children;
      for (const c of ends) {
        if (c ? !this.has.has(c) || !at(c, v2) : !on(this.tipAt(i, p3), v2)) continue;
        const dx = v2.x - v1.x, dy = v2.y - v1.y, len = dx * dx + dy * dy;
        const f = len ? Math.min(0.8, Math.max(0, ((x - v1.x) * dx + (y - v1.y) * dy) / len)) : 0;
        d = Math.min(d, Math.hypot(v1.x + dx * f - x, v1.y + dy * f - y) + 3);
      }
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }
}

function put2(m: Map<number, Limit>, j: number, l: Limit | null) { if (l) m.set(j, { min: [...l.min], max: [...l.max] }); else m.delete(j); }
