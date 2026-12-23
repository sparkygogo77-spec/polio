/**
 * 🔫 GUNHAND (J, 13 Dec 2026: "let me select parts of the gun in my hand too vectorize my arm and hand and gun and attachments and
 * every face of it nearly withe the same scroll select features"): Select on what is in your hands. They are drawn in a pass of
 * their own, over the world, so the pointer meets them first: the face, the box, the part, the attachment, the gun, then
 * everything in your hands. What is lit is drawn in that same pass; its mark gets the spot of the world it covers on screen.
 */
import * as THREE from "three";
import type { ModelStage } from "../viewer";
import { slotOf } from "../anvil/forgeRules";
import { faceOf, facing, pieceTris, piecesOf, sideWord, type Tris } from "./pieces";
import type { Rung } from "./SelectTool";

export type HandRoot = { root: THREE.Object3D; name: string; kind: "gun" | "arm" | "item" };
export type HandPassNow = { scene: THREE.Object3D; cam: THREE.PerspectiveCamera; roots: HandRoot[] };
type Part = { mesh: THREE.Mesh; tris?: number[] };
export type HeldRung = Rung & { held: Part[]; /** the part's own group, whose settings open with it */ group: string; line: [number, number][] };

const PLAIN: Record<string, string> = { magrel: "magazine release", slidestop: "slide stop", gripsafety: "grip safety", mag: "magazine", root: "frame", casing: "case" };
const word = (n: string) => { const s = n.replace(/_mesh\d*$/i, "").replace(/^[ag]_/i, "").toLowerCase(); return PLAIN[s] ?? s.replace(/[_-]+/g, " ").trim(); };

/** A mesh's corners now, in its own pass's space (a skin's bones and all). Kept a moment: a held view does not move. */
const cut = new WeakMap<THREE.BufferGeometry, { piece: Int32Array; rest: Tris }>();
function trisOf(m: THREE.Mesh): Tris {
  const g = m.geometry, ix = g.index, n = ix ? ix.count : g.attributes.position!.count, at = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { m.getVertexPosition(ix ? ix.getX(i) : i, v).applyMatrix4(m.matrixWorld); at[i * 3] = v.x; at[i * 3 + 1] = v.y; at[i * 3 + 2] = v.z; }
  return { at, count: n / 3 };
}
/** Pieces from the file's own corners, so a pose does not change them. */
function piecesIn(m: THREE.Mesh): { piece: Int32Array; rest: Tris } {
  let p = cut.get(m.geometry);
  if (!p) { const g = m.geometry, ix = g.index, pos = g.attributes.position!, n = ix ? ix.count : pos.count, at = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = ix ? ix.getX(i) : i; at[i * 3] = pos.getX(k); at[i * 3 + 1] = pos.getY(k); at[i * 3 + 2] = pos.getZ(k); } const rest = { at, count: n / 3 }; cut.set(g, (p = { piece: piecesOf(rest), rest })); }
  return p;
}
const seen = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };
const meshesIn = (o: THREE.Object3D) => { const out: THREE.Mesh[] = []; o.traverse((x) => { if ((x as THREE.Mesh).isMesh && !x.name.startsWith("__") && !/flash|beam/i.test(x.name) && seen(x)) out.push(x as THREE.Mesh); }); return out; };

/** Where a point of the hand pass is in the world: the spot the same pixel shows, as far from your eye. */
export function toWorld(p: THREE.Vector3, hand: THREE.PerspectiveCamera, cam: THREE.PerspectiveCamera): THREE.Vector3 {
  if (hand === cam) return p;
  const k = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(hand.fov / 2));
  p.applyMatrix4(hand.matrixWorldInverse);
  return p.set(p.x * k, p.y * k, p.z).applyMatrix4(cam.matrixWorld);
}

function rung(st: ModelStage, pass: HandPassNow, what: string, kind: string, parts: Part[], group: string): HeldRung {
  const box = new THREE.Box3(), own = new THREE.Box3(), v = new THREE.Vector3(), r = st.renderer.domElement.getBoundingClientRect();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of parts) {
    const t = trisOf(p.mesh), each = (c: number) => {
      v.set(t.at[c * 3]!, t.at[c * 3 + 1]!, t.at[c * 3 + 2]!); own.expandByPoint(v);
      const s = v.clone().project(pass.cam); x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y);
      box.expandByPoint(toWorld(v, pass.cam, st.camera));
    };
    if (p.tris) for (const i of p.tris) for (let c = 0; c < 3; c++) each(i * 3 + c); else for (let c = 0; c < t.count * 3; c++) each(c);
  }
  const cl = (a: number) => Math.max(-1, Math.min(1, a)), X = (a: number) => r.left + ((cl(a) + 1) / 2) * r.width, Y = (a: number) => r.top + ((1 - cl(a)) / 2) * r.height, s = own.getSize(v);
  return { what, kind, size: `${(Math.max(s.x, s.y, s.z) * 100).toFixed(0)} cm in the hand`, box, parts: [...new Set(parts.map((p) => p.mesh.name))].slice(0, 6), held: parts, group, line: [[X(x0), Y(y1)], [X(x1), Y(y1)], [X(x1), Y(y0)], [X(x0), Y(y0)], [X(x0), Y(y1)]] };
}

