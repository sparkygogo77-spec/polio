/**
 * ✒️ PENPHONE: the pen's and fingers' moves (`gestures.ts`) done to a model's view: turn, move and zoom it, draw a mark,
 * rub one out, pick a model or a part and drag it. The PC's sandbox and the phone's own use this same class.
 *
 * A mark goes through `Mark3d` exactly as the mouse's does (🖍 MARKNOTES's one road), so it is a note with its picture,
 * model, part and moment. A finished drag is a note too: what moved, how far and which way.
 */
import * as THREE from "three";
import type { ModelStage } from "@/features/models/viewer";
import type { Mark3d } from "@/features/markup/model/session";
import { fromBlender, toBlender } from "@/features/markup/model/session";
import { bodies, boxOfObj, objectRungs, outline, shown, type Rung } from "@/features/models/select/SelectTool";
import { Gestures, wheelAt, type Move, type Key, type Sample, type WheelKey } from "./gestures";

export type Tool = "draw" | "move" | "rub" | "turn";
/** A finger has no pressure worth the name: its line is as thick as a medium press. */
const FINGER = 0.4;
export type HandState = { tool: Tool; what: string; size: number; of: number; wheel: { x: number; y: number; on: WheelKey | null; moved?: boolean } | null; notes: number; note: string; words: string; said: string };
type Done = { kind: "mark"; n: number; stroke: number } | { kind: "move"; obj: THREE.Object3D; was: THREE.Vector3; n: number | null };
type Drag = { obj: THREE.Object3D; plane: THREE.Plane; from: THREE.Vector3; was: THREE.Vector3; moved: boolean };

const way = (v: THREE.Vector3) => {
  const [x, y, z] = toBlender(v);
  const parts: [number, string][] = [[x, x > 0 ? "right" : "left"], [y, y > 0 ? "back" : "forward"], [z, z > 0 ? "up" : "down"]];
  const most = Math.max(...parts.map((p) => Math.abs(p[0])));
  return parts.filter((p) => Math.abs(p[0]) >= Math.max(0.005, most * 0.15)).map(([n, w]) => `${Math.abs(n).toFixed(2)} ${w}`).join(", ");
};

export class Hands {
  readonly gestures = new Gestures();
  tool: Tool = "draw";
  /** A real pen has touched this glass: from then on fingers are only the view. */
  private pen = false;
  /** The stroke being drawn (client px and pressure), for the ink shown while the pen is down. */
  ink: { x: number; y: number; p: number }[] = [];
  private rungs: Rung[] = [];
  private at = 0;
  private hit: string | null = null;
  private drag: Drag | null = null;
  private wheel: HandState["wheel"] = null;
  private said = "";
  private done: Done[] = [];
  private glow: THREE.Box3Helper | null = null;
  readonly stage: ModelStage;
  readonly mark: Mark3d;
  readonly model: string;
  private readonly onChange: () => void;
  constructor(stage: ModelStage, mark: Mark3d, model: string, onChange: () => void) { this.stage = stage; this.mark = mark; this.model = model; this.onChange = onChange; }

  private get el() { return this.stage.renderer.domElement.getBoundingClientRect(); }
  private px(x: number, y: number): [number, number] { const r = this.el; return [r.left + x * r.width, r.top + y * r.height]; }

  state(): HandState {
    const c = this.mark.current === null ? undefined : this.mark.get(this.mark.current), r = this.rungs[this.at];
    return { tool: this.tool, what: r?.what ?? "", size: r ? this.at + 1 : 0, of: this.rungs.length, wheel: this.wheel, notes: this.mark.corrections.length, note: c ? this.mark.inkOf(c.n) : "", words: c?.words ?? "", said: this.said };
  }

  feed(list: readonly Sample[]) {
    const r = this.el;
    this.gestures.tall = r.height / Math.max(1, r.width);
    for (const s of list) {
      if (s.pen) this.pen = true;
      this.gestures.fingerPen = !this.pen;
      this.gestures.turning = this.tool === "turn";
      this.run(this.gestures.feed(s.pen ? s : { ...s, p: FINGER }));
    }
  }
  tick(t: number) { this.run(this.gestures.tick(t)); }
  letGo() { this.run(this.gestures.letGo()); }

