/**
 * 🎯 MARK3D: ONE MARK-UP OF A MODEL. Strokes anchored on the surface, gathered into corrections, the meter, and
 * the press that goes to the coordinator (kind `markup-model`, contract in Pleo/handovers/open/mark3d.md).
 *
 * A stroke is drawn on the screen and anchored at once: every few pixels along it a ray from the camera finds the
 * surface; the hit's place and face normal are kept in model units on Blender's axes (Z up, front is -Y), with
 * its part, its face (triangle, and quad where the model was written as quads) and its zone. A point that misses
 * the model is kept on the plane through the nearest hit, facing the camera, marked `on: false` (an arrow's head
 * in the air, where something should grow). A loop also gathers every face whose surface shows inside it.
 * The stroke is then drawn in the scene through its anchors, so it turns with the model.
 */
import * as THREE from "three";
import { along, inside, isClosed, boxOf, thin, type Pt } from "../geometry";
import type { ModelStage } from "@/features/models/viewer";
import { partName } from "@/features/models/viewer";
import { quadBuilt, Surface, type SurfaceHit } from "./surface";
import { disposeInk, inkObject, setInkOpacity } from "./ink";
import { joinLines } from "./lines";
import { pickSkin } from "@/features/models/select/skin";
import { registerCanvasReader } from "../canvasShots";
import { noteInk, useNoteBase } from "../noteInks";
import {
  autoSentence, boxAnchors, directionWords, gaps, leadingZones, MAX_FACES, meter, round3, sentence, stopName, stopsOf, whereWords, zoneOf, ZONES,
  ADHERE, type Adhere, type Amount, type Anchor, type Camera, type Correction, type FaceHit, type Meter, type Shape, type Stop, type Stroke, type Toward, type V3, type Verb,
} from "./correction";

export const INKS = ["#ff3b6b", "#2fd67f", "#ffd23f", "#4fb6ff", "#ff8a3d", "#c38bff", "#ffffff"];
const MAX_ANCHORS = 120;
const MAX_CORRECTIONS = 30;

/** three.js model space to Blender's: Blender's Z is three's Y; Blender's front (-Y) is three's +Z. */
export const toBlender = (v: THREE.Vector3): V3 => [v.x, -v.z, v.y];
export const fromBlender = (v: V3) => new THREE.Vector3(v[0], v[2], -v[1]);
const B = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);

type Place = { lifted: THREE.Vector3[]; normals: THREE.Vector3[] };
type Places = { drawn: Place; hug: Place; surface: Place; surfaceMoved: boolean[]; pane: { p: THREE.Vector3; n: THREE.Vector3 }; eye: { pos: THREE.Vector3; target: THREE.Vector3 }; screen: Pt[]; landed: boolean };
type Landed = { at: Pt; hit: SurfaceHit; edge: boolean; from: number; moved?: boolean };

/** A point's distance (px) from a segment. */
function segDist(x: number, y: number, a: Pt, b: Pt) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)) : 0;
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

/** An "as drawn" mark's strength by the angle between the camera now and the one it was drawn from. */
function drawnFacing(pl: Places, now: THREE.Vector3) {
  const then = pl.eye.pos.clone().sub(pl.eye.target).normalize();
  const deg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(now.dot(then), -1, 1)));
  return deg <= 30 ? 1 : Math.max(0.2, 1 - ((deg - 30) / 45) * 0.8);
}

export type ModelInfo = { name: string; url?: string; hash?: string; bytes?: number };
export type Arm = { kind: "target" | "colour" | "part"; correction: number } | null;
type Snap = { version: number };

export class Mark3d {
  readonly stage: ModelStage;
  surface: Surface | null = null;
  model: ModelInfo | null = null;
  corrections: Correction[] = [];
  /** The correction the strip is filling. */
  current: number | null = null;
  /** What the next stroke or click on the model is for: a target stroke, a colour, "like this part". */
  armed: Arm = null;
  looked = new Set<Stop>();
  /** The zones this model has surface in (at least 1% of its area), for the meter. */
  zones: string[] = ZONES;
  private ink = new Map<number, THREE.Group>();
  /** Each stroke's ink points (model space, lifted a hair) and the surface's normal under each, for `inkCheck`. */
  private inked = new Map<number, Place>();
  /** 💡 LIGHTLOOP: each line or loop placed all three ways (`placeStroke`), and the way the next one sits. */
  private places = new Map<number, Places>();
  adhereNext: Adhere = "drawn";
  private nextId = 1;
  private nextN = 1;
  private version = 0;
  private listeners = new Set<() => void>();
  private snap: Snap = { version: 0 };
  private boxB: { min: V3; max: V3 } = { min: [0, 0, 0], max: [1, 1, 1] };
  /** Half the model's diagonal, in model units: the drag handle's scale. */
  radius = 1;

  /** ✏️ MARKBOX: how the next stroke may join the last mark (`auto`: if it starts or ends where that one's line ends). */
  private joinMode: "auto" | "force" | "never" = "auto";
  /** ✏️ MARKUP3 (J, 8 Dec 19:58: "the markups should all be one thing and one prompt that I can turn into multiple notes
   *  with shift enter only … the next drawing would be considered a part of the new associated prompt/ note line"):
   *  every drawing joins the note being written until Shift+Enter; then the next drawing starts the next note, in the
   *  next colour, carrying the words typed for it meanwhile. */
  noteNext = false;
  pendingWords = "";
  private gatherOnce = false;
  /** 🖍 MARKNOTES: a send on its way, what was last said of one, and what the open panel adds to it (its note, pictures). */
  busy = false;
  said = "";
  sendWith: { note: string; shape?: (body: Record<string, unknown>) => Record<string, unknown>; onSent: () => void } | null = null;
  say(words: string) { this.said = words; this.changed(); }
  working(on: boolean, words?: string) { this.busy = on; if (words !== undefined) this.said = words; this.changed(); }
  /** The notes that went leave; one changed while they were on their way stays, as do words typed for the next. */
  sentOff(went: { c: Correction; words: string; strokes: number }[], spare: string) {
    for (const x of went) if (x.c.words === x.words && x.c.strokes.length === x.strokes) this.remove(x.c.n);
    if (spare && this.pendingWords.trim() === spare) { this.pendingWords = ""; this.noteNext = false; }
    if (!this.corrections.length && !this.pendingWords) this.clear(); else this.changed();
  }

  constructor(stage: ModelStage) {
    this.stage = stage;
  }

  /** ✏️ MARKBOX: still on the page (its canvas is). */
  alive() { return this.stage.renderer.domElement.isConnected; }

  /* -------------------------------------------------------------- the store, for React */
  subscribe = (f: () => void) => { this.listeners.add(f); return () => this.listeners.delete(f); };
  getSnapshot = () => this.snap;
  private changed() {
    this.version++;
    this.snap = { version: this.version };
    this.stage.dirty = true;
    for (const f of this.listeners) f();
  }

  /** A new model is open: the surface is built and the old mark-up is gone. */
  setModel(info: ModelInfo) {
    this.clear();
    this.model = info;
    this.surface = new Surface(this.stage.meshes());
    const b = this.surface.box;
    const lo = toBlender(b.min), hi = toBlender(b.max);
    this.boxB = { min: [Math.min(lo[0], hi[0]), Math.min(lo[1], hi[1]), Math.min(lo[2], hi[2])], max: [Math.max(lo[0], hi[0]), Math.max(lo[1], hi[1]), Math.max(lo[2], hi[2])] };
    this.radius = Math.max(b.getSize(new THREE.Vector3()).length() / 2, 1e-6);
    const area = new Map<string, number>();
    let total = 0;
    this.surface.forEachTriangle((c, n, a) => { const z = zoneOf(toBlender(c), toBlender(n), this.boxB); area.set(z, (area.get(z) ?? 0) + a); total += a; });
    this.zones = ZONES.filter((z) => (area.get(z) ?? 0) >= total * 0.01);
    joinLines(this);
    /* ✏️ MARKBOX Part 2 A: Mark up's pictures read this model by rendering it, not off a canvas that reads back blank. */
    /* ♊ NEONFIX: the reader is taken off again (here for the next model, and in `dispose`), so a closed model's
       canvas, stage and this mark-up are not held by the readers' list for good. */
    this.unread?.();
    this.unread = registerCanvasReader(this.stage.renderer.domElement, () => this.stage.snapshot());
    this.look();
    this.changed();
  }

