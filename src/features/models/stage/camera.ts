/**
 * 🧩 STAGESPLIT: The orbit camera: Blender views, aim, spin, pan, zoom, rays, framing and the mark on a part.
 * Moved out of `viewer.ts` unchanged: each function runs as a ModelStage method (`this` is the stage), and
 * ModelStage keeps a one-line stand-in that calls it, so callers and test hooks see the same stage as before.
 */
import * as THREE from "three";
import { hexOf } from "../partPalette";
import { SUN_DIR } from "../engine/sun";
import { type ViewName, type CameraInfo, HOME, DIRS, round, partName } from "./common";
import { ModelStage } from "../viewer";

/* Scratch for the calls a drag or the pointer makes many times a second: filled and read within one call, never handed out. */
const ndc = new THREE.Vector2(), right = new THREE.Vector3(), up = new THREE.Vector3(), seen = new THREE.Vector3();

/** ⚙ ENGINE (tests): the picture's colour where a point of the model is drawn (null when it is off the picture). */
export function pixelAt(this: ModelStage, p: readonly number[]): [number, number, number, number] | null {
  this.draw();
  const c = this.renderer.domElement, v = new THREE.Vector3(p[0], p[1], p[2]).project(this.camera);
  if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) return null;
  const o = document.createElement("canvas");
  o.width = c.width; o.height = c.height;
  const g = o.getContext("2d")!;
  g.drawImage(c, 0, 0);
  const d = g.getImageData(Math.min(c.width - 1, Math.floor(((v.x + 1) / 2) * c.width)), Math.min(c.height - 1, Math.floor(((1 - v.y) / 2) * c.height)), 1, 1).data;
  return [d[0]!, d[1]!, d[2]!, d[3]!];
}

export function lookAtSun(this: ModelStage) {
  const t = (this.follow ? this.center : this.controls.target).clone();
  const d = this.fitDistance(this.radius) * 1.5;
  const side = new THREE.Vector3().crossVectors(SUN_DIR, new THREE.Vector3(0, 1, 0)).normalize();
  const axis = SUN_DIR.clone().applyAxisAngle(side, -THREE.MathUtils.degToRad(ModelStage.SUN_ABOVE));
  this.setView(t.clone().addScaledVector(axis, -d), t);
}


export function place(this: ModelStage, azimuth: number, polar: number, distance: number, target: THREE.Vector3, smooth = false) {
  void smooth;
  const a = THREE.MathUtils.degToRad(azimuth);
  const p = THREE.MathUtils.degToRad(polar);
  this.controls.target.copy(target);
  this.camera.position.set(
    target.x + distance * Math.sin(p) * Math.sin(a),
    target.y + distance * Math.cos(p),
    target.z + distance * Math.sin(p) * Math.cos(a),
  );
  this.camera.lookAt(target);
  this.controls.update();
  this.onChange();
}


export function fitDistance(this: ModelStage, radius: number) {
  /* A lens, picture shape or size that makes no sense must not put the camera at NaN: nothing brings it back from there. */
  const lens = this.camera.fov, shape = this.camera.aspect;
  const fov = THREE.MathUtils.degToRad(Number.isFinite(lens) ? THREE.MathUtils.clamp(lens, 1, 179) : 40);
  const aspect = Number.isFinite(shape) && shape > 0 ? shape : 1;
  const size = Number.isFinite(radius) ? Math.max(0, radius) : 0;
  const fovH = 2 * Math.atan(Math.tan(fov / 2) * aspect);
  return (size * 1.15) / Math.max(1e-4, Math.sin(Math.min(fov, fovH) / 2));
}

/** How nearly the view faces the way that file camera does (1 = the same way; null when there is no such camera). */
export function facing(this: ModelStage, name: string): number | null {
  const c = this.sceneCams.find((x) => x.name === name);
  if (!c) return null;
  c.updateWorldMatrix(true, false);
  return c.getWorldDirection(new THREE.Vector3()).dot(this.camera.getWorldDirection(new THREE.Vector3()));
}


/**
 * 🐙 KRAKENVIEW: look through one of the file's cameras: from where it stands, the way it faces, and as wide (the
 * view keeps its own 40° lens and stands back or in to match the shot's). Orbiting goes round the point it aims at.
 * False when the file has no camera of that name.
 */
