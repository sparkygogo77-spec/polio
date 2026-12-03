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

const BONE = new THREE.Color("#9fd8ff"), PICKED = new THREE.Color("#ff9238"), TWIN = new THREE.Color("#5dffa8");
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

  constructor(st: ModelStage) {
    if (!st.root) throw new Error("no model on the stage yet");
    this.st = st;
    this.wasPaused = st.paused;
    st.paused = true;
    this.rig = new Rig(st.root);
    this.lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.75, depthTest: false, toneMapped: false }));
    this.lines.renderOrder = 999; this.lines.frustumCulled = false; this.lines.raycast = () => {};
    this.handles.visible = false;
    this.hits.matrixAutoUpdate = false;
    this.group.add(this.lines, this.dots, this.handles, this.arcs, this.target, this.hits);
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
    this.rig.onChange = () => { this.redraw(); this.onChange(); };
    this.redraw();
  }

  get stage() { return this.st; }
  private wake = () => { this.st.dirty = true; this.st.wakeLoop(); };

  /* ---- drawing ---- */
  redraw() {
    if (this.gone) return;
    const r = this.rig, n = r.count;
    const at = new Float32Array(n * 3), col = new Float32Array(n * 3), seg: number[] = [];
    const v = new THREE.Vector3();
    const twin = r.mirror && r.selected >= 0 ? r.twin[r.selected] ?? -1 : -1;
    r.bones.forEach((b, i) => {
      v.setFromMatrixPosition(b.matrixWorld).toArray(at, i * 3);
      (i === r.selected ? PICKED : i === twin ? TWIN : BONE).toArray(col, i * 3);
      const p = r.parent[i]!;
      if (p >= 0) seg.push(at[p * 3]!, at[p * 3 + 1]!, at[p * 3 + 2]!, at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!);
    });
    this.dots.geometry.setAttribute("position", new THREE.BufferAttribute(at, 3));
    this.dots.geometry.setAttribute("color", new THREE.BufferAttribute(col, 3));
    this.lines.geometry.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
    const hs = r.handles(), hat = new Float32Array(hs.length * 3), hcol = new Float32Array(hs.length * 3);
    hs.forEach((i, k) => { hat.set(at.subarray(i * 3, i * 3 + 3), k * 3); (i === r.selected ? PICKED : TWIN).toArray(hcol, k * 3); });
    this.handles.geometry.setAttribute("position", new THREE.BufferAttribute(hat, 3));
    this.handles.geometry.setAttribute("color", new THREE.BufferAttribute(hcol, 3));
    this.handles.visible = this.tool === "reach";
    this.drawArcs();
    this.drawHits();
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
    const len = kid !== undefined ? r.bones[kid]!.position.length() * b.getWorldScale(new THREE.Vector3()).x : 0;
    const rad = Math.max(len * 0.6, this.st.ownFrame.radius * 0.04);
    const restQ = new THREE.Quaternion().fromArray(r.rest, i * 10 + 3);
    const frame = new THREE.Matrix4().compose(b.position, restQ, new THREE.Vector3(1, 1, 1)).premultiply(b.parent.matrixWorld);
    const ws = new THREE.Vector3().setFromMatrixScale(frame).x || 1;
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
    const r = this.rig;
    for (const m of r.meshes) {
      const n = m.geometry.attributes.position?.count ?? 0;
      if (!this.worn.has(m)) { this.worn.set(m, { material: m.material, colour: m.geometry.attributes.color }); m.material = this.paintMat; }
      const w = r.selected >= 0 ? r.weights(m, r.selected) : new Float32Array(n), col = new Float32Array(n * 3);
      for (let v = 0; v < n; v++) heat(w[v] ?? 0, col, v * 3);
      m.geometry.setAttribute("color", new THREE.BufferAttribute(col, 3));
    }
  }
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
    } else {
      this.gizmo.setMode(this.mode); this.gizmo.setSpace("local");
      this.gizmo.attach(b);
    }
    this.wake();
  }
  private onDrag = (e: { value: boolean }) => {
    this.st.controls.enabled = !e.value;
    if (e.value) this.rig.begin();
    else {
      const name = this.rig.plain(this.rig.selected);
      this.rig.commit(this.tool === "reach" ? `Reach ${name}` : this.mode === "rotate" ? `Turn ${name}` : this.mode === "scale" ? `Resize ${name}` : `Move ${name}`);
      this.attach();
      this.onChange();
    }
  };
  private onMove = () => {
    const i = this.rig.selected;
    if (i < 0) return;
    if (this.tool === "reach") this.rig.reach(i, this.target.position);
    else this.rig.settle(i);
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
  private onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.down = { x: e.clientX, y: e.clientY };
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
  private onPaint = (e: PointerEvent) => { if (this.stroke) { const h = this.hit(e); if (h && h.object === this.stroke.mesh) this.dab(h.point); } };
  private onUp = (e: PointerEvent) => {
    if (this.stroke) {
      this.rig.endStroke(this.stroke.start, `${this.brush.add ? "Brush on" : "Brush off"} ${this.rig.plain(this.rig.selected)}`);
      this.stroke = null;
      this.st.controls.enabled = true;
      this.down = null;
      return;
    }
    const d = this.down;
    this.down = null;
    /* A press that did not drag picks the bone under it (a drag was the camera or the handle). */
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5 || this.gizmo.dragging || this.gizmo.axis) return;
    const p = this.local(e);
    let i = this.rig.pick(this.st.camera, p.x, p.y, p.w, p.h, 18);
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
    this.uncolour();
    this.gizmo.detach();
    this.st.scene.remove(this.gizmo.getHelper());
    this.gizmo.dispose();
    this.st.scene.remove(this.group);
    this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mat = m.material as THREE.PointsMaterial | undefined; mat?.map?.dispose(); mat?.dispose?.(); });
    this.paintMat.dispose();
    this.rig.onChange = () => {};
    this.st.controls.enabled = true;
    this.st.paused = this.wasPaused;
    this.wake();
  }
}