  private unread: (() => void) | null = null;
  /** ♊ NEONFIX: the model is closed for good: its canvas is no longer read through this mark-up (`clear` keeps it: the model is still open). */
  dispose() {
    this.unread?.();
    this.unread = null;
  }

  setHash(hash: string, bytes?: number) {
    if (!this.model) return;
    this.model = { ...this.model, hash, ...(bytes ? { bytes } : {}) };
    this.changed();
  }

  clear() {
    for (const g of this.ink.values()) { this.stage.overlay.remove(g); disposeInk(g); }
    this.ink.clear();
    this.inked.clear();
    this.places.clear();
    this.worn.clear();
    this.corrections = [];
    this.current = null;
    this.armed = null;
    this.nextN = 1;
    this.noteNext = false;
    this.pendingWords = "";
    this.gatherOnce = false;
    this.thumbs.clear();
    this.looked = new Set();
    this.changed();
  }

  /** The camera moved: the angles it counts for are looked at. */
  look() {
    if (this.fade()) this.changed();
    const c = this.stage.cameraInfo();
    let more = false;
    for (const s of stopsOf(c.azimuth, c.polar)) if (!this.looked.has(s)) { this.looked.add(s); more = true; }
    if (more) this.changed();
  }

  /* -------------------------------------------------------------- anchoring */

  /** The camera as Blender takes it: place, aim, rotation, lens on a 36 mm sensor, and the picture's size. */
  camera(): Camera {
    const st = this.stage, cam = st.camera, t = st.controls.target;
    cam.updateMatrixWorld();
    const rot = new THREE.Matrix4().extractRotation(cam.matrixWorld);
    const rb = B.clone().multiply(rot);
    const q = new THREE.Quaternion().setFromRotationMatrix(rb);
    const e = new THREE.Euler().setFromRotationMatrix(rb, "ZYX");
    const el = st.renderer.domElement;
    const w = Math.max(1, Math.round(el.clientWidth)), h = Math.max(1, Math.round(el.clientHeight));
    const aspect = w / h, fovY = THREE.MathUtils.degToRad(cam.fov);
    const half = aspect >= 1 ? Math.atan(Math.tan(fovY / 2) * aspect) : fovY / 2;
    const info = st.cameraInfo();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    return {
      location: round3(toBlender(cam.position)), target: round3(toBlender(t)), up: round3(toBlender(up)),
      rotation_quaternion: [q.w, q.x, q.y, q.z].map((x) => Number(x.toFixed(5))) as Camera["rotation_quaternion"],
      rotation_euler: round3([e.x, e.y, e.z], 5),
      lens: Number((18 / Math.tan(half)).toFixed(2)), sensor_width: 36, fov_y: Number(cam.fov.toFixed(3)), resolution: [w, h],
      azimuth: info.azimuth, polar: info.polar, distance: info.distance, stop: stopName(info.azimuth, info.polar),
    };
  }

  private hit(x: number, y: number): SurfaceHit | null {
    return this.surface?.raycast(this.stage.rayAt(x, y)) ?? null;
  }

  private anchorOf(h: SurfaceHit): Anchor {
    const p = toBlender(h.point), n = toBlender(h.normal);
    const a: Anchor = { p: round3(p), n: round3(n, 3), part: partName(h.mesh), tri: h.tri, zone: zoneOf(p, n, this.boxB), on: true };
    if (quadBuilt(h.mesh)) a.quad = h.tri >> 1;
    return a;
  }

