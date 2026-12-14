/**
 * 🌳 ANIMTREE: the map standing in the sandbox's ground. Each place is a plot: its clip's loop on it, small enough to walk
 * round; a clip not made yet is its action's icon in blocks. Paths of blocks join them, the picked way lit.
 * One file is loaded once; every plot wears a copy of it that shares its shapes and pictures. The four plots nearest the
 * eye move every frame, the others take turns (one a frame), so the whole map never costs more than six moving fights.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ModelStage } from "@/features/models/viewer";
import { ACTIONS, squares } from "./actions";
import { bestFrame, nextOf, nodeOf, spotAt, stayOf, type AnimTree, type Frame, type TreeNode } from "./treeRules";

type Plot = { node: TreeNode; at: THREE.Vector3; body: THREE.Object3D | null; mixer: THREE.AnimationMixer | null; act: THREE.AnimationAction | null; length: number | null; owed: number; icon: THREE.InstancedMesh | null };
const NEAR = 4, REACH = 6, SEE = 150, LIT = new THREE.Color(0x46e6ff), DIM = new THREE.Color(0x8b86a8), TODO = new THREE.Color(0x5b5675), UP = new THREE.Vector3(0, 1, 0);

export class TreeStand {
  readonly group = new THREE.Group();
  tree: AnimTree | null = null;
  plots: Plot[] = [];
  at = "";
  bad = "";
  loaded = false;
  private frame: Frame = { x: 0, z: 0, a: 0 };
  private ver = 0;
  private turn = 0;
  private clock = 0;
  private path: THREE.InstancedMesh | null = null;
  private stones: { from: string; to: string }[] = [];
  private lent: THREE.Object3D[] = [];
  private glide: { target: THREE.Vector3; eye: THREE.Vector3; t: number } | null = null;
  private playLeft: number | null = null;
  private cube = new THREE.BoxGeometry(1, 1, 1);
  private plain = new THREE.MeshLambertMaterial({ color: 0xffffff });
  /** He walked up to a place. */ onNear: ((id: string) => void) | null = null;
  /** The place's clip has played through (while a branch plays). */ onDone: (() => void) | null = null;
  onChange: (() => void) | null = null;

  constructor(readonly st: ModelStage) { this.group.name = "anim_tree"; st.scene.add(this.group); }

  private y(x: number, z: number) { return this.st.groundAt(x, z) ?? this.st.world?.base.y ?? 0; }

  async open(tree: AnimTree, url: string): Promise<void> {
    this.clear();
    const me = ++this.ver, st = this.st, b = st.world?.base, gen = st.gen, loader = new GLTFLoader();
    const gone = () => me !== this.ver || st.disposed;
    this.tree = tree;
    this.frame = bestFrame(tree, [b?.x ?? 0, b?.z ?? 0], (x, z) => st.groundAt(x, z), (x, z) => { const w = gen?.waterAt(x, z), g = st.groundAt(x, z); return typeof w === "number" && g !== null && w > g; });
    this.plots = tree.nodes.map((node) => {
      const [x, z] = spotAt(this.frame, node.at), r = node.kind === "dot" ? 0.8 : 2.4;
      const y = Math.max(...[[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]].map(([i, j]) => this.y(x + i!, z + j!)));
      return { node, at: new THREE.Vector3(x, y, z), body: null, mixer: null, act: null, length: null, owed: 0, icon: null };
    });
    this.slabs(); this.paths();
    for (const p of this.plots) if (p.node.action) this.icon(p);
    this.look(this.plots[0]!.node.id, true);
    this.onChange?.(); st.wakeFights();
    void loader.loadAsync("/models/dark_lantern.glb").then((g) => {
      const p = this.plots.find((q) => q.node.kind === "hand");
      if (gone() || !p) return this.free(g.scene);
      this.lent.push(g.scene);
      const box = new THREE.Box3().setFromObject(g.scene), s = box.getSize(new THREE.Vector3()), k = 2.4 / Math.max(s.x, s.y, s.z, 1e-6), hold = new THREE.Group();
      g.scene.position.sub(box.getCenter(new THREE.Vector3()).setY(box.min.y));
      hold.add(g.scene); hold.scale.setScalar(k); hold.position.copy(p.at).setY(p.at.y + 0.35);
      p.body = hold; this.group.add(hold); st.wakeFights();
    }).catch(() => {});
    try {
      const g = await loader.loadAsync(url);
      if (gone()) return this.free(g.scene);
      this.lent.push(g.scene);
      for (const p of this.plots) {
        const clip = p.node.clip ? g.animations.find((a) => a.name === p.node.clip) : null;
        if (!clip) continue;
        /* the clip is there now: its loop stands here, not the icon */
        if (p.icon) { (p.icon.material as THREE.Material).dispose(); p.icon.removeFromParent(); p.icon.dispose(); p.icon = null; }
        const body = g.scene.clone(true);
        body.scale.multiplyScalar(tree.scale * (p.node.kind === "start" ? 1.25 : 1)); body.rotation.y = -this.frame.a; body.position.copy(p.at).setY(p.at.y + 0.35);
        p.body = body; p.length = clip.duration;
        p.mixer = new THREE.AnimationMixer(body); p.act = p.mixer.clipAction(clip); p.act.play(); p.mixer.update(0);
        this.group.add(body);
        this.onChange?.(); st.wakeFights();
        await new Promise((r) => setTimeout(r, 16));
        if (gone()) return;
      }
    } catch (e) { if (!gone()) this.bad = (e as Error).message || "the file did not open"; }
    if (!gone()) { this.loaded = true; this.onChange?.(); st.wakeFights(); }
  }

  /** The plots: a step of blocks, the start the biggest, a fork only a small one. */
  private slabs() {
    const m = new THREE.InstancedMesh(this.cube, this.plain, this.plots.length * 2), M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(UP, -this.frame.a);
    this.plots.forEach((p, i) => {
      const w = p.node.kind === "dot" ? 1.8 : p.node.kind === "start" ? 8 : p.node.kind === "hand" ? 4 : 6.4, d = p.node.kind === "dot" ? 1.8 : w * 0.72;
      m.setMatrixAt(i * 2, M.compose(p.at.clone().setY(p.at.y - 0.4), q, new THREE.Vector3(w, 1.2, d)));
      m.setColorAt(i * 2, new THREE.Color(0x2d2942));
      m.setMatrixAt(i * 2 + 1, M.compose(p.at.clone().setY(p.at.y + 0.26), q, new THREE.Vector3(w - 0.5, 0.14, d - 0.5)));
      m.setColorAt(i * 2 + 1, new THREE.Color(p.node.action ? 0x3a3552 : 0x4a4468));
    });
    m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m);
  }
  private paths() {
    const at: THREE.Vector3[] = []; this.stones = [];
    for (const e of this.tree!.edges) {
      const a = this.plots.find((p) => p.node.id === e.from)!.at, b = this.plots.find((p) => p.node.id === e.to)!.at, n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 0.9));
      for (let i = 1; i < n; i++) { const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n; at.push(new THREE.Vector3(x, this.y(x, z) + 0.1, z)); this.stones.push(e); }
    }
    const m = new THREE.InstancedMesh(this.cube, new THREE.MeshBasicMaterial({ color: 0xffffff }), at.length), M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(UP, -this.frame.a), s = new THREE.Vector3(0.5, 0.2, 0.5);
    at.forEach((p, i) => { m.setMatrixAt(i, M.compose(p, q, s)); m.setColorAt(i, DIM); });
    m.computeBoundingSphere(); this.path = m; this.group.add(m);
  }
  private icon(p: Plot) {
    const a = ACTIONS[p.node.action!], sq = squares(a), M = new THREE.Matrix4();
    const m = new THREE.InstancedMesh(this.cube, new THREE.MeshLambertMaterial({ color: a.colour, emissive: a.colour, emissiveIntensity: 0.35 }), sq.length);
    sq.forEach(([x, y], i) => m.setMatrixAt(i, M.makeTranslation(x, y + 0.5, 0)));
    m.scale.set(0.28, 0.28, 0.28); m.rotation.y = -this.frame.a; m.position.copy(p.at).setY(p.at.y + 0.7);
    m.computeBoundingSphere(); p.icon = m; this.group.add(m);
  }
  /** The picked way is lit; a path to a place not made yet is darker. */
  light(route: readonly string[]) {
    if (!this.path || !this.tree) return;
    const on = new Set(route.slice(1).map((x, i) => `${route[i]}>${x}`));
    this.stones.forEach((e, i) => this.path!.setColorAt(i, on.has(`${e.from}>${e.to}`) ? LIT : nodeOf(this.tree!, e.to)?.action ? TODO : DIM));
    this.path.instanceColor!.needsUpdate = true; this.st.wakeFights();
  }

  /** To a place: the view glides there; while he walks, he goes there himself. */
  look(id: string, now = false) {
    const p = this.plots.find((q) => q.node.id === id); if (!p) return;
    this.at = id;
    if (this.st.flyer?.on) return this.st.wakeFights();
    if (this.st.follow) this.st.setFollow(null);
    const s = Math.sin(this.frame.a), c = Math.cos(this.frame.a), back = p.node.kind === "start" ? 13 : 10.5;
    /* from the front when it is clear; round or above a tree or a hill that stands between (else the sandbox's own camera pulls in too close) */
    const target = p.at.clone().setY(p.at.y + 1.8), v = new THREE.Vector3();
    let eye = new THREE.Vector3(), least = Infinity;
    for (const [turn, up] of [[0, 5.2], [0.5, 5.2], [-0.5, 5.2], [0, 8], [0.6, 8], [-0.6, 8], [1, 6], [-1, 6], [0, 11]] as const) {
      const ct = Math.cos(turn), sn = Math.sin(turn), x = -s * ct + c * sn, z = c * ct + s * sn, e = new THREE.Vector3(p.at.x + x * back, 0, p.at.z + z * back);
      e.y = Math.max(p.at.y + up, this.y(e.x, e.z) + 2);
      let hits = 0; for (let i = 5; i <= 20; i++) { v.lerpVectors(target, e, i / 20); if (this.st.solidAt(v)) hits++; }
      if (hits < least) { least = hits; eye = e; }
      if (!hits) break;
    }
    this.glide = { target, eye, t: now ? 1 : 0 };
    this.st.controls.enabled = true; this.st.wakeFights();
  }
  /** The whole map in view. */
  whole() {
    if (this.st.flyer?.on) this.st.land();
    const mid = new THREE.Box3().setFromPoints(this.plots.map((p) => p.at)).getCenter(new THREE.Vector3()), s = Math.sin(this.frame.a), c = Math.cos(this.frame.a);
    const half = Math.tan((this.st.camera.fov * Math.PI) / 360), d = Math.max(60 / (half * this.st.camera.aspect), 38);
    this.st.controls.maxDistance = Math.max(this.st.controls.maxDistance, d * 1.5);
    this.glide = { target: mid, eye: new THREE.Vector3(mid.x - s * d * 0.72, mid.y + d * 0.7, mid.z + c * d * 0.72), t: 0 }; this.st.wakeFights();
  }
  /** Play the place he is at from its start, then `onDone`; null stops. */
  play(id: string | null) {
    const p = id ? this.plots.find((q) => q.node.id === id) : null;
    this.playLeft = p ? stayOf(p.node, p.length) : null;
    if (p?.act) { p.act.time = 0; p.owed = 0; }
    this.st.wakeFights();
  }

  step(dt: number) {
    if (!this.tree) return;
    this.clock += dt;
    const st = this.st, g = this.glide;
    if (g) {
      const k = g.t >= 1 ? 1 : 1 - Math.exp(-dt * 4.5);
      st.controls.target.lerp(g.target, k); st.camera.position.lerp(g.eye, k); st.controls.update();
      if (k === 1 || st.camera.position.distanceToSquared(g.eye) < 4e-3) this.glide = null;
    }
    const eye = st.flyer?.on ? st.camera.position : st.controls.target;
    const near = this.plots.map((p) => ({ p, d: p.at.distanceTo(eye) })).sort((a, b) => a.d - b.d);
    for (const { p, d } of near) if (p.body) p.body.visible = d < SEE;
    const live = near.filter((x) => x.p.mixer && x.d < SEE).map((x) => x.p), now = live.filter((p, i) => i < NEAR || p.node.id === this.at), rest = live.filter((p) => !now.includes(p));
    for (const p of live) p.owed += dt;
    if (rest.length) now.push(rest[this.turn++ % rest.length]!);
    for (const p of now) { p.mixer!.update(p.owed); p.owed = 0; }
    for (const p of this.plots) if (p.icon) p.icon.position.y = p.at.y + 0.7 + Math.sin(this.clock * 1.6 + p.at.x) * 0.12;
    if (st.flyer?.on && this.playLeft === null) { const n = near.find((x) => x.p.node.kind !== "dot"); if (n && n.d < REACH && n.p.node.id !== this.at) { this.at = n.p.node.id; this.onNear?.(this.at); } }
    if (this.playLeft !== null && (this.playLeft -= dt) <= 0) { this.playLeft = null; this.onDone?.(); }
    st.dirty = true;
  }
  /** The place under the pointer. */
  hit(ray: THREE.Ray): string | null {
    let best: { id: string; d: number } | null = null;
    const b = new THREE.Box3(), v = new THREE.Vector3(), o = new THREE.Vector3();
    for (const p of this.plots) {
      const w = p.node.kind === "dot" ? 2 : 5.5, h = p.node.kind === "dot" ? 1.2 : 5;
      b.setFromCenterAndSize(v.copy(p.at).setY(p.at.y + h / 2), new THREE.Vector3(w, h, w));
      if (ray.intersectBox(b, o)) { const d = o.distanceTo(ray.origin); if (!best || d < best.d) best = { id: p.node.id, d }; }
    }
    return best?.id ?? null;
  }
  state() {
    const tree = this.tree;
    return { tree: tree?.id ?? null, at: this.at, loaded: this.loaded, bad: this.bad, plots: tree ? this.plots.map((p) => ({ id: p.node.id, loop: !!p.mixer, icon: !!p.icon, time: p.act?.time ?? null, spot: p.at.toArray(), next: nextOf(tree, p.node.id) })) : [] };
  }
  private free(root: THREE.Object3D) {
    root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      m.geometry.dispose();
      for (const x of [m.material].flat() as THREE.MeshStandardMaterial[]) { for (const t of [x.map, x.emissiveMap, x.normalMap, x.metalnessMap, x.roughnessMap]) t?.dispose(); x.dispose(); }
    });
  }
  private clear() {
    this.ver++;
    for (const p of this.plots) if (p.mixer) { p.mixer.stopAllAction(); p.mixer.uncacheRoot(p.mixer.getRoot() as THREE.Object3D); }
    for (const o of [...this.group.children]) { const m = o as THREE.InstancedMesh; if (m.isInstancedMesh) { if (m.material !== this.plain) (m.material as THREE.Material).dispose(); m.dispose(); } o.removeFromParent(); }
    for (const r of this.lent) this.free(r);
    this.lent = []; this.plots = []; this.stones = []; this.path = null; this.tree = null; this.glide = null; this.playLeft = null; this.at = ""; this.bad = ""; this.loaded = false;
  }
  close() { this.clear(); this.st.wakeFights(); this.onChange?.(); }
  dispose() { this.clear(); this.cube.dispose(); this.plain.dispose(); this.group.removeFromParent(); }
}
