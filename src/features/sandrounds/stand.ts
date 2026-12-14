/**
 * 🧱 SANDROUNDS: a round standing in the sandbox (J, 12 Dec 2026: "give me like 20 models in a sandbox grid and the cycling
 * view that i want like would be on a anvil, hide the models in the sky and bring them down if you must, we will go a
 * level up"; "when going to another question it slides all the previous models for the new rounds").
 *
 * The grid hangs over the anvil in the sandbox's own light. One model at a time comes down onto the anvil while the others
 * go up into the sky; the next question slides the old ones off to one side and the new ones in from the other.
 * Each model waits with small copies of its pictures; only the one on the anvil wears its full ones.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ModelStage } from "@/features/models/viewer";
import { changedParts, colsFor, feelOf, gridSpots, isEffect, newParts, partName, type Feel } from "./rules";
import { Shot } from "./shot";
import { clone as copyOf } from "three/examples/jsm/utils/SkeletonUtils.js";
import { hear, load } from "@/features/soundear/ear";

export type StandItem = { key: string; label: string; name: string; url: string; words: string; feel?: unknown; why?: string; /** the move a round of moves asks about */ clip?: string; /** 🔊 SOUNDEAR: the sound a round of sounds asks about ("trex/attack"), heard on that move */ sound?: string };
export type Cell = {
  item: StandItem; /** in the grid: its place, size and (inside) the model, its middle at 0 */ box: THREE.Group; inner: THREE.Group;
  root: THREE.Object3D | null; shot: Shot | null; feel: Feel | null; shape: Record<string, number[]>; fresh: string[]; size: THREE.Vector3; bad?: string;
  spot: THREE.Vector3; at: THREE.Vector3; k: number;
};
type Lite = { mesh: THREE.Mesh; full: THREE.Material | THREE.Material[]; lite: THREE.Material | THREE.Material[] };
const SKY = 16, SLIDE = 14, CW = 0.78, CH = 0.5, FIT = 0.62, TALL = 0.36;
const NEW = 0x46e6ff;

/** A small copy of a picture for the grid (a 2048 picture on each of 20 models would fill the graphics card). */
function small(t: THREE.Texture | null): THREE.Texture | null {
  const img = t?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!t || !img?.width) return t;
  const k = Math.min(1, 384 / Math.max(img.width, img.height));
  if (k === 1) return t;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext("2d")!; g.imageSmoothingEnabled = true; g.drawImage(img, 0, 0, c.width, c.height);
  const s = new THREE.CanvasTexture(c);
  s.colorSpace = t.colorSpace; s.flipY = t.flipY; s.wrapS = t.wrapS; s.wrapT = t.wrapT; s.magFilter = t.magFilter; s.channel = t.channel;
  return s;
}