export function fromCamera(this: ModelStage, name: string): boolean {
  const c = this.sceneCams.find((x) => x.name === name);
  if (!c) return false;
  this.turntable = false;
  this.leaveFollow();
  c.updateWorldMatrix(true, false);
  const pos = c.getWorldPosition(new THREE.Vector3());
  const dir = c.getWorldDirection(new THREE.Vector3());
  const ahead = Math.max(this.center.clone().sub(pos).dot(dir), this.radius * 0.25, 0.01);
  const target = pos.clone().addScaledVector(dir, ahead);
  const fov = (c as THREE.PerspectiveCamera).isPerspectiveCamera ? (c as THREE.PerspectiveCamera).fov : this.camera.fov;
  const k = Math.tan(THREE.MathUtils.degToRad(fov) / 2) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
  this.camera.position.copy(target).addScaledVector(dir, -ahead * k);
  this.controls.target.copy(target);
  this.camera.lookAt(target);
  this.controls.update();
  this.dirty = true;
  this.onChange();
  return true;
}


/** Reset view: the whole model, from the review site's angle. Home in Blender. */
export function reset(this: ModelStage) {
  this.turntable = false;
  this.leaveFollow();
  this.frameAll(true);
}


export function frameAll(this: ModelStage, home: boolean) {
  const info = this.cameraInfo();
  const az = home ? HOME.azimuth : info.azimuth;
  const po = home ? HOME.polar : info.polar;
  this.place(az, po, this.fitDistance(this.radius), this.center);
}


/** 🎬 CLIPS: the whole model from `azimuth`° round and `polar`° down from straight above (a round's camera angle). */
export function aim(this: ModelStage, azimuth: number, polar: number) {
  this.turntable = false;
  this.leaveFollow();
  this.place(azimuth, Math.min(179, Math.max(1, polar)), this.fitDistance(this.radius), this.center);
  this.dirty = true;
}

/** Blender's numpad views: 1 front, 3 right, 7 top; with Ctrl the opposite side. */
export function view(this: ModelStage, name: ViewName) {
  this.leaveFollow();
  const d = DIRS[name];
  const dist = this.camera.position.distanceTo(this.controls.target) || this.fitDistance(this.radius);
  const pos = this.controls.target.clone().addScaledVector(d.clone().normalize(), dist);
  this.camera.position.copy(pos);
  this.camera.lookAt(this.controls.target);
  this.controls.update();
  this.onChange();
}


/** Turns the model's stand by some degrees (the camera goes round the other way). */
export function spin(this: ModelStage, degrees: number) {
  const info = this.cameraInfo();
  const t = this.controls.target.clone();
  this.place(info.azimuth - degrees, info.polar, info.distance, t);
}


/** Moves the frame by a drag of (dx, dy) screen pixels, as a middle drag would: the model slides with the pointer. */
export function pan(this: ModelStage, dx: number, dy: number) {
  const h = this.renderer.domElement.clientHeight || 1;
  const dist = this.camera.position.distanceTo(this.controls.target);
  const per = (2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)) / h;
  right.setFromMatrixColumn(this.camera.matrix, 0).multiplyScalar(-dx * per);
  up.setFromMatrixColumn(this.camera.matrix, 1).multiplyScalar(dy * per);
  const move = right.add(up);
  this.camera.position.add(move);
  this.controls.target.add(move);
  this.camera.lookAt(this.controls.target);
  this.dirty = true;
  this.onChange();
}


export function zoom(this: ModelStage, factor: number) {
  const info = this.cameraInfo();
  const d = THREE.MathUtils.clamp(info.distance * factor, this.controls.minDistance, this.controls.maxDistance);
  this.place(info.azimuth, info.polar, d, this.controls.target.clone());
}


export function cameraInfo(this: ModelStage): CameraInfo {
  const off = this.camera.position.clone().sub(this.controls.target);
  const s = new THREE.Spherical().setFromVector3(off);
  let az = THREE.MathUtils.radToDeg(s.theta);
  az = ((az % 360) + 360) % 360;
  const t = this.controls.target;
  return { azimuth: round(az) % 360, polar: round(THREE.MathUtils.radToDeg(s.phi)), distance: round(s.radius, 3), target: [round(t.x, 3), round(t.y, 3), round(t.z, 3)], fov: this.camera.fov };
}


