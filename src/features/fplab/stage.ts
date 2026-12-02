/**
 * 🔦 FPLAB: the lab's scene. A small block world at dusk, one point light that rides on the held item (so a lantern
 * really lights the blocks), a 1st-person camera with the right (and left) arm in the lower corner the way a block game
 * draws it, and a blocky player for 3rd person with an orbit camera. The page (`FpLab.tsx`) feeds it a pose each frame.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { type ConstructSpec, type Take, type V3, constructTimeline } from "./clip";

export type View = "fp" | "tp";
export interface Grip { p: V3; r: V3; s: number }
export interface Pose { fp: { p: V3; r: V3 }; fpL: { p: V3; r: V3 } | null; tpR: { p: V3; r: V3 }; tpL: { p: V3; r: V3 }; glow: number }

/** Construct green: the game's hard light, `ConstructParticle.tinted(0.3f, 1f, 0.4f)` (ConstructParticle.java:34). */
const HARD_LIGHT = new THREE.Color(0.3, 1, 0.4);
/** `LanternFirstPerson.raisedYaw` (LanternFirstPerson.java:72): the raised lantern turns its port toward the ring hand. */
const RAISED_YAW = 40;
/** The 3rd-person arm is 0.24 m wide, a ring take's 1st-person arm 0.25 m (GAME_ARM): a construct round the fist scales by this. */
const TP_ARM_SCALE = 0.96;
/** The game's 1st-person arm width over the lab's (0.25 m / 0.1 m). */
const GAME_ARM = 2.5;
/** The game's held lantern height: LanternFirstPerson.scale 0.42 (java:42) x the Dark look's 0.74 (java:94) = 0.31 m,
 * i.e. ITEM_HEIGHT x 0.97. */
const GAME_LANTERN_S = 0.97;

const SHELL_VS = `
attribute float aT0; attribute float aT1;
uniform float uT;
varying float vVis; varying float vNew;
void main() {
  float born = clamp((uT - aT0) / 0.14, 0.0, 1.0);
  vVis = uT < aT1 ? born : 0.0;
  vNew = 1.0 - clamp((uT - aT0) / 0.35, 0.0, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SHELL_FS = `
