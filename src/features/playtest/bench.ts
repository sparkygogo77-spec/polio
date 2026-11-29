/**
 * 🛠 ARMORY: the workshop bench in Play (J, 29 Nov 2026: "a workshop like armory bench … walk over and view and cycle
 * between models i want to see and rotating them in place while making my marks that rotate with them").
 *
 * A table with a turntable stands in the sandbox. Walk up to it and press V (or the menu's Bench): the view locks onto
 * the turntable with one model on it (the Takes list); Q / E or the arrows cycle the models, A / D or a drag turn it.
 * With Mark on, a drag draws on the model: every point is a ray onto its surface, kept in the model's own space, so
 * the line turns with it. Send goes to the coordinator as a model Mark up (`markup-model`) naming the file.
 * V or Esc gives the walk back.
 */
import * as THREE from "three";
import { HELPER_ORIGIN } from "@/features/agents/context";

export type BenchModel = { name: string; url: string; file?: string };
/** Where the bench stands (on the ground, a few blocks off every scene's start). */
export const BENCH_AT = new THREE.Vector3(-4.5, 0, -4.5);
/** How near (blocks) you must stand to use it. */
export const BENCH_REACH = 3;
const TOP = 1.0;
const SIZE = 1.3;
const INKS = ["#ff3b6b", "#2fd67f", "#ffd23f", "#4fb6ff", "#ff8a3d", "#c38bff"];

type Mark = { points: THREE.Vector3[]; normals: THREE.Vector3[]; parts: string[]; line: THREE.Line };

export class Bench {
  readonly group = new THREE.Group();
  /** Turns on the turntable; the model and its marks are inside it. */
  readonly spin = new THREE.Group();
  models: BenchModel[] = [];
  index = 0;
  angle = 0;
  on = false;
  marking = false;
  marks: Mark[] = [];
  /** The model on the turntable, normalised (scale and offset kept so marks go back to model units). */
  private shown: { url: string; obj: THREE.Object3D; scale: number; offset: THREE.Vector3 } | null = null;
  private cache = new Map<string, Promise<THREE.Object3D>>();
  private ray = new THREE.Raycaster();
  private drawing: Mark | null = null;
  private dragFrom: number | null = null;
  status = "";