/** Everything in your hands under a spot of the screen, smallest first. Null: the pointer is on the world. */
export function heldRungs(st: ModelStage, x: number, y: number): { rungs: HeldRung[]; key: string } | null {
  const f = st.flyer, kit = f?.on && f.play ? st.playKit() : null, pass = kit?.passNow(st.camera) ?? null;
  if (!pass) return null;
  const r = st.renderer.domElement.getBoundingClientRect(), rc = new THREE.Raycaster();
  pass.scene.updateMatrixWorld(true); pass.cam.updateMatrixWorld();
  rc.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), pass.cam);
  const all = pass.roots.filter((q) => seen(q.root)).map((q) => ({ ...q, meshes: meshesIn(q.root) }));
  let best: { h: THREE.Intersection; q: (typeof all)[number] } | null = null;
  for (const q of all) for (const m of q.meshes) {
    /* a skin's round box is of its resting pose: measured again as it stands */
    const sk = m as THREE.SkinnedMesh; if (sk.isSkinnedMesh) { sk.computeBoundingSphere(); sk.computeBoundingBox(); }
    for (const h of rc.intersectObject(m, false)) if (h.faceIndex != null && (!best || h.distance < best.h.distance)) best = { h, q };
  }
  if (!best) return null;
  const { h, q } = best, mesh = h.object as THREE.Mesh, i = h.faceIndex!, { piece, rest } = piecesIn(mesh), tris = trisOf(mesh), face = faceOf(rest, piece, i), box = pieceTris(piece, i);
  /* named by how it lies on the gun at rest, whatever it does now */
  const n = facing(rest, i);
  const whole = (ms: THREE.Mesh[]): Part[] => ms.map((m) => ({ mesh: m })), out: HeldRung[] = [], add = (w: string, kind: string, parts: Part[], group: string) => out.push(rung(st, pass, w, kind, parts, group));
  if (q.kind === "arm") {
    add(`a face of your ${q.name}`, "face", [{ mesh, tris: face }], "arm");
    /* the arm's file runs from the shoulder to the fist: the third nearest the fist is the hand */
    const low = box.filter((t) => [0, 1, 2].every((c) => q.root.worldToLocal(new THREE.Vector3(tris.at[t * 9 + c * 3]!, tris.at[t * 9 + c * 3 + 1]!, tris.at[t * 9 + c * 3 + 2]!)).y < -0.3));
    if (low.length && low.length < box.length && low.includes(i)) add(`your ${q.name.replace("arm", "hand")}`, "hand", [{ mesh, tris: low }], "arm");
    add(`your ${q.name}`, "arm", whole(q.meshes), "arm");
  } else {
    let slot: ReturnType<typeof slotOf> = null, at: THREE.Object3D | null = null;
    for (let o: THREE.Object3D | null = mesh; o && o !== q.root; o = o.parent) { const s = slotOf(o.name); if (s) { slot = s; at = o; } }
    const part = word(mesh.name) || "body", group = slot ? slot.slot : "gun", of = q.kind === "gun" ? "the gun in your hand" : `the ${q.name} in your hand`;
    add(`the ${sideWord(n)} face of a piece of the ${part} of ${of}`, "face", [{ mesh, tris: face }], group);
    if (box.length > face.length && box.length < tris.count) add(`a piece of the ${part} of ${of}`, "piece", [{ mesh, tris: box }], group);
    if (q.meshes.length > 1) add(`the ${part} of ${of}`, "part", [{ mesh }], group);
    if (slot && at) { const ms = meshesIn(at); if (ms.length > 1) add(`the ${slot.kind.toLowerCase()} on ${of}`, "attachment", whole(ms), group); }
    add(of, q.kind, whole(q.meshes), "gun");
  }
  add("everything in your hands", "hands", whole(all.flatMap((a) => a.meshes)), "gun");
  return { rungs: out, key: `h:${mesh.uuid}:${face[0]}` };
}

/** Rating shells and persistent selection skins already light their parent mesh. */
export const alreadyLit = (mesh: THREE.Object3D) => mesh.children.some(c =>
  c.visible && ["__held_fill", "__sandselect", "__sandpick"].includes(c.name));

/** The light on what is chosen, drawn in the hands' own pass. */
export class HeldGlow {
  private m: THREE.Mesh | null = null;
  private sources: Part[] = [];
  stale(st: ModelStage) {
    if (!st.flyer?.on || !st.flyer.play) return true;
    const pass = st.playKit()?.passNow(st.camera);
    return !pass || (this.m && this.m.parent !== pass.scene) ||
      this.sources.some(({ mesh }) => !seen(mesh) || alreadyLit(mesh) || !pass.roots.some(({ root }) => {
        for (let o: THREE.Object3D | null = mesh; o; o = o.parent) if (o === root) return true;
        return false;
      }));
  }
  show(st: ModelStage, r: HeldRung | null) {
    if (this.m) { this.m.geometry.dispose(); (this.m.material as THREE.Material).dispose(); this.m.removeFromParent(); this.m = null; }
    this.sources = [];
    const pass = r ? st.playKit()?.passNow(st.camera) : null;
    if (!r || !pass) return;
    const at: number[] = [];
    this.sources = r.held.filter(({ mesh }) => seen(mesh) && !alreadyLit(mesh));
    if (!this.sources.length) return;
    for (const p of this.sources) { const t = trisOf(p.mesh); if (p.tris) for (const i of p.tris) for (let k = 0; k < 9; k++) at.push(t.at[i * 9 + k]!); else for (const v of t.at) at.push(v); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    const whole = ["gun", "hands", "item", "arm"].includes(r.kind);
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x4da6ff, transparent: true, opacity: whole ? 0.035 : 0.15, side: THREE.FrontSide, depthTest: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: false, toneMapped: false }));
    this.m.name = "__held_glow"; this.m.renderOrder = 5000; this.m.frustumCulled = false; this.m.raycast = () => {};
    pass.scene.add(this.m);
  }
}