  /**
   * The hit nearest `from` (which misses) on the way to `to` (which hits): the model's outline between them, found by
   * halving the gap ten times (a tenth of a pixel on a 100 px gap).
   */
  private edgeBetween(from: Pt, to: Pt, toHit: SurfaceHit): { at: Pt; hit: SurfaceHit } {
    let lo = from, hi = to, best = toHit;
    for (let k = 0; k < 10; k++) {
      const mid: Pt = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2];
      const h = this.hit(mid[0], mid[1]);
      if (h) { hi = mid; best = h; } else lo = mid;
    }
    return { at: hi, hit: best };
  }

  /**
   * 💡 LIGHTLOOP: the stroke's points brought onto the model. A point drawn past the outline is brought in to the
   * nearest point of the outline (toward the stroke's own neighbours on the model, or its middle), so it never stands
   * out in the air. Where two neighbours lie far apart on the model (round a corner, from the edge to the face), the
   * screen between them is sampled again, so every stretch of ink runs over the surface. `from` is the drawn sample a
   * point stands for (-1 for one added between). Null when no point of the stroke is over the model.
   */
  private landStroke(samples: Pt[], hits: (SurfaceHit | null)[], closed: boolean): Landed[] | null {
    if (!hits.some(Boolean)) return null;
    const n = samples.length;
    const mid: Pt = [samples.reduce((a, p) => a + p[0], 0) / n, samples.reduce((a, p) => a + p[1], 0) / n];
    const midHit = this.hit(mid[0], mid[1]);
    const out: Landed[] = [];
    for (let i = 0; i < n; i++) {
      const s = samples[i]!, h = hits[i];
      if (h) { out.push({ at: s, hit: h, edge: false, from: i }); continue; }
      /* Toward the stroke's middle when that is on the model: points keep their order along the outline (no back and forth). */
      const towards: [Pt, SurfaceHit][] = midHit ? [[mid, midHit]] : [];
      if (!midHit) for (const dir of [-1, 1]) {
        for (let d = 1; d < n; d++) {
          let j = i + dir * d;
          if (closed) j = (j + n) % n; else if (j < 0 || j >= n) break;
          if (hits[j]) { towards.push([samples[j]!, hits[j]!]); break; }
        }
      }
      let best: { at: Pt; hit: SurfaceHit } | null = null, far = Infinity;
      for (const [q, qh] of towards) {
        const e = this.edgeBetween(s, q, qh);
        const dd = Math.hypot(e.at[0] - s[0], e.at[1] - s[1]);
        if (dd < far) { far = dd; best = e; }
      }
      if (best) out.push({ ...best, edge: true, from: i });
    }
    const gap = this.radius * 0.025;
    const fill = (a: Landed, b: Landed, depth: number): Landed[] => {
      if (depth > 5 || a.hit.point.distanceTo(b.hit.point) <= gap) return [];
      if (Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < 0.75) return [];
      const m: Pt = [(a.at[0] + b.at[0]) / 2, (a.at[1] + b.at[1]) / 2];
      const h = this.hit(m[0], m[1]);
      const moved = a.edge || b.edge || !!a.moved || !!b.moved;
      const c: Landed = h ? { at: m, hit: h, edge: false, from: -1, moved } : { ...this.edgeBetween(m, a.at, a.hit), edge: true, from: -1, moved };
      return [...fill(a, c, depth + 1), c, ...fill(c, b, depth + 1)];
    };
    const dense: Landed[] = [];
    out.forEach((p, i) => {
      dense.push(p);
      const next = out[i + 1] ?? (closed && out.length > 2 ? out[0] : undefined);
      if (next && dense.length < MAX_ANCHORS * 3) dense.push(...fill(p, next, 0));
    });
    return dense;
  }

  /**
   * 💡 LIGHTLOOP (J, 26 Nov 2026: "making sure they stay as read from the same camera angle i drew it from for most
   * accurate interpretation"): a line or loop placed all three ways at once, so a press switches between them without
   * drawing again. Every point of `drawn` and `hug` stays on its own ray from the drawing camera, so from there the
   * mark is exactly what was drawn; `surface` is on the model throughout. The ink is lifted a hair toward the camera
   * along its ray (not along the face), so lifting never moves it on the drawn view.
   */
  private placeStroke(samples: Pt[], closed: boolean): { places: Places; landed: Landed[] | null } {
    const st = this.stage, cam = st.camera;
    cam.updateMatrixWorld();
    const eye = cam.position.clone(), view = cam.getWorldDirection(new THREE.Vector3()), facing = view.clone().negate();
    const rays = samples.map(([x, y]) => st.rayAt(x, y));
    const hits = samples.map(([x, y]) => this.hit(x, y));
    const depthOf = (p: THREE.Vector3) => p.clone().sub(eye).dot(view);
    const onRay = (r: THREE.Ray, d: number) => r.origin.clone().addScaledVector(r.direction, d / Math.max(1e-6, r.direction.dot(view)));
    const lift = this.radius * 0.004;
    const lifted = (p: THREE.Vector3, r: THREE.Ray) => p.clone().addScaledVector(r.direction, -lift);
    /* The pane: facing the drawing camera, at the middle depth of what the stroke covers (else the model's middle). */
    const depths = hits.filter(Boolean).map((h) => depthOf(h!.point)).sort((a, b) => a - b);
    const paneDepth = depths.length ? depths[depths.length >> 1]! : depthOf(st.controls.target);
    const drawn: Place = { lifted: rays.map((r) => onRay(r, paneDepth)), normals: rays.map(() => facing.clone()) };
    const pane = { p: drawn.lifted[0]!.clone(), n: facing.clone() };
    const landed = this.landStroke(samples, hits, closed);
    let hug: Place = drawn, surface: Place = drawn;
    if (landed) {
      const edgeOf = new Map(landed.filter((l) => l.edge && l.from >= 0).map((l) => [l.from, l] as const));
      const h2: Place = { lifted: [], normals: [] };
      /* Beside the outline at the outline's depth, smoothed along each stretch drawn past it (a ribbed side's outline
         jumps in depth from rib to rib; the mark should not). */
      const raw = rays.map((_, i) => (edgeOf.get(i) ? depthOf(edgeOf.get(i)!.hit.point) : NaN));
      const smooth = raw.map((d, i) => {
        if (Number.isNaN(d)) return d;
        const win: number[] = [];
        for (let k = -3; k <= 3; k++) { const j = closed ? (i + k + raw.length) % raw.length : i + k; const v = raw[j]; if (v !== undefined && !Number.isNaN(v)) win.push(v); }
        return win.sort((a, b) => a - b)[win.length >> 1]!;
      });
      rays.forEach((r, i) => {
        const h = hits[i], e = edgeOf.get(i);
        if (h) { h2.lifted.push(lifted(h.point, r)); h2.normals.push(h.normal.clone()); }
        else if (e) { h2.lifted.push(lifted(onRay(r, smooth[i]!), r)); h2.normals.push(e.hit.normal.clone()); }
      });
      hug = h2;
      surface = { lifted: landed.map((l) => lifted(l.hit.point, st.rayAt(l.at[0], l.at[1]))), normals: landed.map((l) => l.hit.normal.clone()) };
    }
    const r = st.renderer.domElement.getBoundingClientRect();
    return {
      places: { drawn, hug, surface, surfaceMoved: landed ? landed.map((l) => l.edge || !!l.moved) : [], pane, eye: { pos: eye, target: st.controls.target.clone() }, screen: samples.map(([x, y]) => [(x - r.left) / r.width, (y - r.top) / r.height] as Pt), landed: !!landed },
      landed,
    };
  }

  /** Anchors along a stroke drawn on the screen (client coordinates): a line or loop's on the surface (`landStroke`); an arrow's head may stand in the air. */
  anchorStroke(points: Pt[], shape: Shape = "arrow"): { anchors: Anchor[]; lifted: THREE.Vector3[]; normals: THREE.Vector3[]; places?: Places } {
    let samples = along(points, 5);
    if (samples.length > MAX_ANCHORS) samples = thin(samples, MAX_ANCHORS).map(([x, y]) => [x, y] as Pt);
    const lift = this.radius * 0.004;
    if (shape !== "arrow") {
      const { places, landed } = this.placeStroke(samples, shape === "loop");
      const anchors: Anchor[] = landed
        ? landed.map((l) => { const a = this.anchorOf(l.hit); if (l.edge) a.edge = true; return a; })
        : places.drawn.lifted.map((p) => ({ p: round3(toBlender(p)), n: round3(toBlender(places.pane.n), 3), part: "", tri: -1, zone: "outside the model", on: false }));
      return { anchors, lifted: places.drawn.lifted, normals: places.drawn.normals, places };
    }
    const hits = samples.map(([x, y]) => this.hit(x, y));
    const firstHit = hits.find(Boolean);
    const cam = this.stage.camera;
    const view = cam.getWorldDirection(new THREE.Vector3());
    const anchors: Anchor[] = [], lifted: THREE.Vector3[] = [], normals: THREE.Vector3[] = [];
    samples.forEach(([x, y], i) => {
      const h = hits[i];
      if (h) {
        anchors.push(this.anchorOf(h));
        lifted.push(h.point.clone().addScaledVector(h.normal, lift));
        normals.push(h.normal.clone());
        return;
      }
      /* Off the model: on the plane through the nearest hit (or the model's middle), facing the camera. */
      let near: SurfaceHit | null = null;
      for (let d = 1; d < hits.length && !near; d++) near = hits[i - d] ?? hits[i + d] ?? null;
      const through = (near ?? firstHit)?.point ?? this.stage.controls.target.clone();
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(view.clone().negate(), through);
      const at = this.stage.rayAt(x, y).intersectPlane(plane, new THREE.Vector3()) ?? through.clone();
      const p = toBlender(at), n = toBlender(view.clone().negate());
      anchors.push({ p: round3(p), n: round3(n, 3), part: near ? partName(near.mesh) : "", tri: -1, zone: "outside the model", on: false });
      lifted.push(at);
      normals.push(view.clone().negate());
    });
    return { anchors, lifted, normals };
  }

  /** Every face whose surface shows inside a loop, sampled on a grid of a few hundred rays, most covered first. */
  facesIn(points: Pt[]): FaceHit[] {
    const b = boxOf(points);
    const step = Math.max(2, Math.sqrt((b.w * b.h) / 400));
    const found = new Map<string, FaceHit>();
    for (let y = b.y + step / 2; y < b.y + b.h; y += step) for (let x = b.x + step / 2; x < b.x + b.w; x += step) {
      if (!inside([x, y], points)) continue;
      const h = this.hit(x, y);
      if (!h) continue;
      const key = `${this.surface!.meshes.indexOf(h.mesh)}:${h.tri}`;
      const f = found.get(key);
      if (f) { f.hits++; continue; }
      const tri = this.surface!.triangle(h.mesh, h.tri);
      const centre = toBlender(tri?.centre ?? h.point), normal = toBlender(h.normal);
      const face: FaceHit = { part: partName(h.mesh), tri: h.tri, centre: round3(centre), normal: round3(normal, 3), zone: zoneOf(centre, normal, this.boxB), hits: 1 };
      if (quadBuilt(h.mesh)) face.quad = h.tri >> 1;
      found.set(key, face);
    }
    return [...found.values()].sort((a, b2) => b2.hits - a.hits).slice(0, MAX_FACES);
  }

  /**
   * A stroke J drew (client coordinates): anchored, drawn on the model, and made a correction of its own, or the
   * target of the correction the strip armed for one.
   */
  projectedStroke(id:number):Pt[]{
    return (this.inked.get(id)?.lifted??[]).map(p=>this.stage.toScreen(p)).filter(p=>p.front).map(p=>[p.x,p.y]);
  }

  addStroke(points: Pt[], tool: "draw" | "arrow", brush?:Stroke["brush"]): Stroke | null {
    if (!this.surface || points.length < 2) return null;
    const shape: Shape = tool === "arrow" ? "arrow" : brush?.tool==="Rectangle"||brush?.tool==="Ellipse"||isClosed(points) ? "loop" : "line";
    const { anchors, lifted, normals, places } = this.anchorStroke(points, shape);
    const faces = shape === "loop" ? this.facesIn(points) : [];
    const zones = leadingZones(shape === "loop" && faces.length ? faces.flatMap((f) => Array(f.hits).fill(f.zone) as string[]) : anchors.filter((a) => a.on).map((a) => a.zone));
    const parts = leadingZones(shape === "loop" && faces.length ? faces.map((f) => f.part) : anchors.filter((a) => a.on).map((a) => a.part), 4);
    const el = this.stage.renderer.domElement.getBoundingClientRect();
    const screen = thin(points, 160).map(([x, y]) => [Number(((x - el.left) / el.width).toFixed(4)), Number(((y - el.top) / el.height).toFixed(4))] as [number, number]);
    const armed = this.armed?.kind === "target" ? this.corrections.find((c) => c.n === this.armed!.correction) : undefined;
    const stroke: Stroke = { brush, id: this.nextId++, shape, role: armed ? "target" : "mark", screen, anchors, faces, parts, zones, camera: this.camera() };
    /* ✏️ MARKBOX: where the take was when it was drawn (the restore keeps the one it was drawn at). */
    const tt = this.stage.takeTime?.();
    if (tt) stroke.take = { time: Number(tt.time.toFixed(3)), frame: tt.frame, frames: tt.frames, fps: tt.fps, paused: tt.paused };
    /* 👁 SIGHT (J via CONTACT's notes: "markups record the fields"): which shown sense fields the ink crosses. */
    const touched = this.stage.senseFieldsAt?.(screen);
    if (touched?.length) stroke.fields = touched;
    if (places) { stroke.adhere = this.adhereNext; stroke.pane = { p: round3(toBlender(places.pane.p)), n: round3(toBlender(places.pane.n), 3) }; this.places.set(stroke.id, places); }

    if (armed) {
      armed.strokes.push(stroke);
      armed.toward = shape === "arrow" ? this.arrowToward(stroke) ?? { kind: "stroke", stroke: stroke.id, where: whereWords(stroke) } : { kind: "stroke", stroke: stroke.id, where: whereWords(stroke) };
      this.armed = null;
      this.current = armed.n;
      this.place(stroke, armed.n, { lifted, normals });
    } else if (this.joinOnto(stroke, el)) {
      /* ✏️ MARKBOX: it carries on the last mark's line (or closes it into a shape): one mark, drawn in its colour. */
      const c = this.corrections.at(-1)!;
      this.current = c.n;
      this.place(stroke, c.n, { lifted, normals });
    } else if (this.gatherInto(shape)) {
      /* ✏️ MARKUP3: one note, many drawings: this one is the current note's too, in its colour. */
      const c = this.gatherInto(shape)!;
      this.gatherOnce = false;
      c.strokes.push(stroke);
      this.current = c.n;
      this.place(stroke, c.n, { lifted, normals });
    } else {
      if (this.corrections.length >= MAX_CORRECTIONS) return null;
      const c: Correction = { n: this.nextN++, strokes: [stroke], words: this.laying ? "" : this.pendingWords };
      this.noteNext = false;
      this.pendingWords = "";
      /* An arrow says move, this far, this way, until J says otherwise. */
      if (shape === "arrow") {
        const t = this.arrowToward(stroke);
        if (t) { c.verb = "move"; c.toward = t; c.amount = { kind: "distance", value: Number(this.arrowLength(stroke).toFixed(3)), unit: "units" }; }
      }
      this.corrections.push(c);
      this.current = c.n;
      this.place(stroke, c.n, { lifted, normals });
      /* 📍 MARKTIME: the view and frame J paused on, as its pin's picture (once the ink is in the frame). */
      if (stroke.take && !this.laying && typeof requestAnimationFrame === "function") requestAnimationFrame(() => void this.keepThumb(c.n));
    }
    this.changed();
    return stroke;
  }

  /**
   * 🎯 SANDSELECT (J, 10 Dec: "a selection tool that lets me select things"): a picked thing as its own mark: the box
   * round it drawn in the mark's colour, its words the thing's ("Marked the oak tree (58 blocks)"), the camera and take
   * kept as for a drawn line. `box` in the stage's space (y up); `screen` the box's outline on the screen (client px).
   */
  addPick(p: { what: string; kind: string; box: THREE.Box3; blocks?: number; parts?: string[]; obj?: THREE.Object3D; cells?: readonly (readonly number[])[] }, screen: Pt[]): Stroke | null {
    if (this.corrections.length >= MAX_CORRECTIONS || p.box.isEmpty()) return null;
    const el = this.stage.renderer.domElement.getBoundingClientRect();
    const a = toBlender(p.box.min), b = toBlender(p.box.max);
    const box = { min: round3([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])]), max: round3([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])]) };
    const picked = { what: p.what.slice(0, 120), kind: p.kind, box, ...(p.blocks ? { blocks: p.blocks } : {}), ...(p.parts?.length ? { parts: p.parts.slice(0, 6) } : {}) };
    const fr = screen.map(([x, y]) => [Number(((x - el.left) / el.width).toFixed(4)), Number(((y - el.top) / el.height).toFixed(4))] as [number, number]);
    const stroke: Stroke = { id: this.nextId++, shape: "loop", role: "mark", screen: fr, anchors: boxAnchors(picked), faces: [], parts: picked.parts ?? [], zones: [], camera: this.camera(), picked };
    const tt = this.stage.takeTime?.();
    if (tt) stroke.take = { time: Number(tt.time.toFixed(3)), frame: tt.frame, frames: tt.frames, fps: tt.fps, paused: tt.paused };
    const c: Correction = { n: this.nextN++, strokes: [stroke], words: this.laying ? "" : this.pendingWords };
    this.noteNext = false;
    this.pendingWords = "";
    this.corrections.push(c);
    this.current = c.n;
    /* 🖍 MARKNOTES: it wears the selection's own look (J, 13 Dec), not a wire box; laid again after a reload, its part is found by name. */
    this.worn.set(stroke.id, { box: p.box.clone(), obj: p.obj ?? (picked.parts?.[0] ? this.stage.root?.getObjectByName(picked.parts[0]) : undefined), cells: p.cells });
    /* the box's corners, for where the words stand */
    const { min: m, max: x } = p.box;
    const at = (i: number, j: number, k: number) => new THREE.Vector3(i ? x.x : m.x, j ? x.y : m.y, k ? x.z : m.z);
    const path = [at(0, 0, 0), at(1, 0, 0), at(1, 0, 1), at(0, 0, 1), at(0, 0, 0), at(0, 1, 0), at(1, 1, 0), at(1, 0, 0), at(1, 1, 0), at(1, 1, 1), at(1, 0, 1), at(1, 1, 1), at(0, 1, 1), at(0, 0, 1), at(0, 1, 1), at(0, 1, 0)];
    const own = { lifted: path, normals: path.map(() => new THREE.Vector3(0, 1, 0)) };
    this.draw(stroke, own.lifted, c.n, true);
    this.inked.set(stroke.id, own);
    this.fade();
    if (stroke.take && !this.laying && typeof requestAnimationFrame === "function") requestAnimationFrame(() => void this.keepThumb(c.n));
    this.changed();
    return stroke;
  }

  private worn = new Map<number, Parameters<typeof pickSkin>[0]>();

  /* -------------------------------------------------------------- 📍 MARKTIME: the marks on the timeline */

  /** Laying kept marks again (a reload): their pictures are not taken from the frame the take is on now. */
  private laying = false;
  /** Each mark's small picture as drawn (this visit only; a kept mark makes one from its camera when first asked). */
  private thumbs = new Map<number, string>();

  private async keepThumb(n: number) {
    if (this.thumbs.has(n) || !this.get(n)) return;
    try {
      const p = await shrink(this.stage.snapshot(), 260);
      if (p && this.get(n)) this.thumbs.set(n, `data:${p.mime};base64,${p.data}`);
    } catch { /* no picture: the card shows the words only */ }
  }

  /** A mark's picture for its pin's card: the one taken as it was drawn, else its view now from its camera. */
  async thumbOf(n: number): Promise<string | null> {
    const had = this.thumbs.get(n);
    if (had) return had;
    const c = this.get(n);
    if (!c) return null;
    const p = await this.picture(c, 260).catch(() => null);
    if (!p) return null;
    const url = `data:${p.mime};base64,${p.data}`;
    this.thumbs.set(n, url);
    return url;
  }

  /**
   * 📍 MARKTIME (J, 1 Dec 2026: "make them tagged little arrows or cards onto the timeline when i paused to mark it"):
   * one pin per mark and frame it was drawn at, in the take's own seconds; marks on a still model have none.
   */
  pins(): { correction: number; stroke: number; time: number; frame: number; color: string; words: string }[] {
    const out: { correction: number; stroke: number; time: number; frame: number; color: string; words: string }[] = [];
    for (const c of this.corrections) {
      const seen = new Set<number>();
      for (const s of c.strokes) {
        if (!s.take || seen.has(s.take.frame)) continue;
        seen.add(s.take.frame);
        out.push({ correction: c.n, stroke: s.id, time: s.take.time, frame: s.take.frame, color: this.colourOf(c.n), words: c.words || "" });
      }
    }
    return out;
  }

  /**
   * ✏️ MARKBOX (J, 28 Nov 2026: "these three drawings are all supposed to be combined I want that to be an automated
   * assumption if it forms a shape or i can continue from a line where i left off"): a line drawn from the same view
   * that starts or ends where the last mark's line ends joins that mark; when its other end meets the line's other end
   * the mark is a closed shape, and the faces inside it are gathered as a loop's are. An undo splits it off again.
   */
  private joinOnto(stroke: Stroke, el: DOMRect): boolean {
    const mode = this.joinMode;
    if (mode === "never" || stroke.shape === "arrow") return false;
    const c = this.corrections.at(-1);
    if (!c || c.joined?.closed || c.strokes.some((s) => s.shape !== "line" || s.role !== "mark")) return false;
    if (stroke.shape !== "line" && mode !== "force") return false;
    const first = c.strokes[0]!;
    const same = Math.hypot(...first.camera.location.map((v, i) => v - stroke.camera.location[i]!)) <= this.radius * 0.002
      && Math.hypot(...first.camera.target.map((v, i) => v - stroke.camera.target[i]!)) <= this.radius * 0.002;
    if (!same && mode !== "force") return false;
    const px = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * el.width, (a[1] - b[1]) * el.height);
    const near = Math.max(18, Math.min(el.width, el.height) * 0.04);
    const poly = joinedPoly(c.strokes);
    const ends = [poly[0]!, poly[poly.length - 1]!];
    const mine = [stroke.screen[0]!, stroke.screen[stroke.screen.length - 1]!];
    const touch = mine.map((m) => Math.min(px(m, ends[0]!), px(m, ends[1]!)));
    if (mode !== "force" && Math.min(...touch) > near) return false;
    stroke.joined = true;
    c.strokes.push(stroke);
    const all = joinedPoly(c.strokes);
    const closed = px(all[0]!, all[all.length - 1]!) <= near;
    c.joined = { closed };
    if (closed) {
      const faces = this.facesIn(all.map(([fx, fy]) => [el.left + fx * el.width, el.top + fy * el.height] as Pt));
      if (faces.length) c.joined.faces = faces;
    }
    return true;
  }

  /** ✏️ MARKUP3: the note a new drawing joins (the last note, while it is the one being written), or none. */
  private gatherInto(shape: Shape): Correction | undefined {
    const last = this.corrections.at(-1);
    if (!last) return undefined;
    if (this.gatherOnce) return last;
    if (this.laying || this.noteNext || shape === "arrow" || this.current !== last.n) return undefined;
    return last;
  }

  /** ✏️ MARKUP3: Shift+Enter: the note being written is done; the next drawing (and the words typed now) start the next. */
  nextNote() {
    if (!this.corrections.length || this.noteNext) return;
    this.noteNext = true;
    this.pendingWords = "";
    this.changed();
  }
  /** ✏️ MARKUP3: the colour the next note will be drawn and written in. */
  nextColour() { return this.colourOf(this.nextN); }
  setPendingWords(w: string) { this.pendingWords = w.slice(0, 500); this.changed(); }

  private arrowLength(s: Stroke): number {
    const a = s.anchors[0]?.p, b = s.anchors[s.anchors.length - 1]?.p;
    return a && b ? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) : 0;
  }

  private arrowToward(s: Stroke): Toward | null {
    const a = s.anchors[0]?.p, b = s.anchors[s.anchors.length - 1]?.p;
    if (!a || !b) return null;
    const v: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(...v);
    if (len < 1e-6) return null;
    return { kind: "direction", vector: round3([v[0] / len, v[1] / len, v[2] / len], 3), words: directionWords(v) };
  }

  /** 📝 NOTES (J, 10 Dec: "every time i prompt in the markup its red text … a coordinated color for each"): a model note
   *  wears its letter's colour, the letters running on after the Builder's marks (noteInks), not a red 1 every time. */
  inkOf(n: number) {
    return noteInk(useNoteBase.getState().marks + n - 1);
  }
  private colourOf(n: number) {
    return this.inkOf(n);
  }
  /** 📝 NOTES: the number the next note will have (its letter follows from it). */
  get upcoming() { return this.nextN; }
  /** 📝 NOTES: every stroke drawn again in its note's colour now (after J changed a letter's colour). */
  recolour() {
    for (const c of this.corrections) for (const s of c.strokes) { const at = this.inked.get(s.id); if (at) this.place(s, c.n, at); }
    this.changed();
  }

  /** Draws a stroke the way it adheres (its place for that mode, or the arrow's own points). */
  private place(s: Stroke, n: number, own: Place) {
    const pl = this.places.get(s.id);
    const at = pl && s.adhere ? pl[s.adhere] : own;
    const old = this.ink.get(s.id);
    if (old) { this.stage.overlay.remove(old); disposeInk(old); }
    this.draw(s, at.lifted, n, s.adhere === "drawn");
    this.inked.set(s.id, at);
    this.fade();
  }

  /**
   * How the current correction's lines and loops sit, and every one drawn after (J: "a lot of control as to how they
   * adhere"). Kept for the next stroke, so a choice holds until changed.
   */
  setAdhere(mode: Adhere, n: number | null = this.current) {
    this.adhereNext = mode;
    const c = n !== null ? this.get(n) : undefined;
    if (c) for (const s of c.strokes) if (s.adhere) { s.adhere = mode; this.place(s, c.n, this.inked.get(s.id) ?? { lifted: [], normals: [] }); }
    this.changed();
  }

  /** The current correction's way of sitting (its first line or loop's), else the next stroke's. */
  adhereOf(n: number | null = this.current): Adhere {
    const c = n !== null ? this.get(n) : undefined;
    return c?.strokes.find((s) => s.adhere)?.adhere ?? this.adhereNext;
  }

  /**
   * An "as drawn" mark turned away from fades (it reads right only from where it was drawn) and offers its way back
   * (`backTo`): whole up to 30° from its camera, a fifth by 75°.
   */
  fade() {
    const now = this.stage.camera.position.clone().sub(this.stage.controls.target).normalize();
    let any = false;
    for (const c of this.corrections) for (const s of c.strokes) {
      const pl = this.places.get(s.id), g = this.ink.get(s.id);
      if (!pl || !g) continue;
      const k = s.adhere === "drawn" ? drawnFacing(pl, now) : 1;
      const faded = k < 0.99;
      if (faded !== !!g.userData.faded) any = true;
      g.userData.faded = faded;
      setInkOpacity(g, k);
    }
    return any;
  }

  /** The faded "as drawn" marks and where each one's way back sits on the screen (client coordinates). */
  awayMarks(): { stroke: number; correction: number; x: number; y: number; color: string; views: number }[] {
    const out: { stroke: number; correction: number; x: number; y: number; color: string; views: number }[] = [];
    for (const c of this.corrections) for (const s of c.strokes) {
      const g = this.ink.get(s.id), pl = this.places.get(s.id);
      if (!g?.userData.faded || !pl) continue;
      const mid = pl.drawn.lifted.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, pl.drawn.lifted.length));
      const sc = this.stage.toScreen(mid);
      out.push({ stroke: s.id, correction: c.n, x: sc.x, y: sc.y, color: this.colourOf(c.n), views: s.views?.length ?? 0 });
    }
    return out;
  }

  /**
   * ✏ MARKPROMPT (J, 29 Nov 2026: "prompt boxes should open in 3d space like how the lines do"): where each mark's
   * words box sits, client coordinates: beside its first stroke's ink, in the scene, so it turns with the model.
   * `away` while that stroke reads wrong from here (its way back is the box's own button). Off screen: left out.
   */
  wordSpots(): { correction: number; stroke: number; x: number; y: number; x0: number; y0: number; y1: number; color: string; away: boolean; take?: { time: number; frame: number } }[] {
    const out: { correction: number; stroke: number; x: number; y: number; x0: number; y0: number; y1: number; color: string; away: boolean; take?: { time: number; frame: number } }[] = [];
    for (const c of this.corrections) {
      const s = c.strokes[0];
      if (!s) continue;
      const pts = this.inked.get(s.id)?.lifted.length ? this.inked.get(s.id)!.lifted : this.places.get(s.id)?.drawn.lifted ?? [];
      if (!pts.length) continue;
      /* The rightmost point on screen: the box opens to its right, clear of the ink. */
      let best: { x: number; y: number } | null = null, x0 = Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) { const sc = this.stage.toScreen(p); if (!sc.front) continue; x0 = Math.min(x0, sc.x); y0 = Math.min(y0, sc.y); y1 = Math.max(y1, sc.y); if (!best || sc.x > best.x) best = sc; }
      if (!best) continue;
      out.push({ correction: c.n, stroke: s.id, x: best.x, y: best.y, x0, y0, y1, color: this.colourOf(c.n), away: !!this.ink.get(s.id)?.userData.faded, ...(s.take ? { take: { time: s.take.time, frame: s.take.frame } } : {}) });
    }
    return out;
  }

  /**
   * The way back: the camera exactly where a stroke was drawn from, and (✏ MARKPROMPT, J: "view it as i drew it so
   * the prompt matches") the take held on the frame it was drawn at.
   */
  backTo(stroke: number) {
    const pl = this.places.get(stroke);
    if (!pl) return;
    this.stage.setView(pl.eye.pos, pl.eye.target);
    const take = this.strokeOf(stroke)?.take;
    if (take && typeof this.stage.seek === "function") {
      this.stage.seek(take.time);
      this.stage.paused = true;
      this.stage.dirty = true;
    }
    this.fade();
    this.changed();
  }

  private strokeOf(id: number): Stroke | undefined {
    for (const c of this.corrections) for (const s of c.strokes) if (s.id === id) return s;
    return undefined;
  }

  /**
   * 🎯 MARKVIEW: the camera as it is now, and the mark's ink as it lies on the screen from here, added to the mark as
   * one more view (J: "ADDS the angle … to give a 2nd layer of depth"). The drawn view stays first; at most six more.
   */
  addView(stroke: number): number {
    const s = this.strokeOf(stroke);
    if (!s) return 0;
    const views = (s.views ??= []);
    if (views.length >= 6) return views.length;
    this.stage.camera.updateMatrixWorld();
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    const ink = this.inked.get(stroke)?.lifted ?? [];
    const screen = ink.map((p) => { const sc = this.stage.toScreen(p); return [Number(((sc.x - r.left) / r.width).toFixed(4)), Number(((sc.y - r.top) / r.height).toFixed(4))] as [number, number]; });
    views.push({ camera: this.camera(), screen });
    this.changed();
    return views.length;
  }

  /** 🎯 MARKVIEW: the camera to one of the views J added to a mark (0 = the first added). */
  goView(stroke: number, at: number) {
    const v = this.strokeOf(stroke)?.views?.[at];
    if (!v) return;
    this.stage.setView(fromBlender(v.camera.location), fromBlender(v.camera.target));
    this.fade();
    this.changed();
  }

  /** 🎯 MARKVIEW: the added views of a stroke, for the dots beside its way back. */
  viewsOf(stroke: number): number {
    return this.strokeOf(stroke)?.views?.length ?? 0;
  }

  /**
   * 🎯 MARKVIEW part 3: the unsent mark-up as plain data, to keep across a reload (`restore` puts it back). Each
   * stroke keeps its screen points and drawing camera, so it is laid again exactly as it was drawn.
   */
  saved(): { corrections: Correction[]; adhere: Adhere; pending?: string } {
    return { corrections: JSON.parse(JSON.stringify(this.corrections)) as Correction[], adhere: this.adhereNext, ...(this.noteNext && this.pendingWords.trim() ? { pending: this.pendingWords } : {}) };
  }

  /** Lays a kept mark-up again: each stroke redrawn from its own camera, its added views, chips and words put back. */
  restore(kept: { corrections: Correction[]; adhere?: Adhere; pending?: string } | null) {
    if (!kept?.corrections?.length || !this.surface) return;
    const st = this.stage;
    const keep = { pos: st.camera.position.clone(), target: st.controls.target.clone() };
    const r = st.renderer.domElement.getBoundingClientRect();
    this.laying = true;
    try {
      for (const was of kept.corrections) {
        let n: number | null = null;
        for (const s of was.strokes) {
          if (!s.camera || !s.screen?.length) continue;
          st.setView(fromBlender(s.camera.location), fromBlender(s.camera.target));
          st.camera.updateMatrixWorld();
          /* 🎯 SANDSELECT: a picked thing is laid again from its box, as its own mark. */
          if (s.picked) {
            if (n !== null) continue;
            const box = new THREE.Box3().setFromPoints([fromBlender(s.picked.box.min), fromBlender(s.picked.box.max)]);
            const made = this.addPick({ ...s.picked, box }, s.screen.map(([fx, fy]) => [r.left + fx * r.width, r.top + fy * r.height] as Pt));
            if (!made) continue;
            made.camera = s.camera;
            if (s.take) made.take = s.take; else delete made.take;
            n = this.current;
            continue;
          }
          if (s.adhere) this.adhereNext = s.adhere;
          if (n === null) this.gatherOnce = false;
          this.joinMode = n === null ? "never" : s.joined ? "force" : "auto";
          if (n !== null && !s.joined) { if (s.role === "target") this.armed = { kind: "target", correction: n }; else this.gatherOnce = true; }
          const made = this.addStroke(s.screen.map(([fx, fy]) => [r.left + fx * r.width, r.top + fy * r.height] as Pt), s.shape === "arrow" ? "arrow" : "draw", s.brush);
          if (!made) continue;
          if (s.views?.length) made.views = s.views;
          if (s.take) made.take = s.take; else delete made.take;
          if (n === null) n = this.current;
        }
        const c = n !== null ? this.get(n) : undefined;
        /* 🖍 MARKNOTES: a mark that no longer lays keeps its place in the list, its words and its data; only its ink is missing. */
        if (!c) { if (was.strokes?.[0]?.camera) this.corrections.push({ ...was, n: this.nextN++, strokes: was.strokes.map((s) => ({ ...s, id: this.nextId++ })) }); continue; }
        if (was.verb) c.verb = was.verb;
        if (was.amount) c.amount = was.amount;
        if (was.toward && was.toward.kind !== "stroke") c.toward = was.toward;
        c.words = was.words ?? "";
        if (was.sentence) c.sentence = was.sentence;
        if (was.stretch) c.stretch = was.stretch;
        if (was.colour) c.colour = was.colour;
        if (was.pics?.length) c.pics = was.pics;
      }
    } finally {
      this.laying = false;
      this.joinMode = "auto";
      this.gatherOnce = false;
      this.armed = null;
      this.adhereNext = kept.adhere ?? this.adhereNext;
      if (kept.pending && this.corrections.length) { this.noteNext = true; this.pendingWords = kept.pending; }
      st.setView(keep.pos, keep.target);
      this.fade();
      this.changed();
    }
  }

  /**
   * 💡 LIGHTLOOP's check of the drawn view: from the camera a stroke was drawn from, how far (px) each of its points
   * lands from where it was drawn, for every mode. `surface` points drawn past the outline land on the outline, so
   * they are counted apart (`moved`). The camera goes back after.
   */
  drawnCheck(stroke: number): Record<Adhere, { points: number; worstPx: number; moved: number; movedPx: number }> | null {
    const pl = this.places.get(stroke), st = this.stage;
    if (!pl) return null;
    const keep = { pos: st.camera.position.clone(), target: st.controls.target.clone() };
    st.setView(pl.eye.pos, pl.eye.target);
    st.camera.updateMatrixWorld();
    const r = st.renderer.domElement.getBoundingClientRect();
    const drawnPx = pl.screen.map(([fx, fy]) => [r.left + fx * r.width, r.top + fy * r.height] as Pt);
    const anchors = this.corrections.flatMap((c) => c.strokes).find((s) => s.id === stroke)?.anchors ?? [];
    const toLine = (x: number, y: number) => { let d = Infinity; for (let k = 0; k + 1 < drawnPx.length; k++) d = Math.min(d, segDist(x, y, drawnPx[k]!, drawnPx[k + 1]!)); return drawnPx.length === 1 ? Math.hypot(x - drawnPx[0]![0], y - drawnPx[0]![1]) : d; };
    const out = {} as Record<Adhere, { points: number; worstPx: number; moved: number; movedPx: number }>;
    for (const m of ADHERE) {
      const pts = pl[m].lifted.map((p) => st.toScreen(p));
      let worst = 0, moved = 0, movedPx = 0;
      pts.forEach((p, i) => {
        /* drawn and hug keep one point per drawn sample, in order; surface's are matched to the nearest drawn point. */
        const d = m === "surface" || pts.length !== drawnPx.length
          ? toLine(p.x, p.y)
          : Math.hypot(p.x - drawnPx[i]![0], p.y - drawnPx[i]![1]);
        if (m === "surface" && (pl.surfaceMoved[i] ?? anchors[i]?.edge)) { moved++; movedPx = Math.max(movedPx, d); } else worst = Math.max(worst, d);
      });
      out[m] = { points: pts.length, worstPx: Number(worst.toFixed(3)), moved, movedPx: Number(movedPx.toFixed(2)) };
    }
    st.setView(keep.pos, keep.target);
    this.fade();
    return out;
  }

  /** For the check: how far the "as drawn" ink is from its pane (model units; 0 = flat on it). */
  paneCheck(stroke: number): number | null {
    const pl = this.places.get(stroke);
    if (!pl) return null;
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(pl.pane.n, pl.pane.p);
    return Number(Math.max(...pl.drawn.lifted.map((p) => Math.abs(plane.distanceToPoint(p)))).toFixed(6));
  }

  /** The strokes and their ways of sitting, for the checks. */
  strokeIds(): { id: number; correction: number; adhere?: Adhere; shape: Shape }[] {
    return this.corrections.flatMap((c) => c.strokes.map((s) => ({ id: s.id, correction: c.n, adhere: s.adhere, shape: s.shape })));
  }

  private draw(s: Stroke, lifted: THREE.Vector3[], n: number, onTop = false) {
    const pick = s.picked ? this.worn.get(s.id) : undefined;
    const g = pick ? pickSkin(pick) : inkObject(lifted, { width:s.brush?.width, color: s.brush?.color??this.colourOf(n), arrow: s.shape === "arrow", closed: s.shape === "loop", head: this.radius * 0.06, onTop });
    g.userData = { ...g.userData, stroke: s.id, correction: n };
    this.ink.set(s.id, g);
    this.stage.overlay.add(g);
  }

  /** The points a stroke's line is drawn through, in model space (for the checks). */
  inkPoints(id: number): V3[] {
    const g = this.ink.get(id);
    const line = g?.children[1] as unknown as { geometry?: { attributes?: { instanceStart?: THREE.InterleavedBufferAttribute; instanceEnd?: THREE.InterleavedBufferAttribute } } } | undefined;
    const a = line?.geometry?.attributes?.instanceStart, b = line?.geometry?.attributes?.instanceEnd;
    if (!a || !b || !a.count) return [];
    /* A fat line keeps segments: each one's start, and the last one's end. */
    const out: V3[] = [];
    for (let i = 0; i < a.count; i++) out.push(round3(toBlender(new THREE.Vector3(a.getX(i), a.getY(i), a.getZ(i)))));
    const k = a.count - 1;
    out.push(round3(toBlender(new THREE.Vector3(b.getX(k), b.getY(k), b.getZ(k)))));
    return out;
  }

  /**
   * 💡 LIGHTLOOP's check, from the camera as it is now: how far each ink point is from the surface (along its normal,
   * else the nearest of a few directions), in model units and as a share of the model's size, and how many land on
   * the screen outside the model's outline (no surface under them within `tolerance` px).
   */
  inkCheck(tolerance = 2): { points: number; worst: number; worstShare: number; outside: number; edge: number } {
    let points = 0, worst = 0, outside = 0, edge = 0;
    if (!this.surface) return { points, worst, worstShare: 0, outside, edge };
    const reach = this.radius * 0.05;
    const ring: [number, number][] = [[0, 0], [tolerance, 0], [-tolerance, 0], [0, tolerance], [0, -tolerance]];
    for (const c of this.corrections) for (const s of c.strokes) {
      edge += s.anchors.filter((a) => a.edge).length;
      const ink = this.inked.get(s.id);
      if (!ink) continue;
      ink.lifted.forEach((p, i) => {
        points++;
        const d = this.surface!.distance(p, reach);
        worst = Math.max(worst, d);
        const sc = this.stage.toScreen(p);
        if (!ring.some(([dx, dy]) => this.hit(sc.x + dx, sc.y + dy))) outside++;
      });
    }
    const w = Number.isFinite(worst) ? worst : reach;
    return { points, worst: Number(w.toFixed(5)), worstShare: Number((w / this.radius).toFixed(5)), outside, edge };
  }

  /* -------------------------------------------------------------- the strip's chips */

  get(n: number) { return this.corrections.find((c) => c.n === n); }
  private edit(n: number, f: (c: Correction) => void) { const c = this.get(n); if (c) { f(c); this.changed(); } }
  setVerb(n: number, v: Verb | undefined) {
    this.edit(n, (c) => {
      const before = c.verb;
      c.verb = c.verb === v ? undefined : v;
      /* An amount of another kind (a scale for a distance) does not carry over. */
      if (c.amount && before !== c.verb && c.amount.kind !== "words") {
        const scale = c.verb === "bigger" || c.verb === "smaller";
        if ((c.amount.kind === "scale") !== scale) c.amount = undefined;
      }
    });
  }
  setAmount(n: number, a: Amount | undefined) { this.edit(n, (c) => { c.amount = a; }); }
  setToward(n: number, t: Toward | undefined) { this.edit(n, (c) => { c.toward = t; }); }
  setWords(n: number, w: string) { this.edit(n, (c) => { c.words = w.slice(0, 500); }); }
  /** 🖼 PROMPTPICS3: J's pictures on a mark's words. */
  addPics(n: number, pics: NonNullable<Correction["pics"]>) { this.edit(n, (c) => { c.pics = [...(c.pics ?? []), ...pics].slice(0, 4); }); }
  dropPic(n: number, tag: number) { this.edit(n, (c) => { const left = (c.pics ?? []).filter((p) => p.tag !== tag); if (left.length) c.pics = left; else delete c.pics; }); }
  /** J's own wording of the sentence; empty puts the made one back. */
  setSentence(n: number, s: string) { this.edit(n, (c) => { c.sentence = s.trim() && s.trim() !== autoSentence(c) ? s.slice(0, 600) : undefined; }); }
  select(n: number | null) { this.current = n; this.armed = null; this.changed(); }
  arm(a: Arm) { this.armed = a; this.changed(); }

  remove(n: number) {
    const c = this.get(n);
    if (!c) return;
    this.thumbs.delete(n);
    for (const s of c.strokes) { const g = this.ink.get(s.id); if (g) { this.stage.overlay.remove(g); disposeInk(g); this.ink.delete(s.id); } this.inked.delete(s.id); this.places.delete(s.id); this.worn.delete(s.id); }
    this.corrections = this.corrections.filter((x) => x !== c);
    if (this.current === n) this.current = this.corrections.at(-1)?.n ?? null;
    if (this.armed?.correction === n) this.armed = null;
    this.changed();
  }

  undo() {
    const c = this.corrections.at(-1);
    if (!c) return;
    const last = c.strokes.at(-1);
    if (c.strokes.length > 1 && last?.joined) {
      /* ✏️ MARKBOX: a joined line comes apart again as a mark of its own (the next undo takes it away). */
      c.strokes.pop();
      delete last.joined;
      if (c.strokes.length > 1) c.joined = { closed: false }; else delete c.joined;
      const own: Correction = { n: this.nextN++, strokes: [last], words: "" };
      this.corrections.push(own);
      this.current = own.n;
      this.place(last, own.n, this.inked.get(last.id) ?? { lifted: [], normals: [] });
      this.changed();
      return;
    }
    if (c.strokes.length > 1) {
      const s = c.strokes.pop()!;
      const g = this.ink.get(s.id);
      if (g) { this.stage.overlay.remove(g); disposeInk(g); this.ink.delete(s.id); }
      this.inked.delete(s.id);
      this.places.delete(s.id);
      if (c.toward?.kind === "stroke" && c.toward.stroke === s.id) c.toward = undefined;
      if (s.role === "target" && c.toward?.kind === "direction") c.toward = undefined;
      this.changed();
    } else this.remove(c.n);
  }

  /** ✏️ MARKBOX: a stretch along one axis (Blender's x, y, z), proposed with the mark; 1 or nothing takes it off. */
  setStretch(n: number, axis: "x" | "y" | "z", v: number | undefined) {
    this.edit(n, (c) => {
      const s = { x: 1, y: 1, z: 1, ...c.stretch };
      s[axis] = v === undefined ? 1 : Number(Math.min(10, Math.max(0.1, v)).toFixed(2));
      c.stretch = s.x === 1 && s.y === 1 && s.z === 1 ? undefined : s;
    });
  }
  /** ✏️ MARKBOX: a colour proposed for the marked part (the model is not changed until a chat does it). */
  setColour(n: number, hex: string | undefined) { this.edit(n, (c) => { c.colour = hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : undefined; }); }

  /** A click on the model while the strip waits for a colour or a part. */
  pickAt(x: number, y: number): boolean {
    const a = this.armed;
    if (!a || a.kind === "target") return false;
    const h = this.hit(x, y);
    if (!h) return false;
    if (a.kind === "colour") this.setToward(a.correction, { kind: "colour", hex: colourAt(h), from: `${this.anchorOf(h).zone} of ${partName(h.mesh)}` });
    else { const an = this.anchorOf(h); this.setToward(a.correction, { kind: "part", part: an.part, zone: an.zone, tri: an.tri, p: an.p }); }
    this.armed = null;
    this.changed();
    return true;
  }

  /** The face under a point of the canvas, for the checks. */
  faceAt(x: number, y: number): { part: string; tri: number; quad?: number; p: V3 } | null {
    const h = this.hit(x, y);
    if (!h) return null;
    const a = this.anchorOf(h);
    return { part: a.part, tri: a.tri, ...(a.quad !== undefined ? { quad: a.quad } : {}), p: a.p };
  }

  /** Whether a point (Blender axes) is on the surface: a ray from just above it, back along its normal, meets the model there. */
  onSurface(p: V3, n: V3): boolean {
    if (!this.surface) return false;
    const P = fromBlender(p), N = fromBlender(n).normalize();
    const eps = this.radius * 0.01;
    const h = this.surface.raycast(new THREE.Ray(P.clone().addScaledVector(N, eps), N.clone().negate()), eps * 3);
    return !!h && h.point.distanceTo(P) < eps * 0.2;
  }

  meter(): Meter {
    return meter(this.corrections, this.looked, this.stage.parts(), this.zones);
  }

  /* -------------------------------------------------------------- the press */

  /** A correction's picture: the view from its first stroke's camera, its own strokes bright, the others faint. */
  async picture(c: Correction, maxW = 720, from?: Camera): Promise<{ mime: string; data: string } | null> {
    const st = this.stage;
    const cam = from ?? c.strokes[0]?.camera;
    if (!cam) return null;
    const keep = { pos: st.camera.position.clone(), target: st.controls.target.clone() };
    const mine = new Set(c.strokes.map((s) => s.id));
    for (const [id, g] of this.ink) setInkOpacity(g, mine.has(id) ? 1 : 0.2);
    try {
      st.setView(fromBlender(cam.location), fromBlender(cam.target));
      return shrink(st.snapshot(), maxW);
    } finally {
      for (const g of this.ink.values()) setInkOpacity(g, 1);
      st.setView(keep.pos, keep.target);
    }
  }

  /** The whole press: the model, each correction as data with its picture, the meter. */
  async payload(note: string, which: readonly Correction[] = this.corrections) {
    const out = [];
    for (const c of which) {
      const picture = await this.picture(c);
      /* 🎯 MARKVIEW: every view of the mark, the drawn one first, each with its camera and its own picture. */
      const views: { stroke: number; drawn: boolean; camera: Camera; screen: [number, number][]; picture: { mime: string; data: string } | null }[] = [];
      for (const s of c.strokes) {
        if (s === c.strokes[0]) views.push({ stroke: s.id, drawn: true, camera: s.camera, screen: s.screen, picture });
        for (const v of s.views ?? []) views.push({ stroke: s.id, drawn: false, camera: v.camera, screen: v.screen, picture: await this.picture(c, 720, v.camera) });
      }
      out.push({
        n: c.n, verb: c.verb ?? null, amount: c.amount ?? null, toward: c.toward ?? null, words: c.words.trim() || undefined,
        sentence: sentence(c), made: autoSentence(c), edited: !!c.sentence, gaps: gaps(c),
        /* ✏️ MARKBOX: where and from which angle as data (J's box holds only his words); joined lines, stretch and colour as proposals. */
        where: c.strokes[0] ? whereWords(c.strokes[0]) : null, parts: [...new Set(c.strokes.flatMap((s) => s.parts))], angle: c.strokes[0]?.camera.stop ?? null,
        joined: c.joined ?? null, stretch: c.stretch ?? null, colour: c.colour ?? null, ink: this.inkOf(c.n),
        camera: c.strokes[0]!.camera, strokes: c.strokes, picture, views,
        /* 🖼 PROMPTPICS3: J's own pictures on this mark, in the order their `[pic N]` were added. */
        ...(c.pics?.length ? { pictures: c.pics.map((p) => ({ mime: p.mime, data: p.data, tag: p.tag })) } : {}),
        fields: [...new Set(c.strokes.flatMap((s) => s.fields ?? []))],
      });
    }
    const m = this.meter();
    const el = this.stage.renderer.domElement;
    const overview = await shrink(this.stage.snapshot(), 1000);
    return {
      kind: "markup-model", target: "coordinator", note: note.trim() || undefined,
      model: { ...this.model, triangles: this.surface?.triangles ?? 0, parts: this.stage.parts(), box: this.boxB, axes: "blender", unit: "model unit (a Lantern model's is one block)" },
      corrections: out,
      /* 👁 SIGHT: every sense field shown now (type, owner, origin, size, angle); each correction's `fields` names the ones its ink crosses. */
      fields: this.stage.senseFields?.() ?? [],
      meter: { score: m.score, angles: m.angles, nudges: m.nudges, unmarkedZones: m.zones.unmarked, unmarkedParts: m.parts.unmarked },
      picture: overview,
      view: { w: el.clientWidth, h: el.clientHeight, page: window.location.pathname },
    };
  }
}

