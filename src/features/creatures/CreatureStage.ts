/**
 * 🕷 SPIDERBOX: draws the creature sandbox (brain.ts holds all the behaviour). One room (floor, a pit, a ledge, a
 * pillar, ceiling), each creature built from boxes and spheres in 🕷 SPIDER's colours (body, hair, amber eyes, fangs),
 * legs by two-bone reach to the feet the brain plants, a silk line, the brood. The camera orbits (drag, wheel), the
 * near walls cut away; "Put me in" makes it Play's 1st person: mouse look, WASD, Space, Shift runs, click hits.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { lateSize } from "@/core/lib/lateSize";
import { letGo } from "@/features/hub/floor/contextCare";
import { partKind } from "./room";
import { ClipBody, loadLibrary, type Library } from "./clips";
import { classifyLoaded } from "./behave";
import { loopClip } from "./blend";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { aim, bodyPos, breakBox, buildOf, cast, SENSE, STRIKE, frame, hipOf, place, remove, spawn, step, swing, walkPlayer, BLOCKS, SLOTS, type Creature, type Vec, type World } from "./brain";

/* Scratch for one creature's drawing, never kept past it (no new vectors for every leg of every creature each frame). */
const UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(0, 0, 1);
const M = new THREE.Matrix4(), TURN = new THREE.Quaternion(), RING = new THREE.Quaternion(), DOT = new THREE.Object3D();
const vec = () => new THREE.Vector3();
const RIGHT = vec(), LEFT = vec(), OVER = vec(), FORE = vec(), BODY = vec(), WANT = vec(), GROUND = vec(), HIP = vec(), FOOT = vec(), DIR = vec(), BEND = vec(), KNEE = vec(), END = vec(), ALONG = vec();
const put = (to: THREE.Vector3, v: Vec) => to.set(v[0], v[1], v[2]);

/* 🧹 What a creature, a dropped model or a room had to itself on the graphics card, given back once however often it is asked. */
type Freeable = { dispose: () => void };
const gone = new WeakSet<object>();
const free = (x: Freeable | null | undefined) => { if (x && !gone.has(x)) { gone.add(x); x.dispose(); } };
/* A picture's bitmap, closed once: many textures and materials can share the one. */
const closeBitmap = (t: THREE.Texture) => {
  const d = t.source?.data as { close?: () => void } | null | undefined;
  if (typeof d?.close === "function" && !gone.has(d)) { gone.add(d); d.close(); }
};
const matsOf = (o: THREE.Object3D) => ([(o as THREE.Mesh).material].flat() as (THREE.Material | undefined)[]).filter((m): m is THREE.Material => !!m);
const texturesOf = (m: THREE.Material) => Object.values(m).filter((t): t is THREE.Texture => !!(t as THREE.Texture | null)?.isTexture);
/** A creature's boxes and spheres and the colours that are its own; `sharedMats` (the stage's) stay. */
export function disposeRigGroup(group: THREE.Object3D, sharedMats: Iterable<THREE.Material> = []) {
  const keep = new Set(sharedMats);
  group.removeFromParent();
  group.traverse((o) => { free((o as THREE.Mesh).geometry); for (const m of matsOf(o)) if (!keep.has(m)) free(m); });
}
/** A model from a file, all of it: its clip's bindings, shapes, bones, materials and pictures. */
export function disposeLoadedModel(obj: THREE.Object3D, mixer: THREE.AnimationMixer | null = null) {
  mixer?.stopAllAction(); mixer?.uncacheRoot(obj);
  obj.removeFromParent();
  const pictures = new Set<THREE.Texture>();
  obj.traverse((o) => {
    free((o as THREE.Mesh).geometry); free((o as THREE.SkinnedMesh).skeleton);
    if ((o as THREE.InstancedMesh).isInstancedMesh || (o as THREE.Light).isLight) free(o as unknown as Freeable);
    for (const m of matsOf(o)) { for (const t of texturesOf(m)) pictures.add(t); free(m); }
  });
  /* the loader's pictures are bitmaps: they hold their memory until closed */
  for (const t of pictures) { free(t); closeBitmap(t); }
}
/** A room's block grid and its lamps: the lights (one with a shadow picture) and the glowing stones. */
export function disposeRoomResources(grid: THREE.GridHelper | null, lamps: readonly THREE.Object3D[]) {
  if (grid) { grid.removeFromParent(); free(grid); }
  for (const l of lamps) {
    l.removeFromParent();
    if ((l as THREE.Light).isLight) free(l as THREE.Light);
    free((l as THREE.Mesh).geometry); for (const m of matsOf(l)) free(m);
  }
}

/**
 * 🕳 SIMROOM: a dropped model's sliders. Its parts are found by their names (legs, arms, claws and the seven leg
 * segments), one slider per kind (every femur together, left and right); a part's length is its own y (a Blender bone's
 * axis), its girth x and z. "size" scales the whole model, "height" stretches it up; it stays standing on the floor.
 */
