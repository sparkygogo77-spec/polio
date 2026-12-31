/**
 * 🎞 ANIMCOURSE: the 3D side of a mob's course (`courseRules.ts`) and of its home ground (`homeRules.ts`).
 *
 * One model, one renderer, drawn only when something changed (a new second, a turned camera): a paused course costs
 * nothing. Second `t` is set, never stepped: the body's clip is put at its own second, the clip before it is held at
 * its last frame and faded out over the blend the sandbox uses, and the file's `<name>_motion` node (its travel) is
 * laid on from where the leg began. So backing up shows exactly the frame that was there.
 */
import * as THREE from "three";
import { letGo, watchContext, type ContextCare } from "@/features/hub/floor/contextCare";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { loadModel } from "@/features/hub/stage/body";
import { bodyBox } from "@/features/models/poseTile";
import { mergeParts, propsOf, setPieces } from "@/features/creatures/guest";
import { wearJSpider } from "@/features/creatures/looks";
import { blendTime } from "@/features/creatures/moveTune";
import { KINDS, buildCourse, courseAt, sayNow, stepOn, type ClipIn, type Course, type Pose, type Scenario } from "./courseRules";
import { HABITATS, groundOf, habitatOf, spinsHammocks, type Ground, type Size } from "./homeRules";

const yawOf = (q: THREE.Quaternion) => Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
const UP = new THREE.Vector3(0, 1, 0);
const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

type Travel = {
  /** The motion node's place and turn at a second of the clip (the file's own keys; its rest where the clip has none). */
  at: (t: number, p: THREE.Vector3, q: THREE.Quaternion) => void;
  /** The flat part of where it stands as the clip begins, undone: laid before the clip's own travel. */ unStart: THREE.Matrix4;
  props: Set<THREE.Object3D>;
};
export type View = "follow" | "whole";
export type StageState = {
  ready: boolean; mob: string; scenario: Scenario; t: number; seconds: number; legs: number; clip: string; kind: string; says: string;
  at: number[]; heading: number; frames: number; blocks: number; strands: number; hammocks: number; habitat: string | null; seed: number | null;
  size: Size; scale: number; clear: { half: number; high: number } | null; view: View; left: number;
};

export class CourseStage {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(32, 1, 0.05, 4000);
  private holder = new THREE.Group();
  private land = new THREE.Group();
  private root: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private motion: THREE.Object3D | null = null;
  private rest = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  private actions = new Map<string, THREE.AnimationAction>();
  private travel = new Map<string, Travel>();
  private props: THREE.Object3D[] = [];
  private clipsIn: ClipIn[] = [];
  private fwd = 0;
  private pace = 1;
  private sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  private shell: THREE.Material | null = null;
  private cut = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private line: [number, number][] = [];
  private bounds = new THREE.Box3();
  private feet = 0;
  private dirty = true;
  private w = 0; private h = 0;
  private target = new THREE.Vector3();
  private gone = false;
  /** Counts the loads asked for: only the newest may change the stage. */
  private loadSeq = 0;
  mob = "";
  course: Course = { scenario: "course", legs: [], seconds: 0, out: [], end: { x: 0, z: 0, yaw: 0 } };
  ground: Ground | null = null;
  /** The model's own size at rest (blocks): wide across its front, tall, long along it. */
  own: Size = { w: 1, h: 1, d: 1 };
  scale = 1;
  t = 0;
  frames = 0;
  view: View = "follow";
  /** The camera round the body: degrees round (0 = from ahead of where it first faces), degrees up, and how far (×). */
  turn = { az: 38, el: 16, zoom: 1 };

