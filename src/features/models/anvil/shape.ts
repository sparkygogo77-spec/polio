/**
 * 🎡 PARTWHEEL: his steps (`blocks.ts`) and looks on a loaded gun, on the anvil and in his hand. A look is kept per part
 * (`m:barrel_mesh`) or per block (`b:barrel_mesh#3`), over the whole gun's or the attachment's, so Shine on the barrel is the
 * barrel's alone. The maker's shape and material are kept beside each mesh and everything is worked out from them again.
 */
import * as THREE from "three";
import { splitBlocks, shaped, type MeshIn, type On, type Rig, type V3 } from "./blocks";
import { groupOf, slotOf, type Values } from "./forgeRules";
import { partSteps, partValues } from "./tune";

interface Own { mesh: THREE.Mesh; g: MeshIn; geometry: THREE.BufferGeometry; material: THREE.Material; toGun: THREE.Matrix4; toMesh: THREE.Matrix4; group: string; block: Int32Array; sig: string }
const caught = new WeakMap<THREE.Object3D, Own[]>();
/** The gun's meshes as their maker left them, in the gun's own space: read once, at rest. */
export function meshesOf(root: THREE.Object3D): Own[] {
  const had = caught.get(root);
  if (had) return had;
  root.updateWorldMatrix(true, true);
  const back = root.matrixWorld.clone().invert(), out: Own[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || /^__|flash|casing|beam|glow|swirl/i.test(mesh.name) || Array.isArray(mesh.material) || !mesh.geometry.index) return;
    const toGun = back.clone().multiply(mesh.matrixWorld);
    if (Math.abs(toGun.determinant()) < 1e-30) return; // put away by its rest clip; packed files shrink whole numbers to 1e-17
    const at = mesh.geometry.getAttribute("position"), uv = mesh.geometry.getAttribute("uv"), pos = new Float32Array(at.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) v.fromBufferAttribute(at, i).applyMatrix4(toGun).toArray(pos, i * 3);
    const uvs = uv ? new Float32Array(at.count * 2) : null;
    if (uvs) for (let i = 0; i < at.count; i++) { uvs[i * 2] = uv!.getX(i); uvs[i * 2 + 1] = uv!.getY(i); }
    const g = { name: mesh.name, pos, uv: uvs, index: new Uint32Array(mesh.geometry.index.array) };
    let group = "gun";
    for (let p: THREE.Object3D | null = mesh; p && p !== root; p = p.parent) { const s = slotOf(p.name); if (s) group = groupOf(s.slot); }
    out.push({ mesh, g, geometry: mesh.geometry, material: mesh.material, toGun, toMesh: toGun.clone().invert(), group, block: splitBlocks(g).block, sig: "" });
  });
  caught.set(root, out);
  return out;
}

/* ------------------------------------------------------------------------------------------------------- the looks */

