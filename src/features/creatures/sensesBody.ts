/**
 * 👁 SENSES: reads a model's senses off its own bones and meshes, so any model works (🧰 MODELFIX's giant crocodile
 * too, when it lands): its eyes (bones or meshes named eye…, else either side of its head), its ear (ear…, else its
 * head: a snake hears through its jaw), its striking part (jaw, claw, pincer, fang, tusk, beak…, else its head, else
 * the front of its body), and its body as boxes on the ground (a skinned model: round each bone, so a curled snake's
 * body is where its bones are; else each mesh's box).
 */
import * as THREE from "three";
import { eyeDirs, type V3 } from "./senses";
import type { Cap } from "./sensesContact";

const EYE = /(^|[^a-z])(eye|eyes|eyeball|oculus)([^a-z]|$)|eye_?[lr]([^a-z]|$)|(^|[^a-z])[lr]_?eye/i;
const NOT_EYE = /lid|brow|lash|socket|ring|stalk_?base/i;
const EAR = /(^|[^a-z])(ear|ears|tympan\w*)([^a-z]|$)|ear_?[lr]([^a-z]|$)|(^|[^a-z])[lr]_?ear([^a-z]|$)/i;
const HEAD = /(^|[^a-z])(head|skull)([^a-z]|$)|_head\d*$/i;
const GRIP = /jaw|mouth|fang|teeth|tooth|pincer|chela|cheliped|claw|mandible/i;
const STRIKE = /claw|pincer|chela|cheliped|jaw|mouth|fang|tusk|beak|teeth|tooth|mandible|horn|fist|snout/i;

/** 🥊 CONTACT: one capsule of the body: a bone to its child (or a ball on the bone), how thick the flesh round it is
 *  (bind units) and the bone's world scale when bound (so a model sized later scales its capsules too). */
type Seg = { a: THREE.Object3D; b: THREE.Object3D | null; rad: number; bindScale: number };
export type Rig = { eyes: THREE.Object3D[]; ears: THREE.Object3D[]; head: THREE.Object3D | null; strikers: THREE.Object3D[]; parts: THREE.Object3D[]; skinned: boolean;
  segs: Seg[]; headRest: THREE.Quaternion | null; headMesh: THREE.Object3D | null;
  /** 👁 SIGHT: each eye node's rest turn against its mesh (bind pose when it is a bone), and that mesh. */
  eyeRest: Map<THREE.Object3D, { q: THREE.Quaternion; mesh: THREE.Object3D }> };

/**
 * 🥊 CONTACT: the body's capsules from its skin, measured once in the bind pose: each vertex belongs to the bone that
 * moves it most; a bone's flesh is how far its vertices lie from the bone (to its child), the 70th in a hundred.
 */
function skinSegs(meshes: THREE.SkinnedMesh[], most = 40): Seg[] {
  const out: (Seg & { size: number })[] = [];
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), sc = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const m of meshes) {
    const bones = m.skeleton?.bones, inv = m.skeleton?.boneInverses, pos = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    if (!bones?.length || !inv || !pos || !si || !sw) continue;
    const at = bones.map((_, i) => { m4.copy(inv[i]!).invert(); m4.decompose(p, q, sc); return { p: p.clone(), s: (Math.abs(sc.x) + Math.abs(sc.y) + Math.abs(sc.z)) / 3 }; });
    const child = bones.map((b) => { const i = bones.findIndex((k) => k.parent === b); return i; });
    const dists: number[][] = bones.map(() => []);
    const stride = Math.max(1, Math.floor(pos.count / 20000)), v = new THREE.Vector3(), seg = new THREE.Line3(), near = new THREE.Vector3();
    for (let k = 0; k < pos.count; k += stride) {
      let bi = -1, bw = 0;
      for (let j = 0; j < 4; j++) { const w = sw.getComponent(k, j); if (w > bw) { bw = w; bi = si.getComponent(k, j); } }
      if (bi < 0 || !bones[bi]) continue;
      v.fromBufferAttribute(pos, k).applyMatrix4(m.bindMatrix);
      const c = child[bi]!;
      seg.set(at[bi]!.p, c >= 0 ? at[c]!.p : at[bi]!.p);
      seg.closestPointToPoint(v, true, near);
      dists[bi]!.push(v.distanceTo(near));
    }
    bones.forEach((b, i) => {
      const d = dists[i]!;
      if (d.length < 8) return;
      d.sort((x, y) => x - y);
      const rad = d[Math.floor(d.length * 0.7)]!, c = child[i]!, len = c >= 0 ? at[i]!.p.distanceTo(at[c]!.p) : 0;
      out.push({ a: b, b: c >= 0 ? bones[c]! : null, rad, bindScale: at[i]!.s || 1, size: rad * (len + 2 * rad) });
    });
  }
  return out.sort((x, y) => y.size - x.size).slice(0, most).map(({ size: _s, ...s }) => s);
}
const rigs = new WeakMap<THREE.Object3D, Rig>();
/* Scratch for `gazeOf`, `pitchOf` and `shapeOf`: filled and read within one call, never kept. */
const _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _qInv = new THREE.Quaternion();
const _v0 = new THREE.Vector3(), _sz = new THREE.Vector3(), _mid = new THREE.Vector3();