export type ModelBuild = Record<string, number>;
type Part = { node: THREE.Object3D; kind: string; base: THREE.Vector3; anim?: THREE.Vector3 };
type SimModel = { name: string; obj: THREE.Object3D; mixer: THREE.AnimationMixer | null; base: THREE.Vector3; floorY: number; minY: number; parts: Part[]; animated: Set<string>; build: ModelBuild };
function partsOf(obj: THREE.Object3D): Part[] {
  const out: Part[] = [];
  obj.traverse((o) => { if (o === obj) return; const k = partKind(o.name); if (k) out.push({ node: o, kind: k, base: o.scale.clone() }); });
  /* A part inside another of the same kind (a mesh under its bone) would be scaled twice: keep the outer one. */
  return out.filter((p) => { for (let a = p.node.parent; a && a !== obj; a = a.parent) if (out.some((q) => q.node === a && q.kind === p.kind)) return false; return true; });
}
export function applyModelBuild(m: SimModel, dt?: number) {
  if (dt !== undefined && m.mixer) {
    // Three skips unchanged tracks. Restore the raw pose before sampling a held keyframe.
    for (const p of m.parts) if (m.animated.has(p.node.name)) p.node.scale.copy(p.anim ?? p.base);
    m.mixer.update(dt);
    for (const p of m.parts) if (m.animated.has(p.node.name)) (p.anim ??= new THREE.Vector3()).copy(p.node.scale);
  }
  const b = m.build, size = b.size ?? 1, height = b.height ?? 1, thick = b.thick ?? 1;
  m.obj.scale.set(m.base.x * size, m.base.y * size * height, m.base.z * size);
  m.obj.position.y = m.floorY + m.minY - m.minY * size * height;
  for (const p of m.parts) {
    const k = b[p.kind] ?? 1;
    if (k === 1 && thick === 1 && !m.animated.has(p.node.name)) { p.node.scale.copy(p.base); continue; }
    /* A clip that animates this part's scale sets it on mixer update: snapshot that scale instead of compounding on p.node.scale while paused. */
    const from = m.animated.has(p.node.name) ? (p.anim ?? p.base) : p.base;
    p.node.scale.set(from.x * thick, from.y * k, from.z * thick);
  }
}

/**
 * 🕳 SIMROOM: the cave's stone. Every box is one draw of a unit cube scaled, so the blocks are drawn by the shader from
 * the world position: each 1-block cell its own shade, a 4 × 4 speckle inside it, dark seams between blocks, stone
 * above and blue-black deepslate below y -12 (a ragged line). Minecraft-like, with no texture to load.
 */
let caveMat: THREE.MeshLambertMaterial | null = null;
function caveMaterial() {
  if (caveMat) return caveMat;
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCaveW;\nvarying vec3 vCaveN;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvec4 caveP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ncaveP = instanceMatrix * caveP;\n#endif\nvCaveW = (modelMatrix * caveP).xyz;\nvCaveN = objectNormal;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCaveW;\nvarying vec3 vCaveN;\nfloat caveH(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }")
      .replace("#include <color_fragment>", [
        "#include <color_fragment>",
        "vec3 cn = abs(normalize(vCaveN));",
        "vec3 cp = vCaveW - normalize(vCaveN) * 0.01;",
        "vec3 cell = floor(cp);",
        "float deep = step(cp.y + (caveH(vec3(cell.x, 0.0, cell.z)) - 0.5) * 3.0, -12.0);",
        "vec3 stone = mix(vec3(0.47, 0.46, 0.44), vec3(0.24, 0.25, 0.29), deep);",
        "float shade = 0.82 + 0.26 * caveH(cell);",
        "float speck = 0.88 + 0.2 * caveH(floor(cp * 4.0));",
        "vec3 f = abs(fract(cp) - 0.5);",
        "float e = max(f.x * (1.0 - cn.x), max(f.y * (1.0 - cn.y), f.z * (1.0 - cn.z)));",
        "float seam = 1.0 - 0.35 * smoothstep(0.44, 0.49, e);",
        "diffuseColor.rgb = stone * shade * speck * seam;",
      ].join("\n"));
  };
  return (caveMat = m);
}
const ROCK: Record<string, number> = { rock: 0x4d463c, ledge: 0x6e6050, pillar: 0x5a4b3a };
const MOOD_EYE: Record<string, number> = { calm: 0xffc71a, hunting: 0xffa21a, enraged: 0xff2a1a };

type Rig = {
  c: Creature; group: THREE.Group; body: THREE.Mesh; abdomen: THREE.Mesh; head: THREE.Group; eyes: THREE.Mesh[];
  legs: { femur: THREE.Mesh; tibia: THREE.Mesh; stump: THREE.Mesh }[]; silk: THREE.Mesh; abdLag: THREE.Vector3; hp: THREE.Mesh;
  clip?: ClipBody;
  sense: THREE.Mesh; reach: THREE.Mesh; zone: THREE.Mesh; sign: THREE.Mesh; wound: THREE.Mesh;
};

