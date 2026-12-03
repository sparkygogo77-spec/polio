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
  return w ? (w[1]!.toLowerCase() === "left" ? "L" : "R") : null;
}

/** The name of the same bone on the other side ("upper_arm.L" gives "upper_arm.R"), or null for a middle bone. */
export function mirrorName(name: string): string | null {
  const e = SIDE_END.exec(name);
  if (e) return `${e[1]}${e[2]}${swap(e[3]!)}${e[4]}`;
  const s = SIDE_START.exec(name);
  if (s) return `${swap(s[1]!)}${s[2]}${s[3]}`;
  const w = SIDE_WORD.exec(name);
  return w ? name.replace(SIDE_WORD, swapWord(w[1]!)) : null;
}

/** A bone's name in plain words: "DEF-upper_arm.L" reads "Left upper arm". */
export function plainName(name: string): string {
  let n = name.replace(/^(mixamorig\d*[:_]?|DEF[-_]|ORG[-_]|MCH[-_]|Bip\d*[ _]|Armature[_/|])/i, "");
  const side = sideOf(n);
  const e = SIDE_END.exec(n), s = SIDE_START.exec(n);
  if (e) n = `${e[1]}${e[4]}`;
  else if (s) n = s[3]!;
  else if (side) n = n.replace(SIDE_WORD, "");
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
      for (const o of holds) {
        const skin = (o as THREE.Mesh).isMesh && !o.children.some((c) => holds.has(c)) && o.parent !== root && o.position.lengthSq() < 1e-10 && Math.abs(o.quaternion.w) > 0.999999;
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
    if (pairs) this.mirrorAxis = err.indexOf(Math.min(...err));
  }

  get count() { return this.bones.length; }
  name(i: number) { return this.bones[i]?.name ?? ""; }
  plain(i: number) { return plainName(this.name(i)); }
  children(i: number) { const out: number[] = []; this.parent.forEach((p, k) => { if (p === i) out.push(k); }); return out; }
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
  /** Turns a bone by degrees round its own x, y, z (from where it is). */
  turn(i: number, x: number, y: number, z: number) {
    const b = this.bones[i];
    if (!b) return;
    b.quaternion.multiply(q1.setFromEuler(e1.set(x * RAD, y * RAD, z * RAD, "XYZ")));
    this.settle(i);
  }
  /** How far a bone is turned from rest, in degrees round its own x, y, z. */
  turned(i: number): [number, number, number] {
    const b = this.bones[i];
    if (!b) return [0, 0, 0];
    e1.setFromQuaternion(q1.copy(this.restQ(i, q2)).invert().multiply(b.quaternion), "XYZ");
    return [e1.x / RAD, e1.y / RAD, e1.z / RAD];
  }
  /** Sets how far a bone is turned from rest, in degrees. */
  setTurned(i: number, x: number, y: number, z: number) {
    const b = this.bones[i];
    if (!b) return;
    b.quaternion.copy(this.restQ(i, q2)).multiply(q1.setFromEuler(e1.set(x * RAD, y * RAD, z * RAD, "XYZ")));
    this.settle(i);
  }
  private clamp(i: number) {
    const l = this.limitsOn ? this.limits.get(i) : undefined, b = this.bones[i];
    if (!l || !b) return;
    const t = this.turned(i);
    let out = false;
    for (let a = 0; a < 3; a++) { const c = Math.min(l.max[a]!, Math.max(l.min[a]!, t[a]!)); if (c !== t[a]) { t[a] = c; out = true; } }
    if (out) b.quaternion.copy(this.restQ(i, q2)).multiply(q1.setFromEuler(e1.set(t[0] * RAD, t[1] * RAD, t[2] * RAD, "XYZ")));
  }
  private flipQ(q: THREE.Quaternion) { const a = this.mirrorAxis; if (a !== 0) q.x = -q.x; if (a !== 1) q.y = -q.y; if (a !== 2) q.z = -q.z; return q; }
  /** Poses the twin on the other side as this bone's mirror image. */
  copyToTwin(i: number) {
    const j = this.twin[i] ?? -1, b = this.bones[i], t = this.bones[j];
    if (j < 0 || !b || !t) return;
    const rp = this.parentRestQ[i]!, rm = this.parentRestQ[j]!;
    /* The turn away from rest, said in the model's own space, flipped, then said in the twin's parent's space. */
    q1.copy(b.quaternion).multiply(q2.copy(this.restQ(i, q2)).invert());
    q1.premultiply(rp).multiply(q3.copy(rp).invert());
    this.flipQ(q1);
    q1.premultiply(q3.copy(rm).invert()).multiply(rm);
    t.quaternion.copy(q1).multiply(this.restQ(j, q2)).normalize();
    v1.copy(b.position).sub(this.restP(i, v2)).applyQuaternion(rp);
    v1.setComponent(this.mirrorAxis, -v1.getComponent(this.mirrorAxis));
    t.position.copy(v1.applyQuaternion(q3.copy(rm).invert())).add(this.restP(j, v2));
    /* The same resize, measured from each one's own rest size. */
    for (let c = 0; c < 3; c++) t.scale.setComponent(c, (this.rest[j * N + 7 + c]! * b.scale.getComponent(c)) / (this.rest[i * N + 7 + c] || 1));
    this.clamp(j);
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
    b.scale.set(this.rest[o]! * fit(x), this.rest[o + 1]! * fit(y), this.rest[o + 2]! * fit(z));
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
    return this.bones.map((bone, i) => {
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
          return { name: bone.name, parent: this.parent[i]!, a: arr(a), b: arr(b), radius };
        }
      }
      a.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inv);
      const kid = this.children(i)[0];
      if (kid !== undefined) b.setFromMatrixPosition(this.bones[kid]!.matrixWorld).applyMatrix4(inv); else b.copy(a);
      const s = this.sized(i);
      radius = Math.max(1e-4, a.distanceTo(b) * 0.2 * ((s[0] + s[1] + s[2]) / 3 || 1));
      return { name: bone.name, parent: this.parent[i]!, a: arr(a), b: arr(b), radius };
    });
  }
  /** One bone back to its rest pose (its twin too while Mirror is on). */
  resetBone(i: number) {
    this.begin();
    for (const k of this.mirror && (this.twin[i] ?? -1) >= 0 ? [i, this.twin[i]!] : [i]) {
      const b = this.bones[k], o = k * N;
      if (!b) continue;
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
  /** Bones worth a reach handle: feet, hands, the head, tail tips; in a rig with no such names, the ends of limbs. */
  handles(): number[] {
    const named = this.bones.map((b, i) => (/foot|ankle|paw|hoof|hand|wrist|head|claw/i.test(b.name) && !/toe|finger|thumb|ik|pole|heel/i.test(b.name) && this.chain(i).length ? i : -1)).filter((i) => i >= 0);
    if (named.length) return named.slice(0, 24);
    return this.bones.map((_, i) => i).filter((i) => !this.children(i).length && this.chain(i).length >= 2).slice(0, 16);
  }
  /**
   * Bends the chain above bone `i` so that bone reaches `target` (a place in the world). Returns how far it still is.
   * Each joint turns a little toward the target in turn, nearest first, and stays inside its limits.
   */
  reach(i: number, target: THREE.Vector3, length = 0, rounds = 60): number {
    const tip = this.bones[i], chain = this.chain(i, length);
    if (!tip || !chain.length) return Infinity;
    const top = this.bones[chain[chain.length - 1]!]!;
    let left = Infinity;
    for (let r = 0; r < rounds; r++) {
      for (const k of chain) {
        const j = this.bones[k]!;
        top.updateWorldMatrix(true, true);
        v1.setFromMatrixPosition(j.matrixWorld);
        v2.setFromMatrixPosition(tip.matrixWorld).sub(v1);
        v3.copy(target).sub(v1);
        if (v2.lengthSq() < 1e-12 || v3.lengthSq() < 1e-12) continue;
        q1.setFromUnitVectors(v2.normalize(), v3.normalize());
        /* A world turn, said in the joint's parent's space. */
        j.parent ? j.parent.getWorldQuaternion(q2) : q2.identity();
        j.getWorldQuaternion(q3);
        j.quaternion.copy(q2.invert()).multiply(q1).multiply(q3).normalize();
        this.clamp(k);
      }
      top.updateWorldMatrix(true, true);
      left = v4.setFromMatrixPosition(tip.matrixWorld).distanceTo(target);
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
    this.bones.forEach((b, i) => {
      if (!at(b, v1)) return;
      let d = Math.hypot(v1.x - x, v1.y - y);
      /* Along the bone too (to each child), a little further off so a joint wins over a bone through it. */
      for (const c of b.children) {
        if (!this.has.has(c) || !at(c, v2)) continue;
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