/** 👁 SIGHT: a node's rest turn against its mesh: from the bind pose when it is a bone of a skin, else as it stands now against the model. */
function restOf(o: THREE.Object3D, skins: THREE.SkinnedMesh[], root: THREE.Object3D): { q: THREE.Quaternion; mesh: THREE.Object3D } {
  const sm = skins.find((s) => s.skeleton?.bones.includes(o as THREE.Bone));
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), sc = new THREE.Vector3(), qo = new THREE.Quaternion(), qm = new THREE.Quaternion();
  if (sm) {
    m4.copy(sm.skeleton.boneInverses[sm.skeleton.bones.indexOf(o as THREE.Bone)]!).invert().decompose(p, qo, sc);
    sm.bindMatrix.decompose(p, qm, sc);
    return { q: qm.invert().multiply(qo), mesh: sm };
  }
  root.getWorldQuaternion(qm); o.getWorldQuaternion(qo);
  return { q: qm.invert().multiply(qo), mesh: root };
}

/**
 * 👁 SIGHT (J via CONTACT's notes: "cones from the eye nodes along each eye's gaze"): an eye's gaze now: its rest gaze
 * (`rest`, world, for a body facing as it does now) turned the way the eye node has turned since rest (a nod, a head
 * turn, the eye's own roll in its clip), measured in its mesh's frame.
 */
export function gazeOf(rest: V3, eye: THREE.Object3D, r: { q: THREE.Quaternion; mesh: THREE.Object3D }): V3 {
  const qm = r.mesh.getWorldQuaternion(_q0), turn = eye.getWorldQuaternion(_q1);
  turn.premultiply(_qInv.copy(qm).invert()).multiply(_qInv.copy(r.q).invert());
  const d = _v0.set(rest[0], rest[1], rest[2]).applyQuaternion(_qInv.copy(qm).invert()).applyQuaternion(turn).applyQuaternion(qm).normalize();
  return [d.x, d.y, d.z];
}

