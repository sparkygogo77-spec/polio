/**
 * 👁 SENSES in the 3D view (J, 2 Dec: "make them 3d fields in the sandbox instead of 2d top down rings … I should b able
 * to DRAG the size of the rings as well as the width and distance of the vision cones"). See-through volumes per
 * creature: two sight cones (one per eye), a hearing sphere round its ear, a "can be heard" sphere round it, the shake
 * it feels as a dome hugging the ground, and its strike reach as a small red ball on its striking part. Round handles
 * to drag: the cone's end (how far it sees), the cone's rim (how wide), the hearing sphere's edge, the reach ball's edge.
 */
import * as THREE from "three";
import { dragValue, type Senses, type V3 } from "./senses";
import type { Shape } from "./sensesBody";

export type DragKind = "see" | "width" | "hear" | "reach";
export const SENSE_LOOK = { sees: 0x7fd4ff, hears: 0x5dffa8, heard: 0xffd479, shake: 0xff7a2a, reach: 0xff5a5a } as const;
const Y = new THREE.Vector3(0, 1, 0);

type Vol = { group: THREE.Group; cones: THREE.Mesh[]; hear: THREE.Mesh; heard: THREE.Mesh; feel: THREE.Mesh; reach: THREE.Mesh; handles: Record<DragKind, THREE.Mesh>; half: number; last: { senses: Senses; shape: Shape; heard: number; feel: number } | null };
const coneGeos = new Map<number, THREE.BufferGeometry>();
/** A unit cone of half-angle `half` degrees (its tip at the origin, its axis up, a round cap): any width up to all round. */
function coneGeo(half: number): THREE.BufferGeometry {
  const k = Math.round(half);
  let g = coneGeos.get(k);
  if (!g) {
    const h = (k * Math.PI) / 180, pts = [new THREE.Vector2(0, 0)];
    for (let i = 0; i <= 16; i++) { const t = h * (1 - i / 16); pts.push(new THREE.Vector2(Math.max(1e-4, Math.sin(t)), Math.cos(t))); }
    pts[pts.length - 1]!.x = 0;
    g = new THREE.LatheGeometry(pts, 40);
    coneGeos.set(k, g);
  }
  return g;
}
const SPHERE = new THREE.SphereGeometry(1, 28, 16), DOME = new THREE.SphereGeometry(1, 40, 8, 0, Math.PI * 2, 0, Math.PI / 2), KNOB = new THREE.SphereGeometry(1, 14, 10);
const glass = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
const wire = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, wireframe: true });