/** The ray from the camera through a point of the canvas (client coordinates). A hidden canvas (0 px) gives the last ray again. */
export function rayAt(this: ModelStage, clientX: number, clientY: number): THREE.Ray {
  const r = this.renderer.domElement.getBoundingClientRect();
  if (!(r.width > 0 && r.height > 0)) return this.ray.ray.clone();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  this.ray.setFromCamera(ndc, this.camera);
  return this.ray.ray.clone();
}


/** A point in model space on the canvas (client coordinates), and whether it is in front of the camera. */
export function toScreen(this: ModelStage, p: THREE.Vector3): { x: number; y: number; front: boolean } {
  const r = this.renderer.domElement.getBoundingClientRect();
  const v = seen.copy(p).project(this.camera);
  return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height, front: v.z < 1 && v.z > -1 };
}


/** Puts the camera exactly here, looking there (a stroke's own view, for its picture). */
/** 🏮 MODELBOARD part 7: a kept camera (position and look-at, as numbers) put back after a reload. */
export function setViewAt(this: ModelStage, p: readonly number[], t: readonly number[]) {
  if (p.length !== 3 || t.length !== 3 || ![...p, ...t].every(Number.isFinite)) return;
  this.setView(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Vector3(t[0], t[1], t[2]));
}


export function setView(this: ModelStage, position: THREE.Vector3, target: THREE.Vector3) {
  this.turntable = false;
  this.leaveFollow();
  this.controls.target.copy(target);
  this.camera.position.copy(position);
  this.camera.lookAt(target);
  this.controls.update();
  this.dirty = true;
  this.onChange();
}


/** The part under a point of the canvas (client coordinates), or null. */
export function pick(this: ModelStage, clientX: number, clientY: number): { name: string; mesh: THREE.Mesh; point: THREE.Vector3; swatch?: string } | null {
  const r = this.renderer.domElement.getBoundingClientRect();
  if (!(r.width > 0 && r.height > 0)) return null;
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  this.ray.setFromCamera(ndc, this.camera);
  const hit = this.ray.intersectObjects(this.meshes(), false).find((h) => (h.object as THREE.Mesh).visible);
  if (!hit) return null;
  const mesh = hit.object as THREE.Mesh;
  /* 🚀 RENDERFIX: which of the part's own colours is under the pointer (a press on the green of a mottled leg picks the green). */
  const paint = hit.face ? this.paintOf(mesh) : null;
  const swatch = paint && hit.face ? hexOf(paint.pal.centres[paint.pal.assign["spot" in paint.attr && hit.uv ? paint.attr.spot(hit.uv) : hit.face.a]!]!) : undefined;
  return { name: partName(mesh), mesh, point: hit.point, ...(swatch ? { swatch } : {}) };
}


export function mark(this: ModelStage, mesh: THREE.Mesh | null) {
  this.clearMark();
  if (!mesh) return;
  this.marker = new THREE.BoxHelper(mesh, 0xffa23a);
  this.scene.add(this.marker);
  this.dirty = true;
}


export function clearMark(this: ModelStage) {
  if (this.marker) {
    this.scene.remove(this.marker);
    this.marker.geometry.dispose();
    (this.marker.material as THREE.Material).dispose(); /* 🪟 SANDFACE2 (NEONMODELS): one material was left per pick */
    this.marker = null;
    this.dirty = true;
  }
}


/** Double-click (or numpad .): the part under the pointer fills the view. */
export function frame(this: ModelStage, mesh: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(mesh);
  const c = box.getCenter(new THREE.Vector3());
  const r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, this.radius / 200);
  const info = this.cameraInfo();
  this.place(info.azimuth, info.polar, this.fitDistance(r), c);
}


/** The view as a PNG data URL, with an overlay canvas (the markup) drawn over it. */
export function snapshot(this: ModelStage, overlay?: HTMLCanvasElement | null): string {
  this.draw();
  const src = this.renderer.domElement;
  const out = document.createElement("canvas");
  out.width = src.width;
  out.height = src.height;
  const g = out.getContext("2d")!;
  g.drawImage(src, 0, 0);
  if (overlay && overlay.width) g.drawImage(overlay, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}

export function resize(this: ModelStage) {
  this.sizeDue = false;
  const w = Math.max(1, this.host.clientWidth);
  const h = Math.max(1, this.host.clientHeight);
  if (this.renderer.getPixelRatio() !== this.pace.ratio) this.renderer.setPixelRatio(this.pace.ratio);
  this.renderer.setSize(w, h, false);
  this.camera.aspect = w / h;
  this.camera.updateProjectionMatrix();
  this.dirty = true;
}