export class RoundStand {
  readonly group = new THREE.Group();
  cells: Cell[] = [];
  private old: { cells: Cell[]; t: number; dir: number }[] = [];
  id = "";
  key = "";
  view: "grid" | "one" = "grid";
  /** Where the grid stands: its middle, and the way it faces. */
  private mid = new THREE.Vector3();
  private lites = new Map<Cell, Lite[]>();
  private skin: THREE.Mesh[] = [];
  private skinMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide,
    uniforms: { t: { value: 0 }, c: { value: new THREE.Color(NEW) } },
    vertexShader: "varying vec3 n;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
    fragmentShader: "uniform float t;uniform vec3 c;varying vec3 n;varying vec3 v;void main(){float rim=1.-abs(dot(normalize(n),normalize(v)));float a=(.2+.5*rim*rim)*(.72+.28*sin(t*3.2));gl_FragColor=vec4(c,a);}",
  });
  /** What is new is lit on the model. */
  lit = true;
  private ver = 0;
  private clock = 0;
  onChange: (() => void) | null = null;

  constructor(readonly st: ModelStage) { this.group.name = "sand_round"; st.scene.add(this.group); this.skinMat.name = "sand_round_new"; }

  cell(key = this.key) { return this.cells.find((c) => c.item.key === key) ?? null; }
  /** The model on the anvil now, when the round put it there. */
  get shown(): Cell | null { const c = this.cell(), a = this.st.anvil; return this.view === "one" && c?.root && a?.now?.root === c.root ? c : null; }

  /** A round comes out; the one before slides off (`dir`: 1, the new comes from the right). */
  async open(id: string, items: StandItem[], key: string, view: "grid" | "one", dir = 1): Promise<void> {
    const a = this.st.anvilOf();
    if (!a) return;
    const up = a.state === "up" && view === "one";
    this.takeBack();
    if (up) a.state = "up";
    const first = !this.id;
    if (this.cells.length) this.old.push({ cells: this.cells, t: 0, dir });
    this.id = id; this.key = key; this.view = view;
    const n = items.length, rows = Math.ceil(n / colsFor(n)), me = ++this.ver;
    this.mid.copy(a.top).add(new THREE.Vector3(0, 0.75 + (rows * CH) / 2, 0));
    const spots = gridSpots(n, CW, CH);
    this.cells = items.map((item, i) => {
      const box = new THREE.Group(), inner = new THREE.Group();
      box.name = `round_${item.key}`; box.add(inner); this.group.add(box);
      const spot = new THREE.Vector3(this.mid.x + spots[i]![0], this.mid.y + spots[i]![1], this.mid.z);
      /* the first round comes down from the sky; a next one slides in */
      const at = spot.clone().add(first ? new THREE.Vector3(0, SKY, 0) : new THREE.Vector3(SLIDE * dir, 0, 0));
      box.position.copy(at);
      return { item, box, inner, root: null, shot: null, feel: null, shape: {}, fresh: [], size: new THREE.Vector3(), spot, at, k: 1 };
    });
    if (view === "grid") { if (a.state === "up") a.leave(false); this.lookGrid(); }
    this.st.wakeFights(); this.onChange?.();
    /* the asked one first, then the rest, three at a time */
    const queue = [...this.cells].sort((x, y) => Number(y.item.key === key) - Number(x.item.key === key));
    const loader = new GLTFLoader();
    /* 🔊 SOUNDEAR: a round of sounds is one model many times over: its file is read once and copied, not fetched for each */
    const files = new Map<string, ReturnType<GLTFLoader["loadAsync"]>>(), twice = (u: string) => items.filter((i) => i.url === u).length > 1;
    const open = async (u: string) => { if (!twice(u)) return loader.loadAsync(u); let f = files.get(u); if (!f) { f = loader.loadAsync(u); files.set(u, f); } const g = await f; return { scene: copyOf(g.scene) as THREE.Group, animations: g.animations }; };
    const work = async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        try {
          const g = await open(c.item.url);
          if (this.ver !== me || this.st.disposed) return;
          this.fill(c, g.scene, g.animations);
        } catch (e) { c.bad = (e as Error).message; }
        this.size(); this.compare(); this.onChange?.(); this.st.wakeFights();
        if (c.item.key === this.key && this.view === "one") this.bring(c);
        /* a frame between models, so the world keeps moving */
        await new Promise((r) => setTimeout(r, 16));
      }
    };
    await Promise.all([work(), work(), work()]);
  }

  private fill(c: Cell, root: THREE.Object3D, clips: THREE.AnimationClip[]) {
    c.root = root;
    c.shot = new Shot(root, clips);
    const ear = c.shot.speak(c.item.sound ? c.item.sound.split("/")[0]! : `${c.item.name} ${c.item.url}`);
    if (ear && c.item.sound) { ear.only = { id: c.item.sound, clip: c.item.clip ?? "", heard: 0 }; void load(c.item.sound); }
    c.feel = feelOf(c.item, c.shot.measured);
    c.shot.own = c.feel; c.shot.want = c.feel;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3(), lites: Lite[] = [];
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const b = new THREE.Box3().setFromObject(m, true), s = b.getSize(new THREE.Vector3());
      if (!isEffect(m.name) && !b.isEmpty() && s.length() > 1e-3) box.union(b);
      const p = partName(m.name), was = c.shape[p];
      if (!was) c.shape[p] = [m.geometry.attributes.position?.count ?? 0, s.x, s.y, s.z];
      const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
      const lite = mats.map((f) => { const l = f.clone(); l.map = small(f.map); l.metalnessMap = l.roughnessMap = l.normalMap = null; if (f.metalnessMap) { l.metalness = 0.45; l.roughness = 0.4; } l.emissiveMap = small(f.emissiveMap); return l; });
      const L = { mesh: m, full: m.material, lite: Array.isArray(m.material) ? lite : lite[0]! };
      m.material = L.lite; lites.push(L);
    });
    if (box.isEmpty()) box.setFromObject(root);
    box.getSize(c.size);
    const mid = box.getCenter(new THREE.Vector3());
    c.inner.add(root); c.inner.position.copy(mid).negate();
    this.lites.set(c, lites);
    this.st.sun.dress(c.box);
  }
  /** Every model of the round at one scale, the longest filling its cell; a deep one (a creature) is turned to its side. */
  private size() {
    const long = Math.max(1e-6, ...this.cells.map((c) => Math.max(c.size.x, c.size.z) / FIT), ...this.cells.map((c) => c.size.y / TALL));
    for (const c of this.cells) { c.box.rotation.y = c.size.z > c.size.x * 1.15 ? Math.PI / 2 : 0; c.k = 1 / long; }
  }
  /** Which parts are new on each: its words, else the ones shaped least like the others'. */
  private compare() {
    for (const c of this.cells) {
      if (!c.root) continue;
      const parts = Object.keys(c.shape);
      c.fresh = newParts(c.item.words, parts, changedParts(c.shape, this.cells.filter((x) => x !== c && x.root).map((x) => x.shape)));
    }
    const s = this.shown; if (s) this.light(s);
  }

  /** Full pictures on (the anvil), or the small copies (the grid); the full ones then leave the graphics card. */
  private dressed(c: Cell, full: boolean) {
    for (const l of this.lites.get(c) ?? []) {
      l.mesh.material = full ? l.full : l.lite;
      if (!full) for (const m of (Array.isArray(l.full) ? l.full : [l.full]) as THREE.MeshStandardMaterial[]) for (const t of [m.map, m.metalnessMap, m.roughnessMap, m.emissiveMap, m.normalMap]) t?.dispose();
    }
  }
  /** The glow on the surface of what is new. */
  light(c: Cell | null) {
    for (const s of this.skin) s.removeFromParent();
    this.skin = [];
    if (c?.root && this.lit && !c.item.sound) {
      const on: THREE.Mesh[] = [];
      c.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && c.fresh.includes(partName(m.name))) on.push(m); });
      for (const m of on) {
        const sk = m as THREE.SkinnedMesh, s = sk.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, this.skinMat) : new THREE.Mesh(m.geometry, this.skinMat);
        if (sk.isSkinnedMesh) (s as unknown as THREE.SkinnedMesh).bind(sk.skeleton, sk.bindMatrix);
        s.name = "__sandselect"; s.raycast = () => {}; s.frustumCulled = false; s.castShadow = false;
        m.add(s); this.skin.push(s);
      }
    }
    this.st.dirty = true;
  }
  setLit(on: boolean) { this.lit = on; this.light(this.shown); this.onChange?.(); }

  /** This one comes down onto the anvil; the view keeps J's angle and distance from one to the next. */
  private bring(c: Cell) {
    const a = this.st.anvil;
    if (!a || !c.root || a.now?.root === c.root) return;
    this.light(null);
    this.dressed(c, true);
    const was = a.state === "up", turn = a.turn.clone();
    a.bring({ id: `round:${c.item.key}`, name: c.item.name, url: c.item.url }, c.root);
    /* 🔊 SOUNDEAR: a creature heard on its move stands over the anvil as a figure two blocks long, so all of the move is in view (a Godzilla at his own size would have the camera in his chest) */
    if (c.item.sound && a.now) { const d = a.now.dims, long = Math.max(d.x, d.y, d.z); if (long > 2) a.now.scale = 2 / long; }
    a.rise = c.item.sound && a.now ? Math.max(0, (a.now.dims.y * a.now.scale) / 2 - 0.22) : 0;
    if (was) { a.turn.copy(turn); a.holder.position.copy(a.top).add(new THREE.Vector3(0, 1.1, 0)); a.holder.quaternion.copy(turn); } else a.lift();
    if (c.item.sound) this.frame(c);
    c.shot?.rest();
    this.hear();
    this.light(c);
    this.st.sun.stale = true;
    this.onChange?.();
  }
  private framed = "";
  /**
   * 🔊 SOUNDEAR: a sound is judged on its move, so the whole model is put in view, between the bars, from the side where
   * nobody stands in front of it. Once a model: after that the view is his, and the next sound does not jolt it. The smith
   * does not make it first (his hammer would be heard over it).
   */
  private frame(c: Cell) {
    const st = this.st, a = st.anvil!, n = a.now!, cam = st.camera, el = st.renderer.domElement;
    a.forge.finish(false); a.forge.letView();
    const me = `${this.id}|${c.item.url}`;
    if (this.framed === me) return;
    this.framed = me;
    const at = a.top; at.y += 0.34 + a.rise;
    a.holder.position.copy(at);
    const W = Math.max(1, el.clientWidth), H = Math.max(1, el.clientHeight), kp = this.keep, r = (Math.max(n.dims.x, n.dims.y, n.dims.z) * n.scale) / 2;
    const fw = Math.max(0.3, (W - kp.left - kp.right) / W), fh = Math.max(0.3, (H - kp.top - kp.bottom) / H), half = Math.tan((cam.fov * Math.PI) / 360);
    const d = Math.max((r * 1.25) / (half * fh), (r * 1.35) / (half * cam.aspect * fw), 0.4);
    const folk = [st.person?.person.position, st.world?.base, ...st.guests.map((g) => g.base), ...a.forge.solids()].filter((p): p is THREE.Vector3 => !!p);
    let best = 0, room = -1;
    for (let i = 0; i < 16; i++) {
      const y = (i / 16) * Math.PI * 2, x = at.x + Math.sin(y) * d, z = at.z + Math.cos(y) * d;
      /* how near anyone comes to the line from the eye to the model */
      let near = 9;
      for (const p of folk) { const k = Math.max(0, Math.min(1, ((p.x - at.x) * (x - at.x) + (p.z - at.z) * (z - at.z)) / (d * d))); near = Math.min(near, Math.hypot(p.x - at.x - (x - at.x) * k, p.z - at.z - (z - at.z) * k) + (k < 0.05 ? 2 : 0)); }
      if (near > room + 0.05) { room = near; best = y; }
    }
    /* the bars take part of the view: the model is centred in what is left */
    const dx = ((kp.left - kp.right) / W) * half * cam.aspect * d, dy = ((kp.top - kp.bottom) / H) * half * d, up = 0.22;
    const aim = at.clone().add(new THREE.Vector3(-Math.cos(best) * dx, dy, Math.sin(best) * dx));
    st.controls.target.copy(aim);
    cam.position.copy(aim).add(new THREE.Vector3(Math.sin(best) * Math.cos(up) * d, Math.sin(up) * d, Math.cos(best) * Math.cos(up) * d));
    st.controls.update(); st.paused = false;
    /* a three-quarter front: creatures face +z, a gun lies along x */
    if (!/^gun_/.test(c.item.sound ?? "")) { a.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), best + 0.6); a.holder.quaternion.copy(a.turn); }
    else { a.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), best); a.holder.quaternion.copy(a.turn); }
  }
  /** 🔊 SOUNDEAR: the option's sound, from the top, with the move it belongs to: each time it comes up, and at a press. */
  hear(): boolean {
    const c = this.shown, s = c?.shot;
    if (!c?.item.sound || !s) return false;
    s.ear?.again();
    /* a move this file does not have: the sound alone */
    if (!c.item.clip || !s.play(c.item.clip)) hear(c.item.sound, { solo: true, from: "round" });
    this.st.wakeFights();
    return true;
  }
  /** The one on the anvil back to its cell. */
  private takeBack() {
    const c = this.shown ?? this.cells.find((x) => x.root && this.st.anvil?.now?.root === x.root) ?? null;
    if (!c?.root) return;
    this.light(null);
    this.st.anvil!.clear();
    c.root.position.set(0, 0, 0); c.root.visible = true;
    c.inner.add(c.root); c.shot?.rest(); this.dressed(c, false);
    c.box.position.copy(this.st.anvil!.top); c.at.copy(c.box.position);
  }
  /** Show one option (or the grid). */
  show(key: string, view: "grid" | "one") {
    const same = key === this.key && view === this.view;
    if (same && (view === "grid" || this.shown)) return;
    const next = this.cell(key);
    if (!next) return;
    if (this.key !== key || view === "grid") { const up = this.st.anvil?.state === "up" && view === "one"; this.takeBack(); if (up && this.st.anvil) this.st.anvil.state = "up"; }
    this.key = key; this.view = view;
    if (view === "grid") { if (this.st.anvil?.state === "up") this.st.anvil.leave(false); this.lookGrid(); } else if (next.root) this.bring(next);
    this.st.wakeFights(); this.onChange?.();
  }
  /** The view stands back until the whole grid is in frame, level with it. */
  lookGrid() {
    const st = this.st, n = this.cells.length, cols = colsFor(n), rows = Math.ceil(n / cols), cam = st.camera;
    if (st.flyer?.on) st.land();
    if (st.follow) st.setFollow(null);
    const el = st.renderer.domElement, W = Math.max(1, el.clientWidth), H = Math.max(1, el.clientHeight), kp = this.keep;
    const fw = Math.max(0.3, (W - kp.left - kp.right) / W), fh = Math.max(0.3, (H - kp.top - kp.bottom) / H), half = Math.tan((cam.fov * Math.PI) / 360);
    const d = Math.max((rows * CH * 0.5 + 0.12) / (half * fh), (cols * CW * 0.5 + 0.04) / (half * cam.aspect * fw));
    /* the bars and the pane take part of the view: the grid is centred in what is left */
    const dx = (kp.left - kp.right) / W, dy = (kp.top - kp.bottom) / H, tx = this.mid.x - dx * half * cam.aspect * d, ty = this.mid.y + dy * half * d - 0.05;
    cam.near = 0.02; cam.updateProjectionMatrix();
    st.controls.enabled = true;
    st.controls.target.set(tx, ty, this.mid.z);
    cam.position.set(tx, ty, this.mid.z + d);
    st.controls.update(); st.paused = false;
  }
  /** Pixels round the view that panels take (the page says). */
  keep = { left: 60, right: 280, top: 90, bottom: 110 };
  fit(k: RoundStand["keep"]) { const was = this.keep; this.keep = k; if (this.id && this.view === "grid" && (Object.keys(k) as (keyof typeof k)[]).some((x) => Math.abs(k[x] - was[x]) > 12)) { this.lookGrid(); this.st.wakeFights(); } }

  /** The option under the pointer in the grid. */
  hit(ray: THREE.Ray): string | null {
    if (this.view !== "grid") return null;
    let best: { key: string; d: number } | null = null;
    const b = new THREE.Box3(), p = new THREE.Vector3();
    for (const c of this.cells) {
      b.setFromCenterAndSize(c.box.position, new THREE.Vector3(CW * 0.96, CH * 0.96, 0.4));
      if (ray.intersectBox(b, p)) { const d = p.distanceTo(ray.origin); if (!best || d < best.d) best = { key: c.item.key, d }; }
    }
    return best?.key ?? null;
  }
  /** Where a part of the shown model is now, in the world (the cards point at it). */
  spotOf(part: string): THREE.Vector3 | null {
    const c = this.shown;
    if (!c?.root) return null;
    let m: THREE.Object3D | null = null;
    c.root.traverse((o) => { if (!m && (o as THREE.Mesh).isMesh && partName(o.name) === part) m = o; });
    const o = m as THREE.Mesh | null ?? c.shot?.part(part) ?? null;
    if (!o) return null;
    if ((o as THREE.Mesh).isMesh && !isEffect(o.name)) { const g = (o as THREE.Mesh).geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return o.localToWorld(g.boundingSphere!.center.clone()); }
    return o.getWorldPosition(new THREE.Vector3());
  }

  step(dt: number) {
    if (!this.id && !this.old.length) return;
    this.clock += dt;
    const k = 1 - Math.exp(-dt * 5), one = this.view === "one";
    let moving = false;
    for (const c of this.cells) {
      const to = one ? c.at.copy(c.spot).setY(c.spot.y + SKY) : c.at.copy(c.spot);
      if (c.box.position.distanceToSquared(to) > 1e-6) { c.box.position.lerp(to, k); moving = true; }
      const away = one && c.box.position.y > c.spot.y + SKY * 0.9;
      if (c.box.visible === away) { c.box.visible = !away; moving = true; }
      if (Math.abs(c.box.scale.x - c.k) > 1e-4) { c.box.scale.setScalar(c.k); moving = true; }
    }
    for (const o of [...this.old]) {
      o.t += dt; moving = true;
      for (const c of o.cells) c.box.position.x -= o.dir * SLIDE * dt * Math.min(1.4, 0.3 + o.t * 2.5);
      if (o.t > 1.5) { this.old.splice(this.old.indexOf(o), 1); for (const c of o.cells) this.drop(c); }
    }
    const s = this.shown;
    if (s?.shot && (this.st.anvil!.state !== "lying" || s.shot.busy)) { s.shot.step(dt); moving = true; }
    if (this.skin.length) { this.skinMat.uniforms.t!.value = this.clock; moving = true; }
    if (moving) { this.group.updateMatrixWorld(); this.st.dirty = true; this.st.sun.stale ||= !!this.old.length; }
  }
  private drop(c: Cell) {
    c.shot?.dispose();
    for (const l of this.lites.get(c) ?? []) {
      l.mesh.geometry.dispose();
      for (const m of [l.full, l.lite].flat() as THREE.MeshStandardMaterial[]) { for (const t of [m.map, m.metalnessMap, m.roughnessMap, m.emissiveMap, m.normalMap]) t?.dispose(); m.dispose(); }
    }
    this.lites.delete(c); c.box.removeFromParent();
  }
  /** Put away: the models go, and the anvil has the sandbox's own item again. */
  close() {
    this.ver++;
    this.takeBack();
    for (const c of [...this.cells, ...this.old.flatMap((o) => o.cells)]) this.drop(c);
    this.cells = []; this.old = []; this.id = ""; this.key = ""; this.framed = ""; if (this.st.anvil) this.st.anvil.rise = 0;
    const a = this.st.anvil;
    if (a) { a.state = "lying"; const last = a.shelf.at(-1); if (last) void a.show(last.id).catch(() => {}); }
    this.st.wakeFights(); this.onChange?.();
  }
  state() {
    return {
      id: this.id, key: this.key, view: this.view, cells: this.cells.length, loaded: this.cells.filter((c) => c.root).length, bad: this.cells.flatMap((c) => (c.bad ? [`${c.item.key}: ${c.bad}`] : [])),
      sliding: this.old.length, hidden: this.cells.filter((c) => !c.box.visible).length, onAnvil: this.shown?.item.key ?? null, fresh: this.cell()?.fresh ?? [], lit: this.skin.length,
      shots: this.shown?.shot?.shots ?? 0, want: this.shown?.shot?.want ?? null, own: this.shown?.feel ?? null, clip: this.shown?.shot?.now ?? "", sound: this.shown?.item.sound ?? "", heard: this.shown?.shot?.ear?.only?.heard ?? 0,
    };
  }
  dispose() { this.ver++; for (const c of [...this.cells, ...this.old.flatMap((o) => o.cells)]) this.drop(c); this.group.removeFromParent(); this.skinMat.dispose(); }
}