/** What senses it has, found once per model (`skip`: props and set pieces that are not its body). */
export function rigOf(root: THREE.Object3D, skip: (o: THREE.Object3D) => boolean = () => false): Rig {
  const had = rigs.get(root);
  if (had) return had;
  const eyes: THREE.Object3D[] = [], ears: THREE.Object3D[] = [], strikers: THREE.Object3D[] = [], meshes: THREE.Object3D[] = [], bones: THREE.Object3D[] = [], skins: THREE.SkinnedMesh[] = [];
  let head: THREE.Object3D | null = null;
  const walk = (o: THREE.Object3D) => {
    if (skip(o)) return;
    const n = o.name || "";
    if (EYE.test(n) && !NOT_EYE.test(n)) eyes.push(o);
    if (EAR.test(n) && !/year|bear|gear|spear|clear|near|rear|pearl/i.test(n)) ears.push(o);
    if (!head && HEAD.test(n) && !/headlight|header/i.test(n)) head = o;
    if (STRIKE.test(n)) strikers.push(o);
    if ((o as THREE.Bone).isBone) bones.push(o);
    else if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh);
    else if ((o as THREE.Mesh).isMesh) meshes.push(o);
    for (const c of o.children) walk(c);
  };
  walk(root);
  const skinned = bones.length >= 3;
  const step = (list: THREE.Object3D[], most: number) => list.length <= most ? list : list.filter((_, i) => i % Math.ceil(list.length / most) === 0);
  /* 🥊 CONTACT: the head's rest turn against the body (from the bind pose when it is a bone; else as it stands now),
     so its pitch now is how far the animation tipped it. */
  root.updateMatrixWorld(true);
  let headRest: THREE.Quaternion | null = null, headMesh: THREE.Object3D | null = null;
  const h = head as THREE.Object3D | null;
  if (h) {
    const sm = skins.find((s) => s.skeleton?.bones.includes(h as THREE.Bone));
    const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), sc = new THREE.Vector3(), qh = new THREE.Quaternion(), qm = new THREE.Quaternion();
    if (sm) {
      m4.copy(sm.skeleton.boneInverses[sm.skeleton.bones.indexOf(h as THREE.Bone)]!).invert().decompose(p, qh, sc);
      sm.bindMatrix.decompose(p, qm, sc);
      headRest = qm.invert().multiply(qh); headMesh = sm;
    } else { root.getWorldQuaternion(qm); h.getWorldQuaternion(qh); headRest = qm.invert().multiply(qh); headMesh = root; }
  }
  /* 👁 SIGHT: each eye's rest turn the same way, so its gaze now is the rest gaze turned as the eye node turned. */
  const eyeRest: Rig["eyeRest"] = new Map();
  for (const e of eyes) eyeRest.set(e, restOf(e, skins, root));
  const rig: Rig = { eyes, ears, head, strikers, parts: skinned ? step(bones, 72) : step(meshes, 60), skinned, segs: skinned ? skinSegs(skins) : [], headRest, headMesh, eyeRest };
  rigs.set(root, rig);
  return rig;
}

export type Shape = {
  /** Its eyes (world) and each one's cone axis; its ear; its feet (on the ground under its centre). */
  eyes: { at: V3; dir: V3 }[]; ear: V3; feet: V3;
  /** Its striking part: world, and as [side, forward] from its centre in its frame (fight.ts `tip`). */
  tipAt: V3; tip: [number, number];
  /** Its body as boxes on the ground, from its centre ([minX, minZ, maxX, maxZ]); and half its body's narrower side. */
  body: [number, number, number, number][]; core: number;
  /** Its head's height over its feet. */
  headY: number;
  /** 🥊 CONTACT: its striking part's height over its feet; its body as capsules (sensesContact.ts `Cap`); its head's pitch now (radians, up +). */
  tipY: number; caps: Cap[]; pitch: number;
  /** 🥊 CONTACT: its striking part grips (a jaw, fang, pincer, claw): it holds on to what it strikes. */
  grips: boolean;
};
const w0 = new THREE.Vector3(), w1 = new THREE.Vector3(), ws = new THREE.Vector3();

/** 🥊 CONTACT: how far its head is tipped up (+) or down from rest now (the animation's nod, a strike's dip). */
function pitchOf(rig: Rig, heading: number): number {
  const h = rig.head, m = rig.headMesh;
  if (!h || !m || !rig.headRest) return 0;
  /* Head against its mesh now, against rest: the turn the animation added (in the mesh's frame). */
  const qm = m.getWorldQuaternion(_q0), turn = h.getWorldQuaternion(_q1);
  turn.premultiply(_qInv.copy(qm).invert()).multiply(_qInv.copy(rig.headRest).invert());
  /* The body's forward, into the mesh's frame, turned, back to the world. */
  const fw = _v0.set(Math.sin(heading), 0, Math.cos(heading)).applyQuaternion(_qInv.copy(qm).invert()).applyQuaternion(turn).applyQuaternion(qm);
  return Math.max(-1.2, Math.min(1.2, Math.asin(Math.max(-1, Math.min(1, fw.y / (fw.length() || 1))))));
}