/** The colour on the model at a hit: its vertex colours' mean, else its material's colour, as sRGB hex. */
function colourAt(h: SurfaceHit): string {
  const g = h.mesh.geometry, col = g.attributes.color as THREE.BufferAttribute | undefined;
  const c = new THREE.Color();
  if (col) {
    let r = 0, gg = 0, b = 0;
    for (let k = 0; k < 3; k++) {
      const vi = g.index ? g.index.getX(h.tri * 3 + k) : h.tri * 3 + k;
      r += col.getX(vi); gg += col.getY(vi); b += col.getZ(vi);
    }
    c.setRGB(r / 3, gg / 3, b / 3, THREE.LinearSRGBColorSpace);
  } else {
    const m = (Array.isArray(h.mesh.material) ? h.mesh.material[0] : h.mesh.material) as THREE.MeshStandardMaterial | undefined;
    if (m?.color) c.copy(m.color);
  }
  return `#${c.getHexString()}`;
}

/** A data URL made smaller (at most `maxW` wide) as WebP, as the Helper takes it. */
async function shrink(url: string, maxW: number): Promise<{ mime: string; data: string } | null> {
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, maxW / img.naturalWidth);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL("image/webp", 0.85);
    return { mime: out.slice(5, out.indexOf(";")), data: out.slice(out.indexOf(",") + 1) };
  } catch {
    return null;
  }
}

/** ✏️ MARKBOX: joined lines as one path on the screen, each laid on at whichever end of the path it touches. */
export function joinedPoly(strokes: Pick<Stroke, "screen">[]): [number, number][] {
  let out: [number, number][] = [...(strokes[0]?.screen ?? [])];
  const d = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const s of strokes.slice(1)) {
    if (!s.screen.length || !out.length) continue;
    const a = s.screen[0]!, b = s.screen[s.screen.length - 1]!, head = out[0]!, tail = out[out.length - 1]!;
    const gaps = [d(a, tail), d(b, tail), d(b, head), d(a, head)];
    const best = gaps.indexOf(Math.min(...gaps));
    if (best === 0) out = [...out, ...s.screen];
    else if (best === 1) out = [...out, ...[...s.screen].reverse()];
    else if (best === 2) out = [...s.screen, ...out];
    else out = [...[...s.screen].reverse(), ...out];
  }
  return out;
}