export class SenseView {
  private vols = new Map<string, Vol>();
  private root = new THREE.Group();
  private ray = new THREE.Raycaster();
  private drag: { id: string; kind: DragKind; from: V3; axis: V3; plane: THREE.Plane; pointer: number } | null = null;
  private eat = false;
  /** `change`: J dragged a handle (the value is in the creature's own units, before the Settings' multipliers). */
  constructor(scene: THREE.Object3D, private camera: THREE.Camera, private dom: HTMLElement, private controls: { enabled: boolean }, private change: (id: string, kind: DragKind, value: number) => void) {
    this.root.name = "sim_senses";
    scene.add(this.root);
    dom.addEventListener("pointerdown", this.down, true);
    dom.addEventListener("pointermove", this.move, true);
    dom.addEventListener("pointerup", this.up, true);
    dom.addEventListener("click", this.click, true);
  }
  dispose() {
    this.dom.removeEventListener("pointerdown", this.down, true); this.dom.removeEventListener("pointermove", this.move, true);
    this.dom.removeEventListener("pointerup", this.up, true); this.dom.removeEventListener("click", this.click, true);
    for (const id of [...this.vols.keys()]) this.drop(id);
    this.root.removeFromParent();
  }
  ids(): string[] { return [...this.vols.keys()]; }
  /** Keeps only these creatures' volumes. */
  keep(ids: Set<string>) { for (const id of [...this.vols.keys()]) if (!ids.has(id)) this.drop(id); }
  private drop(id: string) {
    const v = this.vols.get(id);
    if (!v) return;
    v.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; m?.dispose(); });
    v.group.removeFromParent(); this.vols.delete(id);
  }
  private make(id: string): Vol {
    const group = new THREE.Group(); group.name = `sim_senses_${id}`;
    const add = <T extends THREE.Object3D>(o: T, name: string, order = 5): T => { o.name = name; o.renderOrder = order; group.add(o); return o; };
    const cones = [0, 1].map((i) => { const m = add(new THREE.Mesh(coneGeo(60), glass(SENSE_LOOK.sees, 0.13)), `sim_cone_${i}`); m.add(Object.assign(new THREE.Mesh(coneGeo(60), wire(SENSE_LOOK.sees, 0.18)), { name: "edge" })); return m; });
    const sphere = (c: number, name: string, o: number) => { const m = add(new THREE.Mesh(SPHERE, glass(c, o)), name); m.add(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), wire(c, 0.14)), { name: "edge" })); return m; };
    const hear = sphere(SENSE_LOOK.hears, "sim_hear", 0.05), heard = sphere(SENSE_LOOK.heard, "sim_heard", 0.03);
    const feel = add(new THREE.Mesh(DOME, glass(SENSE_LOOK.shake, 0.1)), "sim_feel");
    const reach = add(new THREE.Mesh(SPHERE, glass(SENSE_LOOK.reach, 0.35)), "sim_reach", 6);
    const knob = (k: DragKind, c: number) => { const m = add(new THREE.Mesh(KNOB, new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: 0.95 })), `sim_handle_${k}`, 9); m.userData = { senseId: id, kind: k }; return m; };
    const handles = { see: knob("see", 0xffffff), width: knob("width", SENSE_LOOK.sees), hear: knob("hear", SENSE_LOOK.hears), reach: knob("reach", SENSE_LOOK.reach) };
    this.root.add(group);
    const v: Vol = { group, cones, hear, heard, feel, reach, handles, half: 60, last: null };
    this.vols.set(id, v);
    return v;
  }
  /** One creature's volumes now. `heard` / `feel`: how far it is heard and how far its own ground sense reaches. */
  draw(id: string, shape: Shape, s: Senses, heard: number, feel: number) {
    const v = this.vols.get(id) ?? this.make(id);
    v.last = { senses: s, shape, heard, feel };
    if (Math.round(s.half) !== Math.round(v.half)) { v.half = s.half; for (const c of v.cones) { c.geometry = coneGeo(s.half); (c.children[0] as THREE.Mesh).geometry = coneGeo(s.half); } }
    const q = new THREE.Quaternion();
    shape.eyes.forEach((e, i) => {
      const c = v.cones[i]!;
      c.visible = s.see > 0.05;
      c.position.set(...e.at); c.quaternion.copy(q.setFromUnitVectors(Y, new THREE.Vector3(...e.dir).normalize())); c.scale.setScalar(Math.max(0.01, s.see));
    });
    v.hear.visible = s.hear > 0.05; v.hear.position.set(...shape.ear); v.hear.scale.setScalar(Math.max(0.01, s.hear));
    v.heard.position.set(shape.feet[0], shape.feet[1] + shape.headY * 0.5, shape.feet[2]); v.heard.scale.setScalar(Math.max(0.01, heard));
    v.feel.position.set(...shape.feet); v.feel.scale.set(feel, Math.min(1.2, Math.max(0.2, feel * 0.06)), feel);
    v.reach.position.set(...shape.tipAt); v.reach.scale.setScalar(Math.max(0.03, s.reach));
    /* The handles: always the same size on screen. */
    const at = this.handleAt(id)!;
    for (const k of Object.keys(v.handles) as DragKind[]) {
      const h = v.handles[k], p = at[k];
      h.position.set(...p);
      h.scale.setScalar(Math.max(0.03, this.camera.position.distanceTo(h.position) * 0.016));
      h.visible = k === "hear" ? s.hear > 0.05 : true;
    }
  }
  /** Where each handle sits (world): the left eye's cone end and its rim, the hearing sphere's edge, the reach ball's edge. */
  handleAt(id: string): Record<DragKind, V3> | null {
    const v = this.vols.get(id);
    if (!v?.last) return null;
    const { shape, senses: s } = v.last, e = shape.eyes[0]!;
    const dir = new THREE.Vector3(...e.dir).normalize(), eye = new THREE.Vector3(...e.at);
    const side = new THREE.Vector3().crossVectors(Y, dir).normalize();
    const rim = dir.clone().applyAxisAngle(side.lengthSq() > 1e-6 ? side : new THREE.Vector3(1, 0, 0), -(s.half * Math.PI) / 180);
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    const out = (p: THREE.Vector3): V3 => [p.x, p.y, p.z];
    return {
      see: out(eye.clone().addScaledVector(dir, s.see)), width: out(eye.clone().addScaledVector(rim, s.see)),
      hear: out(new THREE.Vector3(...shape.ear).addScaledVector(right, s.hear)), reach: out(new THREE.Vector3(...shape.tipAt).addScaledVector(right, s.reach)),
    };
  }
  /** What a drag of `kind` from `id` to the world point `p` sets (the tests use it; the pointer goes through it too). */
  valueAt(id: string, kind: DragKind, p: V3): number | null {
    const v = this.vols.get(id);
    if (!v?.last) return null;
    const { shape } = v.last, e = shape.eyes[0]!;
    if (kind === "see" || kind === "width") return dragValue(kind, e.at, e.dir, p);
    return dragValue(kind, kind === "hear" ? shape.ear : shape.tipAt, e.dir, p);
  }
  private pointer(ev: PointerEvent | MouseEvent) {
    const r = this.dom.getBoundingClientRect();
    return new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  }
  private down = (ev: PointerEvent) => {
    if (ev.button !== 0 || !this.vols.size) return;
    this.ray.setFromCamera(this.pointer(ev), this.camera);
    const knobs = [...this.vols.values()].flatMap((v) => Object.values(v.handles).filter((h) => h.visible));
    const hit = this.ray.intersectObjects(knobs, false)[0];
    if (!hit) return;
    const { senseId, kind } = hit.object.userData as { senseId: string; kind: DragKind };
    const v = this.vols.get(senseId)!, e = v.last!.shape.eyes[0]!;
    const n = new THREE.Vector3(); this.camera.getWorldDirection(n);
    this.drag = { id: senseId, kind, from: e.at, axis: e.dir, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(n, hit.object.position), pointer: ev.pointerId };
    this.controls.enabled = false;
    try { this.dom.setPointerCapture(ev.pointerId); } catch { /* fine */ }
    ev.stopImmediatePropagation(); ev.preventDefault();
  };
  private move = (ev: PointerEvent) => {
    const d = this.drag;
    if (!d || ev.pointerId !== d.pointer) return;
    this.ray.setFromCamera(this.pointer(ev), this.camera);
    const p = this.ray.ray.intersectPlane(d.plane, new THREE.Vector3());
    if (p) { const val = this.valueAt(d.id, d.kind, [p.x, p.y, p.z]); if (val !== null) this.change(d.id, d.kind, val); }
    ev.stopImmediatePropagation();
  };
  private up = (ev: PointerEvent) => {
    if (!this.drag || ev.pointerId !== this.drag.pointer) return;
    this.drag = null; this.controls.enabled = true; this.eat = true;
    try { this.dom.releasePointerCapture(ev.pointerId); } catch { /* fine */ }
    ev.stopImmediatePropagation();
  };
  /** The click that ends a drag picks nothing in the sandbox. */
  private click = (ev: MouseEvent) => { if (this.eat) { this.eat = false; ev.stopImmediatePropagation(); ev.preventDefault(); } };
  dragging(): boolean { return !!this.drag; }
}