const v = new THREE.Vector3(), box = new THREE.Box3();
const arr = (p: THREE.Vector3): V3 => [p.x, p.y, p.z];

/**
 * Its shape now, for a creature at (x, y, z) facing world yaw `heading` with its head turned `headYaw`, radius `r`,
 * eyes turned out `axis` degrees each.
 */
export function shapeOf(rig: Rig, root: THREE.Object3D, at: { x: number; y: number; z: number }, heading: number, headYaw: number, axis: number, r: number): Shape {
  /* What it stands in may have moved since the last draw: every box below is measured from where that is now. */
  root.parent?.updateWorldMatrix(true, false);
  root.updateMatrixWorld(true);
  const s = Math.sin(heading), c = Math.cos(heading);
  const local = (p: V3): [number, number] => { const dx = p[0] - at.x, dz = p[2] - at.z; return [c * dx - s * dz, s * dx + c * dz]; };
  /* Its body: round each bone (a little padding: the flesh round it), or each mesh's box. */
  const pad = 0.05 + 0.08 * r;
  const body: [number, number, number, number][] = [];
  let top = at.y, fwdMax = -Infinity, front: V3 = [at.x + s * r, at.y + r * 0.5, at.z + c * r];
  let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  const grow = (x0: number, z0: number, x1: number, z1: number, y: number) => {
    body.push([x0 - at.x, z0 - at.z, x1 - at.x, z1 - at.z]);
    for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]] as [number, number][]) {
      const [sd, fw] = local([px, y, pz]);
      lo = [Math.min(lo[0]!, sd), Math.min(lo[1]!, fw)]; hi = [Math.max(hi[0]!, sd), Math.max(hi[1]!, fw)];
      if (fw > fwdMax) { fwdMax = fw; front = [px, y, pz]; }
    }
    top = Math.max(top, y);
  };
  /* 🥊 CONTACT: its body as capsules where the bones are now (skinned), else one round each mesh's longest side. */
  const caps: Cap[] = [];
  const cap = (a: THREE.Vector3, b: THREE.Vector3, rad: number) => caps.push([a.x - at.x, a.y - at.y, a.z - at.z, b.x - at.x, b.y - at.y, b.z - at.z, Math.max(0.03, rad)]);
  /* The boxes of the meshes it strikes with, kept from this pass for the striking part below. */
  const struck = new Map<THREE.Object3D, THREE.Box3>();
  for (const o of rig.parts) {
    if (rig.skinned) { o.getWorldPosition(v); grow(v.x - pad, v.z - pad, v.x + pad, v.z + pad, v.y); continue; }
    /* A mesh's box is measured once, for its outline on the ground, its capsule and its striking part. */
    box.setFromObject(o, false);
    if (rig.strikers.includes(o)) struck.set(o, box.clone());
    if (box.isEmpty()) continue;
    grow(box.min.x, box.min.z, box.max.x, box.max.z, (box.min.y + box.max.y) / 2);
    const sz = box.getSize(_sz), mid = box.getCenter(_mid), k = sz.x >= sz.y && sz.x >= sz.z ? "x" : sz.z >= sz.y ? "z" : "y";
    const rad = (sz.x + sz.y + sz.z - sz[k]) / 4, half = Math.max(0, sz[k] / 2 - rad);
    w0.copy(mid); w1.copy(mid); w0[k] -= half; w1[k] += half;
    cap(w0, w1, rad);
  }
  if (rig.skinned) for (const sg of rig.segs) {
    sg.a.getWorldPosition(w0); if (sg.b) sg.b.getWorldPosition(w1); else w1.copy(w0);
    sg.a.getWorldScale(ws);
    cap(w0, w1, sg.rad * ((Math.abs(ws.x) + Math.abs(ws.y) + Math.abs(ws.z)) / 3) / sg.bindScale);
  }
  if (!body.length) { body.push([-r, -r, r, r]); lo = [-r, -r]; hi = [r, r]; }
  const core = Math.max(0.15, Math.min(hi[0]! - lo[0]!, hi[1]! - lo[1]!) / 2);
  /* Its head: the head part, else the front of its body. */
  const headP: V3 = rig.head ? arr(rig.head.getWorldPosition(v)) : front;
  /* Its striking part: the one furthest forward (a claw's tip, a jaw's end), else its head, else its body's front. */
  let tipAt: V3 = headP, best = -Infinity;
  for (const o of rig.strikers) {
    const p = arr(o.getWorldPosition(v));
    o.traverse((k) => { if (k !== o && (k as THREE.Bone).isBone) { const q = arr(k.getWorldPosition(v)); if (local(q)[1] > local(p)[1]) { p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; } } });
    /* measured here only when the pass above did not (a skinned model's mesh, or one thinned out of a many-part body) */
    if ((o as THREE.Mesh).isMesh) { const b = struck.get(o) ?? box.setFromObject(o, false); if (!b.isEmpty()) for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) { const q: V3 = [x, (b.min.y + b.max.y) / 2, z]; if (local(q)[1] > local(p)[1]) { p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; } } }
    const fw = local(p)[1];
    if (fw > best) { best = fw; tipAt = p; }
  }
  if (!rig.strikers.length && !rig.head) tipAt = front;
  /* Its eyes: two eye parts (left and right), else either side of its head; each looks out by `axis`. */
  const pitch = pitchOf(rig, heading);
  const [dl, dr] = eyeDirs(heading + headYaw, axis, pitch);
  let eyeAt: V3[];
  const nodes = rig.eyes.map((o) => ({ o, p: arr(o.getWorldPosition(v)) })).sort((a, b) => local(b.p)[0] - local(a.p)[0]);
  const found = nodes.map((n) => n.p);
  if (found.length >= 2) {
    /* 👁 SIGHT: two eye nodes: each cone from its eye along that eye's own gaze (the head turn is in the node already). */
    const L = nodes[0]!, R = nodes[nodes.length - 1]!, [rl, rr] = eyeDirs(heading, axis, 0);
    const gl = rig.eyeRest.get(L.o), gr = rig.eyeRest.get(R.o);
    if (gl && gr && local(L.p)[0] > local(R.p)[0] + 1e-6) {
      const eyes = [{ at: L.p, dir: gazeOf(rl, L.o, gl) }, { at: R.p, dir: gazeOf(rr, R.o, gr) }];
      const ear: V3 = rig.ears.length ? arr(rig.ears[0]!.getWorldPosition(v)) : headP;
      return finish(eyes, ear);
    }
    eyeAt = [found[0]!, found[found.length - 1]!];
  } else {
    const w = Math.max(0.05, Math.min(core, 0.12 * r + 0.05)), h = heading + headYaw, hs = Math.sin(h), hc = Math.cos(h);
    const mid = found[0] ?? headP;
    eyeAt = [[mid[0] + hc * w, mid[1], mid[2] - hs * w], [mid[0] - hc * w, mid[1], mid[2] + hs * w]];
  }
  /* The eye on its left (positive side) looks out to the left. */
  const eyes = local(eyeAt[0]!)[0] >= local(eyeAt[1]!)[0] ? [{ at: eyeAt[0]!, dir: dl }, { at: eyeAt[1]!, dir: dr }] : [{ at: eyeAt[0]!, dir: dr }, { at: eyeAt[1]!, dir: dl }];
  const ear: V3 = rig.ears.length ? arr(rig.ears[0]!.getWorldPosition(v)) : headP;
  return finish(eyes, ear);
  function finish(eyes: { at: V3; dir: V3 }[], ear: V3): Shape {
  return { eyes, ear, feet: [at.x, at.y, at.z], tipAt, tip: local(tipAt), body, /* 🦖 C129FIGHT: a giant's outline is mostly wings, arms and tail: held apart by half of it, two of them stood 13 blocks short of touching and never landed a blow; their real shapes keep them apart */ core: r > 8 && caps.length ? core * 0.5 : core, headY: Math.max(0, headP[1] - at.y) || top - at.y, tipY: tipAt[1] - at.y, caps, pitch, grips: rig.strikers.some((o) => GRIP.test(o.name)) };
  }
}