  private run(moves: Move[]) {
    if (!moves.length) return;
    for (const m of moves) this.one(m);
    this.stage.dirty = true;
    this.onChange();
  }

  private one(m: Move) {
    const st = this.stage;
    if (m.do === "turn" || m.do === "pan" || m.do === "zoom") {
      st.turntable = false;
      const t = st.controls.target, off = st.camera.position.clone().sub(t);
      if (m.do === "turn") {
        const s = new THREE.Spherical().setFromVector3(off);
        s.theta -= m.dx * Math.PI * 1.4; s.phi = Math.max(0.05, Math.min(Math.PI - 0.05, s.phi - m.dy * Math.PI));
        st.camera.position.copy(t).add(off.setFromSpherical(s));
      } else if (m.do === "pan") {
        const high = 2 * Math.tan(THREE.MathUtils.degToRad(st.camera.fov / 2)) * off.length();
        const by = new THREE.Vector3(-m.dx * high * st.camera.aspect, m.dy * high, 0).applyQuaternion(st.camera.quaternion);
        t.add(by); st.camera.position.add(by);
      } else st.camera.position.copy(t).add(off.multiplyScalar(Math.max(0.5, Math.min(2, 1 / m.by))));
      st.camera.lookAt(t);
      st.controls.update();
      return;
    }
    if (m.do === "undo") return this.undo();
    if (m.do === "hover") { if (this.tool === "move" && !this.drag) this.look(m.x, m.y); return; }
    if (m.do === "rub") return this.rub(m.x, m.y);
    if (m.do === "wheel") return this.turnWheel(m);
    if (this.wheel) {
      /* the wheel was left open by a quick press: this touch chooses on it */
      if (m.at === "start" || m.at === "move") this.wheel = { ...this.wheel, on: this.keyAt(m.x, m.y) };
      else { const on = m.at === "end" ? this.keyAt(m.x, m.y) : null; this.wheel = null; if (on) this.press(on); }
      return;
    }
    if (this.tool === "draw") return this.draw(m);
    if (this.tool === "rub") { /* not as it lands: it may be the first of two fingers */ if (m.at === "move" || m.at === "end") this.rub(m.x, m.y); return; }
    if (this.tool === "turn") return;
    this.carry(m);
  }

  private keyAt(x: number, y: number) { const w = this.wheel!, r = this.el; return wheelAt(w.x, w.y, x, y, r.height / Math.max(1, r.width)); }
  private turnWheel(m: Extract<Move, { do: "wheel" }>) {
    /* kept far enough inside that every key is on the glass; let go without moving and it stays open for a tap */
    if (m.at === "open") this.wheel = { x: Math.max(0.2, Math.min(0.8, m.x)), y: Math.max(0.3, Math.min(0.7, m.y)), on: null };
    else if (m.at === "close") this.wheel = null;
    else if (this.wheel) {
      const on = this.keyAt(m.x, m.y);
      if (m.at === "move") this.wheel = { ...this.wheel, on, moved: true };
      else if (this.wheel.moved) { this.wheel = null; if (on) this.press(on); }
    }
  }

  press(k: Key) {
    if (k === "draw" || k === "move" || k === "rub" || k === "turn") { this.letGo(); this.tool = k; if (k !== "move") this.unlight(); this.said = ""; }
    else if (k === "undo") this.undo();
    else if (k === "next") { this.mark.nextNote(); this.said = "The next mark starts a new note"; }
    else { this.at = Math.max(0, Math.min(this.rungs.length - 1, this.at + (k === "bigger" ? 1 : -1))); this.light(); }
    this.stage.dirty = true;
    this.onChange();
  }
  setWords(w: string) { if (this.mark.current !== null) this.mark.setWords(this.mark.current, w); else this.mark.setPendingWords(w); this.onChange(); }

