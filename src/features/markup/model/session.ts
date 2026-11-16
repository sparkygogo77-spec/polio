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
import {
  autoSentence, directionWords, gaps, leadingZones, MAX_FACES, meter, round3, sentence, stopName, stopsOf, whereWords, zoneOf, ZONES,
  type Amount, type Anchor, type Camera, type Correction, type FaceHit, type Meter, type Shape, type Stop, type Stroke, type Toward, type V3, type Verb,
} from "./correction";

export const INKS = ["#ff3b6b", "#2fd67f", "#ffd23f", "#4fb6ff", "#ff8a3d", "#c38bff", "#ffffff"];
const MAX_ANCHORS = 120;
const MAX_CORRECTIONS = 30;

/** three.js model space to Blender's: Blender's Z is three's Y; Blender's front (-Y) is three's +Z. */
export const toBlender = (v: THREE.Vector3): V3 => [v.x, -v.z, v.y];
export const fromBlender = (v: V3) => new THREE.Vector3(v[0], v[2], -v[1]);
const B = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);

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
  private nextId = 1;
  private nextN = 1;
  private version = 0;
  private listeners = new Set<() => void>();
  private snap: Snap = { version: 0 };
  private boxB: { min: V3; max: V3 } = { min: [0, 0, 0], max: [1, 1, 1] };
  /** Half the model's diagonal, in model units: the drag handle's scale. */
  radius = 1;

  constructor(stage: ModelStage) {
    this.stage = stage;
  }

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
    this.look();
    this.changed();
  }

  setHash(hash: string, bytes?: number) {
    if (!this.model) return;
    this.model = { ...this.model, hash, ...(bytes ? { bytes } : {}) };
    this.changed();
  }

  clear() {
    for (const g of this.ink.values()) { this.stage.overlay.remove(g); disposeInk(g); }
    this.ink.clear();
    this.corrections = [];
    this.current = null;
    this.armed = null;
    this.nextN = 1;
    this.looked = new Set();
    this.changed();
  }

  /** The camera moved: the angles it counts for are looked at. */
  look() {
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

  /** Anchors along a stroke drawn on the screen (client coordinates). */
  anchorStroke(points: Pt[]): { anchors: Anchor[]; lifted: THREE.Vector3[] } {
    let samples = along(points, 5);
    if (samples.length > MAX_ANCHORS) samples = thin(samples, MAX_ANCHORS).map(([x, y]) => [x, y] as Pt);
    const hits = samples.map(([x, y]) => this.hit(x, y));
    const firstHit = hits.find(Boolean);
    const cam = this.stage.camera;
    const view = cam.getWorldDirection(new THREE.Vector3());
    const lift = this.radius * 0.004;
    const anchors: Anchor[] = [], lifted: THREE.Vector3[] = [];
    samples.forEach(([x, y], i) => {
      const h = hits[i];
      if (h) {
        anchors.push(this.anchorOf(h));
        lifted.push(h.point.clone().addScaledVector(h.normal, lift));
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
    });
    return { anchors, lifted };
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
  addStroke(points: Pt[], tool: "draw" | "arrow"): Stroke | null {
    if (!this.surface || points.length < 2) return null;
    const shape: Shape = tool === "arrow" ? "arrow" : isClosed(points) ? "loop" : "line";
    const { anchors, lifted } = this.anchorStroke(points);
    const faces = shape === "loop" ? this.facesIn(points) : [];
    const zones = leadingZones(shape === "loop" && faces.length ? faces.flatMap((f) => Array(f.hits).fill(f.zone) as string[]) : anchors.filter((a) => a.on).map((a) => a.zone));
    const parts = leadingZones(shape === "loop" && faces.length ? faces.map((f) => f.part) : anchors.filter((a) => a.on).map((a) => a.part), 4);
    const el = this.stage.renderer.domElement.getBoundingClientRect();
    const screen = thin(points, 160).map(([x, y]) => [Number(((x - el.left) / el.width).toFixed(4)), Number(((y - el.top) / el.height).toFixed(4))] as [number, number]);
    const armed = this.armed?.kind === "target" ? this.corrections.find((c) => c.n === this.armed!.correction) : undefined;
    const stroke: Stroke = { id: this.nextId++, shape, role: armed ? "target" : "mark", screen, anchors, faces, parts, zones, camera: this.camera() };

    if (armed) {
      armed.strokes.push(stroke);
      armed.toward = shape === "arrow" ? this.arrowToward(stroke) ?? { kind: "stroke", stroke: stroke.id, where: whereWords(stroke) } : { kind: "stroke", stroke: stroke.id, where: whereWords(stroke) };
      this.armed = null;
      this.current = armed.n;
      this.draw(stroke, lifted, armed.n);
    } else {
      if (this.corrections.length >= MAX_CORRECTIONS) return null;
      const c: Correction = { n: this.nextN++, strokes: [stroke], words: "" };
      /* An arrow says move, this far, this way, until J says otherwise. */
      if (shape === "arrow") {
        const t = this.arrowToward(stroke);
        if (t) { c.verb = "move"; c.toward = t; c.amount = { kind: "distance", value: Number(this.arrowLength(stroke).toFixed(3)), unit: "units" }; }
      }
      this.corrections.push(c);
      this.current = c.n;
      this.draw(stroke, lifted, c.n);
    }
    this.changed();
    return stroke;
  }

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

  private colourOf(n: number) {
    return INKS[(n - 1) % INKS.length]!;
  }

  private draw(s: Stroke, lifted: THREE.Vector3[], n: number) {
    const g = inkObject(lifted, { color: this.colourOf(n), arrow: s.shape === "arrow", closed: s.shape === "loop", head: this.radius * 0.06 });
    g.userData = { stroke: s.id, correction: n };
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
  /** J's own wording of the sentence; empty puts the made one back. */
  setSentence(n: number, s: string) { this.edit(n, (c) => { c.sentence = s.trim() && s.trim() !== autoSentence(c) ? s.slice(0, 600) : undefined; }); }
  select(n: number | null) { this.current = n; this.armed = null; this.changed(); }
  arm(a: Arm) { this.armed = a; this.changed(); }

  remove(n: number) {
    const c = this.get(n);
    if (!c) return;
    for (const s of c.strokes) { const g = this.ink.get(s.id); if (g) { this.stage.overlay.remove(g); disposeInk(g); this.ink.delete(s.id); } }
    this.corrections = this.corrections.filter((x) => x !== c);
    if (this.current === n) this.current = this.corrections.at(-1)?.n ?? null;
    if (this.armed?.correction === n) this.armed = null;
    this.changed();
  }

  undo() {
    const c = this.corrections.at(-1);
    if (!c) return;
    if (c.strokes.length > 1) {
      const s = c.strokes.pop()!;
      const g = this.ink.get(s.id);
      if (g) { this.stage.overlay.remove(g); disposeInk(g); this.ink.delete(s.id); }
      if (c.toward?.kind === "stroke" && c.toward.stroke === s.id) c.toward = undefined;
      if (s.role === "target" && c.toward?.kind === "direction") c.toward = undefined;
      this.changed();
    } else this.remove(c.n);
  }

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
  async picture(c: Correction, maxW = 720): Promise<{ mime: string; data: string } | null> {
    const st = this.stage;
    const cam = c.strokes[0]?.camera;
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
  async payload(note: string) {
    const out = [];
    for (const c of this.corrections) {
      const picture = await this.picture(c);
      out.push({
        n: c.n, verb: c.verb ?? null, amount: c.amount ?? null, toward: c.toward ?? null, words: c.words.trim() || undefined,
        sentence: sentence(c), made: autoSentence(c), edited: !!c.sentence, gaps: gaps(c),
        camera: c.strokes[0]!.camera, strokes: c.strokes, picture,
      });
    }
    const m = this.meter();
    const el = this.stage.renderer.domElement;
    const overview = await shrink(this.stage.snapshot(), 1000);
    return {
      kind: "markup-model", target: "coordinator", note: note.trim() || undefined,
      model: { ...this.model, triangles: this.surface?.triangles ?? 0, parts: this.stage.parts(), box: this.boxB, axes: "blender", unit: "model unit (a Lantern model's is one block)" },
      corrections: out,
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