  private care: ContextCare;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.care = watchContext(canvas, { onRestored: () => { this.dirty = true; } });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.localClippingEnabled = true;
    this.scene.add(this.holder, this.land, new THREE.HemisphereLight(0xe8f0ff, 0x40362c, 1.5), this.sun, this.sun.target);
  }

  /** Opens a model and reads its clips: each one's length, and where its own travel leaves the body. */
  async load(url: string, mob: string) {
    const seq = ++this.loadSeq;
    const gltf = await loadModel(url);
    if (this.gone || seq !== this.loadSeq) return;
    this.stopMixer();
    this.mob = mob;
    const root = cloneSkinned(gltf.scene);
    const clips = mergeParts(gltf.animations ?? []);
    wearJSpider(root as unknown as Parameters<typeof wearJSpider>[0]);
    /* The body and its motion node, as the sandbox finds them (`creatures/guest.ts`). */
    let look: THREE.Object3D | null = null;
    root.traverse((o) => { if (!look && /_(root|body)$/i.test(o.name)) look = o; });
    const body: THREE.Object3D = look ?? root.children[0] ?? root;
    const prefix = (body.name.split("_")[0] ?? "").toLowerCase();
    let motion: THREE.Object3D | null = null;
    if (prefix) root.traverse((o) => { if (!motion && o.name.toLowerCase() === `${prefix}_motion`) motion = o; });
    if (!motion) { let o: THREE.Object3D = body; while (o.parent && o.parent !== root) o = o.parent; motion = o; }
    const mo = motion as THREE.Object3D, san = THREE.PropertyBinding.sanitizeNodeName, mName = san(mo.name);
    this.rest.p.copy(mo.position); this.rest.q.copy(mo.quaternion);
    this.props = propsOf(root, body);
    for (const p of setPieces(root, body, clips)) p.visible = false;
    this.holder.clear();
    this.holder.add(root);
    this.root = root; this.motion = mo;
    this.mixer = new THREE.AnimationMixer(root);

    const box = bodyBox(root), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    /* Its front: where its head is from its middle, in the motion node's own frame (else its long side). */
    let head: THREE.Object3D | null = null;
    root.traverse((o) => { if (!head && /head|skull|jaw|snout/i.test(o.name)) head = o; });
    const hp = head ? (head as THREE.Object3D).getWorldPosition(new THREE.Vector3()) : null;
    let fx = hp ? hp.x - mid.x : 0, fz = hp ? hp.z - mid.z : 0;
    if (Math.hypot(fx, fz) < Math.max(size.x, size.z) * 0.08) { fx = size.x > size.z ? 1 : 0; fz = fx ? 0 : 1; }
    const restYaw = yawOf(this.rest.q);
    this.fwd = Math.atan2(fx, fz) - restYaw;
    const alongX = Math.abs(fx) > Math.abs(fz);
    this.own = { w: alongX ? size.z : size.x, h: size.y, d: alongX ? size.x : size.z };
    /* A gait the file made on the spot is carried at this pace: a body length in about a second and a half. */
    this.pace = Math.max(0.4, this.own.d * 0.65);
    this.feet = box.min.y;

    this.actions.clear(); this.travel.clear();
    const ins: ClipIn[] = [];
    const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), p1 = new THREE.Vector3(), q1 = new THREE.Quaternion();
    for (const c of clips) {
      const pt = c.tracks.find((t) => t.name === `${mName}.position`), qt = c.tracks.find((t) => t.name === `${mName}.quaternion`);
      /* The track's own way between its keys (three sets `createInterpolant` on every track; its types leave it out). */
      const way = (k: THREE.KeyframeTrack, n: number) => (k as unknown as { createInterpolant: (r: Float32Array) => THREE.Interpolant }).createInterpolant(new Float32Array(n));
      const pi = pt ? way(pt, 3) : null, qi = qt ? way(qt, 4) : null;
      const at: Travel["at"] = (t, p, q) => {
        if (pi) { const v = pi.evaluate(t) as ArrayLike<number>; p.set(v[0]!, v[1]!, v[2]!); } else p.copy(this.rest.p);
        if (qi) { const v = qi.evaluate(t) as ArrayLike<number>; q.set(v[0]!, v[1]!, v[2]!, v[3]!).normalize(); } else q.copy(this.rest.q);
      };
      at(0, p0, q0); at(c.duration, p1, q1);
      const y0 = yawOf(q0), y1 = yawOf(q1);
      /* The start's flat part (its place on the ground and its heading), undone. */
      const flat = new THREE.Matrix4().makeRotationY(y0).setPosition(p0.x, 0, p0.z);
      const unStart = flat.clone().invert();
      /* Where the clip leaves it, in the frame it began in, then along its nose and to its left. */
      const e = p1.clone().setY(0).applyMatrix4(unStart);
      /* In the start's flat frame the motion node's heading is 0, so the nose points at `fwd`. */
      const nose = this.fwd;
      const ahead = e.x * Math.sin(nose) + e.z * Math.cos(nose), left = e.x * Math.cos(nose) - e.z * Math.sin(nose);
      let turn = y1 - y0; while (turn > Math.PI) turn -= Math.PI * 2; while (turn < -Math.PI) turn += Math.PI * 2;
      ins.push({ name: c.name, seconds: c.duration, step: { ahead, left, turn } });
      const names = new Set(c.tracks.map((t) => t.name.slice(0, t.name.lastIndexOf("."))));
      this.travel.set(c.name, { at, unStart, props: new Set(this.props.filter((p) => names.has(san(p.name)))) });
      const body_ = new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((t) => t !== pt && t !== qt));
      const a = this.mixer.clipAction(body_);
      a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
      this.actions.set(c.name, a);
    }
    this.clipsIn = ins;
  }

  /** Stops the model's clips and lets go of everything the mixer kept for it (before `root` changes). */
  private stopMixer() {
    if (!this.mixer) return;
    this.mixer.stopAllAction();
    if (this.root) this.mixer.uncacheRoot(this.root);
    this.mixer = null;
  }

  /**
   * Builds a scenario: the course's legs, the line the body really takes, and the ground round it. `size` (blocks) is
   * the mob's size in the game: the model is drawn at that size and its home is made to fit it. `seed` makes the home.
   */
  build(scenario: Scenario, opt: { seed?: string | number; size?: Size | null } = {}) {
    if (!this.root || !this.motion) return;
    this.scale = scenario === "home" && opt.size ? Math.max(0.05, opt.size.d / Math.max(0.01, this.own.d)) : 1;
    this.holder.scale.setScalar(this.scale);
    this.course = buildCourse(this.clipsIn, scenario, this.pace);
    this.t = Math.min(this.t, Math.max(0, this.course.seconds - 0.01));
    /* The line it takes: each leg's own travel, a few points a second. */
    this.holder.updateMatrixWorld(true);
    const parent = this.motion.parent!.matrixWorld, m = new THREE.Matrix4(), v = new THREE.Vector3();
    const line: [number, number][] = [], kinds: string[] = [];
    this.bounds.makeEmpty();
    for (const leg of this.course.legs) {
      const n = Math.max(2, Math.min(40, Math.ceil(leg.seconds * 4)));
      for (let i = 0; i <= n; i++) {
        this.place(leg.at + (leg.seconds * i) / n - (i === n ? 1e-3 : 0), m);
        v.setFromMatrixPosition(m).applyMatrix4(parent);
        line.push([v.x, v.z]); kinds.push(leg.kind);
        this.bounds.expandByPoint(v);
      }
    }
    if (!line.length) { line.push([0, 0]); kinds.push("idle"); this.bounds.expandByPoint(new THREE.Vector3()); }
    this.line = line;
    const size = { w: this.own.w * this.scale, h: this.own.h * this.scale, d: this.own.d * this.scale };
    this.dress(scenario, opt.seed ?? 1, size, kinds);
    this.dirty = true;
    this.setTime(this.t);
  }

  /** The motion node's matrix (in its parent's frame) at second `t` of the course. */
  private place(t: number, out: THREE.Matrix4, into?: { p: THREE.Vector3; q: THREE.Quaternion }) {
    const now = courseAt(this.course, t), leg = now.leg;
    const p = new THREE.Vector3(), q = new THREE.Quaternion();
    if (!leg) { out.compose(this.rest.p, this.rest.q, this.motion!.scale); return now; }
    const tr = this.travel.get(leg.clip)!;
    tr.at(now.clipAt, p, q);
    let base: Pose = now.base;
    /* A gait made on the spot: carried along its nose at the body's pace. */
    if (leg.carried) base = stepOn(base, { ahead: leg.carried * now.clipAt, left: 0, turn: 0 });
    /* The leg's frame (where the course has it, nose along its heading), then the file's travel from its own flat start. */
    const lay = new THREE.Matrix4().makeRotationY(base.yaw - this.fwd).setPosition(base.x, 0, base.z);
    const own = new THREE.Matrix4().compose(p, q, this.motion!.scale);
    out.copy(lay).multiply(tr.unStart).multiply(own);
    if (into) out.decompose(into.p, into.q, new THREE.Vector3());
    return now;
  }

  /** Shows second `t` of the course. */
  setTime(t: number) {
    if (!this.mixer || !this.motion) return;
    this.t = Math.max(0, Math.min(t, Math.max(0, this.course.seconds - 1e-3)));
    const m = new THREE.Matrix4(), a = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
    const now = this.place(this.t, m, a), leg = now.leg;
    if (!leg) return;
    const prev = now.index > 0 && now.play === 0 ? this.course.legs[now.index - 1]! : null;
    const fade = prev && prev.clip !== leg.clip ? blendTime(Math.max(this.own.w, this.own.d) / 2, leg.clipSeconds) : 0;
    const w = fade > 0 ? smooth(now.into / fade) : 1;
    const cur = this.actions.get(leg.clip)!, old = prev && w < 1 ? this.actions.get(prev.clip)! : null;
    for (const x of this.actions.values()) if (x !== cur && x !== old && x.isScheduled()) { x.paused = false; x.stop(); }
    const hold = (x: THREE.AnimationAction, time: number, weight: number) => { if (!x.isScheduled()) x.play(); x.paused = true; x.enabled = true; x.time = time; x.setEffectiveWeight(weight); };
    hold(cur, Math.min(now.clipAt, leg.clipSeconds - 1e-4), w);
    if (old && prev) hold(old, prev.clipSeconds - 1e-4, 1 - w);
    this.mixer.update(0);
    if (old && prev) {
      /* The travel blends with the body: from where the last move left it. */
      const b = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
      this.place(leg.at - 1e-3, new THREE.Matrix4(), b);
      a.p.lerpVectors(b.p, a.p, w); a.q.copy(b.q.slerp(a.q, w));
    }
    this.motion.position.copy(a.p); this.motion.quaternion.copy(a.q);
    const mine = this.travel.get(leg.clip)!.props;
    for (const p of this.props) p.visible = mine.has(p);
    this.dirty = true;
  }

  /* ---------- the ground ---------- */
  private dress(scenario: Scenario, seed: string | number, size: Size, kinds: string[]) {
    for (const o of [...this.land.children]) { o.traverse((x) => { const me = x as THREE.Mesh; me.geometry?.dispose(); const mt = me.material as THREE.Material | THREE.Material[] | undefined; for (const k of Array.isArray(mt) ? mt : mt ? [mt] : []) k.dispose(); }); this.land.remove(o); }
    this.shell = null;
    const floorY = this.feet * this.scale;
    this.land.position.y = floorY;
    const big = Math.max(size.w, size.d, 0.5);
    /* The line on the ground, each leg in its kind's colour. */
    const lp: number[] = [], lc: number[] = [], col = new THREE.Color();
    for (let i = 1; i < this.line.length; i++) {
      const a = this.line[i - 1]!, b = this.line[i]!;
      col.set(KINDS[kinds[i] as keyof typeof KINDS]?.colour ?? "#ffffff");
      lp.push(a[0], 0.02 * big, a[1], b[0], 0.02 * big, b[1]); lc.push(col.r, col.g, col.b, col.r, col.g, col.b);
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute("color", new THREE.Float32BufferAttribute(lc, 3));
    const path = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: scenario === "home" ? 0.55 : 0.95, depthTest: scenario !== "home" }));
    path.name = "course-line"; path.renderOrder = 2;
    this.land.add(path);

    const boxes: { x: number; y: number; z: number; w: number; h: number; d: number; colour: string; shell?: boolean; yaw?: number }[] = [];
    if (scenario === "course") {
      this.ground = null;
      this.scene.background = new THREE.Color("#0d1020"); this.scene.fog = null;
      const step = Math.max(0.5, Math.pow(2, Math.round(Math.log2(big / 4))));
      const s = this.bounds.getSize(new THREE.Vector3()), c = this.bounds.getCenter(new THREE.Vector3());
      const side = Math.ceil((Math.max(s.x, s.z) + big * 12) / step / 2) * 2;
      const grid = new THREE.GridHelper(side * step, Math.min(400, side), 0x7f8fc0, 0x2c3552);
      grid.position.set(Math.round(c.x / step) * step, 0, Math.round(c.z / step) * step);
      (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.6;
      this.land.add(grid);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(side * step, side * step), new THREE.MeshStandardMaterial({ color: 0x161a2c, roughness: 1 }));
      floor.rotation.x = -Math.PI / 2; floor.position.set(grid.position.x, -0.01 * big, grid.position.z);
      this.land.add(floor);
      /* A gate where each move begins (one a place: moves made on the spot share theirs), in the move's colour. */
      const wide = size.w * 0.9 + big * 0.5, tall = size.h * 1.25 + big * 0.2, post = big * 0.05;
      let last: [number, number] | null = null;
      this.holder.updateMatrixWorld(true);
      const parent = this.motion!.parent!.matrixWorld, m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion();
      for (const leg of this.course.legs) {
        this.place(leg.at, m);
        v.setFromMatrixPosition(m).applyMatrix4(parent);
        if (last && Math.hypot(v.x - last[0], v.z - last[1]) < big * 0.8) continue;
        last = [v.x, v.z];
        q.setFromRotationMatrix(m);
        const yaw = yawOf(q) + this.fwd, colour = KINDS[leg.kind].colour, cx = Math.cos(yaw), sx = Math.sin(yaw);
        for (const sgn of [-1, 1]) boxes.push({ x: v.x + cx * wide * sgn, y: tall / 2, z: v.z - sx * wide * sgn, w: post, h: tall, d: post, colour, yaw });
        boxes.push({ x: v.x, y: tall, z: v.z, w: wide * 2 + post, h: post, d: post, colour, yaw });
      }
    } else {
      const habitat = habitatOf(this.mob);
      const g = groundOf(habitat, seed, this.line, size, { hammocks: spinsHammocks(this.mob) });
      this.ground = g;
      const H = HABITATS[habitat];
      this.scene.background = new THREE.Color(H.sky);
      this.scene.fog = new THREE.Fog(H.fog[0], 1, 1000);
      boxes.push(...g.blocks);
      if (g.strands.length) {
        const sp: number[] = [], sc: number[] = [];
        for (const s of g.strands) { col.set(s.colour); for (let i = 3; i < s.pts.length; i += 3) { sp.push(s.pts[i - 3]!, s.pts[i - 2]!, s.pts[i - 1]!, s.pts[i]!, s.pts[i + 1]!, s.pts[i + 2]!); sc.push(col.r, col.g, col.b, col.r, col.g, col.b); } }
        const sg = new THREE.BufferGeometry();
        sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute("color", new THREE.Float32BufferAttribute(sc, 3));
        const silk = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, fog: false }));
        silk.name = "strands";
        this.land.add(silk);
      }
      if (habitat === "sea" && g.water !== null) {
        const s = this.bounds.getSize(new THREE.Vector3()), c = this.bounds.getCenter(new THREE.Vector3());
        const top = new THREE.Mesh(new THREE.PlaneGeometry(s.x + big * 40, s.z + big * 40), new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, fog: false }));
        top.rotation.x = -Math.PI / 2; top.position.set(c.x, g.water, c.z);
        this.land.add(top);
      }
    }
    /* Every block is one copy of one cube; a cave's walls and roof are their own set, cut open on the camera's side. */
    const unit = new THREE.BoxGeometry(1, 1, 1), mat4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
    for (const isShell of [false, true]) {
      const list = boxes.filter((b) => !!b.shell === isShell);
      if (!list.length) continue;
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true, clippingPlanes: isShell ? [this.cut] : [] });
      if (isShell) this.shell = mat;
      const mesh = new THREE.InstancedMesh(unit, mat, list.length);
      mesh.name = isShell ? "shell" : "blocks";
      list.forEach((b, i) => {
        pos.set(b.x, b.y, b.z); quat.setFromAxisAngle(UP, b.yaw ?? 0); scl.set(b.w, b.h, b.d);
        mesh.setMatrixAt(i, mat4.compose(pos, quat, scl));
        mesh.setColorAt(i, col.set(b.colour));
      });
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.frustumCulled = false;
      this.land.add(mesh);
    }
  }

  /* ---------- the camera and the picture ---------- */
  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1));
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / Math.max(1, h); this.cam.updateProjectionMatrix();
    this.dirty = true;
  }
  orbit(dx: number, dy: number) { this.turn.az -= dx * 0.4; this.turn.el = Math.max(-8, Math.min(88, this.turn.el + dy * 0.3)); this.dirty = true; }
  zoom(f: number) { this.turn.zoom = Math.max(0.35, Math.min(6, this.turn.zoom * f)); this.dirty = true; }
  setView(v: View) { this.view = v; this.dirty = true; }
  resetCamera() { this.turn = { az: 38, el: 16, zoom: 1 }; this.dirty = true; }
  touch() { this.dirty = true; }

  private aim() {
    if (!this.motion) return;
    const big = Math.max(this.own.w, this.own.d, this.own.h) * this.scale, floorY = this.feet * this.scale;
    const whole = this.view === "whole";
    let dist: number, el = this.turn.el;
    if (whole) {
      this.bounds.getCenter(this.target); this.target.y = floorY;
      const s = this.bounds.getSize(new THREE.Vector3());
      const r = Math.max(big * 2, Math.hypot(s.x, s.z) / 2 + big);
      el = Math.max(el, 48);
      dist = (r / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2))) * 1.05 * this.turn.zoom / Math.min(1, this.cam.aspect);
    } else {
      this.motion.getWorldPosition(this.target);
      this.target.y = floorY + this.own.h * this.scale * 0.45;
      dist = big * 3.1 * this.turn.zoom / Math.min(1, Math.max(0.5, this.cam.aspect / 1.4));
    }
    const az = THREE.MathUtils.degToRad(this.turn.az), e = THREE.MathUtils.degToRad(el);
    this.cam.position.set(this.target.x + Math.sin(az) * Math.cos(e) * dist, this.target.y + Math.sin(e) * dist, this.target.z + Math.cos(az) * Math.cos(e) * dist);
    this.cam.near = Math.max(0.02, dist / 200); this.cam.far = dist * 40 + 500; this.cam.updateProjectionMatrix();
    this.cam.lookAt(this.target);
    this.sun.position.set(this.target.x + big * 3, this.target.y + big * 6, this.target.z + big * 2); this.sun.target.position.copy(this.target);
    const g = this.ground;
    if (g && this.scene.fog instanceof THREE.Fog) {
      const f = HABITATS[g.habitat].fog;
      this.scene.fog.near = whole ? dist * 2 : dist + big * f[1]; this.scene.fog.far = whole ? dist * 6 : dist + big * f[2];
    }
    if (g && this.shell) {
      /* A cave is cut open like a doll's house: from the side, the half on the camera's side goes; from above, the roof. */
      if (whole || el > 42) this.cut.set(new THREE.Vector3(0, -1, 0), floorY + g.clear.high * 0.98);
      else {
        const n = new THREE.Vector3(this.target.x - this.cam.position.x, 0, this.target.z - this.cam.position.z).normalize();
        this.cut.setFromNormalAndCoplanarPoint(n, this.target.clone().addScaledVector(n, -g.clear.half * 0.35));
      }
    }
  }

  /** Draws if anything changed since the last picture. True when it drew. */
  render(force = false): boolean {
    if (this.gone || this.care.lost() || (!this.dirty && !force) || !this.root || this.w < 8) return false;
    this.aim();
    this.renderer.render(this.scene, this.cam);
    this.dirty = false;
    this.frames++;
    return true;
  }
  /** The picture as it is now (Mark up's read of the canvas: a WebGL canvas reads blank a frame later). */
  picture(): string | null { if (!this.render(true)) return null; try { return this.canvas.toDataURL("image/png"); } catch { return null; } }

  state(): StageState {
    const now = courseAt(this.course, this.t), p = new THREE.Vector3(), q = new THREE.Quaternion();
    if (this.motion) { this.motion.getWorldPosition(p); this.motion.getWorldQuaternion(q); }
    const r = (x: number) => Math.round(x * 1000) / 1000;
    return {
      ready: !!this.root, mob: this.mob, scenario: this.course.scenario, t: r(this.t), seconds: r(this.course.seconds), legs: this.course.legs.length, clip: now.leg?.clip ?? "", kind: now.leg?.kind ?? "",
      says: sayNow(this.mob, this.course, this.t), at: [r(p.x), r(p.y), r(p.z)], heading: r(yawOf(q) + this.fwd), frames: this.frames,
      blocks: this.ground?.blocks.length ?? 0, strands: this.ground?.strands.length ?? 0, hammocks: this.ground?.hammocks.length ?? 0, habitat: this.ground?.habitat ?? null, seed: this.ground?.seed ?? null,
      size: { w: r(this.own.w), h: r(this.own.h), d: r(this.own.d) }, scale: r(this.scale), clear: this.ground ? { half: r(this.ground.clear.half), high: r(this.ground.clear.high) } : null, view: this.view, left: this.course.out.length,
    };
  }

  dispose() {
    this.gone = true;
    this.stopMixer();
    this.land.traverse((x) => { const me = x as THREE.Mesh; me.geometry?.dispose(); const mt = me.material as THREE.Material | THREE.Material[] | undefined; for (const k of Array.isArray(mt) ? mt : mt ? [mt] : []) k.dispose(); });
    /* 🧯 C117: the 3D picture goes back to the browser once the canvas is off the page. React mounts a panel twice in
       development and the second stage draws on the same canvas, so `letGo` looks a tick later. */
    this.care.stop();
    letGo(this.renderer);
  }
}
