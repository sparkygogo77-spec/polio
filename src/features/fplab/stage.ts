/**
 * 🔦 FPLAB: the lab's scene. A small block world at dusk, one point light that rides on the held item (so a lantern
 * really lights the blocks), a 1st-person camera with the right (and left) arm in the lower corner the way a block game
 * draws it, and a blocky player for 3rd person with an orbit camera. The page (`FpLab.tsx`) feeds it a pose each frame.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { V3 } from "./clip";

export type View = "fp" | "tp";
export interface Grip { p: V3; r: V3; s: number }
export interface Pose { fp: { p: V3; r: V3 }; fpL: { p: V3; r: V3 } | null; tpR: { p: V3; r: V3 }; tpL: { p: V3; r: V3 }; glow: number }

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
    s.add(moon, this.light);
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
    const hand = new THREE.Group();
    hand.position.set(0, -0.66, 0);
    hand.add(this.gripTp);
    this.shR.add(hand);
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
  async setItem(url: string) {
    const token = ++this.loadToken;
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
    if (view === "tp") { this.gripTpTurn.copy(o.quaternion); this.gripTpPos.set(...g.p); }
  }

  pose(p: Pose) {
    this.armR.position.set(...p.fp.p);
    this.armR.rotation.set(D(p.fp.r[0]), D(p.fp.r[1]), D(p.fp.r[2]));
    this.armL.visible = !!p.fpL;
    if (p.fpL) { this.armL.position.set(...p.fpL.p); this.armL.rotation.set(D(p.fpL.r[0]), D(p.fpL.r[1]), D(p.fpL.r[2])); }
    this.shR.rotation.set(D(p.tpR.r[0]), D(p.tpR.r[1]), D(p.tpR.r[2]));
    this.shL.rotation.set(D(p.tpL.r[0]), D(p.tpL.r[1]), D(p.tpL.r[2]));
    this.glowNow = p.glow;
  }

  /** The light's strength now (what the test reads). */
  lightIntensity() { return this.light.intensity; }

  /** The held item's centre on screen in 0..1 (x right, y down), for the view in use. */
  itemOnScreen() {
    const grip = this.view === "fp" ? this.gripFp : this.gripTp;
    const w = grip.localToWorld(new THREE.Vector3(0, ITEM_HEIGHT / 2, 0));
    const v = w.project(this.view === "fp" ? this.fpCam : this.tpCam);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, has: grip.children.length > 0 };
  }

  armTransform() { return { p: this.armR.position.toArray(), r: [this.armR.rotation.x, this.armR.rotation.y, this.armR.rotation.z], sh: [this.shR.rotation.x, this.shR.rotation.y, this.shR.rotation.z] }; }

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
    this.player.visible = this.view === "tp";
    this.armR.visible = this.view === "fp";
    if (this.view === "tp") this.controls.update();
    this.scene.updateMatrixWorld(true);

    const g = Math.max(0, this.glowNow * this.glowStrength);
    const grip = this.view === "fp" ? this.gripFp : this.gripTp;
    this.light.position.copy(grip.localToWorld(new THREE.Vector3(0, ITEM_HEIGHT / 2, 0.05)));
    this.light.intensity = 3 * g;
    for (const m of this.itemMats) m.emissiveIntensity = 0.6 * g;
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
