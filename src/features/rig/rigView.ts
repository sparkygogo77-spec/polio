/**
 * 🦴 RIGBENCH: Rig mode drawn on the model viewer's own stage. The skeleton over the model, a press picks a bone, the
 * handle (three's TransformControls) turns or moves it, green squares are reach handles (IK), the brush paints
 * weights, and the keys play. The rig's logic is rigCore.ts; this file only draws it and listens to the pointer.
 */
import * as THREE from "three";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import type { ModelStage } from "@/features/models/viewer";
import { Rig } from "./rigCore";
import { addClip, nodesFor, readGlb, setScales, takeName } from "./glbTake";

export type RigTool = "pose" | "reach" | "weights";
export type RigMode = "rotate" | "translate" | "scale";
export type Saved = { ok: true; name: string; where: "helper" | "download"; clip: string | null; resized: number; skipped: number } | { ok: false; error: string };

const BONE = new THREE.Color("#9fd8ff"), PICKED = new THREE.Color("#ff9238"), TWIN = new THREE.Color("#5dffa8"), HOVER = new THREE.Color("#fff3a8"), CARRIED = new THREE.Color("#ffc48a");
const AXES = ["#ff5a6a", "#7dff7a", "#5aa8ff"];

function dot(square = false): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.strokeStyle = "rgba(0,0,0,.85)"; g.lineWidth = 4;
  g.beginPath();
  if (square) g.rect(5, 5, 22, 22); else g.arc(16, 16, 11, 0, Math.PI * 2);
  g.fill(); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const points = (size: number, square = false) => {
  const p = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size, sizeAttenuation: false, map: dot(square), alphaTest: 0.4, transparent: true, depthTest: false, vertexColors: true, toneMapped: false }));
  p.renderOrder = 1000; p.frustumCulled = false;
  p.raycast = () => {};
  return p;
};
/** 🦀 RIGSCROLL: a soft ring (the glow on the picked joint). */
function ring(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!, grad = g.createRadialGradient(32, 32, 8, 32, 32, 31);
  grad.addColorStop(0, "rgba(255,255,255,0)"); grad.addColorStop(0.55, "rgba(255,255,255,.95)"); grad.addColorStop(0.75, "rgba(255,255,255,.45)"); grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** How long the glow takes to glide from one section to the next (ms): slow and careful. */
const GLIDE_MS = 320;
/** Wheel travel (pixels) that makes one step, and the least time between two steps (ms), so a trackpad or a fast
    spin still walks one section at a time. */
const NOTCH = 60, NOTCH_GAP = 170;
/** Blue (does not follow) through green to orange-red (follows fully). */
function heat(w: number, out: Float32Array, o: number) {
  const stops = [[0.04, 0.07, 0.3], [0.1, 0.75, 0.55], [1, 0.85, 0.2], [1, 0.25, 0.1]];
  const f = Math.min(0.9999, Math.max(0, w)) * 3, i = Math.floor(f), t = f - i, a = stops[i]!, b = stops[i + 1]!;
  for (let c = 0; c < 3; c++) out[o + c] = a[c]! + (b[c]! - a[c]!) * t;
}

export class RigView {
  readonly rig: Rig;
  readonly gizmo: TransformControls;
  tool: RigTool = "pose";
  /** Pose tool: turn the bone, move it, or resize it. */
  mode: RigMode = "rotate";
  /** Live: the model plays and the skeleton moves with it (J: "atleast let me see in the workspace the live rigging"). */
  live = false;
  /** The hitbox drawn over the model: one capsule a bone, as ⚙ PHYSICS will take it. */
  showHit = false;
  private hits = new THREE.Group();
  private liveRaf = 0;
  brush = { size: 0.15, strength: 0.25, add: true };
  time = 0;
  playing = false;
  /** Called when something the panel shows has changed. */
  onChange: () => void = () => {};
  private st: ModelStage;
  private group = new THREE.Group();
  private lines: THREE.LineSegments;
  private dots = points(9);
  private handles = points(13, true);
  private arcs = new THREE.Group();
  private target = new THREE.Object3D();
  private wasPaused: boolean;
  private down: { x: number; y: number } | null = null;
  private stroke: { start: ReturnType<Rig["beginStroke"]>; posed: Float32Array; mesh: THREE.SkinnedMesh } | null = null;
  private worn = new Map<THREE.SkinnedMesh, { material: THREE.Material | THREE.Material[]; colour: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined }>();
  private paintMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private ray = new THREE.Raycaster();
  private raf = 0;
  private gone = false;
  /** 🦴 RIGFEEL: the handle sits on the joint (not the middle of the piece): it turns this stand-in, the rig swings the limb. */
  private joint = new THREE.Object3D();
  private grab: { q0: THREE.Quaternion; b0: THREE.Quaternion; p: THREE.Vector3 } | null = null;
  /** The joint under the pointer (-1: none) and where the pointer is over the view, for the hint beside it. */
  hover = -1;
  hoverAt = { x: 0, y: 0 };
  /** A drag on the model itself swings the part (Pose) or pulls the whole limb (Reach). */
  dragBody = true;
  private bodies: THREE.Mesh[] = [];
  private owner = new Map<THREE.Object3D, number>();
  private pull: { i: number; at: THREE.Vector3; local: THREE.Vector3; plane: THREE.Plane; off: THREE.Vector3; on: boolean; x: number; y: number; id: number } | null = null;
  private hoverRaf = 0;
  private lastMove: PointerEvent | null = null;
  /** 🦀 RIGSCROLL: the wheel over a limb walks the pick along it, one big section a notch (and the camera stays put). */
  private wheelSum = 0;
  private wheelAt = 0;
  /** A soft ring on the picked joint that glides to the next one when the wheel walks the limb. */
  private glow: THREE.Points;
  private glide: { from: THREE.Vector3; t0: number } | null = null;
  private glideRaf = 0;

  constructor(st: ModelStage) {
    if (!st.root) throw new Error("no model on the stage yet");
    this.st = st;
    this.wasPaused = st.paused;
    st.paused = true;
    this.rig = new Rig(st.root);
    this.lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthTest: false, toneMapped: false }));
    this.lines.renderOrder = 999; this.lines.frustumCulled = false; this.lines.raycast = () => {};
    this.handles.visible = false;
    this.hits.matrixAutoUpdate = false;
    this.glow = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0], 3)),
      new THREE.PointsMaterial({ size: 26, sizeAttenuation: false, map: ring(), color: PICKED, transparent: true, opacity: 0.8, depthTest: false, depthWrite: false, toneMapped: false }));
    this.glow.renderOrder = 1001; this.glow.frustumCulled = false; this.glow.raycast = () => {}; this.glow.visible = false; this.glow.name = "rig-glow";
    this.group.add(this.lines, this.dots, this.handles, this.arcs, this.target, this.hits, this.joint, this.glow);
    /* J (3 Dec): "the spider here is difficult, I think that should be left to you": a model of loose parts is rigged on opening. */
    if (this.rig.kind === "parts") this.rig.autoRig({ clips: this.clips() });
    this.rig.bones.forEach((b, i) => this.owner.set(b, i));
    st.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !o.name.startsWith("rig-")) this.bodies.push(m); });
    this.group.name = "rig-view";
    st.scene.add(this.group);
    this.gizmo = new TransformControls(st.camera, st.renderer.domElement);
    this.gizmo.setMode("rotate"); this.gizmo.setSpace("local"); this.gizmo.setSize(0.75);
    const helper = this.gizmo.getHelper();
    st.scene.add(helper);
    this.gizmo.addEventListener("dragging-changed", this.onDrag as never);
    this.gizmo.addEventListener("objectChange", this.onMove);
    this.gizmo.addEventListener("change", this.wake);
    const el = st.renderer.domElement;
    el.addEventListener("pointerdown", this.onDown, true);
    el.addEventListener("pointermove", this.onPaint);
    el.addEventListener("pointerup", this.onUp);
    el.addEventListener("pointerleave", this.onLeave);
    el.addEventListener("wheel", this.onWheel, { capture: true, passive: false });
    this.rig.onChange = () => { this.redraw(); this.onChange(); };
    this.redraw();
  }

  get stage() { return this.st; }
  /** Where the turn handle is in the world (null: no handle shown). */
  handleAt(): number[] | null { const o = this.gizmo.object; return o ? o.getWorldPosition(new THREE.Vector3()).toArray() : null; }
  private clips() { return this.st.allClips.length ? this.st.allClips : this.st.clips; }
  /** Auto-rig: works the limbs, joints, limits and pairs out of the model (again, on a model already rigged). */
  autoRig() { const r = this.rig.autoRig({ clips: this.clips() }); this.attach(); this.redraw(); this.onChange(); return r; }
  private wake = () => { this.st.dirty = true; this.st.wakeLoop(); };

  /* ---- drawing ---- */
  redraw() {
    if (this.gone) return;
    const r = this.rig, n = r.count;
    const at = new Float32Array(n * 3), dot: number[] = [], col: number[] = [], seg: number[] = [], segCol: number[] = [];
    const v = new THREE.Vector3(), w = new THREE.Vector3();
    const twin = r.mirror && r.selected >= 0 ? r.twin[r.selected] ?? -1 : -1;
    /* The picked bone and everything that swings with it read as one limb; so does what is under the pointer. */
    const tone = new Map<number, THREE.Color>();
    const paint = (i: number, head: THREE.Color, rest: THREE.Color) => { if (i < 0) return; for (const k of r.after(i)) tone.set(k, rest); tone.set(i, head); };
    if (twin >= 0) paint(twin, TWIN, TWIN);
    if (this.hover >= 0 && this.hover !== r.selected) paint(this.hover, HOVER, HOVER);
    paint(r.selected, PICKED, CARRIED);
    r.bones.forEach((_, i) => {
      r.jointAt(i, v).toArray(at, i * 3);
      if (r.hidden[i]) return;
      const c = tone.get(i) ?? BONE;
      if (r.shown(i)) { dot.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
      if (r.tail[i]) { r.tipAt(i, w); seg.push(v.x, v.y, v.z, w.x, w.y, w.z); segCol.push(c.r, c.g, c.b, c.r, c.g, c.b); }
    });
    r.bones.forEach((_, i) => {
      const p = r.link[i]!;
      if (p < 0 || r.hidden[i] || r.hidden[p] || r.tail[p]) return;
      const c = tone.get(i) ?? BONE;
      seg.push(at[p * 3]!, at[p * 3 + 1]!, at[p * 3 + 2]!, at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!); segCol.push(c.r, c.g, c.b, c.r, c.g, c.b);
    });
    this.dots.geometry.setAttribute("position", new THREE.Float32BufferAttribute(dot, 3));
    this.dots.geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    this.lines.geometry.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
    this.lines.geometry.setAttribute("color", new THREE.Float32BufferAttribute(segCol, 3));
    const hs = r.handles(), hat = new Float32Array(hs.length * 3), hcol = new Float32Array(hs.length * 3);
    const limb = r.selected >= 0 && r.rigged ? r.limb(r.selected).tip : r.selected;
    hs.forEach((i, k) => { r.tipAt(i, v).toArray(hat, k * 3); (i === limb ? PICKED : TWIN).toArray(hcol, k * 3); });
    this.handles.geometry.setAttribute("position", new THREE.BufferAttribute(hat, 3));
    this.handles.geometry.setAttribute("color", new THREE.BufferAttribute(hcol, 3));
    this.handles.visible = this.tool === "reach";
    this.drawArcs();
    this.drawHits();
    this.placeGlow();
    this.tint();
    if (this.tool === "weights") this.colour();
    this.wake();
  }
  /** The hitbox: a green wire capsule round each bone, following pose and size. */
  private drawHits() {
    for (const c of [...this.hits.children]) { this.hits.remove(c); (c as THREE.Mesh).geometry.dispose(); }
    if (!this.showHit) return;
    this.hits.matrix.copy(this.rig.root.matrixWorld);
    this.hits.matrixWorldNeedsUpdate = true;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const h of this.rig.hitboxes()) {
      a.fromArray(h.a); b.fromArray(h.b);
      const len = a.distanceTo(b);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(h.radius, len, 2, 8), this.hitMat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      if (len > 1e-6) m.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
      m.renderOrder = 997; m.frustumCulled = false; m.raycast = () => {};
      this.hits.add(m);
    }
  }
  private hitMat = new THREE.MeshBasicMaterial({ color: 0x5dffa8, wireframe: true, transparent: true, opacity: 0.45, depthTest: false, toneMapped: false });
  setHit(on: boolean) { this.showHit = on; this.redraw(); this.onChange(); }
  /** Live on: the model plays, the skeleton (and hitbox) follow it. Off, or a press on a bone: it holds still to pose. */
  setLive(on: boolean) {
    cancelAnimationFrame(this.liveRaf);
    this.live = on;
    this.st.paused = !on;
    if (on) {
      this.play(false);
      this.gizmo.detach();
      const tick = () => { if (!this.live || this.gone) return; this.rig.root.updateWorldMatrix(true, true); this.redraw(); this.liveRaf = requestAnimationFrame(tick); };
      this.liveRaf = requestAnimationFrame(tick);
    } else this.attach();
    this.wake();
    this.onChange();
  }
  /** The selected joint's limits: one arc for each axis it may turn round, from its least to its most. */
  private drawArcs() {
    for (const c of [...this.arcs.children]) { this.arcs.remove(c); (c as THREE.Line).geometry.dispose(); ((c as THREE.Line).material as THREE.Material).dispose(); }
    const r = this.rig, i = r.selected, b = r.bones[i], l = r.limits.get(i);
    if (!b || !l || !r.limitsOn || !b.parent) return;
    const kid = r.children(i)[0];
    const P = r.jointAt(i, new THREE.Vector3());
    const len = r.tail[i] ? r.tipAt(i, new THREE.Vector3()).distanceTo(P) : kid !== undefined ? r.jointAt(kid, new THREE.Vector3()).distanceTo(P) : 0;
    const rad = Math.max(len * 0.6, this.st.ownFrame.radius * 0.04);
    const frame = new THREE.Matrix4().compose(P, r.restTurn(i, new THREE.Quaternion()), new THREE.Vector3(1, 1, 1));
    const ws = 1;
    for (let a = 0; a < 3; a++) {
      if (l.min[a]! <= -179.5 && l.max[a]! >= 179.5) continue;
      const pts: THREE.Vector3[] = [new THREE.Vector3()];
      const steps = Math.max(2, Math.ceil((l.max[a]! - l.min[a]!) / 6));
      for (let s = 0; s <= steps; s++) {
        const t = (l.min[a]! + ((l.max[a]! - l.min[a]!) * s) / steps) * Math.PI / 180, c = Math.cos(t) * rad / ws, d = Math.sin(t) * rad / ws;
        pts.push(a === 0 ? new THREE.Vector3(0, c, d) : a === 1 ? new THREE.Vector3(d, 0, c) : new THREE.Vector3(c, d, 0));
      }
      pts.push(new THREE.Vector3());
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: AXES[a], depthTest: false, transparent: true, opacity: 0.9, toneMapped: false }));
      line.renderOrder = 998; line.frustumCulled = false; line.raycast = () => {};
      line.matrixAutoUpdate = false; line.matrix.copy(frame); line.matrixWorldNeedsUpdate = true;
      this.arcs.add(line);
    }
  }
  /** Weights tool: the mesh shows how much it follows the selected bone. */
  private colour() {
    this.untint();
    const r = this.rig;
    for (const m of r.meshes) {
      const n = m.geometry.attributes.position?.count ?? 0;
      if (!this.worn.has(m)) { this.worn.set(m, { material: m.material, colour: m.geometry.attributes.color }); m.material = this.paintMat; }
      const w = r.selected >= 0 ? r.weights(m, r.selected) : new Float32Array(n), col = new Float32Array(n * 3);
      for (let v = 0; v < n; v++) heat(w[v] ?? 0, col, v * 3);
      m.geometry.setAttribute("color", new THREE.BufferAttribute(col, 3));
    }
  }
  /**
   * 🦀 RIGSCROLL (J, 3 Dec: "this one leg is unfortunately controlling three ... i want highlighted portions better, just
   * make the section blue"): every part that moves with the picked section is solid blue, and what moves with the
   * section under the pointer a lighter blue, so it is plain which parts a turn will carry.
   */
  private tinted = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private blue = new THREE.MeshStandardMaterial({ color: "#1f6bff", emissive: "#0a2f99", roughness: 0.55, metalness: 0 });
  private paleBlue = new THREE.MeshStandardMaterial({ color: "#7fb4ff", emissive: "#1a3f80", roughness: 0.6, metalness: 0, transparent: true, opacity: 0.92 });
  private boneOf(o: THREE.Object3D): number { for (let p: THREE.Object3D | null = o; p; p = p.parent) { const i = this.owner.get(p); if (i !== undefined) return i; } return -1; }
  private tint() {
    const r = this.rig, sel = new Set<number>(), hov = new Set<number>();
    if (this.tool !== "weights") {
      if (r.selected >= 0) { sel.add(r.selected); for (const k of r.after(r.selected)) sel.add(k); }
      if (this.hover >= 0) { hov.add(this.hover); for (const k of r.after(this.hover)) hov.add(k); }
    }
    for (const m of this.bodies) {
      if ((m as THREE.SkinnedMesh).isSkinnedMesh) continue;
      const i = this.boneOf(m), want = sel.has(i) ? this.blue : hov.has(i) ? this.paleBlue : null;
      if (want) { if (!this.tinted.has(m)) this.tinted.set(m, m.material); m.material = want; }
      else if (this.tinted.has(m)) { m.material = this.tinted.get(m)!; this.tinted.delete(m); }
    }
  }
  /** What is blue now (names), and every body part with its bone and kind (the test hook reads it). */
  blueNow() { return { blue: [...this.tinted.keys()].map((m) => m.name), bodies: this.bodies.map((m) => `${m.name}:${this.boneOf(m)}${(m as THREE.SkinnedMesh).isSkinnedMesh ? "S" : ""}`) }; }
  private untint() { for (const [m, was] of this.tinted) m.material = was; this.tinted.clear(); }
  private uncolour() {
    for (const [m, was] of this.worn) { m.material = was.material; if (was.colour) m.geometry.setAttribute("color", was.colour); else m.geometry.deleteAttribute("color"); }
    this.worn.clear();
  }

  /* ---- tools ---- */
  setTool(t: RigTool) {
    if (this.tool === "weights" && t !== "weights") this.uncolour();
    this.tool = t;
    this.attach();
    this.redraw(); this.onChange();
  }
  setMode(m: RigMode) { this.mode = m; this.attach(); this.onChange(); }
  select(i: number) {
    if (this.live) this.setLive(false);
    this.rig.selected = i >= 0 && i < this.rig.count ? i : -1;
    this.attach();
    this.redraw(); this.onChange();
  }
  private attach() {
    const b = this.rig.bones[this.rig.selected];
    this.gizmo.detach();
    if (!b || this.tool === "weights" || this.live) { this.wake(); return; }
    if (this.tool === "reach") {
      if (!this.rig.chain(this.rig.selected).length) { this.wake(); return; }
      this.target.position.setFromMatrixPosition(b.matrixWorld);
      this.target.updateMatrixWorld(true);
      this.gizmo.setMode("translate"); this.gizmo.setSpace("world");
      this.gizmo.attach(this.target);
    } else if (this.mode === "scale") {
      this.gizmo.setMode("scale"); this.gizmo.setSpace("local");
      this.gizmo.attach(b);
    } else {
      /* On the joint, turned the bone's way: turning it swings the bone round its joint, with all that hangs on it. */
      this.rig.jointAt(this.rig.selected, this.joint.position);
      b.getWorldQuaternion(this.joint.quaternion);
      this.joint.updateMatrixWorld(true);
      this.gizmo.setMode(this.mode); this.gizmo.setSpace("local");
      this.gizmo.attach(this.joint);
    }
    this.wake();
  }
  private onDrag = (e: { value: boolean }) => {
    this.st.controls.enabled = !e.value;
    if (e.value) {
      this.rig.begin();
      const b = this.rig.bones[this.rig.selected];
      this.grab = b ? { q0: this.joint.quaternion.clone(), b0: b.getWorldQuaternion(new THREE.Quaternion()), p: this.joint.position.clone() } : null;
    } else {
      this.grab = null;
      const name = this.rig.plain(this.rig.selected);
      this.rig.commit(this.tool === "reach" ? `Reach ${name}` : this.mode === "rotate" ? `Turn ${name}` : this.mode === "scale" ? `Resize ${name}` : `Move ${name}`);
      this.attach();
      this.onChange();
    }
  };
  private onMove = () => {
    const i = this.rig.selected;
    if (i < 0) return;
    const b = this.rig.bones[i]!, g = this.grab;
    if (this.tool === "reach") this.rig.reach(i, this.target.position);
    else if (this.mode === "scale") {
      /* The handle resized the piece round its middle; the rig does it again round the joint, the limb kept joined. */
      const f = this.rig.sized(i);
      b.scale.fromArray(this.rig.rest, i * 10 + 7);
      this.rig.setSized(i, f[0], f[1], f[2]);
    } else if (!g) this.rig.settle(i);
    else if (this.mode === "rotate") {
      const want = this.joint.quaternion.clone().multiply(g.q0.clone().invert()).multiply(g.b0);
      this.rig.swing(i, want.multiply(b.getWorldQuaternion(new THREE.Quaternion()).invert()));
    } else {
      this.rig.shift(i, this.joint.position.clone().sub(g.p));
      g.p.copy(this.joint.position);
    }
  };
  /** Where the part of the model that follows a bone is now: its strongest skinned point, or the middle of the part itself. */
  follow(i: number): number[] | null {
    const r = this.rig, b = r.bones[i];
    if (!b) return null;
    const m = r.meshes[0];
    if (m) {
      const w = r.weights(m, i);
      let best = -1, top = 0;
      w.forEach((x, v) => { if (x > top) { top = x; best = v; } });
      if (best < 0) return null;
      const p = r.posed(m);
      return [p[best * 3]!, p[best * 3 + 1]!, p[best * 3 + 2]!];
    }
    let mesh: THREE.Mesh | null = null;
    b.traverse((o) => { if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh; });
    const part = mesh as THREE.Mesh | null;
    if (!part) return null;
    if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
    b.updateWorldMatrix(true, true);
    return part.geometry.boundingBox!.getCenter(new THREE.Vector3()).applyMatrix4(part.matrixWorld).toArray();
  }
  /** A reach by numbers (the test hook and chats use it): the bone goes to a place in the world. */
  reachTo(i: number, at: [number, number, number]) {
    this.rig.begin();
    const left = this.rig.reach(i, new THREE.Vector3(...at));
    this.rig.commit(`Reach ${this.rig.plain(i)}`);
    this.attach();
    return left;
  }

  /* ---- the pointer ---- */
  private local(e: PointerEvent) { const r = this.st.renderer.domElement.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }; }
  private hit(e: PointerEvent) {
    const p = this.local(e);
    this.ray.setFromCamera(new THREE.Vector2((p.x / p.w) * 2 - 1, -(p.y / p.h) * 2 + 1), this.st.camera);
    return this.ray.intersectObjects(this.rig.meshes, false)[0] ?? null;
  }
  /** The part of the model under the pointer: its joint and the place on it. */
  private under(e: PointerEvent): { i: number; point: THREE.Vector3 } | null {
    const p = this.local(e);
    this.ray.setFromCamera(new THREE.Vector2((p.x / p.w) * 2 - 1, -(p.y / p.h) * 2 + 1), this.st.camera);
    for (const h of this.ray.intersectObjects(this.bodies, false)) {
      let i = -1;
      const m = h.object as THREE.SkinnedMesh;
      if (m.isSkinnedMesh && h.face) {
        /* A skinned point belongs to the bone it follows most. */
        const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
        let top = 0, slot = -1;
        if (si && sw) for (let c = 0; c < 4; c++) if (sw.getComponent(h.face.a, c) > top) { top = sw.getComponent(h.face.a, c); slot = si.getComponent(h.face.a, c); }
        i = slot >= 0 ? this.owner.get(m.skeleton.bones[slot]!) ?? -1 : -1;
      } else for (let o: THREE.Object3D | null = h.object; o && i < 0; o = o.parent) i = this.owner.get(o) ?? -1;
      if (i < 0 || this.rig.hidden[i]) continue;
      i = this.rig.jointOf(i);
      if (i >= 0) return { i, point: h.point.clone() };
    }
    return null;
  }
  /** Where the pointer is on the flat sheet through the grabbed place, facing the camera. */
  private onSheet(e: PointerEvent, plane: THREE.Plane, out: THREE.Vector3) {
    const p = this.local(e);
    this.ray.setFromCamera(new THREE.Vector2((p.x / p.w) * 2 - 1, -(p.y / p.h) * 2 + 1), this.st.camera);
    return this.ray.ray.intersectPlane(plane, out);
  }
  private setHover(i: number, e?: PointerEvent) {
    if (e) { const p = this.local(e); this.hoverAt = { x: p.x, y: p.y }; }
    if (i === this.hover) { if (i >= 0) this.onChange(); return; }
    this.hover = i;
    this.st.renderer.domElement.style.cursor = i >= 0 && this.dragBody && this.tool !== "weights" ? "grab" : "";
    this.redraw(); this.onChange();
  }
  private onLeave = () => { this.lastMove = null; if (!this.pull) this.setHover(-1); };

  /* ---- 🦀 RIGSCROLL: the wheel walks a limb ---- */
  /**
   * The big sections of the limb bone `i` is on, from the body out to the foot: one per real joint (hip, upper leg,
   * lower leg, foot). A joint closer to the next one in than a tenth of the limb's length is a small in-between bone
   * (a skin helper, a twist bone) and is folded into the section before it, so each notch moves a part J can stretch.
   */
  sections(i: number): number[] {
    const r = this.rig;
    if (i < 0 || i >= r.count) return [];
    const j = r.limb(i).joints.slice().reverse();
    if (j.length < 2) return j;
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    const at = j.map((k) => r.jointAt(k, new THREE.Vector3()));
    const tip = r.tipAt(r.limb(i).tip, new THREE.Vector3());
    let total = 0;
    for (let k = 0; k < at.length; k++) total += at[k]!.distanceTo(k + 1 < at.length ? at[k + 1]! : tip);
    const out = [j[0]!];
    let last = at[0]!;
    for (let k = 1; k < j.length; k++) {
      a.copy(at[k]!); b.copy(last);
      if (a.distanceTo(b) >= total * 0.1) { out.push(j[k]!); last = at[k]!; }
    }
    return out;
  }
  /** One step along the limb under the pointer: +1 toward the foot, -1 toward the body. Hands back the joint picked. */
  stepLimb(dir: 1 | -1, on = this.hover): number {
    const s = this.sections(on);
    if (!s.length) return this.rig.selected;
    const now = s.indexOf(this.rig.selected);
    /* Not on this limb yet: the first notch picks the section under the pointer (or the nearest big one before it). */
    let to: number;
    if (now < 0) {
      const after = this.rig.after.bind(this.rig);
      to = s.find((k) => k === on) ?? [...s].reverse().find((k) => k === on || after(k).includes(on)) ?? s[0]!;
    } else to = s[Math.max(0, Math.min(s.length - 1, now + dir))]!;
    if (to === this.rig.selected) return to;
    const from = this.rig.selected >= 0 ? this.rig.jointAt(this.rig.selected, new THREE.Vector3()) : this.rig.jointAt(to, new THREE.Vector3());
    this.select(to);
    this.glideFrom(from);
    return to;
  }
  private onWheel = (e: WheelEvent) => {
    if (this.hover < 0 || this.pull || this.stroke || this.tool === "weights") { this.wheelSum = 0; return; }
    /* Over a limb the wheel is the limb's: the camera does not zoom. */
    e.preventDefault();
    e.stopImmediatePropagation();
    const px = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    if (Math.sign(px) !== Math.sign(this.wheelSum)) this.wheelSum = 0;
    this.wheelSum += px;
    const now = performance.now();
    if (Math.abs(this.wheelSum) < NOTCH || now - this.wheelAt < NOTCH_GAP) return;
    this.wheelAt = now;
    const dir = this.wheelSum > 0 ? 1 : -1;
    this.wheelSum = 0;
    this.stepLimb(dir);
  };
  /** The glow eases from where the pick was to the joint now picked. */
  private glideFrom(from: THREE.Vector3) {
    this.glide = { from: from.clone(), t0: performance.now() };
    cancelAnimationFrame(this.glideRaf);
    const tick = () => {
      if (this.gone || !this.glide) return;
      this.placeGlow();
      this.wake();
      if (this.glide) this.glideRaf = requestAnimationFrame(tick);
    };
    this.glideRaf = requestAnimationFrame(tick);
  }
  /** The glow sits on the picked joint (part way there while it glides), slightly bigger mid-glide. */
  private placeGlow() {
    const i = this.rig.selected, g = this.glow;
    if (i < 0 || this.tool === "weights") { g.visible = false; this.glide = null; return; }
    const to = this.rig.jointAt(i, new THREE.Vector3());
    let k = 1;
    if (this.glide) {
      k = Math.min(1, (performance.now() - this.glide.t0) / GLIDE_MS);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      to.lerpVectors(this.glide.from, to, e);
      if (k >= 1) this.glide = null;
    }
    (g.material as THREE.PointsMaterial).size = 26 + 10 * Math.sin(Math.PI * k);
    (g.geometry.attributes.position as THREE.BufferAttribute).setXYZ(0, to.x, to.y, to.z);
    g.geometry.attributes.position!.needsUpdate = true;
    g.visible = true;
  }
  /** Where the glow is now (the test hook reads it). */
  glowAt(): number[] | null { if (!this.glow.visible) return null; const p = this.glow.geometry.attributes.position!; return [p.getX(0), p.getY(0), p.getZ(0)]; }
  get gliding() { return !!this.glide; }
  private onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.down = { x: e.clientX, y: e.clientY };
    /* A press on the model itself takes hold of that part; a press beside it still turns the camera. */
    if (this.tool !== "weights" && this.dragBody && !this.gizmo.axis && !e.shiftKey && !e.ctrlKey && !e.altKey) {
      const u = this.under(e);
      if (u && (this.tool === "pose" || this.rig.chain(u.i).length)) {
        const b = this.rig.bones[u.i]!, look = this.st.camera.getWorldDirection(new THREE.Vector3());
        const tipAt = this.rig.tipAt(this.rig.rigged ? this.rig.limb(u.i).tip : u.i, new THREE.Vector3());
        this.pull = { i: u.i, at: u.point, local: b.worldToLocal(u.point.clone()), plane: new THREE.Plane().setFromNormalAndCoplanarPoint(look, u.point), off: tipAt.sub(u.point), on: false, x: e.clientX, y: e.clientY, id: e.pointerId };
        e.stopPropagation();
        this.st.controls.enabled = false;
        this.st.renderer.domElement.setPointerCapture(e.pointerId);
        return;
      }
    }
    if (this.tool !== "weights" || this.rig.selected < 0 || e.shiftKey || e.ctrlKey || e.altKey) return;
    const h = this.hit(e);
    if (!h) return;
    /* A press on the mesh paints; a press beside it still orbits. */
    const mesh = h.object as THREE.SkinnedMesh;
    e.stopPropagation();
    this.st.controls.enabled = false;
    this.st.renderer.domElement.setPointerCapture(e.pointerId);
    this.stroke = { start: this.rig.beginStroke(mesh), posed: this.rig.posed(mesh), mesh };
    this.dab(h.point);
  };
  private dab(at: THREE.Vector3) {
    const s = this.stroke;
    if (!s) return;
    const size = this.brush.size * this.st.ownFrame.radius;
    if (this.rig.paint(s.mesh, this.rig.selected, at, size, this.brush.add ? this.brush.strength : -this.brush.strength, s.posed)) { this.colour(); this.wake(); }
  }
  private onPaint = (e: PointerEvent) => {
    if (this.stroke) { const h = this.hit(e); if (h && h.object === this.stroke.mesh) this.dab(h.point); return; }
    const d = this.pull;
    if (d) {
      if (!d.on) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
        d.on = true;
        if (this.live) this.setLive(false);
        this.rig.selected = d.i;
        this.gizmo.detach();
        this.rig.begin();
        this.st.renderer.domElement.style.cursor = "grabbing";
      }
      const to = this.onSheet(e, d.plane, new THREE.Vector3());
      if (!to) return;
      const b = this.rig.bones[d.i]!;
      if (this.tool === "reach") this.rig.reach(d.i, to.add(d.off));
      else {
        /* The grabbed place swings round the joint toward the pointer (as far as the joint's limits let it). */
        const P = this.rig.jointAt(d.i, new THREE.Vector3()), from = b.localToWorld(d.local.clone()).sub(P), want = to.sub(P);
        if (from.lengthSq() < 1e-12 || want.lengthSq() < 1e-12) return;
        this.rig.swing(d.i, new THREE.Quaternion().setFromUnitVectors(from.normalize(), want.normalize()));
      }
      this.setHover(d.i, e);
      return;
    }
    if (e.buttons || this.tool === "weights") return;
    /* The hint: what is under the pointer, once a frame at most. */
    this.lastMove = e;
    if (!this.hoverRaf) this.hoverRaf = requestAnimationFrame(() => {
      this.hoverRaf = 0;
      const m = this.lastMove;
      if (!m || this.gone || this.pull) return;
      this.setHover(this.gizmo.axis ? -1 : this.under(m)?.i ?? -1, m);
    });
  };
  private onUp = (e: PointerEvent) => {
    if (this.stroke) {
      this.rig.endStroke(this.stroke.start, `${this.brush.add ? "Brush on" : "Brush off"} ${this.rig.plain(this.rig.selected)}`);
      this.stroke = null;
      this.st.controls.enabled = true;
      this.down = null;
      return;
    }
    const d = this.down, pull = this.pull;
    this.down = null;
    this.pull = null;
    if (pull) {
      this.st.controls.enabled = true;
      try { this.st.renderer.domElement.releasePointerCapture(pull.id); } catch { /* already let go */ }
      this.st.renderer.domElement.style.cursor = this.hover >= 0 ? "grab" : "";
      if (pull.on) {
        const name = this.rig.plain(pull.i);
        this.rig.commit(this.tool === "reach" ? `Reach ${name}` : `Swing ${name}`);
        this.attach(); this.redraw(); this.onChange();
        return;
      }
    }
    /* A press that did not drag picks the bone under it (a drag was the camera or the handle). */
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5 || this.gizmo.dragging || this.gizmo.axis) return;
    const p = this.local(e);
    let i = this.rig.pick(this.st.camera, p.x, p.y, p.w, p.h, 18);
    if (i < 0 && pull) i = pull.i;
    if (this.tool === "reach" && i >= 0 && !this.rig.chain(i).length) i = -1;
    if (i >= 0) this.select(i);
  };

  /* ---- the clip ---- */
  seek(t: number) { this.time = Math.max(0, t); this.rig.show(this.time); this.attach(); this.onChange(); }
  key() { const at = this.rig.setKey(this.time); this.onChange(); return at; }
  play(on = !this.playing) {
    cancelAnimationFrame(this.raf);
    this.playing = on && this.rig.keys.length > 1;
    if (!this.playing) { this.onChange(); return; }
    this.gizmo.detach();
    const t0 = this.rig.keys[0]!.t, span = this.rig.duration - t0;
    let last = performance.now();
    if (this.time >= this.rig.duration) this.time = t0;
    const tick = (now: number) => {
      if (!this.playing || this.gone) return;
      this.time = t0 + ((this.time - t0 + (now - last) / 1000) % span);
      last = now;
      this.rig.show(this.time);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
    this.onChange();
  }

  /** The keys as one more clip in the model's own file, saved as a NEW take (the Helper), or downloaded without it. */
  async save(clipName = "Pose"): Promise<Saved> {
    try {
      const src = this.st.src;
      if (!src) return { ok: false, error: "this model has no file to make a take of" };
      const sizes = this.rig.resized();
      if (!this.rig.keys.length && !sizes.length) return { ok: false, error: "Nothing to save yet: pose a bone and press Key, or resize a part" };
      const url = new URL(src, location.href);
      const got = await fetch(url.href);
      if (!got.ok) return { ok: false, error: `the model's file did not open (${got.status})` };
      let bytes = await got.arrayBuffer();
      const nodes = nodesFor(readGlb(bytes).json, this.rig.bones.map((b) => b.name));
      let skipped = 0, resized = 0;
      /* Sizes first, for good (each part's own scale in the file); then the clip, when there are keys. */
      if (sizes.length) { const s = setScales(bytes, sizes.map((x) => ({ node: nodes[x.bone]!, scale: x.scale }))); bytes = s.glb; resized = s.written; skipped += s.skipped; }
      let out: { glb: ArrayBuffer; name: string | null } = { glb: bytes, name: null };
      if (this.rig.keys.length) {
        const tracks = this.rig.clip(clipName).tracks.map((t) => ({ node: nodes[t.bone]!, path: t.path, times: t.times, values: t.values }));
        const c = addClip(bytes, clipName, tracks);
        skipped += tracks.length - c.written;
        out = c;
      }
      const viaHelper = url.pathname === "/projects/model" && url.searchParams.get("project");
      if (viaHelper) {
        const r = await fetch(`${url.origin}/projects/take?project=${encodeURIComponent(url.searchParams.get("project")!)}&path=${encodeURIComponent(url.searchParams.get("path") ?? "")}`, { method: "POST", headers: { "content-type": "application/octet-stream" }, body: out.glb }).catch(() => null);
        if (r?.ok) { const j = (await r.json()) as { name: string }; return { ok: true, name: j.name, where: "helper", clip: out.name, resized, skipped }; }
        if (r && r.status !== 404 && r.status !== 403 && r.status !== 405) return { ok: false, error: ((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? `the Helper answered ${r.status}` };
      }
      /* No Helper (or an older one): the take comes down as a file instead. */
      const name = takeName(decodeURIComponent((url.searchParams.get("path") ?? url.pathname).split("/").pop() || "model.glb"), 1);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([out.glb], { type: "model/gltf-binary" }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      return { ok: true, name, where: "download", clip: out.name, resized, skipped };
    } catch (e) { return { ok: false, error: String((e as Error).message) }; }
  }

  dispose() {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.liveRaf);
    this.hitMat.dispose();
    const el = this.st.renderer.domElement;
    el.removeEventListener("pointerdown", this.onDown, true);
    el.removeEventListener("pointermove", this.onPaint);
    el.removeEventListener("pointerup", this.onUp);
    el.removeEventListener("pointerleave", this.onLeave);
    el.removeEventListener("wheel", this.onWheel, { capture: true });
    cancelAnimationFrame(this.hoverRaf);
    cancelAnimationFrame(this.glideRaf);
    el.style.cursor = "";
    this.uncolour();
    this.untint();
    this.blue.dispose(); this.paleBlue.dispose();
    this.gizmo.detach();
    this.st.scene.remove(this.gizmo.getHelper());
    this.gizmo.dispose();
    this.st.scene.remove(this.group);
    this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mat = m.material as THREE.PointsMaterial | undefined; mat?.map?.dispose(); mat?.dispose?.(); });
    this.paintMat.dispose();
    this.rig.onChange = () => {};
    /* 🧹 C117: left by Hold it, Play or Fly: the flight has the camera and the clock now, so Rig hands neither back */
    if (!this.st.flyer?.on) { this.st.controls.enabled = true; this.st.paused = this.wasPaused; }
    this.wake();
  }
}