/** Textures he can put on a part: drawn here, in pixels, light so a colour shows through. */
export const TEXTURES: { name: string; colour: number; px: (x: number, y: number) => number }[] = [
  { name: "Plain", colour: 0x8b9099, px: (x, y) => 238 + ((x * 7 + y * 13) % 5) * 3 },
  { name: "Brushed", colour: 0xa9b0ba, px: (x, y) => 205 + ((y * 37 + (x >> 3) * 11) % 13) * 4 },
  { name: "Wood", colour: 0x8a5a35, px: (x, y) => 170 + ((Math.round(y + Math.sin(x / 3) * 1.3) * 29) % 11) * 8 },
  { name: "Ribs", colour: 0x3a3d44, px: (x) => [255, 235, 150, 120][x % 4]! },
  { name: "Stipple", colour: 0x33363c, px: (x, y) => ((x + (y >> 1) * 2) % 4 < 2 && y % 2 ? 255 : 165) },
  { name: "Blocks", colour: 0x555a63, px: (x, y) => (x % 8 === 0 || (y + (x >> 3) * 4) % 8 === 0 ? 130 : 240) },
];
const maps = new Map<number, THREE.DataTexture>();
function mapOf(i: number) {
  let t = maps.get(i);
  if (t) return t;
  const px = new Uint8Array(16 * 16 * 4);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px.set([0, 0, 0, 1].map((a) => (a ? 255 : TEXTURES[i]!.px(x, y))), (y * 16 + x) * 4);
  t = new THREE.DataTexture(px, 16, 16); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.channel = 1; t.needsUpdate = true;
  maps.set(i, t);
  return t;
}
function dye(own: THREE.Material, v: Values): THREE.Material {
  const m = own.clone() as THREE.MeshStandardMaterial, o = own as THREE.MeshStandardMaterial;
  if (!m.isMeshStandardMaterial) return m;
  const shine = v.shine ?? 1, mixed = v.tint !== undefined && v.much !== undefined, tex = v.tex ?? (v.tint === undefined || mixed ? -1 : 0);
  if (tex >= 0) { m.map = mapOf(Math.min(TEXTURES.length - 1, tex)); m.normalMap = m.roughnessMap = m.metalnessMap = m.aoMap = null; m.roughness = 0.55; m.metalness = 0.35; m.color.setHex((mixed ? undefined : v.tint) ?? TEXTURES[Math.min(TEXTURES.length - 1, tex)]!.colour); }
  /* 🔫 GUNHAND: the hand's panel says how much of the colour: the part's own picture shows through */
  if (mixed) m.color.lerp(new THREE.Color(v.tint), Math.max(0, Math.min(1, v.much!)));
  m.roughness = Math.max(0.02, Math.min(1, (tex >= 0 ? 0.55 : o.roughness) / Math.max(0.2, shine)));
  m.metalness = Math.max(0, Math.min(1, (tex >= 0 ? 0.35 : o.metalness) * (v.metal ?? 1)));
  m.color.multiplyScalar(v.shade ?? 1);
  return m;
}

/** Everything he set on this gun, on `root`. */
export function wearShape(root: THREE.Object3D, url: string) {
  const own = meshesOf(root), steps = partSteps(url), shapes = steps.length ? shaped(own.map((o) => o.g), steps) : null;
  let far = 1e-6;
  for (const o of own) for (const x of o.g.pos) far = Math.max(far, Math.abs(x));
  for (const o of own) {
    const base = { ...partValues(url, o.group), ...partValues(url, `m:${o.g.name}`) }, count = splitBlocks(o.g).count;
    const looks: { v: Values; b: Set<number> }[] = [];
    for (let b = 0; b < count; b++) { const v = partValues(url, `b:${o.g.name}#${b}`); if (Object.keys(v).length) looks.push({ v: { ...base, ...v }, b: new Set([b]) }); }
    const rigged = steps.some((x) => x.t === "rig" && x.on.some((y) => y.m === o.g.name)), s = shapes?.get(o.g.name) ?? null, sig = JSON.stringify([base, looks.map((l) => [...l.b, l.v]), s ? steps : 0, rigged]);
    if (sig === o.sig) continue;
    o.sig = sig; still.delete(o.mesh.geometry);
    if (o.mesh.geometry !== o.geometry) o.mesh.geometry.dispose();
    for (const m of [o.mesh.material].flat()) if (m !== o.material) m.dispose();
    o.block = s?.block ?? splitBlocks(o.g).block;
    const painted = [base, ...looks.map((l) => l.v)].some((v) => v.tex !== undefined || v.tint !== undefined);
    if (!s && !looks.length && !painted && !rigged) o.mesh.geometry = o.geometry;
    else {
      const g = new THREE.BufferGeometry(), pos = (s?.pos ?? o.g.pos).slice(), index = s?.index ?? o.g.index, v = new THREE.Vector3();
      const uv1 = new Float32Array((pos.length / 3) * 2), k = 5 / far;
      for (let t = 0; t < index.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((i) => new THREE.Vector3().fromArray(pos, index[t + i]! * 3)), n = b!.clone().sub(a!).cross(c!.clone().sub(a!)), q = n.toArray().map(Math.abs), ax = q.indexOf(Math.max(...q));
        [a!, b!, c!].forEach((p, i) => uv1.set([(ax === 0 ? p.z : p.x) * k, (ax === 1 ? p.z : p.y) * k], index[t + i]! * 2));
      }
      for (let i = 0; i < pos.length; i += 3) v.fromArray(pos, i).applyMatrix4(o.toMesh).toArray(pos, i);
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const uv = s?.uv ?? o.g.uv;
      if (uv) g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      g.setAttribute("uv1", new THREE.BufferAttribute(uv1, 2));
      /* one run of triangles for each look */
      const runs: number[][] = [[], ...looks.map(() => [])];
      for (let t = 0; t < index.length; t += 3) runs[looks.findIndex((l) => l.b.has(o.block[index[t]!]!)) + 1]!.push(index[t]!, index[t + 1]!, index[t + 2]!);
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(runs.flat()), 1));
      let at = 0;
      if (looks.length) runs.forEach((r, i) => { if (r.length) g.addGroup(at, r.length, i); at += r.length; });
      if (s) g.computeVertexNormals(); else g.setAttribute("normal", o.geometry.getAttribute("normal"));
      o.mesh.geometry = g;
    }
    o.mesh.material = looks.length ? [dye(o.material, base), ...looks.map((l) => dye(o.material, l.v))] : Object.keys(base).some((x) => ["shine", "metal", "shade", "tint", "tex"].includes(x)) ? dye(o.material, base) : o.material;
  }
}