uniform vec3 uColor; uniform float uAlpha; uniform float uBoost;
varying float vVis; varying float vNew;
void main() {
  if (vVis <= 0.0) discard;
  vec3 c = mix(uColor, vec3(1.0), 0.55 * vNew) * uBoost;
  gl_FragColor = vec4(c, min(0.99, uAlpha * vVis * (1.0 + 0.8 * vNew)));
}`;

/** The construct's meshes: shell faces (outer faces, plus inner faces only while one side of them has formed), the
 * outline on the construct's outer edges (the jade tile's bright border), and the points and circles it forms from. */
class ConstructMesh {
  readonly group = new THREE.Group();
  readonly shellMat: THREE.ShaderMaterial;
  readonly edgeMat: THREE.ShaderMaterial;
  private seeds: { at: number; reach: number; dot: THREE.Mesh; ring: THREE.LineLoop }[] = [];
  readonly centre = new THREE.Vector3();
  constructor(readonly spec: ConstructSpec) {
    const { seeds, cells } = constructTimeline(spec);
    const k = spec.cell;
    const key = (c: V3) => `${c[0]},${c[1]},${c[2]}`;
    const at = new Map(cells.map((c) => [key(c.c), c.at]));
    const pos: number[] = [], t0: number[] = [], t1: number[] = [];
    const epos: number[] = [], et0: number[] = [];
    const dirs: V3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const cell of cells) {
      const c = cell.c;
      this.centre.add(new THREE.Vector3(c[0], c[1], c[2]).multiplyScalar(k));
      for (const d of dirs) {
        const n: V3 = [c[0] + d[0], c[1] + d[1], c[2] + d[2]];
        const other = at.get(key(n));
        if (other != null && (d[0] + d[1] + d[2]) < 0) continue; // an inner face is built once, from its + side
        const a0 = other == null ? cell.at : Math.min(cell.at, other);
        const a1 = other == null ? 1e9 : Math.max(cell.at, other);
        /* The face's two in-plane axes. */
        const ax = (d[0] !== 0 ? [0, 1, 0] : [1, 0, 0]) as V3;
        const ay: V3 = [d[1] * ax[2] - d[2] * ax[1], d[2] * ax[0] - d[0] * ax[2], d[0] * ax[1] - d[1] * ax[0]];
        const corner = (sx: number, sy: number): V3 => [
          (c[0] + d[0] / 2 + (ax[0] * sx + ay[0] * sy) / 2) * k,
          (c[1] + d[1] / 2 + (ax[1] * sx + ay[1] * sy) / 2) * k,
          (c[2] + d[2] / 2 + (ax[2] * sx + ay[2] * sy) / 2) * k,
        ];
        const q = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
        for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]!); t0.push(a0); t1.push(a1); }
        if (other != null) continue;
        /* Outline: an edge of an outer face where the construct ends that way (no cell next door). */
        const sides: [V3, number, number][] = [[ax, 1, 2], [[-ax[0], -ax[1], -ax[2]], 3, 0], [ay, 2, 3], [[-ay[0], -ay[1], -ay[2]], 0, 1]];
        for (const [s, i, j] of sides) {
          if (at.has(key([c[0] + s[0], c[1] + s[1], c[2] + s[2]]))) continue;
          epos.push(...q[i]!, ...q[j]!);
          et0.push(cell.at, cell.at);
        }
      }
    }
    this.centre.multiplyScalar(1 / Math.max(1, cells.length));
    const uniforms = () => ({ uT: { value: 0 }, uColor: { value: HARD_LIGHT.clone() }, uAlpha: { value: spec.opacity }, uBoost: { value: 1 } });
    this.shellMat = new THREE.ShaderMaterial({ vertexShader: SHELL_VS, fragmentShader: SHELL_FS, uniforms: uniforms(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.edgeMat = new THREE.ShaderMaterial({ vertexShader: SHELL_VS, fragmentShader: SHELL_FS, uniforms: uniforms(), transparent: true, depthWrite: false });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aT0", new THREE.Float32BufferAttribute(t0, 1));
    g.setAttribute("aT1", new THREE.Float32BufferAttribute(t1, 1));
    const shell = new THREE.Mesh(g, this.shellMat);
    shell.frustumCulled = false;
    shell.renderOrder = 5;
    const eg = new THREE.BufferGeometry();
    eg.setAttribute("position", new THREE.Float32BufferAttribute(epos, 3));
    eg.setAttribute("aT0", new THREE.Float32BufferAttribute(et0, 1));
    eg.setAttribute("aT1", new THREE.Float32BufferAttribute(et0.map(() => 1e9), 1));
    const edges = new THREE.LineSegments(eg, this.edgeMat);
    edges.frustumCulled = false;
    edges.renderOrder = 6;
    this.group.add(shell, edges);
    /* The points it starts from, each with a circle spreading out from it in the construct's face plane. */
    const circle = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 48 }, (_, i) => new THREE.Vector3(Math.cos((i / 48) * Math.PI * 2), Math.sin((i / 48) * Math.PI * 2), 0)));
    const dotGeo = new THREE.SphereGeometry(0.5, 10, 8);
    seeds.forEach((s, i) => {
      const reach = Math.max(0.6, ...cells.filter((c) => c.seed === i).map((c) => Math.hypot(c.c[0] - s.c[0], c.c[1] - s.c[1], c.c[2] - s.c[2])));
      const dot = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
      dot.position.set(s.c[0] * k, s.c[1] * k, (s.c[2] + 0.55) * k);
      const ring = new THREE.LineLoop(circle, new THREE.LineBasicMaterial({ color: HARD_LIGHT.clone().lerp(new THREE.Color(1, 1, 1), 0.45), transparent: true, depthWrite: false }));
      ring.position.set(s.c[0] * k, s.c[1] * k, (s.c[2] + 0.56) * k);
      dot.renderOrder = ring.renderOrder = 7;
      this.group.add(dot, ring);
      this.seeds.push({ at: s.at, reach, dot, ring });
    });
  }

  /** Shows the construct as it is `t` seconds into the take with opacity `alpha` (0 hides it). */
  update(t: number, alpha: number) {
    const k = this.spec.cell;
    for (const m of [this.shellMat, this.edgeMat]) m.uniforms.uT!.value = t;
    this.shellMat.uniforms.uAlpha!.value = alpha * 0.5;
    this.edgeMat.uniforms.uAlpha!.value = Math.min(0.99, alpha * 1.6);
    this.edgeMat.uniforms.uBoost!.value = 1.25;
    const fade = alpha / Math.max(1e-6, this.spec.opacity);
    for (const s of this.seeds) {
      const age = t - s.at;
      const r = age * this.spec.speed;
      const live = age >= 0 && r <= s.reach + 0.8;
      const tail = live ? Math.min(1, (s.reach + 0.8 - r) / 0.8) : 0;
      s.ring.visible = live;
      s.ring.scale.setScalar(Math.max(0.05, r) * k);
      (s.ring.material as THREE.LineBasicMaterial).opacity = 0.95 * tail * fade;
      s.dot.visible = age >= 0 && age < 1.2;
      s.dot.scale.setScalar(k * (0.35 + 0.25 * Math.sin(age * 18)) * (age < 0.1 ? age / 0.1 : 1));
      (s.dot.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - age / 1.2) * fade;
    }
    this.group.visible = alpha > 0 || this.seeds.some((s) => s.ring.visible);
  }

  dispose() {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | undefined;
      mat?.dispose();
    });
  }
}

/** A plain ring for the fist: a band with a lit gem on its face (the lab has no ring model yet). */
function makeRing(radius: number, tube: number) {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 24), new THREE.MeshBasicMaterial({ color: 0x2b2f33 }));
  band.rotation.y = Math.PI / 2;
  const gem = new THREE.Mesh(new THREE.BoxGeometry(tube * 2.6, radius * 1.1, radius * 1.1), new THREE.MeshBasicMaterial({ color: HARD_LIGHT }));
  gem.position.set(0, 0, -radius - tube * 0.4);
  gem.name = "gem";
  g.add(band, gem);
  return g;
}

const D = THREE.MathUtils.degToRad;
const SKIN = 0xc69477, SHIRT = 0x2f6f8f, PANTS = 0x30335a;
/** An item is scaled to this height (metres) at grip scale 1. */
export const ITEM_HEIGHT = 0.32;
const GLOW = new THREE.Color(0xffa040);

function box(w: number, h: number, d: number, color: number) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
}

export class LabStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly fpCam = new THREE.PerspectiveCamera(70, 1, 0.02, 200);
  readonly tpCam = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
  readonly controls: OrbitControls;
  readonly light = new THREE.PointLight(0xffb060, 0, 12, 2);
  view: View = "fp";
  glowStrength = 1;
  /** Feet position and look of the player. */
  pos = new THREE.Vector3(0, 0, 2.6);
  yaw = 0;
  pitch = -0.08;
  private armR = new THREE.Group();
  private armL = new THREE.Group();
  private gripFp = new THREE.Group();
  private player = new THREE.Group();
  private shR = new THREE.Group();
  private shL = new THREE.Group();
  private gripTp = new THREE.Group();
  private fpArmMats: THREE.MeshBasicMaterial[] = [];
  /** The 3rd-person grip's own turn; with `hang` on, the item keeps it in the world (a lantern hangs from its handle). */
  private gripTpTurn = new THREE.Quaternion();
  private gripTpPos = new THREE.Vector3();
  hang = true;
  private handR = new THREE.Group();
  private handL = new THREE.Group();
  /** 1st person, item in the left hand: the lantern hangs from the left fist, its port turned to the ring hand. */
  private gripFpL = new THREE.Group();
  private itemHand: "R" | "L" = "R";
  private fpGripS = 0.6;
  private ringFp = makeRing(0.034, 0.009);
  private ringTp = makeRing(0.075, 0.018);
  private constructSpec: ConstructSpec | null = null;
  private constructs: ConstructMesh[] = [];
  private constructWorld = new THREE.Group();
  private constructFp = new THREE.Group();
  private constructTp = new THREE.Group();
  readonly cLight = new THREE.PointLight(HARD_LIGHT.getHex(), 0, 14, 2);
  private constructNow = { t: 0, alpha: 0, formed: 0 };
  private takeCam: [V3, V3] | null = null;
  private lightColor = new THREE.Color(0xffb060);
  private itemMats: THREE.MeshStandardMaterial[] = [];
  private keys = new Set<string>();
  private glowNow = 0;
  private host: HTMLElement;
  private ro: ResizeObserver;
  private loadToken = 0;

  constructor(host: HTMLElement) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.tabIndex = 0;

    const s = this.scene;
    s.background = new THREE.Color(0x1d2440);
    s.fog = new THREE.Fog(0x1d2440, 10, 26);
    s.add(new THREE.HemisphereLight(0x8a9ad0, 0x2a2018, 0.55));
    const moon = new THREE.DirectionalLight(0xbfcfff, 0.45);
    moon.position.set(-4, 8, 3);
    s.add(moon, this.light, this.cLight, this.constructWorld);
    this.buildWorld();
    this.buildFp();
    this.buildPlayer();

    this.controls = new OrbitControls(this.tpCam, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enabled = false;
    this.tpCam.position.set(2.4, 2.1, 0.2);
    this.controls.target.set(0, 1.1, 2.6);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.bindInput();
  }

  private buildWorld() {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    const cells: [number, number, number, number][] = [];
    for (let x = -7; x <= 7; x++) for (let z = -8; z <= 6; z++) {
      const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
      const k = n - Math.floor(n);
      cells.push([x, -0.5, z, k < 0.12 ? 0x6f5a3c : k < 0.55 ? 0x4f7a34 : 0x5a8a3a]);
    }
    for (let x = -4; x <= 3; x++) for (let y = 0; y < (x % 3 === 0 ? 3 : 2); y++) cells.push([x, y + 0.5, -3, (x + y) % 2 ? 0x7b7b80 : 0x6a6a70]);
    for (let y = 0; y < 4; y++) cells.push([3, y + 0.5, 0, 0x6b4a2a]);
    cells.push([-2, 0.5, 0, 0x8a8a8f], [-2, 1.5, 0, 0x6a6a70], [-3, 0.5, 0, 0x7b7b80], [2, 0.5, 1, 0x9a7a4a]);
    const mesh = new THREE.InstancedMesh(geo, mat, cells.length);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    cells.forEach(([x, y, z, col], i) => { m.makeTranslation(x, y, z); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.setHex(col)); });
    this.scene.add(mesh);
  }

  /** 1st person: arms hang off the camera. Each arm group's origin is the hand; the arm runs back toward the camera. */
  private buildFp() {
    this.scene.add(this.fpCam);
    for (const [arm, side] of [[this.armR, 1], [this.armL, -1]] as const) {
      /* Flat-shaded and lit by hand in `frame`: a real light 10 cm from the arm burns it white. */
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.42), new THREE.MeshBasicMaterial({ color: SHIRT }));
      sleeve.position.set(0, 0, 0.42);
      const skin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.24), new THREE.MeshBasicMaterial({ color: SKIN }));
      this.fpArmMats.push(sleeve.material, skin.material);
      skin.position.set(0, 0, 0.1);
      arm.add(sleeve, skin);
      arm.userData.side = side;
      this.fpCam.add(arm);
    }
    this.armL.visible = false;
    this.armR.add(this.gripFp);
    /* The ring on the fist's knuckles, its gem on the punching face (-z). */
    this.ringFp.position.set(0, -0.018, -0.012);
    this.armR.add(this.ringFp, this.constructFp);
    this.fpCam.add(this.gripFpL);
  }

  /** 3rd person: a blocky player. Shoulder groups pivot at the top of each arm; the hand anchor is at the arm's end. */
  private buildPlayer() {
    const p = this.player;
    const legL = box(0.24, 0.75, 0.25, PANTS); legL.position.set(-0.125, 0.375, 0);
    const legR = box(0.24, 0.75, 0.25, PANTS); legR.position.set(0.125, 0.375, 0);
    const body = box(0.5, 0.75, 0.25, SHIRT); body.position.set(0, 1.125, 0);
    const head = box(0.5, 0.5, 0.5, SKIN); head.position.set(0, 1.75, 0);
    p.add(legL, legR, body, head);
    for (const [sh, x] of [[this.shR, 0.375], [this.shL, -0.375]] as const) {
      sh.position.set(x, 1.4, 0);
      const arm = box(0.24, 0.75, 0.24, SKIN); arm.position.set(0, -0.3, 0);
      const sleeve = box(0.25, 0.3, 0.25, SHIRT); sleeve.position.set(0, -0.08, 0);
      sh.add(arm, sleeve);
      p.add(sh);
    }
    this.handR.position.set(0, -0.66, 0);
    this.handL.position.set(0, -0.66, 0);
    this.handR.add(this.gripTp);
    /* The ring on the knuckles, gem facing ahead when the arm hangs (the front is -z). */
    this.ringTp.rotation.x = -Math.PI / 2;
    this.ringTp.position.set(0, 0.0, -0.12);
    this.handR.add(this.ringTp, this.constructTp);
    this.shR.add(this.handR);
    this.shL.add(this.handL);
    p.name = "fplab-player";
    this.scene.add(p);
  }

  private bindInput() {
    const el = this.renderer.domElement;
    let drag: { x: number; y: number } | null = null;
    el.addEventListener("pointerdown", (e) => { if (this.view === "fp") { drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); el.focus(); } });
    el.addEventListener("pointermove", (e) => {
      if (!drag) return;
      this.yaw -= (e.clientX - drag.x) * 0.005;
      this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch - (e.clientY - drag.y) * 0.005));
      drag = { x: e.clientX, y: e.clientY };
    });
    el.addEventListener("pointerup", () => { drag = null; });
    el.addEventListener("keydown", (e) => this.keys.add(e.key.toLowerCase()));
    el.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    el.addEventListener("blur", () => this.keys.clear());
  }

  resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    for (const c of [this.fpCam, this.tpCam]) { c.aspect = w / h; c.updateProjectionMatrix(); }
  }

  setView(v: View) {
    this.view = v;
    this.controls.enabled = v === "tp";
    if (v === "tp") this.controls.target.set(this.pos.x, 1.1, this.pos.z);
  }

  /** Puts a model in both hands (one copy each), scaled to ITEM_HEIGHT with its bottom at the grip. */
  async setItem(url: string | null) {
    const token = ++this.loadToken;
    if (!url) { for (const g of [this.gripFp, this.gripTp]) g.clear(); this.itemMats = []; return; }
    const gltf = await new GLTFLoader().loadAsync(url);
    if (token !== this.loadToken) return;
    for (const g of [this.gripFp, this.gripTp]) g.clear();
    this.itemMats = [];
    const root = gltf.scene;
    const bb = new THREE.Box3().setFromObject(root);
    const size = bb.getSize(new THREE.Vector3());
    const k = ITEM_HEIGHT / Math.max(1e-6, size.y);
    const centre = bb.getCenter(new THREE.Vector3());
    const make = () => {
      const inner = root.clone(true);
      inner.position.set(-centre.x * k, -bb.min.y * k, -centre.z * k);
      inner.scale.setScalar(k);
      inner.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const list = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => {
          const c = (m as THREE.Material).clone() as THREE.MeshStandardMaterial;
          if ("emissive" in c) { c.emissive = GLOW.clone(); c.emissiveIntensity = 0; this.itemMats.push(c); }
          return c;
        });
        mesh.material = Array.isArray(mesh.material) ? list : list[0]!;
      });
      const wrap = new THREE.Group();
      wrap.add(inner);
      return wrap;
    };
    this.gripFp.add(make());
    this.gripTp.add(make());
  }

  setGrip(view: View, g: Grip) {
    const o = view === "fp" ? this.gripFp : this.gripTp;
    o.position.set(...g.p);
    o.rotation.set(D(g.r[0]), D(g.r[1]), D(g.r[2]));
    o.scale.setScalar(g.s);
    if (view === "fp") this.fpGripS = g.s;
    if (view === "tp") { this.gripTpTurn.copy(o.quaternion); this.gripTpPos.set(...g.p); }
  }

  /** What a take brings besides its keys: which hand holds the item, the ring, the construct, the 3rd-person camera. */
  setTake(take: Take) {
    this.itemHand = take.itemHand ?? "R";
    /* Item in the left hand: 1st person it hangs from the left fist (placed each frame), 3rd person it rides the left hand. */
    if (this.itemHand === "L") { this.gripFpL.add(this.gripFp); this.handL.add(this.gripTp); }
    else { this.armR.add(this.gripFp); this.handR.add(this.gripTp); }
    this.ringFp.visible = this.ringTp.visible = !!take.ring;
    /* Ring takes use the game's arm: 4 px = 0.25 m wide (the player model's arm at 1/16), the lab's own is 0.1 m. */
    const w = take.ring ? GAME_ARM : 1;
    for (const arm of [this.armR, this.armL]) for (const m of arm.children) if ((m as THREE.Mesh).isMesh) m.scale.set(w, w, 1);
    this.ringFp.scale.setScalar(w);
    this.ringFp.position.set(0, -0.018 * w, -0.012);
    this.fpHangS = take.itemHand === "L" ? GAME_LANTERN_S : null;
    this.lightColor.setHex(take.ring && !take.itemHand ? HARD_LIGHT.getHex() : 0xffb060);
    this.light.color.copy(this.lightColor);
    if (this.constructSpec !== (take.construct ?? null)) {
      for (const c of this.constructs) { c.group.removeFromParent(); c.dispose(); }
      this.constructs = [];
      this.constructSpec = take.construct ?? null;
      const spec = this.constructSpec;
      if (spec) {
        const parents = spec.anchor === "world" ? [this.constructWorld] : [this.constructFp, this.constructTp];
        for (const parent of parents) {
          const m = new ConstructMesh(spec);
          m.group.position.set(...spec.at);
          if (parent === this.constructTp) {
            /* The 3rd-person hand: the arm runs +y and the back of the hand faces -z, about the 1st-person (game) arm's width. */
            m.group.rotation.x = -Math.PI / 2;
            m.group.scale.setScalar(TP_ARM_SCALE);
            m.group.position.set(spec.at[0] * TP_ARM_SCALE, spec.at[2] * TP_ARM_SCALE, -spec.at[1] * TP_ARM_SCALE);
          }
          parent.add(m.group);
          this.constructs.push(m);
        }
      }
    }
    this.takeCam = take.tpCam ?? null;
    this.placeTpCam();
  }

  private placeTpCam() {
    if (!this.takeCam) return;
    const toWorld = (v: V3) => new THREE.Vector3(...v).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw).add(this.pos);
    this.tpCam.position.copy(toWorld(this.takeCam[0]));
    this.controls.target.copy(toWorld(this.takeCam[1]));
  }

  /** The construct at `t` seconds with its opacity (from `sampleConstruct`). */
  setConstruct(t: number, alpha: number, formed: number) { this.constructNow = { t, alpha, formed }; }

  /** The construct as the test reads it: formed part, opacity, and its centre on screen (0..1) in the view in use. */
  constructState() {
    const m = this.constructs.find((c) => (this.view === "fp" ? c.group.parent !== this.constructTp : c.group.parent !== this.constructFp));
    if (!m) return { has: false, formed: 0, alpha: 0, x: 0, y: 0 };
    this.scene.updateMatrixWorld(true);
    const w = m.group.localToWorld(m.centre.clone());
    const v = w.project(this.view === "fp" ? this.fpCam : this.tpCam);
    return { has: true, visible: m.group.visible, formed: this.constructNow.formed, alpha: this.constructNow.alpha, x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
  }

  pose(p: Pose) {
    this.armR.position.set(...p.fp.p);
    this.armR.rotation.set(D(p.fp.r[0]), D(p.fp.r[1]), D(p.fp.r[2]));
    this.armL.visible = !!p.fpL;
    if (p.fpL) { this.armL.position.set(...p.fpL.p); this.armL.rotation.set(D(p.fpL.r[0]), D(p.fpL.r[1]), D(p.fpL.r[2])); }
    /* Keys are in the game's ModelPart convention; the model's space is ours turned half round z (x and y flip). */
    this.shR.rotation.set(-D(p.tpR.r[0]), -D(p.tpR.r[1]), D(p.tpR.r[2]));
    this.shL.rotation.set(-D(p.tpL.r[0]), -D(p.tpL.r[1]), D(p.tpL.r[2]));
    this.tpKeys = [p.tpR.r[0], p.tpR.r[1], p.tpR.r[2]];
    this.glowNow = p.glow;
  }
  private tpKeys: V3 = [0, 0, 0];
  private camPlaced = false;
  private fpHangS: number | null = null;

  /** The light's strength now (what the test reads). */
  lightIntensity() { return this.light.intensity; }

  /** The held item's centre on screen in 0..1 (x right, y down), for the view in use. */
  itemOnScreen() {
    const grip = this.view === "fp" ? this.gripFp : this.gripTp;
    const w = grip.localToWorld(new THREE.Vector3(0, ITEM_HEIGHT / 2, 0));
    const v = w.project(this.view === "fp" ? this.fpCam : this.tpCam);
    let shown = grip.children.length > 0;
    for (let o: THREE.Object3D | null = grip; o; o = o.parent) shown &&= o.visible;
    const box = new THREE.Box3().setFromObject(grip);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, has: grip.children.length > 0, shown, tall: Math.round((box.max.y - box.min.y) * 100) / 100 };
  }

  /** `sh`: the right shoulder in the keys' (game) convention, radians; x < 0 is raised forward. */
  armTransform() { return { p: this.armR.position.toArray(), r: [this.armR.rotation.x, this.armR.rotation.y, this.armR.rotation.z], sh: this.tpKeys.map(D) }; }

  frame(dt: number) {
    if (this.view === "fp") {
      const sp = 3 * dt, f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), r = new THREE.Vector3(-f.z, 0, f.x);
      if (this.keys.has("w")) this.pos.addScaledVector(f, sp);
      if (this.keys.has("s")) this.pos.addScaledVector(f, -sp);
      if (this.keys.has("d")) this.pos.addScaledVector(r, sp);
      if (this.keys.has("a")) this.pos.addScaledVector(r, -sp);
    }
    this.fpCam.position.set(this.pos.x, this.pos.y + 1.62, this.pos.z);
    this.fpCam.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    this.player.position.copy(this.pos);
    this.player.rotation.y = this.yaw;
    if (this.hang && this.gripTp.parent) {
      this.player.updateMatrixWorld(true);
      const parentQ = this.gripTp.parent.getWorldQuaternion(new THREE.Quaternion());
      const want = this.player.getWorldQuaternion(new THREE.Quaternion()).multiply(this.gripTpTurn);
      const parent = this.gripTp.parent;
      const at = parent.localToWorld(new THREE.Vector3()).add(this.gripTpPos.clone().applyQuaternion(this.player.quaternion));
      this.gripTp.quaternion.copy(parentQ.invert().multiply(want));
      this.gripTp.position.copy(parent.worldToLocal(at));
    }
    if (this.itemHand === "L") {
      /* Hangs from the left fist: handle top at the fist, keeps camera-up, port turned RAISED_YAW toward the ring hand. */
      const hs = this.fpHangS ?? this.fpGripS;
      this.gripFp.scale.setScalar(hs);
      /* hangSide (LanternFirstPerson.java:79): it hangs 0.1 toward the middle of the screen from the fist; its top tips
       * toward you by ChargeMotion.TILT = 10 deg when raised (ChargeMotion.java:104, LanternFirstPerson.java:239). */
      this.gripFpL.position.set(this.armL.position.x + 0.1, this.armL.position.y - ITEM_HEIGHT * hs * 0.92, this.armL.position.z);
      this.gripFpL.rotation.set(D(10), D(RAISED_YAW), 0);
      this.gripFp.position.set(0, 0, 0);
      this.gripFp.rotation.set(0, 0, 0);
      this.gripFpL.visible = this.armL.visible && this.view === "fp";
    }
    if (this.takeCam && this.view === "tp" && !this.camPlaced) { this.placeTpCam(); this.camPlaced = true; }
    if (this.view !== "tp") this.camPlaced = false;
    const cs = this.constructSpec;
    if (cs) {
      this.constructWorld.position.copy(this.pos);
      this.constructWorld.rotation.set(0, this.yaw, 0);
      this.constructFp.visible = this.view === "fp";
      this.constructTp.visible = this.view === "tp";
      for (const m of this.constructs) m.update(this.constructNow.t, this.constructNow.alpha);
    }
    this.player.visible = this.view === "tp";
    this.armR.visible = this.view === "fp";
    this.armL.visible = this.armL.visible && this.view === "fp";
    if (this.view === "tp") this.controls.update();
    this.scene.updateMatrixWorld(true);

    const g = Math.max(0, this.glowNow * this.glowStrength);
    const grip = this.view === "fp" ? this.gripFp : this.gripTp;
    this.light.position.copy(grip.localToWorld(new THREE.Vector3(0, ITEM_HEIGHT / 2, 0.05)));
    this.light.intensity = 3 * g;
    for (const m of this.itemMats) m.emissiveIntensity = 0.6 * g;
    /* The ring's gem follows the glow; the construct lights the blocks round it while it stands. */
    for (const r of [this.ringFp, this.ringTp]) {
      const gem = r.getObjectByName("gem") as THREE.Mesh | undefined;
      if (gem) (gem.material as THREE.MeshBasicMaterial).color.copy(HARD_LIGHT).multiplyScalar(0.55 + 0.3 * Math.min(3, g));
    }
    const live = this.constructs.find((m) => m.group.parent === this.constructWorld || (this.view === "fp" ? m.group.parent === this.constructFp : m.group.parent === this.constructTp));
    if (live && cs) {
      this.cLight.position.copy(live.group.localToWorld(live.centre.clone()));
      this.cLight.intensity = 6 * this.constructNow.alpha * this.constructNow.formed * (cs.anchor === "world" ? 1.6 : 0.5);
    } else this.cLight.intensity = 0;
    const lit = 0.32 + 0.16 * Math.min(3, g);
    this.fpArmMats.forEach((m, i) => m.color.setHex(i % 2 ? SKIN : SHIRT).multiplyScalar(lit).lerp(GLOW, 0.06 * Math.min(3, g)));
    this.renderer.render(this.scene, this.view === "fp" ? this.fpCam : this.tpCam);
  }

  dispose() {
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
