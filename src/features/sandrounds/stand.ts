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
import { anvilGridMidY, changedParts, colsFor, feelOf, gridSpots, gunStageClearZone, inStageBackdrop, isEffect, newParts, partName, type Feel } from "./rules";
import { sigOf } from "@/features/models/held/partRates";
import { Shot } from "./shot";
import { clone as copyOf } from "three/examples/jsm/utils/SkeletonUtils.js";
import { hear, load } from "@/features/soundear/ear";
import { GenWorld } from "@/features/models/genWorld";
import { PlaceWorld } from "@/features/models/placeWorld";
import type { PlaceFile } from "@/features/creatures/place";
import { placeSeed, newSeed } from "./store";
import { BACK, ledges, pondPlace, pondR, whereOf, isDuel, isSeaVessel, arenaOf, arenaPlace, clearR, ringR, spotsOf, type Arena, type Ledge, type Where } from "./scene";
import { Cast } from "./cast";
import { arrivalScale, isGiantModel, selectArrivalActors } from "@/features/creatures/giant";
import { classifyLoaded } from "@/features/creatures/behave";

export type StandItem = { key: string; label: string; name: string; url: string; words: string; feel?: unknown; why?: string; /** the move a round of moves asks about */ clip?: string; /** 🔊 SOUNDEAR: the sound a round of sounds asks about ("trex/attack"), heard on that move */ sound?: string; /** explicit boss/giant metadata so giant models never auto-spawn mini-clones or shrink */ giant?: boolean; scale?: number };
export type Cell = {
  item: StandItem; /** in the grid: its place, size and (inside) the model, its middle at 0 */ box: THREE.Group; inner: THREE.Group;
  root: THREE.Object3D | null; shot: Shot | null; feel: Feel | null; shape: Record<string, number[]>; fresh: string[]; size: THREE.Vector3; bad?: string;
  spot: THREE.Vector3; at: THREE.Vector3; k: number;
  /** 🎪 SANDSTAGE: on the ground: the way it faces, where it walks to, how long it stands, and whether a key's clip has it */
  turn: number; go: THREE.Vector3 | null; wait: number; led: boolean; ledge?: Ledge; gone?: boolean;
};
/** One round's way of standing on arrival: the newest rounds, one model of each. */
export type ArriveItem = StandItem & { round: string };
type Lite = { mesh: THREE.Mesh; full: THREE.Material | THREE.Material[]; lite: THREE.Material | THREE.Material[] };
/** How long the round before takes to slide off (seconds). It is gone after this by the clock too, however few frames are drawn. */
export const SLIDE_OFF = 1.5;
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

/** A soft cool edge on dark metal, on the grid's copies alone. In the material and not a lamp: a lamp would light the land
 * behind the guns too, and one more light makes every shader in the sandbox compile again. Light finishes are left as they are. */