  constructor() {
    const wood = new THREE.MeshLambertMaterial({ color: 0x5b3b24 }), metal = new THREE.MeshLambertMaterial({ color: 0x3a3d48 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.4), wood);
    top.position.y = 0.88;
    this.group.add(top);
    for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]] as const) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.82, 0.1), metal);
      leg.position.set(x, 0.41, z);
      this.group.add(leg);
    }
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.06, 40), new THREE.MeshLambertMaterial({ color: 0x23252e, emissive: 0x0d2a3a }));
    plate.position.y = 0.97;
    plate.name = "turntable";
    this.group.add(plate);
    /* A thin lit ring so the bench is found from afar. */
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.015, 6, 48), new THREE.MeshBasicMaterial({ color: 0x5de4ff }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 1.0;
    this.group.add(ring);
    this.spin.position.y = TOP;
    this.group.add(this.spin);
    this.group.position.copy(BENCH_AT);
    this.group.name = "armory-bench";
  }

  near(pos: readonly [number, number, number]) { return Math.hypot(pos[0] - BENCH_AT.x, pos[2] - BENCH_AT.z) <= BENCH_REACH && pos[1] < 3; }
  current() { return this.models[this.index] ?? null; }

  /** The eyes at the bench: a little above and in front, looking at the turntable. */
  eye(cam: THREE.PerspectiveCamera) {
    cam.up.set(0, 1, 0);
    cam.position.set(BENCH_AT.x, BENCH_AT.y + 1.75, BENCH_AT.z + 2.1);
    cam.lookAt(BENCH_AT.x, BENCH_AT.y + TOP + 0.5, BENCH_AT.z);
    cam.updateMatrixWorld();
  }

  async enter() { this.on = true; await this.show(this.index); }
  leave() { this.on = false; this.marking = false; this.drawing = null; this.dragFrom = null; }

  async cycle(by: number) {
    if (!this.models.length) return;
    this.index = (this.index + by + this.models.length) % this.models.length;
    await this.show(this.index);
  }
  turn(rad: number) { this.angle += rad; this.spin.rotation.y = this.angle; }

  private load(url: string) {
    let p = this.cache.get(url);
    if (!p) {
      p = import("three/examples/jsm/loaders/GLTFLoader.js").then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url)).then((g) => g.scene);
      this.cache.set(url, p);
      p.catch(() => this.cache.delete(url));
    }
    return p;
  }

  /** Puts model `i` on the turntable (marks stay with the model they were drawn on: a new model clears them). */
  async show(i: number) {
    const m = this.models[i];
    if (!m) { this.status = "No models: open Takes (the Helper lists your library) or Import one"; return; }
    if (this.shown?.url === m.url) return;
    this.status = `opening ${m.name}…`;
    let obj: THREE.Object3D;
    try { obj = (await this.load(m.url)).clone(true); } catch { this.status = `${m.name} did not open`; return; }
    if (this.models[this.index]?.url !== m.url) return;
    this.clearMarks();
    if (this.shown) this.spin.remove(this.shown.obj);
    obj.updateMatrixWorld(true);
    /* Sized by the parts you can see: takes hide parts with scale 0, and those may sit far off (a web's pad). */
    const box = new THREE.Box3();
    obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && Math.abs(m.matrixWorld.determinant()) > 1e-12) box.union(new THREE.Box3().setFromObject(m, false)); });
    if (box.isEmpty()) box.setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    const scale = SIZE / Math.max(0.001, size.x, size.y, size.z);
    const centre = box.getCenter(new THREE.Vector3());
    const offset = new THREE.Vector3(-centre.x, -box.min.y, -centre.z);
    const holder = new THREE.Group();
    holder.scale.setScalar(scale);
    obj.position.add(offset);
    holder.add(obj);
    this.spin.add(holder);
    this.shown = { url: m.url, obj: holder, scale, offset };
    this.status = "";
  }

  private hit(ndc: THREE.Vector2, cam: THREE.Camera) {
    if (!this.shown) return null;
    this.ray.setFromCamera(ndc, cam);
    return this.ray.intersectObject(this.shown.obj, true)[0] ?? null;
  }

  /** A press on the view: draws when Mark is on and it lands on the model, else starts a turn. */
  down(ndc: THREE.Vector2, cam: THREE.Camera, x: number) {
    if (this.marking && this.shown && this.hit(ndc, cam)) {
      const ink = INKS[this.marks.length % INKS.length];
      const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: ink, depthTest: false, transparent: true }));
      line.renderOrder = 5;
      line.frustumCulled = false;
      this.shown.obj.add(line);
      this.drawing = { points: [], normals: [], parts: [], line };
      this.marks.push(this.drawing);
      this.move(ndc, cam, x);
      return;
    }
    this.dragFrom = x;
  }
  move(ndc: THREE.Vector2, cam: THREE.Camera, x: number) {
    if (this.drawing && this.shown) {
      const h = this.hit(ndc, cam);
      if (!h) return;
      /* Kept in the holder's space (the model's own units times the turntable's scale): it turns with the model. */
      const local = this.shown.obj.worldToLocal(h.point.clone());
      const last = this.drawing.points[this.drawing.points.length - 1];
      if (last && last.distanceTo(local) < 0.01 / this.shown.scale) return;
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld).transformDirection(new THREE.Matrix4().copy(this.shown.obj.matrixWorld).invert()) : new THREE.Vector3(0, 1, 0);
      this.drawing.points.push(local.clone().addScaledVector(n, 0.004 / this.shown.scale));
      this.drawing.normals.push(n);
      if (h.object.name && !this.drawing.parts.includes(h.object.name)) this.drawing.parts.push(h.object.name);
      this.drawing.line.geometry.setFromPoints(this.drawing.points);
      return;
    }
    if (this.dragFrom !== null) { this.turn((x - this.dragFrom) * 0.01); this.dragFrom = x; }
  }
  up() {
    if (this.drawing && this.drawing.points.length < 2) { this.drop(this.drawing); }
    this.drawing = null;
    this.dragFrom = null;
  }
  private drop(m: Mark) { m.line.removeFromParent(); m.line.geometry.dispose(); (m.line.material as THREE.Material).dispose(); this.marks = this.marks.filter((x) => x !== m); }
  undo() { const m = this.marks[this.marks.length - 1]; if (m) this.drop(m); }
  clearMarks() { for (const m of [...this.marks]) this.drop(m); }

  /** A mark's points in the model's own units, on Blender's axes (Z up, front -Y), as a model Mark up keeps them. */
  private blender(v: THREE.Vector3): [number, number, number] {
    const o = this.shown!.offset, p = v.clone().sub(o);
    const r = (x: number) => Math.round(x * 1000) / 1000;
    return [r(p.x), r(-p.z), r(p.y)];
  }

  /** The press for the coordinator: kind `markup-model`, the file named, each mark as its anchors. */
  payload(note: string, picture: { mime: string; data: string } | null) {
    const m = this.current();
    return {
      kind: "markup-model", target: "coordinator", note: note.trim() || undefined, from: "play-bench",
      model: { name: m?.name ?? "", url: m?.url, file: m?.file, axes: "blender", unit: "model unit (a Lantern model's is one block)", turned: Math.round((this.angle * 180) / Math.PI) % 360 },
      corrections: this.marks.map((k, i) => ({
        n: i + 1, words: "", sentence: `Mark ${i + 1} on ${k.parts.join(", ") || "the model"}`, ink: INKS[i % INKS.length], parts: k.parts,
        strokes: [{ id: i + 1, shape: "line", role: "mark", anchors: k.points.map((p, j) => ({ p: this.blender(p), n: this.blender(k.normals[j]!.clone().add(this.shown!.offset)), part: k.parts[0] ?? "", on: true })) }],
      })),
      picture,
      view: { page: window.location.pathname, where: "Play, the bench" },
    };
  }

  async send(note: string, picture: { mime: string; data: string } | null): Promise<string> {
    if (!this.marks.length) return "Draw a mark first";
    const body = this.payload(note, picture);
    (window as unknown as { __benchLastPress?: unknown }).__benchLastPress = body;
    try {
      const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
      const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!r.ok || !j?.ok) return `Not saved: ${j?.error ?? `the Helper answered ${r.status}`}`;
    } catch { return "Not saved: the Helper isn't running (or takes presses from the live Builder only)"; }
    window.dispatchEvent(new CustomEvent("polio:markup-model", { detail: { name: body.model.name } }));
    const n = this.marks.length;
    this.clearMarks();
    return `Sent ${n} mark${n === 1 ? "" : "s"} on ${body.model.name}: the coordinator passes them to the Blender chat`;
  }

  dispose() {
    this.clearMarks();
    this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); });
  }
}