/** 🎡 PARTWHEEL: his rigs on the move: `k` from 0 (at rest) to 1 (all the way). At rest the corners go back exactly. */
const still = new WeakMap<THREE.BufferGeometry, Float32Array>();
export function moveShape(root: THREE.Object3D, url: string, k: number) {
  const rigs = partSteps(url).filter((s): s is Rig => s.t === "rig"), own = meshesOf(root), len = boundsOfAll(own);
  for (const o of own) {
    const mine = rigs.filter((r) => r.on.some((x) => x.m === o.g.name)), at = o.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    if (!mine.length || o.mesh.geometry === o.geometry) continue;
    let rest = still.get(o.mesh.geometry);
    if (!rest) still.set(o.mesh.geometry, (rest = Float32Array.from(at.array)));
    (at.array as Float32Array).set(rest);
    const v = new THREE.Vector3();
    for (const r of mine) {
      const ax = new THREE.Vector3().setComponent(r.ax, 1), m = new THREE.Matrix4();
      if (r.how === "turn") m.makeTranslation(...r.at).multiply(new THREE.Matrix4().makeRotationAxis(ax, THREE.MathUtils.degToRad(r.far) * k)).multiply(new THREE.Matrix4().makeTranslation(-r.at[0], -r.at[1], -r.at[2])); else { ax.multiplyScalar(r.far * len * k); m.makeTranslation(ax.x, ax.y, ax.z); }
      m.premultiply(o.toMesh).multiply(o.toGun);
      const b = r.on.find((x) => x.m === o.g.name)!.b;
      for (let i = 0; i < at.count; i++) if (!b || b.includes(o.block[i]!)) v.fromBufferAttribute(at, i).applyMatrix4(m).toArray(at.array, i * 3);
    }
    at.needsUpdate = true; o.mesh.geometry.boundingSphere = null; o.mesh.geometry.boundingBox = null;
  }
}
const boundsOfAll = (own: Own[]) => { let lo = Infinity, hi = -Infinity; for (const o of own) for (let i = 0; i < o.g.pos.length; i += 3) { lo = Math.min(lo, o.g.pos[i]!); hi = Math.max(hi, o.g.pos[i]!); } return Math.max(1e-6, hi - lo); };

/* ------------------------------------------------------------------------------------------- what is under the pointer */