function rimmed(m: THREE.Material, on: { value: number }) {
  if (!(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) return;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.stageRim = on;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float stageRim;")
      .replace("#include <opaque_fragment>", `{ float edge = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
        float dark = 1.0 - smoothstep(0.02, 0.3, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
        outgoingLight += stageRim * dark * vec3(0.86, 0.92, 1.0) * (0.018 + 0.22 * edge * edge); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "stage-rim";
}

/** The grid's plain copies for one model. Parts that share a material share its copy, and materials that share a picture
 * share its small one: a model of 59 parts made 59 materials and 59 pictures here. */
function liteCopies(rim: { value: number }) {
  const mats = new Map<THREE.Material, THREE.Material>(), pics = new Map<THREE.Texture, THREE.Texture | null>();
  const pic = (t: THREE.Texture | null) => { if (!t) return t; let s = pics.get(t); if (s === undefined) pics.set(t, (s = small(t))); return s; };
  return (f: THREE.MeshStandardMaterial) => {
    let l = mats.get(f) as THREE.MeshStandardMaterial | undefined;
    if (!l) {
      l = f.clone(); l.map = pic(f.map); l.metalnessMap = l.roughnessMap = l.normalMap = null;
      if (f.metalnessMap) { l.metalness = 0.45; l.roughness = 0.4; }
      l.emissiveMap = pic(f.emissiveMap);
      rimmed(l, rim);
      mats.set(f, l);
    }
    return l;
  };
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
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.FrontSide,
    uniforms: { t: { value: 0 }, c: { value: new THREE.Color(NEW) } },
    vertexShader: "varying vec3 n;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
    fragmentShader: "uniform float t;uniform vec3 c;varying vec3 n;varying vec3 v;void main(){float rim=1.-abs(dot(normalize(n),normalize(v)));float a=.02+.35*rim*rim*rim*(.8+.2*sin(t*2.));gl_FragColor=vec4(c,a);}",
  });
  /** What is new is lit on the model (off by default so models show true textures instead of turning all-blue). */
  lit = false;
  /** 🎛 SANDGUN3 (J, 16 Dec, note 169: "this is how the selected box is supposed to highlight the part when i click its floating box but
   *  in and out and never any lines except for the one blue one"): the part whose card was pressed, glowing blue in and out. */
  picked = "";
  private pickMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.FrontSide,
    uniforms: { t: { value: 0 }, c: { value: new THREE.Color(0x3d8bff) } },
    vertexShader: "varying vec3 n;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
    fragmentShader: "uniform float t;uniform vec3 c;varying vec3 n;varying vec3 v;void main(){float rim=1.-abs(dot(normalize(n),normalize(v)));float k=.5+.5*sin(t*5.);float a=(.05+.09*k)+.38*rim*rim*(.35+.65*k);gl_FragColor=vec4(c,min(.55,a));}",
  });
  /** Press a card: its part glows; press it again, the glow goes. */
  pick(part: string) { this.picked = this.picked === part ? "" : part; this.light(this.shown); this.onChange?.(); }
  /** What a part is made of, so its score goes with it to another option (🎛 SANDGUN3). */
  sigOfPart(part: string): string {
    const c = this.shown; if (!c?.root) return "";
    const g = new THREE.Group(); let any = false;
    c.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && (part === "root" || partName(o.name) === part)) { const m = o as THREE.Mesh; g.add(new THREE.Mesh(m.geometry)); any = true; } });
    return any ? sigOf(g) : "";
  }
  private ver = 0;
  private clock = 0;
  /** 🎪 SANDSTAGE: things go to the anvil; creatures and people stand on the ground; a croc round has a pond of its own. */
  where: Where = "anvil";
  readonly cast: Cast;
  /** The place he was in before the pond, put back after it. */
  private before: { file: PlaceFile | null; cells?: Uint16Array; hid: THREE.Object3D[] } | null = null;
  /** Props temporarily hidden behind an anvil-staged gun grid (restored on close or ground switch). */
  private stageHidden: THREE.Object3D[] = [];
  private backdropWait = 0;
  /** 1 while the gun grid is staged: the soft cool edge on dark metal (see `rimmed`). */
  private rim = { value: 0 };
  private slide: { t: number; dir: number } | null = null;
  private level = 0;
  private met = new Set<string>();
  private visits: { id: string; left: { x: number; z: number }[]; wait: number; tries?: number; glide?: { x: number; z: number } | null }[] = [];
  /** The slow look round on arrival; any key, press or wheel ends it. */
  private drift: { a: number; r: number; y: number; r0: number } | null = null;
  arriving = false;
  onChange: (() => void) | null = null;
  /** 🎪 SANDSTAGE2: the fight whose place this is (null: the crocodile pond, or no place of its own). */
  arena: Arena | null = null;
  /** 🏠 HOMEFIX 3: the seed this place was made from (0 on the anvil). */
  seed = 0;
  /** Which kept seed the place uses: the fight's own, or the pond's. */
  get placeKey() { return this.arena ? `arena:${this.arena.id}` : "pond"; }
  /** A place of the round's own: the pond, or a fight's land. */
  get own() { return this.where === "pond" || this.where === "place"; }
  private spots(n: number): Ledge[] { return this.arena ? spotsOf(this.arena, n) : ledges(n); }
  private ringOf(n: number) { return this.arena ? ringR(this.arena, n) : pondR(n); }
  private reachOf(n: number) { return this.arena ? clearR(this.arena, n) : pondR(n) + BACK; }

  constructor(readonly st: ModelStage) { this.cast = new Cast(st); this.group.name = "sand_round"; st.scene.add(this.group); this.skinMat.name = "sand_round_new"; }

  cell(key = this.key) { return this.cells.find((c) => c.item.key === key) ?? null; }
  /** The model on the anvil now, when the round put it there. */
  get shown(): Cell | null { const c = this.cell(), a = this.st.anvil; if (this.where !== "anvil") return this.view === "one" && c?.root && !this.arriving ? c : null; return this.view === "one" && c?.root && a?.now?.root === c.root ? c : null; }

  /** The grid of guns is what is looked at: over the anvil, and nobody is walking about in Play. */
  private get staged() { return !!this.id && this.where === "anvil" && this.view === "grid" && !this.st.flyer?.on; }
  private restoreActors() {
    for (const o of this.stageHidden) { o.visible = true; delete o.userData.stageHidden; }
    if (this.stageHidden.length) { this.stageHidden = []; this.st.dirty = true; this.st.sun.stale = true; }
  }
  private restoreStageProps() {
    this.restoreActors();
    this.rim.value = 0;
    if (this.st.gen instanceof GenWorld) this.st.gen.setFoliageClearZones([]);
  }
  /** The foliage goes from under the guns in one step (the same footprint again builds nothing), and who stands behind them steps out of sight. */
  private clearStageForAnvil(aTop: THREE.Vector3, cols: number) {
    if (this.st.gen instanceof GenWorld) this.st.gen.setFoliageClearZones([gunStageClearZone(aTop.x, aTop.z, cols, CW)]);
    this.clearBackdrop(aTop);
  }
  /** Hides whoever is behind the grid now, and the villager's hut whole (half a hut looks broken); one who walked clear is shown again. */
  private clearBackdrop(aTop: THREE.Vector3) {
    this.backdropWait = 0.2;
    this.rim.value = this.staged ? 1 : 0;
    if (!this.staged) { this.restoreActors(); return; }
    const st = this.st, was = this.stageHidden, now: THREE.Object3D[] = [];
    const want = (o: THREE.Object3D, hide: boolean) => {
      const mine = !!o.userData.stageHidden;
      if (hide && (mine || o.visible)) { if (!mine) { o.userData.stageHidden = true; st.dirty = true; st.sun.stale = true; } o.visible = false; now.push(o); }
    };
    /* two blocks further to come back than to go, so nobody blinks on the edge */
    const behind = (o: THREE.Object3D, p: THREE.Vector3, size = 0) => want(o, inStageBackdrop(p.x - aTop.x, p.z - aTop.z, size + (o.userData.stageHidden ? 2 : 0)));
    const person = st.world?.person;
    if (person) behind(person, person.position);
    for (const g of st.guests) behind(g.root, g.base, Math.min(4, g.radius || 0));
    for (const o of (st.gen?.group ?? st.scene).children) if (o.userData.house === true) want(o, true);
    for (const o of was) if (!now.includes(o)) { o.visible = true; delete o.userData.stageHidden; st.dirty = true; st.sun.stale = true; }
    this.stageHidden = now;
  }

  /** A round comes out; the one before slides off (`dir`: 1, the new comes from the right). */
  async open(id: string, items: StandItem[], key: string, view: "grid" | "one", dir = 1): Promise<void> {
    const a = this.st.anvilOf();
    if (!a) return;
    const up = a.state === "up" && view === "one";
    this.takeBack();
    if (up) a.state = "up";
    const first = !this.id, was = this.where, where = whereOf(items);
    this.endDrift(); this.cast.clear();
    /* 🧹 C117: only the round just left slides off, and only from one anvil round to the next. One still sliding from the switch
       before goes now, and a round on the ground never leaves the guns of the last one hanging in its slots. */
    this.clearOld();
    if (was !== "anvil" || where !== "anvil") this.away();
    /* 🎪 SANDSTAGE2: from one fight's place to another's, the land slides over again */
    const arena = where === "place" ? arenaOf(items[0]!.url) : null;
    if ((was === "pond" || was === "place") && (where !== was || arena?.id !== this.arena?.id)) this.leavePond();
    this.where = where; this.arena = arena;
    if (where !== "anvil") { this.restoreStageProps(); return this.openGround(id, items, key, view, dir); }
    if (this.cells.length) this.slideOff(this.cells, dir);
    this.id = id; this.key = key; this.view = view;
    const n = items.length, cols = colsFor(n), rows = Math.ceil(n / cols), me = ++this.ver;
    const halfSpanX = (cols * CW) / 2 + 1.5;
    let maxGroundY = a.top.y - 1;
    for (let dx = -Math.ceil(halfSpanX); dx <= Math.ceil(halfSpanX); dx += 1) {
      for (let dz = -2; dz <= 3; dz += 1) {
        const gy = this.st.groundAt(a.top.x + dx, a.top.z + dz);
        if (gy !== null && Number.isFinite(gy) && gy > maxGroundY) maxGroundY = gy;
      }
    }
    this.mid.set(a.top.x, anvilGridMidY(a.top.y, rows, CH, maxGroundY), a.top.z);
    this.clearStageForAnvil(a.top, cols);
    const spots = gridSpots(n, CW, CH);
    this.cells = items.map((item, i) => {
      const box = new THREE.Group(), inner = new THREE.Group();
      box.name = `round_${item.key}`; box.add(inner); this.group.add(box);
      const spot = new THREE.Vector3(this.mid.x + spots[i]![0], this.mid.y + spots[i]![1], this.mid.z);
      /* the first round comes down from the sky; a next one slides in */
      const at = spot.clone().add(first ? new THREE.Vector3(0, SKY, 0) : new THREE.Vector3(SLIDE * dir, 0, 0));
      box.position.copy(at);
      return { item, box, inner, root: null, shot: null, feel: null, shape: {}, fresh: [], size: new THREE.Vector3(), spot, at, k: 1, turn: 0, go: null, wait: 0, led: false };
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
    /* on the ground each is heard from where it stands; on the anvil, as made */
    c.shot.where = () => (this.where === "anvil" ? null : c.box.position);
    if (ear && c.item.sound) { ear.only = { id: c.item.sound, clip: c.item.clip ?? "", heard: 0 }; void load(c.item.sound); }
    c.feel = feelOf(c.item, c.shot.measured);
    c.shot.own = c.feel; c.shot.want = c.feel;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3(), lites: Lite[] = [], liteOf = liteCopies(this.rim);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const b = new THREE.Box3().setFromObject(m, true), s = b.getSize(new THREE.Vector3());
      if (!isEffect(m.name) && !b.isEmpty() && s.length() > 1e-3) box.union(b);
      const p = partName(m.name), was = c.shape[p];
      if (!was) c.shape[p] = [m.geometry.attributes.position?.count ?? 0, s.x, s.y, s.z];
      const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
      const lite = mats.map(liteOf);
      const L = { mesh: m, full: m.material, lite: Array.isArray(m.material) ? lite : lite[0]! };
      m.material = L.lite; lites.push(L);
    });
    if (box.isEmpty()) box.setFromObject(root);
    box.getSize(c.size);
    const mid = box.getCenter(new THREE.Vector3());
    c.inner.add(root); c.inner.position.copy(mid).negate();
    if (this.where !== "anvil") c.inner.position.y = -box.min.y;
    this.lites.set(c, lites);
    this.st.sun.dress(c.box);
  }
  /** Every model of the round at one scale, the longest filling its cell; a deep one (a creature) is turned to its side. */
  private size() {
    if (this.where !== "anvil") { this.layGround(); return; }
    const long = Math.max(1e-6, ...this.cells.map((c) => Math.max(c.size.x, c.size.z) / FIT), ...this.cells.map((c) => c.size.y / TALL));
    for (const c of this.cells) { c.box.rotation.y = c.size.z > c.size.x * 1.15 ? Math.PI / 2 : 0; c.k = 1 / long; }
  }
  /** Which parts are new on each: its words, else the ones shaped least like the others'. */
  private compare() {
    for (const c of this.cells) {
      if (!c.root) continue;
      const parts = Object.keys(c.shape);
      if (isDuel(c.item.url)) { c.fresh = []; continue; }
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
    if (c?.root && this.picked && !c.item.sound) {
      const on: THREE.Mesh[] = [];
      c.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !/^__/.test(m.name) && (this.picked === "root" || partName(m.name) === this.picked)) on.push(m); });
      for (const m of on) {
        const sk = m as THREE.SkinnedMesh, s = sk.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, this.pickMat) : new THREE.Mesh(m.geometry, this.pickMat);
        if (sk.isSkinnedMesh) (s as unknown as THREE.SkinnedMesh).bind(sk.skeleton, sk.bindMatrix);
        s.name = "__sandpick"; s.raycast = () => {}; s.frustumCulled = false; s.castShadow = false; s.renderOrder = 10;
        m.add(s); this.skin.push(s);
      }
    } else if (c?.root && this.lit && !c.item.sound) {
      const on: THREE.Mesh[] = [];
      c.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !/^__/.test(m.name) && c.fresh.includes(partName(m.name))) on.push(m); });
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
    if (c.item.sound) this.hear(); else this.actOut(c);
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
    if (this.where !== "anvil") { const c = this.shown; if (c) { this.light(null); this.dressed(c, false); c.led = false; c.go = null; c.shot?.rest(); } return; }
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
    if (this.where !== "anvil") { this.takeBack(); this.key = key; this.view = view; if (view === "grid") this.lookGrid(); else if (next.root) this.bringGround(next); this.st.wakeFights(); this.onChange?.(); return; }
    if (view === "grid") this.cast.clear();
    if (this.key !== key || view === "grid") { const up = this.st.anvil?.state === "up" && view === "one"; this.takeBack(); if (up && this.st.anvil) this.st.anvil.state = "up"; }
    this.key = key; this.view = view;
    if (view === "grid") { if (this.st.anvil?.state === "up") this.st.anvil.leave(false); if (this.st.anvil) this.clearStageForAnvil(this.st.anvil.top, colsFor(this.cells.length)); this.lookGrid(); } else if (next.root) { if (this.st.anvil) this.clearStageForAnvil(this.st.anvil.top, colsFor(this.cells.length)); this.bring(next); }
    this.st.wakeFights(); this.onChange?.();
  }
  /** The view stands back until the whole grid is in frame, level with it. */
  lookGrid() {
    if (this.where !== "anvil") { this.lookGround(); return; }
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
  /* 🔀 MERGEALL7: never while he walks in it: Play changes the bars, and standing back to see them all threw him out of Play */
  /* 💍 ITEMFIX: never while a thing is held up to be looked over (leaving Play to look at a dropped ring moved the view off it) */
  fit(k: RoundStand["keep"]) { const was = this.keep; this.keep = k; if (this.id && !this.st.flyer?.on && this.st.anvil?.state !== "up" && this.view === "grid" && (Object.keys(k) as (keyof typeof k)[]).some((x) => Math.abs(k[x] - was[x]) > 12)) { this.lookGrid(); this.st.wakeFights(); } }

  /** The option under the pointer in the grid. */
  hit(ray: THREE.Ray): string | null {
    if (this.view !== "grid") return null;
    let best: { key: string; d: number } | null = null;
    const b = new THREE.Box3(), p = new THREE.Vector3();
    for (const c of this.cells) {
      if (this.where !== "anvil") {
        if (!c.root || c.gone) continue;
        if (c.ledge) { const m = c.ledge.mid ?? -3, w = Math.max(11, Math.min(30, (c.ledge.reach ?? 15) * 0.7)); b.setFromCenterAndSize(p.set(c.box.position.x + Math.cos(c.ledge.out) * m, c.box.position.y, c.box.position.z + Math.sin(c.ledge.out) * m), new THREE.Vector3(w, Math.max(5, w * 0.45), w)); } else b.setFromObject(c.inner).expandByScalar(0.15);
        if (ray.intersectBox(b, p)) { const d = p.distanceTo(ray.origin); if (!best || d < best.d) best = { key: c.item.key, d }; }
        continue;
      }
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
    this.cast.step(dt); this.stepDrift(dt);
    if (this.where !== "anvil") { this.stepGround(dt); return; }
    if (!this.id && !this.old.length) return;
    this.clock += dt;
    if (this.id && this.st.anvil && ((this.backdropWait -= dt) <= 0 || this.staged !== !!this.rim.value)) this.clearBackdrop(this.st.anvil.top);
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
      if (o.t > SLIDE_OFF) this.clearOld(o);
    }
    const s = this.shown;
    if (s?.shot && (this.st.anvil!.state !== "lying" || s.shot.busy)) { s.shot.step(dt); moving = true; }
    if (this.skin.length) { this.skinMat.uniforms.t!.value = this.clock; this.pickMat.uniforms.t!.value = this.clock; moving = true; }
    if (moving) { this.group.updateMatrixWorld(); this.st.dirty = true; this.st.sun.stale ||= !!this.old.length; }
  }
  /** 🧹 C117: the round before goes by the clock, not only by drawn frames: a paused or slow view left it in the new round's slots. */
  private slideOff(cells: Cell[], dir: number) {
    const o = { cells, t: 0, dir };
    this.old.push(o);
    setTimeout(() => { if (this.old.includes(o)) { this.clearOld(o); this.st.wakeFights(); this.onChange?.(); } }, SLIDE_OFF * 1000 + 100);
  }
  /** Rounds sliding off leave now (one, or all of them). */
  private clearOld(one?: (typeof this.old)[number]) {
    const gone = one ? this.old.filter((o) => o === one) : this.old;
    this.old = one ? this.old.filter((o) => o !== one) : [];
    for (const o of gone) for (const c of o.cells) this.drop(c);
    if (gone.length) { this.st.dirty = true; this.st.sun.stale = true; }
  }
  private drop(c: Cell) {
    /* out of the scene first: nothing that goes wrong while freeing it can leave it standing there */
    c.box.removeFromParent();
    if (this.st.anvil?.now?.root === c.root && c.root) this.st.anvil.clear();
    c.root?.removeFromParent();
    c.shot?.dispose();
    for (const l of this.lites.get(c) ?? []) {
      l.mesh.geometry.dispose();
      for (const m of [l.full, l.lite].flat() as THREE.MeshStandardMaterial[]) { for (const t of [m.map, m.metalnessMap, m.roughnessMap, m.emissiveMap, m.normalMap]) t?.dispose(); m.dispose(); }
    }
    this.lites.delete(c); c.root = null; c.shot = null;
  }
  /** Put away: the models go, and the anvil has the sandbox's own item again. */
  close() {
    this.ver++;
    this.endDrift(); this.cast.clear(); this.arriving = false;
    this.takeBack();
    this.restoreStageProps();
    for (const c of [...this.cells, ...this.old.flatMap((o) => o.cells)]) this.drop(c);
    this.cells = []; this.old = []; this.id = ""; this.key = ""; this.framed = ""; if (this.st.anvil) this.st.anvil.rise = 0;
    const a = this.st.anvil, ground = this.where !== "anvil";
    if (this.own) this.leavePond();
    this.where = "anvil"; this.arena = null;
    if (a && !ground) { a.state = "lying"; const last = a.shelf.at(-1); if (last) void a.show(last.id).catch(() => {}); }
    this.st.wakeFights(); this.onChange?.();
  }
  state() {
    return {
      where: this.where, arena: this.arena?.id ?? null, seed: this.seed, arriving: this.arriving, drifting: !!this.drift, cast: this.cast.state(), level: this.level, spots: this.cells.map((c) => [c.item.key, ...c.box.position.toArray().map((v) => Math.round(v * 10) / 10)]), time: this.shown?.shot?.clock() ?? null,
      id: this.id, key: this.key, view: this.view, cells: this.cells.length, loaded: this.cells.filter((c) => c.root).length, bad: this.cells.flatMap((c) => (c.bad ? [`${c.item.key}: ${c.bad}`] : [])),
      sliding: this.old.length, /** every model group standing in the sandbox for rounds: more than `cells` once nothing slides is a leak */ standing: this.group.children.length, visits: this.visits.length, hidden: this.cells.filter((c) => !c.box.visible).length, onAnvil: this.shown?.item.key ?? null, fresh: this.cell()?.fresh ?? [], lit: this.skin.length,
      shots: this.shown?.shot?.shots ?? 0, want: this.shown?.shot?.want ?? null, own: this.shown?.feel ?? null, clip: this.shown?.shot?.now ?? "", sound: this.shown?.item.sound ?? "", heard: this.shown?.shot?.ear?.only?.heard ?? 0,
    };
  }
  /* ------------------------------------------------------------------------------- 🎪 SANDSTAGE: on the ground */

  /** Creatures and people stand on the ground at their own size; a croc round slides the sandbox to its pond. */
  private async openGround(id: string, items: StandItem[], key: string, view: "grid" | "one", dir: number): Promise<void> {
    const me = ++this.ver, st = this.st, a = st.anvil;
    if (a?.state === "up") a.leave(false);
    this.id = id; this.key = key; this.view = view;
    if (this.own) { await this.toPond(items.length, dir, me); if (this.ver !== me || st.disposed) return; }
    const at = this.own ? this.spots(items.length) : [];
    this.cells = items.map((item, i) => {
      const box = new THREE.Group(), inner = new THREE.Group(), l = at[i], spot = new THREE.Vector3(l?.x ?? 0, this.level, l?.z ?? 0);
      box.name = `round_${item.key}`; box.add(inner); this.group.add(box); box.position.copy(spot); box.visible = false;
      if (l) box.rotation.y = -l.out;
      return { item, box, inner, root: null, shot: null, feel: null, shape: {}, fresh: [], size: new THREE.Vector3(), spot, at: spot.clone(), k: 1, turn: 0, go: null, wait: 1 + i * 0.4, led: false, ...(l ? { ledge: l } : {}) };
    });
    this.layGround(); this.lookGrid(); st.wakeFights(); this.onChange?.();
    const loader = new GLTFLoader(), files = new Map<string, Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }>>();
    for (const c of [...this.cells].sort((x, y) => Number(y.item.key === key) - Number(x.item.key === key))) {
      try {
        let f = files.get(c.item.url); const again = !!f;
        if (!f) { f = loader.loadAsync(c.item.url).then((g) => ({ scene: g.scene as THREE.Object3D, animations: g.animations })); files.set(c.item.url, f); }
        const g = await f; if (this.ver !== me || st.disposed) return;
        /* several options of one file: each a copy of the file as it came */
        const own = again || items.filter((x) => x.url === c.item.url).length > 1 ? copyOf(g.scene) : g.scene;
        this.fill(c, own, g.animations);
        if (isDuel(c.item.url)) this.setDuel(c);
        else if (isSeaVessel(c.item.url)) { c.inner.position.set(0, 0, 0); if (c.item.clip) c.shot?.play(c.item.clip, true); }
        c.box.visible = true;
      } catch (e) { c.bad = (e as Error).message; }
      this.size(); this.compare(); this.onChange?.(); st.wakeFights();
      if (c.item.key === this.key && this.view === "one") this.bringGround(c);
      await new Promise((r) => setTimeout(r, 16));
    }
    if (this.view === "grid" && !this.arriving && this.st.anvil?.state !== "up") this.lookGround();
    st.sun.stale = true;
  }
  /** A fight file stands by its own ground point; the bank and water in the file give way to the sandbox's own. */
  private setDuel(c: Cell) {
    c.root!.traverse((o) => { if (/^stage_/i.test(o.name)) o.visible = false; });
    c.inner.position.set(0, 0, 0);
    if (c.item.clip) { c.shot!.play(c.item.clip, true); c.shot!.step(this.cells.indexOf(c) * 0.37); }
  }
  /** Rows on the ground beyond the anvil, as far apart as they are big. */
  private layGround() {
    if (this.where !== "ground") return;
    const st = this.st, n = this.cells.length, cols = colsFor(n), a = st.anvil?.group.position ?? st.camera.position;
    for (const c of this.cells) if (c.root) {
      const big = Math.max(c.size.x, c.size.y, c.size.z, 1e-3);
      c.k = arrivalScale(big, this.arriving, isGiantModel(c.item.name, c.item.url, c.item));
      c.box.scale.setScalar(c.k);
    }
    const wide = Math.max(2.2, ...this.cells.map((c) => Math.max(c.size.x, c.size.z) * c.k + 1.2));
    gridSpots(n, wide, wide).forEach(([x, y], i) => {
      const c = this.cells[i]!, X = a.x + x, Z = a.z - (Math.ceil(n / cols) * wide) / 2 - 2.5 - y;
      c.spot.set(X, st.groundAt(X, Z) ?? a.y, Z);
      if (!c.go && !c.led) c.box.position.copy(c.spot);
    });
  }
  private bringGround(c: Cell) {
    this.light(null); this.dressed(c, true);
    if (c.ledge) { if (c.item.clip) c.shot?.play(c.item.clip, true); } else { c.shot?.rest(); c.wait = 0.8; c.go = null; c.led = false; }
    this.light(c); this.lookAt(c); this.st.sun.stale = true; this.onChange?.();
  }
  /** Near enough to work on, at his shoulder's height; for a ledge, from over the bank beside it. */
  private lookAt(c: Cell) {
    const st = this.st, cam = st.camera, t = st.controls.target;
    this.endDrift(); if (st.flyer?.on) st.land(); if (st.follow) st.setFollow(null);
    if (c.ledge) {
      /* 🎪 SANDSTAGE2: a bigger fight is seen from further off, from the side its line runs across */
      const o = c.ledge.out, s = o + Math.PI / 2, m = c.ledge.mid ?? -2, k = Math.max(1, (c.ledge.reach ?? 15) / 15), up = Math.max(1, c.size.y * c.k * 0.5);
      t.set(c.spot.x + Math.cos(o) * m, c.spot.y + 0.4 * up, c.spot.z + Math.sin(o) * m);
      cam.position.set(c.spot.x + Math.cos(o) * 3 * k + Math.cos(s) * 9 * k, c.spot.y + 4.2 * k + up, c.spot.z + Math.sin(o) * 3 * k + Math.sin(s) * 9 * k);
      st.controls.maxDistance = Math.max(st.controls.maxDistance, 30 * k);
    } else {
      const big = Math.max(c.size.x, c.size.y, c.size.z) * c.k, p = c.box.position, half = Math.tan((cam.fov * Math.PI) / 360), d = Math.max(2.2, (big * 0.72) / half);
      t.set(p.x, p.y + c.size.y * c.k * 0.5, p.z); cam.position.set(p.x + d * 0.42, p.y + c.size.y * c.k * 0.75 + d * 0.12, p.z + d * 0.9);
    }
    cam.near = 0.05; cam.updateProjectionMatrix(); st.controls.enabled = true; st.controls.update(); st.paused = false; st.dirty = true;
  }
  /** All of them in view. */
  private lookGround() {
    const st = this.st, cam = st.camera, t = st.controls.target, half = Math.tan((cam.fov * Math.PI) / 360);
    if (st.flyer?.on) st.land(); if (st.follow) st.setFollow(null);
    if (this.own) { const R = this.reachOf(Math.max(1, this.cells.length)), d = (R / half) * 0.86; t.set(0, this.level - 1, 0); cam.position.set(d * 0.1, this.level + d * 0.62, d * 0.78); st.controls.maxDistance = Math.max(st.controls.maxDistance, d * 2); }
    else {
      const b = new THREE.Box3(); for (const c of this.cells) { const r = (Math.max(c.size.x, c.size.z) * c.k) / 2 + 0.6; b.expandByPoint(c.spot.clone().add(new THREE.Vector3(-r, 0, -r))); b.expandByPoint(c.spot.clone().add(new THREE.Vector3(r, Math.max(1, c.size.y * c.k), r))); }
      if (b.isEmpty()) return;
      const s = b.getSize(new THREE.Vector3()), d = Math.max(s.x / (half * cam.aspect), (s.y + s.z * 0.5) / half) * 0.62 + s.z * 0.5; b.getCenter(t); cam.position.set(t.x, t.y + d * 0.42, t.z + d);
    }
    cam.near = 0.05; cam.updateProjectionMatrix(); st.controls.enabled = true; st.controls.update(); st.paused = false; st.dirty = true;
  }
  /** A key's clip: played where it stands. */
  lead(name: string) {
    const c = this.shown; if (!c?.shot) return;
    if (this.where === "anvil") { if (c.shot.fireClip()?.name === name) c.shot.fire(1); else c.shot.play(name); }
    else { c.led = true; c.go = null; c.shot.play(name, !!c.ledge || /walk|run|fly|swim/i.test(name)); }
    this.st.wakeFights(); this.onChange?.();
  }
  /** Its own life again. */
  unlead() { const c = this.shown; if (!c?.shot) return; c.shot.paused = false; c.led = false; c.wait = 0.4; if (!c.ledge) c.shot.rest(); this.onChange?.(); }
  private stepGround(dt: number) {
    if (this.slide) this.stepSlide(dt);
    if (!this.id) return;
    this.clock += dt;
    const st = this.st, one = this.shown;
    for (const c of this.cells) {
      if (!c.root || c.gone) continue;
      c.shot?.step(dt);
      if (c.ledge || c.led || c.shot?.paused || c.shot?.busy) continue;
      /* Scenery, buildings, maps, machines and items never wander around the arrival ground. */
      if (classifyLoaded(c.item.name, c.item.url, c.size, c.root) !== null) continue;
      /* a character: it stands, looks about, walks a few steps, stands again */
      const walk = c.shot?.clips.find((x) => /(^|_)walk(_|$|ing)/i.test(x.name)), p = c.box.position;
      if (!c.go) {
        if ((c.wait -= dt) > 0 || !walk) continue;
        /* the one he works on uses what it can do, between walks */
        const acts = c === one ? c.shot!.clips.filter((x) => /cast|throw|fly|roar|punch|power/i.test(x.name)) : [];
        if (acts.length && Math.random() < 0.4) { c.shot!.play(acts[Math.floor(Math.random() * acts.length)]!.name); c.wait = 1.5; continue; }
        const a = Math.random() * Math.PI * 2, r = Math.min(c === one ? 3.2 : 0.8, 0.6 + Math.random() * 3) * Math.max(1, Math.min(4, c.size.y * c.k * 0.5));
        c.go = new THREE.Vector3(c.spot.x + Math.cos(a) * r, 0, c.spot.z + Math.sin(a) * r); c.shot!.play(walk.name, true);
      }
      const dx = c.go.x - p.x, dz = c.go.z - p.z, d = Math.hypot(dx, dz), v = 1.25 * Math.max(1, c.size.y * c.k * 0.45), y = st.groundAt(p.x + (dx / (d || 1)) * 0.5, p.z + (dz / (d || 1)) * 0.5);
      if (d < 0.15 || y === null || Math.abs(y - p.y) > 1.3) { c.go = null; c.wait = 2 + Math.random() * 3; c.shot!.rest(); continue; }
      const want = Math.atan2(dx, dz); c.turn += Math.atan2(Math.sin(want - c.turn), Math.cos(want - c.turn)) * Math.min(1, dt * 5);
      const px = p.x, pz = p.z; p.x += Math.sin(c.turn) * Math.min(d, v * dt); p.z += Math.cos(c.turn) * Math.min(d, v * dt);
      p.y += ((st.groundAt(p.x, p.z) ?? p.y) - p.y) * Math.min(1, dt * 12); c.box.rotation.y = c.turn;
      /* the view goes with the one he is working on */
      if (c === one && !st.flyer?.on) { const mx = p.x - px, mz = p.z - pz; st.controls.target.x += mx; st.controls.target.z += mz; st.camera.position.x += mx; st.camera.position.z += mz; }
    }
    if (this.own) this.welcome(dt);
    if (this.skin.length) { this.skinMat.uniforms.t!.value = this.clock; this.pickMat.uniforms.t!.value = this.clock; }
    this.group.updateMatrixWorld(); st.dirty = true;
  }
  private away() { this.light(null); const gone = this.cells; this.cells = []; for (const c of gone) this.drop(c); }

  /* ---- the pond: the land slides off, its own slides in */
  private async toPond(n: number, dir: number, me: number) {
    const st = this.st;
    if (!this.before) this.before = { file: st.gen instanceof PlaceWorld ? ((st.gen.place as unknown as { f: PlaceFile }).f) : null, cells: st.gen instanceof PlaceWorld ? (st.gen.place as unknown as { cells?: Uint16Array }).cells : undefined, hid: [] };
    for (let i = 0; i < 24 && st.gen && this.ver === me; i++) { st.gen.group.position.x -= dir * (1 + i * 0.5); st.dirty = true; st.wakeFights(); await new Promise((r) => setTimeout(r, 16)); }
    if (st.disposed || this.ver !== me || !this.before) return;
    this.seed = placeSeed(this.placeKey);
    const f = this.arena ? arenaPlace(this.arena, n, this.seed) : pondPlace(n, this.seed);
    st.loadPlace(f); this.level = f.level; this.met = new Set(st.guests.map((g) => g.id)); this.visits = [];
    /* this place is the crocodiles' own: what stood by him waits until he is back */
    const hide = [st.anvil?.now?.root === st.root ? null : st.root, st.anvil?.group ?? null, ...st.guests.map((g) => g.root)].filter((o): o is THREE.Object3D => !!o && o.visible);
    for (const o of hide) { o.visible = false; this.before.hid.push(o); }
    const R = this.ringOf(n) + 5, l = this.spots(n), between = (l[0]!.out + (l[1]?.out ?? l[0]!.out + 1)) / 2, w = st.world;
    if (w) { w.person.position.set(Math.cos(between) * R, this.level, Math.sin(between) * R); if (st.person) st.person.home = { x: w.person.position.x, z: w.person.position.z, r: 2 }; }
    this.slide = { t: 0, dir }; this.stepSlide(0);
  }
/** 🏠 HOMEFIX 3: the place made again from another seed (a new one, or the one asked for); the round stays on it. */
  reseed(seed?: number): number {
    const st = this.st; if (!this.own || st.disposed) return this.seed;
    this.seed = newSeed(this.placeKey, seed);
    const n = Math.max(1, this.cells.length), f = this.arena ? arenaPlace(this.arena, n, this.seed) : pondPlace(n, this.seed), dy = f.level - this.level;
    st.loadPlace(f); this.level = f.level;
    for (const c of this.cells) { c.box.position.y += dy; c.spot.y += dy; c.at.y += dy; }
    const w = st.world; if (w) w.person.position.y += dy;
    st.sun.stale = true; st.dirty = true; this.onChange?.();
    return this.seed;
  }
  private stepSlide(dt: number) {
    const s = this.slide!, g = this.st.gen?.group; s.t += dt / 0.9;
    const x = s.t >= 1 ? 0 : s.dir * 70 * (1 - s.t) ** 3;
    if (g) g.position.x = x; this.group.position.x = x; this.st.sun.stale = true;
    if (s.t >= 1) this.slide = null;
  }
  private leavePond() {
    const b = this.before, st = this.st; this.before = null; this.slide = null; this.group.position.x = 0; this.visits = [];
    if (!b || st.disposed) return;
    for (const o of b.hid) o.visible = true;
    if (st.person) st.person.home = null;
    st.loadPlace(b.file && b.cells ? ({ ...b.file, cells: b.cells } as PlaceFile) : b.file);
  }
  /** J: a mob he adds "spawns in the ungenerated space … and walks into the one im rendering … curious": it starts past the
   *  trees at the edge, stops to look at what it meets, then comes to the water. One let go starts on its own ledge. */
  private welcome(dt: number) {
    const st = this.st, gen = st.gen; if (!gen) return;
    for (const g of st.guests) {
      if (this.met.has(g.id)) continue;
      this.met.add(g.id);
      const ground = (x: number, z: number) => st.groundAt(x, z), free = this.cells.find((c) => c.gone && !c.go);
      if (free?.ledge && /croc/i.test(g.id + g.stateNow().name)) { free.go = free.spot; g.place(free.spot.x - Math.cos(free.ledge.out) * 2, free.spot.z - Math.sin(free.ledge.out) * 2, ground); continue; }
      const c = st.camera.position, back = Math.atan2(c.z, c.x) + (Math.random() - 0.5) * 1.2, R = this.ringOf(this.cells.length);
      let far = 80; for (; far > R + 14; far -= 3) { const x = Math.cos(back) * far, z = Math.sin(back) * far; if (gen.waterAt(x, z) === null && Math.abs(gen.groundAt(x, z) - this.level) < 9) break; }
      g.place(Math.cos(back) * far, Math.sin(back) * far, ground);
      const side = Math.random() < 0.5 ? 1 : -1, at = (a: number, r: number) => ({ x: Math.cos(a) * r, z: Math.sin(a) * r });
      this.visits.push({ id: g.id, wait: 0, left: [at(back + side * 0.18, R + (far - R) * 0.55), at(back - side * 0.12, R + 13), at(back + side * 0.3, R + 9), at(back + side * 0.8, R + 10)] });
    }
    for (const v of [...this.visits]) {
      const g = st.guest(v.id);
      if (!g) { this.visits.splice(this.visits.indexOf(v), 1); continue; }
      /* 🎪 SANDSTAGE2: one whose own walk will not take it is carried along the ground at a walking pace, turning as it goes */
      if (v.glide) {
        const p = g.base, dx = v.glide.x - p.x, dz = v.glide.z - p.z, d = Math.hypot(dx, dz), sp = 1.3 * Math.max(1, Math.sqrt(g.size ?? 1));
        g.heading += Math.atan2(Math.sin(Math.atan2(dx, dz) - g.heading), Math.cos(Math.atan2(dx, dz) - g.heading)) * Math.min(1, dt * 4);
        if (d < 0.3) { v.glide = null; v.wait = 2 + Math.random() * 3; continue; }
        g.place(p.x + Math.sin(g.heading) * Math.min(d, sp * dt), p.z + Math.cos(g.heading) * Math.min(d, sp * dt), (x, z) => st.groundAt(x, z));
        continue;
      }
      if ((v.wait -= dt) > 0) continue;
      const to = v.left.shift(); if (!to) { this.visits.splice(this.visits.indexOf(v), 1); continue; }
      const p = g.root.position, far = Math.hypot(to.x - p.x, to.z - p.z);
      if (!st.walkTo(v.id, to.x, to.z)) {
        /* still loading its moves: tried again in a moment; after that it is carried */
        if ((v.tries = (v.tries ?? 0) + 1) < 6) { v.left.unshift(to); v.wait = 1; continue; }
        v.glide = to; continue;
      }
      v.wait = far / 2 + 3 + Math.random() * 3;
    }
  }
  /** He lets one go: its place in the round empties; the living croc is added by the page. */
  release(key: string) { const c = this.cell(key); if (!c?.ledge || c.gone) return false; c.gone = true; c.go = null; c.box.visible = false; this.light(null); this.onChange?.(); return true; }

  /* ---- villagers act a gun out round the anvil */
  private actOut(c: Cell) {
    this.cast.clear();
    const a = this.st.anvil?.group.position; if (!a || !c.shot?.fireClip()) return;
    const feel = c.feel ? { own: c.feel, want: c.shot.want } : null, gift = { name: c.item.name, url: c.item.url, feel };
    [[-4.6, -2.4, 8], [4.8, -2.8, 0], [0.6, -6.2, 4]].forEach(([x, z, mag]) => void this.cast.add(c.item.key, gift, a.x + x!, a.z + z!, mag!));
  }
  /** A press on a villager: he reloads; on the gun in his hand: it comes up over the anvil. */
  press(ray: THREE.Ray): { key: string; held: boolean } | null {
    const h = this.cast.hit(ray); if (!h) return null;
    if (!h.held || (h.p.man.mag ?? 1) === 0) { if (h.p.man.pressed()) return { key: h.p.key, held: false }; }
    return { key: h.p.key, held: h.held };
  }

  /* ---- arrival: the open rounds alive, the view drifting round them */
  async arrive(items: ArriveItem[], opts?: { allowGiants?: boolean }): Promise<void> {
    if (this.st.world?.water || !this.st.anvilOf()) return;
    this.ver++; // An arrival with no actors never calls openGround to cancel the old loads.
    this.endDrift(); this.cast.clear(); this.takeBack(); this.restoreStageProps(); this.clearOld(); this.away();
    const a = this.st.anvil!.group.position;
    const rawAlive = items.filter((x) => whereOf([x]) !== "anvil");
    const { actors: alive } = selectArrivalActors(rawAlive, { mainUrl: this.st.src ?? undefined, mainName: this.st.name || undefined, allowGiants: opts?.allowGiants === true });
    const things = items.filter((x) => whereOf([x]) === "anvil");
    this.arriving = true; this.where = "ground"; this.view = "grid";
    things.forEach((x, i) => { const t = -0.5 + (i - (things.length - 1) / 2) * 0.75; void this.cast.add(x.round, { name: x.name, url: x.url }, a.x + Math.sin(t) * 4.5, a.z + Math.cos(t) * 4.5, /gun|1911|pistol|rifle/i.test(`${x.name} ${x.url}`) ? [8, 0, 4][i % 3]! : null); });
    const mid = new THREE.Vector3(a.x, a.y + 1, a.z - (alive.length ? 2 : 0)), r = 8.5 + alive.length * 0.7;
    this.st.controls.target.copy(mid); this.drift = { a: 0.5, r, r0: r, y: 3.4 }; this.stepDrift(0);
    if (alive.length) { const n = alive.map((x) => ({ ...x, key: x.round })); await this.openGround("arrival", n, n[0]!.key, "grid", 1); }
    else { this.id = "arrival"; this.onChange?.(); }
  }
  get driftOn() { return !!this.drift; }
  endDrift() { if (!this.drift) return; this.drift = null; this.st.moveOnPurpose(false); this.st.controls.enabled = true; this.st.controls.update(); }
  private stepDrift(dt: number) {
    const d = this.drift, st = this.st; if (!d) return;
    if (st.flyer?.on || st.follow || st.anvil?.state === "up") { this.endDrift(); return; }
    if (!st.onPurpose) st.moveOnPurpose(true);
    d.a += dt * 0.035; d.r = Math.min(d.r0 * 1.3, d.r + dt * 0.035);
    const t = st.controls.target; st.camera.position.set(t.x + Math.sin(d.a) * d.r, t.y + d.y + (d.r - d.r0) * 0.5, t.z + Math.cos(d.a) * d.r); st.camera.lookAt(t); st.dirty = true;
  }

  dispose() { this.ver++; this.cast.clear(); this.restoreStageProps(); this.away(); this.clearOld(); this.group.removeFromParent(); this.skinMat.dispose(); this.pickMat.dispose(); }
}