export class CreatureStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.05, 500);
  readonly orbit: OrbitControls;
  paused = false;
  firstPerson = false;
  private rigs: Rig[] = [];
  private walls: { mesh: THREE.Object3D; min: Vec; max: Vec }[] = [];
  private roomMeshes: THREE.Object3D[] = [];
  private grid: THREE.GridHelper | null = null;
  private courseSeen = "";
  /** Any model from your library, dropped into the course to test it there (its own clip plays). */
  models: SimModel[] = [];
  /** 🕳 SIMROOM: a model's sliders (size, height, each part kind), applied every frame after its clip. */
  setModelBuild(name: string, b: ModelBuild) { for (const m of this.models) if (m.name === name) m.build = { ...m.build, ...b }; }
  async addModel(url: string, name: string, /** ♊ NEONFIX: asked once the file is in; true = not wanted any more. */ stale?: () => boolean) {
    const g = await new GLTFLoader().loadAsync(url);
    /* ♊ NEONFIX: guards the room from a file that finished loading after its course was left or the room closed. */
    if (stale?.()) { disposeLoadedModel(g.scene, null); return; }
    const obj = g.scene;
    /* Stood on the course's start, a little ahead of the spider, feet on the floor. */
    const box = new THREE.Box3().setFromObject(obj), k = this.w.course.start, n = this.models.length;
    /* 🕳 SIMROOM: round the start on a ring (the first one ahead of it), dropped onto the floor found there. */
    const a = n * 1.3, rad = 8 + Math.floor(n / 5) * 6;
    const x = k[0] + Math.cos(a) * rad, z = k[2] + Math.sin(a) * rad;
    const hit = cast(this.w.boxes, [x, k[1] + 4, z], [0, -1, 0], 30, 0.1);
    const floor = hit ? hit.point[1] : k[1];
    obj.position.set(x - (box.min.x + box.max.x) / 2, floor - box.min.y, z - (box.min.z + box.max.z) / 2);
    obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.scene.add(obj);
    const dims: [number, number, number] = [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z];
    const loadedKind = classifyLoaded(name, url, dims, obj);
    const firstClip = loadedKind === "scenery"
      ? (g.animations.find((c) => /(^|[_ .-])(idle|ambient|loop|rest)([_ .-]|$)/i.test(c.name)) ?? g.animations[0])
      : g.animations[0];
    let mixer: THREE.AnimationMixer | null = null;
    if (firstClip) { mixer = new THREE.AnimationMixer(obj); mixer.clipAction(loopClip(firstClip, (n, d, t) => new THREE.AnimationClip(n, d, t))).play(); }
    const parts = loadedKind === "scenery" ? [] : partsOf(obj);
    const animated = new Set((firstClip?.tracks ?? []).filter((t) => t.name.endsWith(".scale")).map((t) => t.name.slice(0, -6)));
    this.models.push({ name, obj, mixer, base: obj.scale.clone(), floorY: obj.position.y, minY: box.min.y, parts, animated, build: {} });
  }
  clearModels() { for (const m of this.models) disposeLoadedModel(m.obj, m.mixer); this.models = []; }
  private marker: THREE.Mesh;
  private brood: THREE.InstancedMesh;
  private you: THREE.Mesh;
  private stick: THREE.Mesh;
  private raf = 0;
  private last = 0;
  private ro: ResizeObserver;
  private keys = new Set<string>();
  private swingT = 0;
  private flash = 0;
  private mats: Record<string, THREE.Material> = {};
  private ray = new THREE.Raycaster();
  onPick: ((at: Vec) => void) | null = null;
  /* Creative: the hotbar slot, what you carry, the placed blocks' meshes, the lights the hour moves. */
  slot = 0;
  /** The range rings and the attack / threat sign (R). */
  rings = true;
  /** How the spider looks: live legs (feet planted on any surface) or 🕷 SPIDER's clips on the same brain. */
  look: "live" | "clips" = "live";
  lookNote = "";
  private lib: Library | null = null;
  async setLook(l: "live" | "clips") {
    if (l === "clips" && !this.lib) {
      this.lookNote = "loading SPIDER's clips…";
      try { this.lib = await loadLibrary(); this.lookNote = ""; }
      catch { this.lookNote = "SPIDER's clips need the Polio Helper on this PC"; this.look = "live"; return; }
    }
    this.look = l;
  }
  carried: Creature | null = null;
  private blockGroup = new THREE.Group();
  private blocksSeen = -1;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private lastSpace = 0;
  private outline: THREE.LineSegments;
  private cube = new THREE.BoxGeometry(1, 1, 1);
  private minMs = (() => { try { const f = Number(localStorage.getItem("polio.creatures.fps")); return f > 0 ? 1000 / f : 0; } catch { return 0; } })();

  constructor(private host: HTMLElement, public w: World) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    const el = this.renderer.domElement;
    el.style.cssText = "display:block;width:100%;height:100%";
    el.setAttribute("data-creatures-canvas", "");
    host.appendChild(el);
    this.hemi = new THREE.HemisphereLight(0xd8deff, 0x3a2f45, 1.6); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.6); this.sun.position.set(20, 40, 25); this.scene.add(this.sun, this.sun.target, this.blockGroup);
    this.outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)), new THREE.LineBasicMaterial({ color: 0xffffff }));
    this.outline.visible = false; this.scene.add(this.outline);

    this.orbit = new OrbitControls(this.camera, el);
    this.orbit.maxDistance = 70; this.orbit.minDistance = 4;
    this.orbit.update();
    this.buildRoom();
    this.marker = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.12, 8, 24), new THREE.MeshBasicMaterial({ color: 0x5dffa8 }));
    this.scene.add(this.marker);
    this.brood = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 6, 4), new THREE.MeshLambertMaterial({ color: 0x1a120c }), 80);
    this.brood.count = 0; this.scene.add(this.brood);
    this.you = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.2, 4, 8), new THREE.MeshLambertMaterial({ color: 0x3359a0 }));
    this.scene.add(this.you);
    this.stick = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.1), new THREE.MeshLambertMaterial({ color: 0xc9a46a }));
    this.camera.add(this.stick); this.scene.add(this.camera);
    this.stick.position.set(0.35, -0.3, -0.7);
    this.ro = new ResizeObserver(() => this.late.mark()); this.ro.observe(host); this.resize();
    el.addEventListener("pointerdown", this.onDown);
    el.addEventListener("mousedown", this.onMouse);
    el.addEventListener("contextmenu", this.onMenu);
    el.addEventListener("wheel", this.onWheel, { passive: false });
    window.addEventListener("mousemove", this.onMove);
    window.addEventListener("keydown", this.onKey, true);
    window.addEventListener("keyup", this.onKeyUp, true);
    document.addEventListener("pointerlockchange", this.onLockChange);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private mat(name: string, color: number, emissive = 0) {
    return (this.mats[name] ??= new THREE.MeshLambertMaterial({ color, emissive }));
  }
  /** Draws the world's course now (not on the next frame), so a model added straight after stays. */
  rebuild() { this.buildRoom(); }
  /** The course's rock (a new course throws the old away). Placed blocks are drawn on their own. */
  private buildRoom() {
    /* ♊ NEONFIX: guards the shared unit cube (the cave's rock and every placed block draw with it): a new course frees
       only the room's own geometries; the cube goes in dispose(). The rock's colours are the stage's, its edge lines' are not. */
    for (const m of this.roomMeshes) { this.scene.remove(m); m.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g && g !== this.cube) g.dispose(); if ((o as THREE.LineSegments).isLineSegments) matsOf(o).forEach(free); if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); }); }
    this.roomMeshes = []; this.walls = [];
    disposeRoomResources(this.grid, this.lamps);
    this.grid = null; this.lamps = [];
    this.clearModels();
    const course = this.w.course;
    this.courseSeen = course.id;
    this.dark = !!course.lamps;
    if (course.lamps) { this.buildCave(); if (!this.firstPerson) this.home(); return; }
    for (const b of this.w.boxes) {
      if (b.kind === "block") continue;
      const size = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
      const m = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), this.mat(`rock-${b.kind}`, ROCK[b.kind] ?? 0x555555));
      m.position.set((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x8a8378, transparent: true, opacity: 0.35 }));
      m.add(edges);
      this.scene.add(m); this.roomMeshes.push(m);
      this.walls.push({ mesh: m, min: b.min, max: b.max });
    }
    if (course.id === "room") {
      /* A block grid on the floor, faint, for scale. */
      this.grid = new THREE.GridHelper(60, 60, 0x7d776c, 0x6a655c);
      (this.grid.material as THREE.Material).transparent = true; (this.grid.material as THREE.Material).opacity = 0.18;
      this.grid.position.y = 0.01; this.scene.add(this.grid);
    }
    if (!this.firstPerson) this.home();
  }
  private lamps: THREE.Object3D[] = [];
  /** A dark course (the cave): lit by its lamps and a lantern on the camera, not by the hour. */
  private dark = false;
  private lantern = new THREE.PointLight(0xffe6c4, 9, 22, 1.7);
  private buildCave() {
    const rock = this.w.boxes.filter((b) => b.kind !== "block");
    const mesh = new THREE.InstancedMesh(this.cube, caveMaterial(), rock.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
    rock.forEach((b, i) => {
      pos.set((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
      sc.set(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]);
      mesh.setMatrixAt(i, m.compose(pos, q, sc));
    });
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    this.scene.add(mesh); this.roomMeshes.push(mesh);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    /* Warm lamps in the chambers; the hall's one throws shadows (one shadow light keeps it quick). */
    (this.w.course.lamps ?? []).forEach((at, i) => {
      const l = new THREE.PointLight(i === 0 ? 0xffd2a0 : 0xa8c8ff, i === 0 ? 70 : 28, i === 0 ? 55 : 30, 1.6);
      l.position.set(at[0], at[1], at[2]);
      if (i === 0) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.002; l.shadow.camera.near = 0.5; l.shadow.camera.far = 60; }
      const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: i === 0 ? 0xffd9a0 : 0xbfe0ff }));
      glow.position.copy(l.position);
      this.scene.add(l, glow); this.lamps.push(l, glow);
    });
  }
  /** The course's own camera. */
  home() {
    const v = this.w.course.view;
    this.camera.position.set(v.pos[0], v.pos[1], v.pos[2]); this.orbit.target.set(v.target[0], v.target[1], v.target[2]);
    this.orbit.maxDistance = 160; this.orbit.update();
  }
  /** Cut-away: rock wholly outside the course's inside, on the side the camera is, steps out of the way. */
  private cutAway() {
    if (this.dark) return;
    const c = this.camera.position.toArray() as Vec, { min, max } = this.w.course.inner;
    for (const x of this.walls) {
      let hide = false;
      for (let i = 0; i < 3 && !hide; i++) hide = (c[i]! > max[i]! && x.min[i]! >= max[i]! - 0.1) || (c[i]! < min[i]! && x.max[i]! <= min[i]! + 0.1);
      x.mesh.visible = !hide;
    }
  }
  private rigOf(c: Creature): Rig {
    const found = this.rigs.find((r) => r.c === c);
    if (found) return found;
    const g = new THREE.Group();
    const skin = new THREE.MeshLambertMaterial({ color: c.tint });
    const hair = this.mat(`hair-${c.tint}`, c.tint === 0x0e0b0a ? 0x21190f : 0x5a2510);
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), skin); body.scale.set(1.05, 0.7, 1.25);
    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), hair); abdomen.scale.set(1.45, 1.2, 1.85);
    const head = new THREE.Group();
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), skin); skull.scale.set(1, 0.8, 1.05); head.add(skull);
    const eyes: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(i < 2 ? 0.14 : 0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc71a }));
      const row = i < 4 ? 0 : 1, col = (i % 4) - 1.5;
      e.position.set(col * 0.22, 0.28 + row * 0.14, 0.58 - Math.abs(col) * 0.06); head.add(e); eyes.push(e);
    }
    for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 6), this.mat("fang", 0x080505)); f.position.set(s * 0.18, -0.3, 0.6); f.rotation.x = Math.PI * 0.85; head.add(f); }
    const legs = c.legs.map(() => {
      const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 1, 6), hair);
      const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 1, 6), skin);
      const stump = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 4), this.mat("wound", 0x6b8f2a, 0x223300));
      g.add(femur, tibia, stump); return { femur, tibia, stump };
    });
    const silk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 4), this.mat("silk", 0xdbd9cc, 0x444444));
    const hp = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.18), new THREE.MeshBasicMaterial({ color: 0x5dffa8, depthTest: false, transparent: true }));
    hp.renderOrder = 5;
    /* J (29 Nov, mark on grid tile 7): "range radius and indicators that the model is in attack or threat mode". */
    const flat = (geo: THREE.BufferGeometry, color: number, opacity: number) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 4; return m; };
    const sense = flat(new THREE.RingGeometry(SENSE - 0.12, SENSE, 96), 0xffb24d, 0.35);
    const reach = flat(new THREE.RingGeometry(STRIKE - 0.18, STRIKE, 48), 0xff4d4d, 0.8);
    const zone = flat(new THREE.CircleGeometry(STRIKE, 48), 0xff2a1a, 0.18);
    const sign = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 4), new THREE.MeshBasicMaterial({ color: 0xff4d4d }));
    sign.rotation.x = Math.PI;
    const wound = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), this.mat("wound-open", 0x5a0d0d, 0x2a0505));
    wound.visible = false;
    g.add(body, abdomen, head, silk, hp, sense, reach, zone, sign, wound);
    this.scene.add(g);
    const r: Rig = { c, group: g, body, abdomen, head, eyes, legs, silk, abdLag: new THREE.Vector3(), hp, sense, reach, zone, sign, wound };
    this.rigs.push(r);
    return r;
  }
  /** Lays a cylinder from a to b. */
  private bone(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, girth = 1) {
    const d = ALONG.copy(b).sub(a), l = d.length();
    m.visible = l > 0.01;
    m.position.copy(a).addScaledVector(d, 0.5);
    m.scale.set(girth, l, girth);
    m.quaternion.setFromUnitVectors(UP, d.normalize());
  }
  private drawCreature(r: Rig, dt: number) {
    const c = r.c, { r: right, u, f } = frame(c);
    const R = put(RIGHT, right), U = put(OVER, u), F = put(FORE, f), B = put(BODY, bodyPos(c)), left = LEFT.copy(R).negate();
    const q = TURN.setFromRotationMatrix(M.makeBasis(R, U, F));
    /* SPIDER's clips: the clip body stands on the contact point, turned by the same frame; the box parts step aside. */
    const clips = this.look === "clips" && !!this.lib;
    if (clips && !r.clip) { r.clip = new ClipBody(this.lib!); this.scene.add(r.clip.holder); }
    if (!clips && r.clip) { r.clip.dispose(); r.clip = undefined; }
    /* 🦵 LEGFIX: (right, up, forward) is a mirror, not a turn: the clip spider is turned by (left, up, forward), so its
       head points where it walks and its left legs are on its left (it was drawn turned sideways). */
    if (r.clip) { r.clip.holder.position.set(c.pos[0], c.pos[1], c.pos[2]); r.clip.holder.quaternion.setFromRotationMatrix(M.makeBasis(left, U, F)); r.clip.update(c, dt); }
    for (const o of [r.body, r.abdomen, r.head]) o.visible = !clips;
    for (const L of r.legs) { L.femur.visible = !clips; L.tibia.visible = !clips; }
    r.body.position.copy(B); r.body.quaternion.copy(q);
    /* The abdomen on its own spring: it lags turns and swings on stops and landings; it breathes. */
    const want = WANT.copy(B).addScaledVector(F, -2.4).addScaledVector(U, 0.45);
    if (r.abdLag.lengthSq() === 0) r.abdLag.copy(want);
    r.abdLag.lerp(want, Math.min(1, dt * 9));
    r.abdomen.position.copy(r.abdLag);
    r.abdomen.quaternion.copy(q);
    /* J (mark on grid tile 9): no instant deflation; the middle rips open and it only slowly shrinks as the brood leaves. */
    const after = c.burst ? Math.max(0, c.deadT - 1.6) : 0;
    const breathe = 1 + (c.state === "dead" ? 0 : Math.sin(performance.now() / 1000 * Math.PI * 2 * 0.35) * 0.03) + (c.state === "dead" && !c.burst ? Math.min(0.15, c.deadT * 0.1) : 0) - Math.min(0.15, after * 0.04);
    r.abdomen.scale.set(1.45 * breathe * c.size, 1.2 * breathe * c.size, 1.85 * breathe * c.size);
    r.wound.visible = c.burst && !clips;
    if (c.burst) {
      const open = Math.min(1, after / 0.5);
      r.wound.position.copy(r.abdLag).addScaledVector(U, 1.05 * breathe);
      r.wound.quaternion.copy(q);
      r.wound.scale.set(0.35 + open * 0.55, 0.2 + open * 0.15, 0.6 + open * 0.9);
    }
    const rear = c.doing === "strike" ? Math.sin(Math.min(1, (0.7 - c.strikeT) / 0.4) * Math.PI) * 0.5 : 0;
    r.head.position.copy(B).addScaledVector(F, 1.55).addScaledVector(U, 0.15 + rear * 0.8);
    /* The eyes face +Z, so local +X is left. Turn right about -Y, then look up about local -X. */
    r.head.quaternion.setFromRotationMatrix(M.makeBasis(left, U, F));
    r.head.rotateY(-c.head.yaw);
    r.head.rotateX(-c.head.pitch);
    /* 🕳 SIMROOM: the body, the abdomen and the head at the creature's size. */
    r.body.scale.set(1.05 * c.size, 0.7 * c.size, 1.25 * c.size); r.head.scale.setScalar(c.size);
    const eye = c.state === "dead" ? 0x2a2a2a : c.hurt > 0 ? 0xffffff : MOOD_EYE[c.mood] ?? 0xffc71a;
    for (const e of r.eyes) (e.material as THREE.MeshBasicMaterial).color.setHex(eye);
    (r.body.material as THREE.MeshLambertMaterial).emissive.setHex(c.hurt > 0 ? 0x661010 : 0x000000);
    if (!clips) c.legs.forEach((l, i) => {
      const L = r.legs[i]!, hip = put(HIP, hipOf(c, l));
      L.stump.visible = l.gone; L.stump.position.copy(hip);
      if (l.gone) { L.femur.visible = false; L.tibia.visible = false; return; }
      const foot = put(FOOT, l.foot);
      if (c.state === "dead") {
        /* Pressure gone: the legs curl in over the body. */
        const curl = Math.min(1, c.deadT / 0.9);
        const tw = c.deadT < 3 ? Math.sin(c.deadT * 23 + i) * 0.15 * (1 - c.deadT / 3) : 0;
        foot.copy(hip).addScaledVector(R, l.side * (2.7 - curl * 1.5)).addScaledVector(U, -0.5 + curl * 0.35 + tw).addScaledVector(F, (1.5 - l.k) * (1.2 - curl * 0.6));
      }
      /* Two-bone reach: the knee bends up and out. */
      const bl = buildOf(c), a = 2.45 * c.size * bl.femur, b = 2.9 * c.size * bl.tibia, dir = DIR.copy(foot).sub(hip), dl = Math.min(a + b - 0.01, Math.max(0.3, dir.length()));
      dir.normalize();
      const bend = BEND.copy(R).multiplyScalar(l.side).addScaledVector(U, 1.4).normalize();
      bend.addScaledVector(dir, -bend.dot(dir)).normalize();
      const x = (a * a - b * b + dl * dl) / (2 * dl), y = Math.sqrt(Math.max(0, a * a - x * x));
      const knee = KNEE.copy(hip).addScaledVector(dir, x).addScaledVector(bend, y);
      this.bone(L.femur, hip, knee, c.size * bl.thick); this.bone(L.tibia, knee, END.copy(hip).addScaledVector(dir, dl), c.size * bl.thick);
    });
    r.silk.visible = !!c.silk;
    if (c.silk) this.bone(r.silk, put(HIP, c.silk.anchor), END.copy(B).addScaledVector(F, -2.8));
    /* Health over its back (only once hurt). */
    const frac = c.hp / c.maxHp;
    /* The rings lie on the surface it is on; the sign floats over its head. */
    const alive = c.state !== "dead", show = this.rings && alive;
    const ground = put(GROUND, c.pos).addScaledVector(U, 0.06);
    const ringQ = RING.setFromUnitVectors(AHEAD, U);
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 90);
    const attack = c.doing === "strike" || c.doing === "pounce", threat = c.doing === "threat" || c.doing === "backing off" || (c.mood !== "calm" && !!c.seen);
    const tone = attack ? 0xff2a1a : c.mood === "enraged" ? 0xff4d4d : threat ? 0xffb24d : c.mood === "hunting" ? 0xffb24d : 0x5dffa8;
    for (const m of [r.sense, r.reach, r.zone]) { m.position.copy(ground); m.quaternion.copy(ringQ); }
    r.sense.visible = show && c.mood !== "calm";
    (r.sense.material as THREE.MeshBasicMaterial).color.setHex(c.mood === "enraged" ? 0xff4d4d : 0xffb24d);
    (r.sense.material as THREE.MeshBasicMaterial).opacity = c.seen ? 0.5 : 0.22;
    r.reach.visible = show;
    (r.reach.material as THREE.MeshBasicMaterial).color.setHex(tone);
    (r.reach.material as THREE.MeshBasicMaterial).opacity = attack ? 0.6 + pulse * 0.4 : threat ? 0.75 : 0.45;
    r.zone.visible = show && (attack || threat);
    (r.zone.material as THREE.MeshBasicMaterial).color.setHex(attack ? 0xff2a1a : 0xffb24d);
    (r.zone.material as THREE.MeshBasicMaterial).opacity = attack ? 0.18 + pulse * 0.22 : 0.12;
    r.sign.visible = this.rings && alive && (attack || threat || c.mood === "enraged");
    r.sign.position.copy(B).addScaledVector(U, 3.9 + (attack ? pulse * 0.3 : 0));
    (r.sign.material as THREE.MeshBasicMaterial).color.setHex(attack ? (pulse > 0.5 ? 0xffffff : 0xff2a1a) : tone);
    r.sign.scale.setScalar(attack ? 1.35 : 1);
    r.hp.visible = frac < 1 && c.state !== "dead";
    r.hp.position.copy(B); r.hp.position.y += 3.2;
    r.hp.scale.set(Math.max(0.02, frac), 1, 1);
    r.hp.quaternion.copy(this.camera.quaternion);
    (r.hp.material as THREE.MeshBasicMaterial).color.setHex(frac > 0.5 ? 0x5dffa8 : frac > 0.25 ? 0xffcf5d : 0xff4d4d);
  }
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    /* A frame cap a test (or a slow PC) can set: `localStorage["polio.creatures.fps"]`; none by default. */
    if (this.minMs && now - this.last < this.minMs) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const w = this.w;
    if (this.firstPerson && w.player) {
      const k = this.keys, p = w.player;
      walkPlayer(w, { f: (k.has("KeyW") ? 1 : 0) - (k.has("KeyS") ? 1 : 0), r: (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0), jump: k.has("Space"), down: p.flying && k.has("ShiftLeft"), sprint: k.has("ControlLeft") || (!p.flying && k.has("ShiftLeft")) }, dt);
      this.camera.position.set(p.pos[0], p.pos[1] + 1.62, p.pos[2]);
      this.camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    }
    if (this.courseSeen !== w.course.id) this.buildRoom();
    if (!this.paused) step(w, dt);
    for (const m of this.models) applyModelBuild(m, this.paused ? undefined : dt * w.timeScale);
    if (this.carried) {
      /* Carried: it hangs in front of you, legs spread, until G puts it down. */
      if (!w.creatures.includes(this.carried) || !this.firstPerson) this.carried = null;
      else {
        const d = this.camera.getWorldDirection(DIR), at = END.copy(this.camera.position).addScaledVector(d, 6);
        Object.assign(this.carried, { state: "air", n: null, vel: [0, 0, 0], pos: [at.x, at.y - 1, at.z] });
      }
    }
    if (this.blocksSeen !== w.blocks) this.drawBlocks();
    this.light();
    this.aimOutline();
    /* Creatures that left the world lose their rig. */
    this.rigs = this.rigs.filter((r) => { const on = w.creatures.includes(r.c); if (!on) { disposeRigGroup(r.group, Object.values(this.mats)); r.clip?.dispose(); } return on; });
    for (const c of w.creatures) this.drawCreature(this.rigOf(c), dt * (this.paused ? 0 : 1));
    this.marker.visible = !!w.marker;
    if (w.marker) { this.marker.position.set(w.marker[0], w.marker[1] + 0.08, w.marker[2]); this.marker.rotation.x = Math.PI / 2; }
    this.brood.count = Math.min(80, w.brood.length);
    for (let i = 0; i < this.brood.count; i++) { const b = w.brood[i]!; DOT.position.set(b.pos[0], b.pos[1] + 0.2, b.pos[2]); DOT.updateMatrix(); this.brood.setMatrixAt(i, DOT.matrix); }
    this.brood.instanceMatrix.needsUpdate = true;
    this.you.visible = !!w.player && !this.firstPerson;
    if (w.player) this.you.position.set(w.player.pos[0], w.player.pos[1] + 0.9, w.player.pos[2]);
    this.stick.visible = this.firstPerson;
    this.swingT = Math.max(0, this.swingT - dt);
    this.stick.rotation.set(-Math.sin((this.swingT / 0.3) * Math.PI) * 1.1, 0, 0);
    if (!this.firstPerson) {
      this.orbit.update();
      this.cutAway();
    } else for (const x of this.walls) x.mesh.visible = true;
    this.flash = Math.max(0, this.flash - dt);
    this.late.settle();
    this.renderer.render(this.scene, this.camera);
  };
  private drawBlocks() {
    this.blocksSeen = this.w.blocks;
    for (const o of [...this.blockGroup.children]) this.blockGroup.remove(o);
    let lamps = 0;
    for (const b of this.w.boxes) {
      if (b.kind !== "block") continue;
      const def = BLOCKS.find((x) => x.id === b.mat) ?? BLOCKS[0]!;
      const m = (this.mats[`block-${def.id}`] ??= new THREE.MeshLambertMaterial({ color: def.color, emissive: def.glow ? 0x8a6a1a : 0, transparent: !!def.see, opacity: def.id === "glass" ? 0.35 : def.id === "web" ? 0.55 : 1 }));
      const mesh = new THREE.Mesh(this.cube, m); mesh.position.set(b.min[0] + 0.5, b.min[1] + 0.5, b.min[2] + 0.5);
      this.blockGroup.add(mesh);
      if (def.glow && lamps++ < 6) { const l = new THREE.PointLight(0xffd36b, 18, 14); l.position.copy(mesh.position); this.blockGroup.add(l); }
    }
  }
  /** The hour: the sun goes round, dusk is orange, night is a dark blue with a little moonlight. */
  private light() {
    if (this.dark) {
      this.sun.intensity = 0; this.hemi.intensity = 0.12; this.hemi.color.setRGB(0.55, 0.6, 0.85);
      if (!this.lantern.parent) this.camera.add(this.lantern);
      this.lantern.visible = true;
      this.renderer.setClearColor(0x020203, 1);
      return;
    }
    this.lantern.visible = false;
    this.renderer.shadowMap.enabled = false;
    const h = this.w.hour, a = ((h - 6) / 12) * Math.PI, up = Math.sin(a);
    const day = Math.max(0, Math.min(1, up * 2 + 0.3)), dusk = h > 4 && h < 20 ? Math.max(0, 1 - Math.abs(up) * 3) : 0;
    this.sun.position.set(Math.cos(a) * 50, Math.max(5, up * 60), 20);
    this.sun.intensity = 0.15 + day * 1.5;
    this.sun.color.setRGB(1, 1 - dusk * 0.35, 1 - dusk * 0.6);
    this.hemi.intensity = 0.35 + day * 1.25;
    this.hemi.color.setRGB(0.55 + day * 0.3, 0.6 + day * 0.27, 0.85 + day * 0.15);
    this.renderer.setClearColor(new THREE.Color().setRGB(0.02 + dusk * 0.25, 0.03 + dusk * 0.08, 0.08), 1 - day * 0.85);
  }
  private aimed() {
    const d = new THREE.Vector3(); this.camera.getWorldDirection(d);
    return aim(this.w, this.camera.position.toArray() as Vec, d.toArray() as Vec, 8);
  }
  private aimOutline() {
    this.outline.visible = false;
    if (!this.firstPerson || !this.w.player) return;
    const a = this.aimed();
    if (!a.point || !a.n || a.creature) return;
    const c = a.box?.kind === "block" ? a.box.min : null, n = a.n, pt = a.point;
    if (c) this.outline.position.set(c[0] + 0.5, c[1] + 0.5, c[2] + 0.5);
    else if (SLOTS[this.slot]!.kind === "block") this.outline.position.set(Math.floor(pt[0] + n[0] * 0.5) + 0.5, Math.floor(pt[1] + n[1] * 0.5) + 0.5, Math.floor(pt[2] + n[2] * 0.5) + 0.5);
    else return;
    this.outline.visible = true;
  }
  /** Right click (or Q): the slot's block, or the slot's creature dropped where you point. */
  use() {
    const a = this.aimed();
    if (!a.point || !a.n) return;
    const s = SLOTS[this.slot]!;
    if (s.kind === "block") place(this.w, a.point, a.n, s.id);
    else spawn(this.w, a.point, a.n, s.id === "rival" ? "rival" : "spider");
  }
  /** G: pick up what you look at, or put down what you carry. */
  grab() {
    if (this.carried) { const c = this.carried; this.carried = null; c.vel = [0, -1, 0]; return; }
    const a = this.aimed(); if (a.creature) this.carried = a.creature;
  }
  /** X / Delete: the creature or placed block you look at goes. */
  del() {
    const a = this.aimed();
    if (a.creature) { if (this.carried === a.creature) this.carried = null; remove(this.w, a.creature); }
    else breakBox(this.w, a.box);
  }
  /** Your swing (left click in 1st person): the creature you look at, else the placed block, broken at once. */
  hit() {
    if (!this.w.player || this.swingT > 0.1) return null;
    this.swingT = 0.3;
    const d = new THREE.Vector3(); this.camera.getWorldDirection(d);
    const got = swing(this.w, this.camera.position.toArray() as Vec, d.toArray() as Vec, 5);
    if (!got) { const a = this.aimed(); if (!a.creature) breakBox(this.w, a.box); }
    return got;
  }
  setFirstPerson(on: boolean) {
    this.firstPerson = on;
    this.orbit.enabled = !on;
    if (on) { this.camera.fov = 100; void this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); }
    else { this.camera.fov = 55; this.home(); if (document.pointerLockElement) document.exitPointerLock(); }
    this.camera.updateProjectionMatrix();
  }
  locked() { return document.pointerLockElement === this.renderer.domElement; }
  /** Presses not let go of yet (dispose() takes their listeners off). */
  private ups = new Set<(u: PointerEvent) => void>();
  private onDown = (e: PointerEvent) => {
    if (this.firstPerson) { if (!this.locked()) void this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); return; }
    /* Shift-click (or a click without a drag) puts the target marker on whatever surface is under the mouse. */
    const sx = e.clientX, sy = e.clientY;
    const up = (u: PointerEvent) => {
      window.removeEventListener("pointerup", up); this.ups.delete(up);
      if (Math.hypot(u.clientX - sx, u.clientY - sy) > 4) return;
      const r = this.renderer.domElement.getBoundingClientRect();
      this.ray.setFromCamera(new THREE.Vector2(((u.clientX - r.left) / r.width) * 2 - 1, -((u.clientY - r.top) / r.height) * 2 + 1), this.camera);
      const hit = this.ray.intersectObjects([...this.roomMeshes.filter((m) => m.visible), ...this.blockGroup.children.filter((m) => (m as THREE.Mesh).isMesh)], false)[0];
      /* Shift-click: the bar's block or creature goes there (creative from the room view too). */
      if (hit && u.shiftKey && hit.face) {
        const n = hit.face.normal.toArray().map((x) => Math.round(x)) as Vec, at = hit.point.toArray() as Vec, s = SLOTS[this.slot]!;
        if (s.kind === "block") place(this.w, at, n, s.id); else spawn(this.w, at, n, s.id === "rival" ? "rival" : "spider");
        return;
      }
      if (hit) { const at = hit.point.toArray() as Vec; this.w.marker = at; this.onPick?.(at); }
    };
    window.addEventListener("pointerup", up); this.ups.add(up);
  };
  private onMouse = (e: MouseEvent) => {
    if (!this.firstPerson || !this.locked()) return;
    if (e.button === 0) this.hit();
    else if (e.button === 2) this.use();
    else if (e.button === 1) { e.preventDefault(); const a = this.aimed(), i = SLOTS.findIndex((x) => x.id === a.box?.mat); if (i >= 0) this.slot = i; }
  };
  private onMenu = (e: Event) => e.preventDefault();
  private onWheel = (e: WheelEvent) => { if (!this.firstPerson || !this.locked()) return; e.preventDefault(); this.slot = (this.slot + (e.deltaY > 0 ? 1 : SLOTS.length - 1)) % SLOTS.length; };
  /** Creative keys: 1-9 slot, F or Space twice flies, G picks up / puts down, X deletes, Q places, T the hour, H your damage. */
  key(code: string, shift = false, at = performance.now()) {
    const p = this.w.player;
    const n = /^Digit([1-9])$/.exec(code);
    if (n && Number(n[1]) <= SLOTS.length) this.slot = Number(n[1]) - 1;
    if (p && (code === "KeyF" || (code === "Space" && at - this.lastSpace < 300))) { p.flying = !p.flying; p.vel = [0, 0, 0]; }
    if (code === "Space") this.lastSpace = at;
    if (code === "KeyG") this.grab();
    if (code === "KeyX" || code === "Delete") this.del();
    if (code === "KeyT") this.w.hour = (this.w.hour + (shift ? 23 : 1)) % 24;
    if (code === "KeyH") this.w.hurtMe = !this.w.hurtMe;
    if (code === "KeyQ") this.use();
    if (code === "KeyR") this.rings = !this.rings;
  }
  private onMove = (e: MouseEvent) => {
    if (!this.firstPerson || !this.locked() || !this.w.player) return;
    this.w.player.yaw -= e.movementX * 0.0025;
    this.w.player.pitch = Math.max(-1.5, Math.min(1.5, this.w.player.pitch - e.movementY * 0.0025));
  };
  private mine(e: KeyboardEvent) { return this.firstPerson && !(e.target as HTMLElement)?.closest?.("input,textarea,select,[contenteditable]"); }
  private onKey = (e: KeyboardEvent) => {
    if (!this.mine(e)) return;
    this.keys.add(e.code);
    if (!e.repeat) this.key(e.code, e.shiftKey, e.timeStamp);
    if (/^(Space|Key[WASDFGXTHQR]|Digit\d|Delete)$/.test(e.code)) { e.preventDefault(); e.stopPropagation(); }
  };
  private onKeyUp = (e: KeyboardEvent) => { this.keys.delete(e.code); };
  private onLockChange = () => { if (!this.locked()) this.keys.clear(); };
  /* A size change waits for the frame that draws it (lateSize.ts): no empty picture while a tab is dragged. */
  private late = lateSize(() => this.resize());
  private resize() {
    const r = this.host.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height);
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  private disposed = false;
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf); this.ro.disconnect(); this.orbit.dispose();
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.onDown); el.removeEventListener("mousedown", this.onMouse); el.removeEventListener("contextmenu", this.onMenu); el.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("mousemove", this.onMove); window.removeEventListener("keydown", this.onKey, true); window.removeEventListener("keyup", this.onKeyUp, true);
    document.removeEventListener("pointerlockchange", this.onLockChange);
    if (document.pointerLockElement === el) document.exitPointerLock();
    for (const up of this.ups) window.removeEventListener("pointerup", up);
    this.ups.clear();
    this.clearModels();
    disposeRoomResources(this.grid, this.lamps); this.grid = null; this.lamps = [];
    const own = new Set<Freeable>([this.cube, ...Object.values(this.mats)]);
    for (const r of this.rigs) disposeRigGroup(r.group, Object.values(this.mats));
    /* All that is still in the scene, each once. The clip spider and the cave's stone are kept for the next room, which
       puts them on its own graphics card again; let go of here, they do not hold on to this one. */
    const rest = new Set<Freeable>();
    this.scene.traverse((o) => {
      const g = (o as THREE.Mesh).geometry; if (g) rest.add(g);
      for (const m of matsOf(o)) { rest.add(m); for (const t of texturesOf(m)) rest.add(t); }
      if ((o as THREE.InstancedMesh).isInstancedMesh || (o as THREE.Light).isLight) rest.add(o as unknown as Freeable);
    });
    for (const x of rest) if (!own.has(x)) x.dispose();
    for (const r of this.rigs) r.clip?.dispose();
    this.rigs = [];
    for (const m of Object.values(this.mats)) m.dispose();
    this.mats = {};
    /* ♊ NEONFIX: the shared cube is freed here only (also when nothing in the scene draws with it at the time). */
    this.cube.dispose();
    letGo(this.renderer); el.remove();
  }
}
