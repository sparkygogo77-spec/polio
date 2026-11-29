/**
 * 🛠 ARMORY: the workshop bench in Play (J, 29 Nov 2026: "a workshop like armory bench … walk over and view and cycle
 * between models i want to see and rotating them in place while making my marks that rotate with them").
 *
 * A table with a turntable stands in the sandbox. Walk up to it and press V (or the menu's Bench): the view locks onto
 * the turntable with one model on it (the Takes list); Q / E or the arrows cycle the models, A / D or a drag turn it.
 * With Mark on, a drag draws on the model: every point is a ray onto its surface, kept in the model's own space, so
 * the line turns with it. Send goes to the coordinator as a model Mark up (`markup-model`) naming the file.
 * V or Esc gives the walk back.
 *
 * WORKBENCH (J, 29 Nov 2026: "instead of an actual physicalinsertion and minitaurized into the play area I want to be
 * lockedinto a view where im kind of viewing those same transparent glb files and marking up"): the table in the world
 * is only where you walk up. V locks you into the bench VIEW, a scene of its own: a workbench seen from the stool and
 * the take floating over it alone, as models float in the Builder workspace (no turntable, no miniature). Its moves
 * play (Space or P pauses), X makes it see-through, T tries it full size in the play area, V or Esc backs out.
 */
import * as THREE from "three";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

export type BenchModel = { name: string; url: string; file?: string };
/** Where the bench stands (on the ground, a few blocks off every scene's start). */
export const BENCH_AT = new THREE.Vector3(-4.5, 0, -4.5);
/** How near (blocks) you must stand to use it. */
export const BENCH_REACH = 3;
/** In the bench view: the bench top's height, and how high the take floats over it. */
const TOP = 1.0;
const FLOAT = 0.35;
const SIZE = 1.3;
const INKS = ["#ff3b6b", "#2fd67f", "#ffd23f", "#4fb6ff", "#ff8a3d", "#c38bff"];

type Mark = { points: THREE.Vector3[]; normals: THREE.Vector3[]; parts: string[]; line: THREE.Line };