  /* ------------------------------------------------------------ drawing */
  private draw(m: Extract<Move, { do: "pen" }>) {
    const [x, y] = this.px(m.x, m.y);
    if (m.at === "start") this.ink = [];
    if (m.at === "drop") { this.ink = []; return; }
    this.ink.push({ x, y, p: m.p });
    if (m.at !== "end") return;
    const pts = this.ink.map((p) => [p.x, p.y] as [number, number]), hard = this.ink.reduce((s, p) => s + p.p, 0) / this.ink.length;
    this.ink = [];
    const long = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) : 0), 0);
    if (long < 6) return;
    /* what the line crosses as it stands now: a playing part may have left the place the mark-up's own surface has it */
    const r = this.el, met = new Set<string>();
    for (let i = 0; i < 7; i++) { const p = pts[Math.round((i * (pts.length - 1)) / 6)]!, f = this.find((p[0] - r.left) / r.width, (p[1] - r.top) / r.height); for (const n of f?.rungs[0]?.parts ?? []) met.add(n); }
    const s = this.mark.addStroke(pts, "draw");
    if (s && !s.parts.length && met.size) s.parts = [...met].slice(0, 4);
    if (!s) { this.said = this.mark.surface ? "No room for more marks: send these first" : "The model is still loading"; return; }
    this.said = "";
    this.thick(s.id, hard);
    this.done.push({ kind: "mark", n: this.mark.current ?? 0, stroke: s.id });
  }
  /** Harder is thicker: the kept line as wide as the pen pressed on the whole. */
  private thick(stroke: number, hard: number) {
    for (const g of this.stage.overlay.children) if (g.userData.stroke === stroke) g.children.forEach((l, i) => { const mat = (l as THREE.Mesh).material as { linewidth?: number }; if (mat.linewidth !== undefined) mat.linewidth = i === 0 ? 1.5 : 1.5 + hard * 9; });
  }
  private rub(fx: number, fy: number) {
    const [x, y] = this.px(fx, fy), near0 = Math.max(16, this.el.width * (this.pen ? 0.015 : 0.035));
    for (const c of [...this.mark.corrections]) {
      const near = c.strokes.some((s) => this.mark.inkPoints(s.id).some((p) => { const v = this.stage.toScreen(fromBlender(p)); return v.front && Math.hypot(v.x - x, v.y - y) < near0; }));
      if (!near) continue;
      this.mark.remove(c.n);
      this.done = this.done.filter((d) => d.n !== c.n || d.kind === "move");
      this.said = "Rubbed out a note";
    }
  }

  /* ------------------------------------------------------------ picking and dragging */
  private ray(x: number, y: number) { const [cx, cy] = this.px(x, y); return this.stage.rayAt(cx, cy); }
  private find(x: number, y: number): { rungs: Rung[]; point: THREE.Vector3; key: string } | null {
    const ray = this.ray(x, y), bs = bodies(this.stage, this.model);
    const h = new THREE.Raycaster(ray.origin, ray.direction, 0, 400).intersectObjects(bs.map((b) => b.root), true)
      .find((i) => (i.object as THREE.Mesh).isMesh && !(i.object as THREE.InstancedMesh).isInstancedMesh && shown(i.object));
    if (!h) return null;
    const body = bs.find((b) => { for (let o: THREE.Object3D | null = h.object; o; o = o.parent) if (o === b.root) return true; return false; })!;
    const rungs = objectRungs(h.object, body);
    return rungs.length ? { rungs, point: h.point.clone(), key: h.object.uuid } : null;
  }
  /** A fingertip hides a small part: what is right under it, else the nearest thing a fingertip round it. */
  private reach(x: number, y: number) {
    const at = this.find(x, y);
    if (at || this.pen) return at;
    for (const far of [0.015, 0.03]) for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI, f = this.find(x + Math.cos(a) * far, y + (Math.sin(a) * far) / this.gestures.tall); if (f) return f; }
    return null;
  }
  private look(x: number, y: number) {
    const f = this.reach(x, y);
    if (!f) { this.unlight(); return null; }
    if (f.key !== this.hit) { this.hit = f.key; this.rungs = f.rungs; this.at = 0; } else this.rungs = f.rungs;
    this.at = Math.min(this.at, this.rungs.length - 1);
    this.light();
    return f;
  }
  private light() {
    this.dark();
    const o = this.rungs[this.at]?.obj;
    if (!o) return;
    this.glow = new THREE.Box3Helper(boxOfObj(o), 0x3d8bff);
    this.stage.scene.add(this.glow);
  }
  private dark() { if (this.glow) { this.stage.scene.remove(this.glow); this.glow.dispose(); this.glow = null; } }
  private unlight() { this.dark(); this.rungs = []; this.at = 0; this.hit = null; }

  /**
   * What a drag really moves. A part sits in a holder of its own, so a playing animation (which writes the part's own
   * place every frame) never puts it back; a whole creature is moved itself. A skinned part follows its bones, not its
   * place, so the creature it is on moves.
   */
  private holderOf(o: THREE.Object3D): THREE.Object3D {
    const bs = bodies(this.stage, this.model);
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (bs.some((b) => b.root === p)) return p; }
    if (bs.some((b) => b.root === o) || !o.parent) return o;
    if (o.parent.userData.penHold) return o.parent;
    const hold = new THREE.Group(), parent = o.parent;
    hold.userData.penHold = true;
    parent.add(hold);
    hold.add(o);
    return hold;
  }

  private carry(m: Extract<Move, { do: "pen" }>) {
    if (m.at === "start") {
      const f = this.look(m.x, m.y), o = this.rungs[this.at]?.obj;
      if (!f || !o) { this.said = "Nothing to pick there"; return; }
      this.said = "";
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(this.stage.camera.getWorldDirection(new THREE.Vector3()), f.point);
      const obj = this.holderOf(o);
      this.drag = { obj, plane, from: f.point, was: obj.position.clone(), moved: false };
      return;
    }
    const d = this.drag;
    if (!d) return;
    if (m.at === "drop") { d.obj.position.copy(d.was); this.drag = null; this.light(); return; }
    const to = this.ray(m.x, m.y).intersectPlane(d.plane, new THREE.Vector3());
    if (to) {
      const parent = d.obj.parent!;
      parent.updateWorldMatrix(true, false);
      const a = parent.worldToLocal(d.from.clone()), b = parent.worldToLocal(to.clone());
      const [sx, sy] = [this.stage.toScreen(d.from), this.stage.toScreen(to)];
      if (d.moved || Math.hypot(sx.x - sy.x, sx.y - sy.y) > 5) {
        d.moved = true;
        d.obj.position.copy(d.was).add(b.sub(a));
        d.obj.updateMatrix();
        d.obj.updateMatrixWorld(true);
        this.light();
      }
    }
    if (m.at !== "end") return;
    this.drag = null;
    if (!d.moved) return;
    const r = this.rungs[this.at]!, by = to ? to.sub(d.from) : new THREE.Vector3(), box = boxOfObj(d.obj);
    this.mark.nextNote();
    const made = this.mark.addPick({ what: r.what, kind: r.kind, box, parts: r.parts }, outline(this.stage, box));
    const n = made ? this.mark.current : null;
    if (n !== null) this.mark.setWords(n, `Move ${r.what}: ${way(by) || "a hair"}`);
    this.said = `Moved ${r.what}`;
    this.done.push({ kind: "move", obj: d.obj, was: d.was, n });
    this.mark.nextNote();
  }

  undo() {
    const d = this.done.pop();
    if (!d) { this.said = "Nothing to undo"; return; }
    if (d.kind === "move") { d.obj.position.copy(d.was); d.obj.updateMatrix(); d.obj.updateMatrixWorld(true); if (d.n !== null) this.mark.remove(d.n); this.unlight(); }
    else {
      const c = this.mark.get(d.n);
      if (c && c === this.mark.corrections.at(-1)) this.mark.undo(); else if (c) this.mark.remove(d.n);
    }
    this.said = "Undone";
    this.stage.dirty = true;
  }

  dispose() { this.letGo(); this.dark(); this.ink = []; this.stage.dirty = true; }
}