export interface Touch { name: string; group: string; block: number; /** the face, and the edge when the pointer is by one */ face: V3; edge: V3 | null; /** where, in the world */ at: THREE.Vector3 }
const AX: V3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export function touchAt(root: THREE.Object3D, ray: THREE.Ray): Touch | null {
  const own = meshesOf(root), h = new THREE.Raycaster(ray.origin, ray.direction).intersectObjects(own.map((o) => o.mesh).filter((m) => { for (let p: THREE.Object3D | null = m; p; p = p.parent) if (!p.visible) return false; return true; }), false)[0];
  if (!h?.face) return null;
  const o = own.find((x) => x.mesh === h.object)!, block = o.block[h.face.a]!;
  const face = h.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(o.toGun)), p = o.mesh.worldToLocal(h.point.clone()).applyMatrix4(o.toGun);
  const box = boundsOf(root, [{ m: o.g.name, b: [block] }]);
  let edge: V3 | null = null, best = 0.24;
  for (const n of AX) { const v = new THREE.Vector3(...n); if (Math.abs(v.dot(face)) > 0.5) continue; const a = n.findIndex(Boolean) as 0 | 1 | 2, far = box.max.getComponent(a) - box.min.getComponent(a); const off = (n[a]! > 0 ? box.max.getComponent(a) - p.getComponent(a) : p.getComponent(a) - box.min.getComponent(a)) / Math.max(1e-9, far); if (off < best) { best = off; edge = n; } }
  return { name: o.g.name, group: o.group, block, face: face.toArray(), edge, at: h.point.clone() };
}
/** Every corner of what is picked, as it stands now. */
function corners(root: THREE.Object3D, on: On, put: (o: Own, v: THREE.Vector3) => void) {
  const v = new THREE.Vector3();
  for (const o of meshesOf(root)) { const x = on.length ? on.find((y) => y.m === o.g.name) : { m: "" } as On[number]; if (!x) continue; const p = o.mesh.geometry.getAttribute("position"); for (let i = 0; i < p.count; i++) if (!x.b || x.b.includes(o.block[i]!)) put(o, v.fromBufferAttribute(p, i)); }
}
export function boundsOf(root: THREE.Object3D, on: On) { const b = new THREE.Box3(); corners(root, on, (o, v) => b.expandByPoint(v.applyMatrix4(o.toGun))); return b; }
/** The picked part's box on the screen. */
export function onScreen(root: THREE.Object3D, on: On, cam: THREE.Camera, r: DOMRect) {
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  corners(root, on, (o, v) => { v.applyMatrix4(o.mesh.matrixWorld).project(cam); const x = r.left + ((v.x + 1) / 2) * r.width, y = r.top + ((1 - v.y) / 2) * r.height; lo[0] = Math.min(lo[0]!, x); lo[1] = Math.min(lo[1]!, y); hi[0] = Math.max(hi[0]!, x); hi[1] = Math.max(hi[1]!, y); });
  return { x: lo[0]!, y: lo[1]!, w: hi[0]! - lo[0]!, h: hi[1]! - lo[1]! };
}
/** Lights what is picked: its own triangles, over it. */
export class PickLight {
  private made: THREE.Mesh[] = [];
  show(root: THREE.Object3D | null, on: On | null) {
    for (const m of this.made) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    this.made = [];
    if (!root || !on) return;
    for (const o of meshesOf(root)) {
      const x = on.find((y) => y.m === o.g.name);
      if (!x) continue;
      const i = o.mesh.geometry.index!.array, keep: number[] = [];
      for (let t = 0; t < i.length; t += 3) if (!x.b || x.b.includes(o.block[i[t]!]!)) keep.push(i[t]!, i[t + 1]!, i[t + 2]!);
      const g = new THREE.BufferGeometry(); g.setAttribute("position", o.mesh.geometry.getAttribute("position"));
      const norm = o.mesh.geometry.getAttribute("normal"); if (norm) g.setAttribute("normal", norm);
      g.setIndex(keep);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.name = "__pick"; m.raycast = () => {}; o.mesh.add(m); this.made.push(m);
    }
  }
}