export class Bench {
  /** The table in the play area: where you walk up (the take is not put on it). */
  readonly group = new THREE.Group();
  /** WORKBENCH: the bench view, a scene of its own with its own camera (drawn instead of the play area while on). */
  readonly view = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
  /** Turns over the bench; the model and its marks are inside it. */
  readonly spin = new THREE.Group();
  /** The take's moves (Space or P plays / pauses). */
  private mixer: THREE.AnimationMixer | null = null;
  clips: { name: string; duration: number }[] = [];
  paused = false;
  /** X: the take see-through. */
  seeThrough = false;
  private bob = 0;
  models: BenchModel[] = [];
  index = 0;
  angle = 0;
  on = false;
  marking = false;
  marks: Mark[] = [];
  /** The model on the turntable, normalised (scale and offset kept so marks go back to model units). */
  private shown: { url: string; obj: THREE.Object3D; scale: number; offset: THREE.Vector3 } | null = null;
  private cache = new Map<string, Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }>>();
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
    this.group.position.copy(BENCH_AT);
    this.group.name = "armory-bench";
    this.buildView(wood, metal);
  }

  /** The bench view: a long workbench under a warm lamp, a pegboard behind, the take floating over the middle. */
  private buildView(wood: THREE.Material, metal: THREE.Material) {
    const v = this.view;
    v.background = new THREE.Color(0x14101f);
    v.fog = new THREE.Fog(0x14101f, 6, 14);
    v.add(new THREE.HemisphereLight(0xdfe6ff, 0x2a2238, 1.6));
    const lamp = new THREE.DirectionalLight(0xffe2b8, 1.6);
    lamp.position.set(1.5, 4, 2.5);
    const rim = new THREE.DirectionalLight(0x5de4ff, 0.8);
    rim.position.set(-2, 2, -2);
    const top = new THREE.Mesh(new THREE.BoxGeometry(5, 0.1, 2), wood);
    top.position.y = TOP - 0.05;
    const front = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 0.06), metal);
    front.position.set(0, TOP - 0.2, 1);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshLambertMaterial({ color: 0x2b2440 }));
    board.position.set(0, TOP + 1.4, -1.1);
    v.add(lamp, rim, top, front, board);
    /* Pegboard holes and a few tools: it reads as a workshop at a glance. */
    const peg = new THREE.InstancedMesh(new THREE.CircleGeometry(0.018, 8), new THREE.MeshBasicMaterial({ color: 0x15111f }), 260);
    const m = new THREE.Matrix4();
    let i = 0;
    for (let x = 0; x < 26; x++) for (let y = 0; y < 10; y++) peg.setMatrixAt(i++, m.makeTranslation(-2.5 + x * 0.2, TOP + 0.4 + y * 0.2, -1.09));
    v.add(peg);
    for (const [x, y, w, h] of [[-1.9, 1.3, 0.08, 0.6], [-1.6, 1.2, 0.5, 0.06], [1.7, 1.4, 0.06, 0.7], [2.0, 1.1, 0.3, 0.3]] as const) {
      const tool = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), metal);
      tool.position.set(x, TOP + y, -1.05);
      v.add(tool);
    }
    /* A faint lit ring on the bench under the take, where it floats from. */
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.66, 64), new THREE.MeshBasicMaterial({ color: 0x5de4ff, transparent: true, opacity: 0.5 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = TOP + 0.002;
    v.add(ring);
    this.spin.position.y = TOP + FLOAT;
    v.add(this.spin);
    this.camera.position.set(0, TOP + 1.2, 3.6);
    this.camera.lookAt(0, TOP + FLOAT + SIZE * 0.45, 0);
  }

  near(pos: readonly [number, number, number]) { return Math.hypot(pos[0] - BENCH_AT.x, pos[2] - BENCH_AT.z) <= BENCH_REACH && pos[1] < 3; }
  current() { return this.models[this.index] ?? null; }

  /** A frame of the bench view: the take's moves and a slow float (still while Mark is on, so a mark lands where you put it). */
  tick(dt: number, aspect: number) {
    if (Math.abs(this.camera.aspect - aspect) > 1e-3) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }
    if (!this.paused) this.mixer?.update(dt);
    if (!this.marking) { this.bob += dt; this.spin.position.y = TOP + FLOAT + Math.sin(this.bob * 1.3) * 0.03; }
  }
  togglePlay() { this.paused = !this.paused; }
  /** M: Mark on holds the move still (a mark sits on the pose you drew it on). */
  toggleMark() { this.marking = !this.marking; if (this.marking) this.paused = true; }
  setSeeThrough(on: boolean) {
    this.seeThrough = on;
    this.shown?.obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const mat of ([] as THREE.Material[]).concat(mesh.material)) {
        const keep = (mat.userData.bench ??= { transparent: mat.transparent, opacity: mat.opacity, depthWrite: mat.depthWrite });
        mat.transparent = on || keep.transparent; mat.opacity = on ? Math.min(keep.opacity, 0.45) : keep.opacity; mat.depthWrite = on ? false : keep.depthWrite;
        mat.needsUpdate = true;
      }
    });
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
      p = import("three/examples/jsm/loaders/GLTFLoader.js").then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url)).then((g) => ({ scene: g.scene, animations: g.animations }));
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
    let obj: THREE.Object3D, animations: THREE.AnimationClip[];
    try {
      const g = await this.load(m.url);
      /* SkeletonUtils' clone keeps a rig's bones tied to its skin; materials copied so see-through stays per take. */
      obj = cloneSkinned(g.scene);
      obj.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map((x) => x.clone()) : mesh.material.clone(); });
      animations = g.animations;
    } catch { this.status = `${m.name} did not open`; return; }
    if (this.models[this.index]?.url !== m.url) return;
    this.clearMarks();
    if (this.shown) { this.spin.remove(this.shown.obj); this.mixer?.stopAllAction(); }
    this.mixer = animations.length ? new THREE.AnimationMixer(obj) : null;
    for (const c of animations) this.mixer!.clipAction(c).setLoop(THREE.LoopRepeat, Infinity).play();
    this.clips = animations.map((c) => ({ name: c.name, duration: c.duration }));
    this.paused = false;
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
    if (this.seeThrough) this.setSeeThrough(true);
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
    this.mixer?.stopAllAction();
    this.view.traverse((o) => { const mesh = o as THREE.Mesh; mesh.geometry?.dispose(); (mesh.material as THREE.Material | undefined)?.dispose?.(); });
    this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); });
  }
}
