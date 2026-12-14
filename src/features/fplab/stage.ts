/**
 * 🔦 FPLAB: the lab's rig. It has no world of its own (FPLAB3): it rides on Play's (`PlayStage`), adding the held item,
 * the arm, the clip's pose, the constructs and a 3rd-person body. The page (`FpLab.tsx`) feeds it a pose each frame.
 */
import * as THREE from "three";
import { handLit, lightHand } from "@/features/models/light/hand";
import { type ConstructSpec, type LanternPose, type Take, type V3, constructTimeline, sampleTake } from "./clip";
import gameNumbers from "./clips/game-numbers.json";
import { faceTurn, portShift } from "../play/ports.ts";
import { SkinArm, doll } from "@/features/skins/body";
import { onWorn } from "@/features/skins/worn";

export type View = "fp" | "tp";
export interface Grip { p: V3; r: V3; s: number }
export interface Pose { fp: { p: V3; r: V3 }; fpL: { p: V3; r: V3 } | null; tpR: { p: V3; r: V3 }; tpL: { p: V3; r: V3 }; glow: number; lantern?: LanternPose | null }

/** 🏊 SAMEFEEL3: the summoned lantern's float, from the mod (LanternFirstPerson.java:184-186, 293-303; game-numbers.json). */
const GN = (gameNumbers as unknown as { numbers: Record<string, { value: number | number[] }> }).numbers;
const SLOT_REST = GN.SLOT_REST!.value as V3;
const SLOT_FROM = GN.SLOT_FROM!.value as V3;
/** LanternCarry.java:32 (3rd person, model px from the body's pivot at the neck): floatX 2, floatY -1, floatZ -10. */
const TP_FLOAT: V3 = [-2 / 16, 1.5 + 1 / 16, -10 / 16];
const smooth01 = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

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

/** What the lab needs from Play (`PlayStage`): its scene, camera and player. Play calls the rider's `view3` once the eye
 * is placed and `overlay` after the world is drawn. */
export interface PlayHost {
  scene3: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  player: { pos: [number, number, number]; line?: unknown };
  input: { pitch: number };
  rider: PlayRider | null;
}
/** What Play calls on the lab each frame. */
export interface PlayRider { view3(cam: THREE.PerspectiveCamera): void; overlay(renderer: THREE.WebGLRenderer): void }

/**
 * 🔦 FPLAB3 (J, 2 Dec 2026: "FIRST PERSON LAB SHOULDNT BE ANY DIFFERENT VIEW FROM THE MODEL SANDBOX VIEW, IN PLAY MODE"):
 * the lab rides on Play. Same world, sky, light, camera and player; the lab adds the held item, the arm, the clip's pose,
 * the constructs and a 3rd-person body.
 *
 * 1st person is drawn the game's way: the hand is its own pass on top of the world (depth cleared), at the game's fixed
 * 70° hand view (GameRenderer.renderItemInHand asks getFov(.., false): 70, not the FOV setting, so Quake Pro's 110° does
 * not stretch the arm). The right arm is the player model's arm (4 x 12 x 4 px, 1/16 block a px), placed exactly as
 * ItemInHandRenderer.renderPlayerArm places the empty hand at rest:
 * translate(0.64, -0.6, -0.72) · rotY(45) · translate(-1, 3.6, 3.5) · rotZ(120) · rotX(200) · rotY(-135) · translate(5.6, 0, 0),
 * then the arm part's pivot (-5, 2, 0) px. A clip moves the hand from there: its keys are read as a move away from the
 * take's first key (scaled from the lab's old arm distance to the game's), so every take still plays.
 */
export class LabRig implements PlayRider {
  view: View = "fp";
  glowStrength = 1;
  readonly handScene = new THREE.Scene();
  readonly handCam = new THREE.PerspectiveCamera(HAND_FOV, 1, 0.02, 50);
  /** The lantern's light in the world (Play's blocks) and its twin in the hand pass. */
  readonly light = new THREE.PointLight(0xffb060, 0, 14, 2);
  readonly handLight = new THREE.PointLight(0xffb060, 0, 3, 2);
  readonly cLight = new THREE.PointLight(HARD_LIGHT.getHex(), 0, 14, 2);
  private armR: THREE.Group;
  private armL: THREE.Group;
  /** The hand: at the fist, turned by the clip, scaled from the lab's old units to the game's distance. */
  private handR = new THREE.Group();
  private handL = new THREE.Group();
  readonly gripFp = new THREE.Group();
  private gripFpL = new THREE.Group();
  private restR = armRest(1);
  private restL = armRest(-1);
  private c0R = new THREE.Matrix4();
  private c0L = new THREE.Matrix4();
  private kR = 1;
  private kL = 1;
  private body = new THREE.Group();
  private shR = new THREE.Group();
  private shL = new THREE.Group();
  private tpHandR = new THREE.Group();
  private tpHandL = new THREE.Group();
  readonly gripTp = new THREE.Group();
  private gripTpTurn = new THREE.Quaternion();
  private gripTpPos = new THREE.Vector3();
  hang = true;
  /** 🏮 CHARGE: the caller's 3rd-person camera (player space) over the take's own, and a move of the item in a left-hand grip. */
  camAt: [V3, V3] | null = null;
  readonly nudge = { p: new THREE.Vector3(), turn: 0 };
  private itemHand: "R" | "L" = "R";
  /** 🏊 SAMEFEEL3: the lantern floats (summoned with Shift + R): drawn by itself in front of you, never in a hand. */
  private floating = false;
  /** 0..1: how far the summoned lantern has formed (LanternSlotFx.appear: 0.6 s in on Shift + R, out on dismiss). */
  summon = 1;
  private lanternNow: LanternPose | null = null;
  private fpGripS = 0.6;
  private fpHangS: number | null = null;
  private ringFp = makeRing(0.034, 0.009);
  private ringTp = makeRing(0.075, 0.018);
  private constructSpec: ConstructSpec | null = null;
  private constructs: ConstructMesh[] = [];
  private constructWorld = new THREE.Group();
  private constructFp = new THREE.Group();
  private constructTp = new THREE.Group();
  private constructNow = { t: 0, alpha: 0, formed: 0 };
  private takeCam: [V3, V3] = DEFAULT_TP_CAM;
  private itemMats: THREE.MeshStandardMaterial[] = [];
  private armMats: THREE.MeshLambertMaterial[] = [];
  /** 🎭 SKINFIT: the skin you wear, on the arms and the body. */
  private skins: SkinArm[] = [];
  private unwear: (() => void) | null = null;
  private glowNow = 0;
  private loadToken = 0;
  /** 🧺 BUILDERBITS: this lantern's port less the Dark Lantern's (the charge path's), item space, metres. */
  private portMove = new THREE.Vector3();
  private pose0: Pose | null = null;
  private tpKeys: V3 = [0, 0, 0];
  private yaw = 0;
  private m = new THREE.Matrix4();
  private v = new THREE.Vector3();

  constructor(readonly play: PlayHost) {
    const hs = this.handScene;
    hs.add(new THREE.HemisphereLight(0xffffff, 0x606070, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.1);
    sun.position.set(-0.4, 1, 0.6);
    hs.add(sun, this.handLight, this.handCam);
    this.armR = this.buildArm(1);
    this.armL = this.buildArm(-1);
    this.armL.visible = false;
    hs.add(this.armR, this.armL, this.handR, this.handL, this.gripFpL);
    this.handR.add(this.gripFp);
    this.ringFp.position.set(0, -0.018, -0.012);
    this.handR.add(this.ringFp, this.constructFp);
    this.buildBody();
    play.scene3.add(this.body, this.light, this.cLight, this.constructWorld);
    play.rider = this;
    /* The look starts level (J: the camera looked down from high): the held item is in front, the world behind it. */
    play.input.pitch = 0;
  }

  /** The player model's arm, 4 x 12 x 4 px, skin with the shirt's sleeve at the shoulder, pixel-sharp. */
  private buildArm(f: 1 | -1) {
    const arm = new THREE.Group();
    arm.matrixAutoUpdate = false;
    const side = armTexture("side"), end = armTexture("hand"), top = armTexture("sleeve");
    const mats = [side, side, end, top, side, side].map((t) => new THREE.MeshLambertMaterial({ map: t }));
    this.armMats.push(...mats);
    const cube = new THREE.Mesh(new THREE.BoxGeometry(4 / 16, 12 / 16, 4 / 16), mats);
    /* The cube runs -2..10 px down the arm from its pivot, -3..1 px across (the right arm; the left mirrors). */
    cube.position.set((-1 * f) / 16, 4 / 16, 0);
    cube.visible = false;
    const skin = new SkinArm(f > 0 ? -1 : 1, false, -f / 16);
    skin.group.rotation.x = Math.PI; skin.tint(this.armMats); this.skins.push(skin);
    arm.add(cube, skin.group);
    arm.name = f > 0 ? "fplab right arm" : "fplab left arm";
    return arm;
  }

  /** 3rd person: a blocky player standing where Play's player stands. */
  private buildBody() {
    const p = this.body;
    const legL = box(0.24, 0.75, 0.25, PANTS); legL.position.set(-0.125, 0.375, 0);
    const legR = box(0.24, 0.75, 0.25, PANTS); legR.position.set(0.125, 0.375, 0);
    const torso = box(0.5, 0.75, 0.25, SHIRT); torso.position.set(0, 1.125, 0);
    const head = box(0.5, 0.5, 0.5, SKIN); head.position.set(0, 1.75, 0);
    p.add(legL, legR, torso, head);
    const plain: THREE.Object3D[] = [legL, legR, torso, head];
    for (const [sh, x] of [[this.shR, 0.375], [this.shL, -0.375]] as const) {
      sh.position.set(x, 1.4, 0);
      const arm = box(0.24, 0.75, 0.24, SKIN); arm.position.set(0, -0.3, 0);
      const sleeve = box(0.25, 0.3, 0.25, SHIRT); sleeve.position.set(0, -0.08, 0);
      sh.add(arm, sleeve);
      plain.push(arm, sleeve);
      p.add(sh);
    }
    /* the plain boxes give their places to the skin's parts (it faces +z, this body -z) */
    for (const o of plain) o.visible = false;
    let on: THREE.Object3D[] = [];
    this.unwear = onWorn((w) => {
      for (const o of on) { o.removeFromParent(); o.traverse((m) => (m as THREE.Mesh).geometry?.dispose()); }
      const d = doll(w), put = (o: THREE.Object3D, to: THREE.Object3D, x: number, y: number) => { o.position.set(x, y, 0); o.rotation.y = Math.PI; to.add(o); on.push(o); };
      on = [];
      put(d.rightLeg, p, 0.125, 0.75); put(d.leftLeg, p, -0.125, 0.75); put(d.body, p, 0, 1.5); put(d.head, p, 0, 1.5); put(d.rightArm, this.shR, 0, -0.025); put(d.leftArm, this.shL, 0, -0.025);
    });
    this.tpHandR.position.set(0, -0.66, 0);
    this.tpHandL.position.set(0, -0.66, 0);
    this.tpHandR.add(this.gripTp);
    this.ringTp.rotation.x = -Math.PI / 2;
    this.ringTp.position.set(0, 0.0, -0.12);
    this.tpHandR.add(this.ringTp, this.constructTp);
    this.shR.add(this.tpHandR);
    this.shL.add(this.tpHandL);
    p.name = "fplab-player";
    p.visible = false;
  }

  setView(v: View) { this.view = v; }
  /** 🎭 SKINFIT: someone else stands there (Play's own body, holding what is no lantern). */
  hideBody() { this.body.visible = false; }

  /** 🏮 CHARGE: the lantern's light colour, on both lamps and the item's own glow. */
  tint(hex: string) { this.light.color.set(hex); this.handLight.color.set(hex); for (const m of this.itemMats) m.emissive.set(hex); }

  /** Puts a model in both hands (one copy each), scaled to ITEM_HEIGHT with its bottom at the grip. */
  async setItem(url: string | null) {
    const token = ++this.loadToken;
    if (!url) { for (const g of [this.gripFp, this.gripTp]) g.clear(); this.itemMats = []; return; }
    const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
    const gltf = await new GLTFLoader().loadAsync(url);
    if (token !== this.loadToken) return;
    for (const g of [this.gripFp, this.gripTp]) g.clear();
    this.itemMats = [];
    const root = gltf.scene;
    const bb = new THREE.Box3().setFromObject(root);
    const size = bb.getSize(new THREE.Vector3());
    const k = ITEM_HEIGHT / Math.max(1e-6, size.y);
    const centre = bb.getCenter(new THREE.Vector3());
    /* 🧺 BUILDERBITS (PORTFIT): the lantern's anchor, its own `port` node if the .glb has one, else its row. */
    root.updateMatrixWorld(true);
    const node = root.getObjectByName("port");
    const own = node ? node.getWorldPosition(new THREE.Vector3()).sub(new THREE.Vector3(centre.x, bb.min.y, centre.z)).multiplyScalar(k).toArray() as V3 : null;
    /* 🔨 ANVILFORGE: every lantern stands with its port to you (+z), as in the game; the rows are written front = -z */
    const turn = faceTurn(url, own?.[2]);
    const move = portShift(url, ITEM_HEIGHT, own ? (turn ? own : [-own[0], own[1], -own[2]]) : null);
    this.portMove.set(-move[0], move[1], -move[2]);
    const make = () => {
      const inner = root.clone(true);
      inner.position.set(-centre.x * k, -bb.min.y * k, -centre.z * k);
      inner.scale.setScalar(k);
      inner.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const list = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => {
          const c = (m as THREE.Material).clone() as THREE.MeshStandardMaterial;
          /* 🔨 ANVIL (J, 11 Dec, on the floating Dark Lantern: "it doesnt look like it does in game yet"): its body stayed
             black and brass in the game while here the whole of it shone green. Only the parts that glow do; the body
             takes a trace of the light. */
          if ("emissive" in c) { c.userData.shine = /glow|swirl|flame|core|lens/i.test(`${mesh.name} ${c.name}`) ? 1 : 0.03; c.userData.shell = /^(glow|swirl)/i.test(mesh.name); c.emissive = GLOW.clone(); c.emissiveIntensity = 0; this.itemMats.push(c); }
          return c;
        });
        mesh.material = Array.isArray(mesh.material) ? list : list[0]!;
      });
      const wrap = new THREE.Group();
      wrap.rotation.y = turn;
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
    this.floating = take.lantern?.at === "float";
    if (this.floating) { this.gripFpL.add(this.gripFp); this.body.add(this.gripTp); }
    else if (this.itemHand === "L") { this.gripFpL.add(this.gripFp); this.tpHandL.add(this.gripTp); }
    else { this.handR.add(this.gripFp); this.tpHandR.add(this.gripTp); }
    this.ringFp.visible = this.ringTp.visible = !!take.ring;
    this.fpHangS = take.itemHand === "L" || this.floating ? GAME_LANTERN_S : null;
    const lc = take.ring && !take.itemHand && !this.floating ? HARD_LIGHT.getHex() : 0xffb060;
    this.light.color.setHex(lc); this.handLight.color.setHex(lc);
    /* The take's first key is the arm's rest: the game's rest pose stands there, and the keys move it from there. */
    const at = sampleTake(take, 0);
    this.pose0 = at;
    this.c0R.copy(keyMatrix(at.fp));
    this.kR = Math.min(2, handAt(this.restR).length() / Math.max(0.05, new THREE.Vector3(...at.fp.p).length()));
    const l0 = at.fpL ?? firstLeft(take) ?? { p: [-at.fp.p[0], at.fp.p[1], at.fp.p[2]] as V3, r: [at.fp.r[0], -at.fp.r[1], -at.fp.r[2]] as V3 };
    this.c0L.copy(keyMatrix(l0));
    this.kL = Math.min(2, handAt(this.restL).length() / Math.max(0.05, new THREE.Vector3(...l0.p).length()));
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
            m.group.rotation.x = -Math.PI / 2;
            m.group.scale.setScalar(TP_ARM_SCALE);
            m.group.position.set(spec.at[0] * TP_ARM_SCALE, spec.at[2] * TP_ARM_SCALE, -spec.at[1] * TP_ARM_SCALE);
          }
          parent.add(m.group);
          this.constructs.push(m);
        }
      }
    }
    this.takeCam = take.tpCam ?? DEFAULT_TP_CAM;
  }

  setConstruct(t: number, alpha: number, formed: number) { this.constructNow = { t, alpha, formed }; }

  /** 🧺 BUILDERBITS: where the ring fist moves to meet this lantern's port (the hand pass's space), as it charges. */
  private toPort = new THREE.Vector3();
  private ringToPort(glow: number) {
    this.toPort.set(0, 0, 0);
    const held = this.floating || this.itemHand === "L";
    if (!held || !this.ringFp.visible || this.portMove.lengthSq() < 1e-10 || !this.gripFp.parent) return;
    const a = this.gripFp.localToWorld(new THREE.Vector3()), b = this.gripFp.localToWorld(this.portMove.clone());
    this.toPort.copy(b.sub(a)).multiplyScalar(Math.min(1, Math.max(0, glow)));
  }

  /** 🏃 ONESTEP: how far the right arm is raised to a web line now, radians (Play's 0.75 while a line is out). */
  private reach = 0;
  private reachAt = 0;

  pose(p: Pose) {
    this.ringToPort(p.glow);
    this.place(this.armR, this.handR, this.restR, this.c0R, this.kR, p.fp, 1);
    /* 🏃 ONESTEP (J, 6 Dec: "physics here are messed up its missing"): the arm reaches up to the line as in Play, whose
       own arm is hidden while the lab rides on it. Eased a quarter of the way each 60th of a second, at any frame rate. */
    const now = performance.now(), dt = this.reachAt ? Math.min(0.25, (now - this.reachAt) / 1000) : 0;
    this.reachAt = now;
    this.reach += ((this.play.player.line ? 0.75 : 0) - this.reach) * (1 - Math.exp(-17.3 * dt));
    if (this.reach > 1e-3) {
      const root = rootAt(this.restR), up = new THREE.Matrix4().makeRotationX(this.reach);
      const about = new THREE.Matrix4().makeTranslation(root.x, root.y, root.z).multiply(up).multiply(new THREE.Matrix4().makeTranslation(-root.x, -root.y, -root.z));
      this.armR.matrix.premultiply(about);
      this.armR.matrixWorldNeedsUpdate = true;
      this.handR.position.applyMatrix4(about);
      this.handR.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.reach));
    }
    this.armL.visible = !!p.fpL;
    if (p.fpL) this.place(this.armL, this.handL, this.restL, this.c0L, this.kL, p.fpL, -1);
    /* Keys are in the game's ModelPart convention; the model's space is ours turned half round z (x and y flip). */
    this.shR.rotation.set(-D(p.tpR.r[0]), -D(p.tpR.r[1]), D(p.tpR.r[2]));
    this.shL.rotation.set(-D(p.tpL.r[0]), -D(p.tpL.r[1]), D(p.tpL.r[2]));
    this.tpKeys = [p.tpR.r[0], p.tpR.r[1], p.tpR.r[2]];
    this.glowNow = p.glow;
    this.lanternNow = p.lantern ?? null;
  }

  /**
   * 🔦 FPLAB4 (J, 2 Dec 2026: "the charging is off": the arm floated mid-screen, the lantern out of sight): the shoulder
   * stays where the game puts it (off the bottom right, or bottom left for the left arm) and the arm reaches from there to
   * the fist. The fist is the game's rest fist moved by the key's change from the take's first key (scaled to the
   * game's distance), then kept inside the view (higher for a hand a lantern hangs from, so the lantern shows too).
   */
  private place(arm: THREE.Group, hand: THREE.Group, rest: THREE.Matrix4, c0: THREE.Matrix4, k: number, key: { p: V3; r: V3 }, f: 1 | -1) {
    const c = keyMatrix(key);
    const fist0 = handAt(rest), root = rootAt(rest);
    const fist = new THREE.Vector3().setFromMatrixPosition(c).sub(new THREE.Vector3().setFromMatrixPosition(c0)).multiplyScalar(k).add(fist0);
    if (f > 0) fist.add(this.toPort);
    const hangs = this.itemHand === (f > 0 ? "R" : "L") && (f < 0 || this.fpHangS != null);
    /* A lantern standing on the fist needs room above it; one hanging from it needs room below. */
    const holds = this.itemHand === (f > 0 ? "R" : "L") && !this.ringFp.visible;
    keepInView(fist, this.handCam, f, hangs ? -0.1 : -0.75, holds && !hangs ? 0.15 : 0.55);
    const d0 = fist0.clone().sub(root), d = fist.clone().sub(root);
    const len0 = d0.length(), reach = Math.min(1.8, Math.max(0.25, d.length() / len0));
    const swing = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(d0.normalize(), d.clone().normalize()));
    /* Turn about the shoulder, and the arm made as long as the reach (along its own length, from the shoulder end). */
    arm.matrix.makeTranslation(root.x, root.y, root.z).multiply(swing).multiply(new THREE.Matrix4().makeTranslation(-root.x, -root.y, -root.z)).multiply(rest)
      .multiply(new THREE.Matrix4().makeTranslation(0, -2 / 16, 0)).multiply(new THREE.Matrix4().makeScale(1, reach, 1)).multiply(new THREE.Matrix4().makeTranslation(0, 2 / 16, 0));
    arm.matrixWorldNeedsUpdate = true;
    hand.position.copy(root).addScaledVector(d.normalize(), len0 * reach);
    hand.quaternion.setFromRotationMatrix(c);
    hand.scale.setScalar(k);
  }

  lightIntensity() { return this.light.intensity; }

  /** The held item's centre on screen in 0..1 (x right, y down), for the view in use. */
  itemOnScreen() {
    const fp = this.view === "fp";
    const grip = fp ? this.gripFp : this.gripTp;
    (fp ? this.handScene : this.play.scene3).updateMatrixWorld(true);
    const w = grip.localToWorld(new THREE.Vector3(0, ITEM_HEIGHT / 2, 0));
    const v = w.project(fp ? this.handCam : this.play.camera);
    let shown = grip.children.length > 0;
    for (let o: THREE.Object3D | null = grip; o; o = o.parent) shown &&= o.visible;
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, has: grip.children.length > 0, shown };
  }

  /** Which arms show, and where each hand is on screen (0..1), in 1st person. */
  arms() {
    this.handScene.updateMatrixWorld(true);
    const at = (h: THREE.Group) => { const v = h.getWorldPosition(new THREE.Vector3()).project(this.handCam); return [(v.x + 1) / 2, (1 - v.y) / 2]; };
    const root = (arm: THREE.Group) => { const v = new THREE.Vector3(-1 / 16, -2 / 16, 0).applyMatrix4(arm.matrix).project(this.handCam); return [(v.x + 1) / 2, (1 - v.y) / 2]; };
    return { right: this.armR.visible && this.view === "fp", left: this.armL.visible && this.view === "fp", rightHand: at(this.handR), leftHand: at(this.handL), rightRoot: root(this.armR), leftRoot: root(this.armL) };
  }

  /** `sh`: the right shoulder in the keys' (game) convention, radians; x < 0 is raised forward. */
  armTransform() { return { p: this.handR.position.toArray(), r: [this.handR.rotation.x, this.handR.rotation.y, this.handR.rotation.z], sh: this.tpKeys.map(D) }; }

  constructState() {
    const m = this.constructs.find((c) => (this.view === "fp" ? c.group.parent !== this.constructTp : c.group.parent !== this.constructFp));
    if (!m) return { has: false, formed: 0, alpha: 0, x: 0, y: 0 };
    const inHand = m.group.parent === this.constructFp;
    (inHand ? this.handScene : this.play.scene3).updateMatrixWorld(true);
    const w = m.group.localToWorld(m.centre.clone());
    const v = w.project(inHand ? this.handCam : this.play.camera);
    return { has: true, visible: m.group.visible, formed: this.constructNow.formed, alpha: this.constructNow.alpha, x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
  }

  /** Play has placed its eye: stand the body there and, in 3rd person, move the eye behind it. */
  view3(cam: THREE.PerspectiveCamera) {
    const p = this.play.player.pos;
    cam.getWorldDirection(this.v);
    if (Math.hypot(this.v.x, this.v.z) > 1e-4) this.yaw = Math.atan2(-this.v.x, -this.v.z);
    this.body.position.set(p[0], p[1], p[2]);
    this.body.rotation.set(0, this.yaw, 0);
    this.body.visible = this.view === "tp";
    if (this.view === "tp") {
      const toWorld = (v: V3) => new THREE.Vector3(...v).applyAxisAngle(Y, this.yaw).add(this.body.position);
      const at = this.camAt ?? this.takeCam;
      cam.position.copy(toWorld(at[0]));
      cam.up.set(0, 1, 0);
      cam.lookAt(toWorld(at[1]));
      cam.updateMatrixWorld();
    }
    this.handCam.aspect = cam.aspect;
    this.handCam.updateProjectionMatrix();
    this.update(cam);
  }

  private update(cam: THREE.PerspectiveCamera) {
    this.body.updateMatrixWorld(true);
    if (this.hang && this.gripTp.parent && !this.floating) {
      const parentQ = this.gripTp.parent.getWorldQuaternion(new THREE.Quaternion());
      const want = this.body.getWorldQuaternion(new THREE.Quaternion()).multiply(this.gripTpTurn);
      const parent = this.gripTp.parent;
      const at = parent.localToWorld(new THREE.Vector3()).add(this.gripTpPos.clone().applyQuaternion(this.body.quaternion));
      this.gripTp.quaternion.copy(parentQ.invert().multiply(want));
      this.gripTp.position.copy(parent.worldToLocal(at));
    }
    if (this.floating) this.placeFloat();
    else if (this.itemHand === "L") {
      /* Hangs from the left fist: handle top at the fist, keeps the view's up, port turned RAISED_YAW to the ring hand.
         🏊 SAMEFEEL3: with a lantern track it moves as the game's does after contact (LanternFirstPerson.java:253-263):
         drawn to the ring hand, toward you, tipped back by the knock and propped, leaned onto the ring; pivot at the
         handle top as in the game. */
      const hs = (this.fpHangS ?? this.fpGripS) * this.kL;
      const L = this.lanternNow;
      this.gripFp.scale.setScalar(hs);
      this.gripFpL.position.copy(this.handL.position).add(this.v.set(0.1 * this.kL, 0, 0));
      this.gripFpL.position.add(this.nudge.p);
      if (L) {
        this.gripFpL.position.add(this.v.set(L.p[0], L.p[1], L.p[2]));
        this.gripFpL.rotation.set(D(L.r[0]), D(L.r[1] + this.nudge.turn), D(L.r[2]), "XZY");
      } else this.gripFpL.rotation.set(D(10), D(RAISED_YAW + this.nudge.turn), 0);
      this.gripFpL.scale.setScalar(1);
      this.gripFp.position.set(0, -ITEM_HEIGHT * hs * 0.92, 0);
      this.gripFp.rotation.set(0, 0, 0);
      this.gripFpL.visible = this.armL.visible;
    }
    const fp = this.view === "fp";
    const cs = this.constructSpec;
    if (cs) {
      this.constructWorld.position.copy(this.body.position);
      this.constructWorld.rotation.set(0, this.yaw, 0);
      this.constructFp.visible = fp;
      this.constructTp.visible = !fp;
      for (const m of this.constructs) m.update(this.constructNow.t, this.constructNow.alpha);
    }
    this.handScene.updateMatrixWorld(true);
    this.play.scene3.updateMatrixWorld(true);
    const g = Math.max(0, this.glowNow * this.glowStrength);
    const grip = fp ? this.gripFp : this.gripTp;
    const lamp = grip.localToWorld(new THREE.Vector3(0, ITEM_HEIGHT / 2, 0.05));
    this.handLight.position.copy(lamp);
    /* The hand pass is the eye's own space: the same point in the world is the eye's matrix times it. */
    if (fp) lamp.applyMatrix4(cam.matrixWorld);
    this.light.position.copy(lamp);
    this.light.intensity = 3 * g;
    this.handLight.intensity = 0.6 * g;
    for (const m of this.itemMats) { const shine = (m.userData.shine as number | undefined) ?? 1; m.emissiveIntensity = 0.6 * g * shine; if (m.userData.shell) m.visible = g > 0.85; }
    for (const r of [this.ringFp, this.ringTp]) {
      const gem = r.getObjectByName("gem") as THREE.Mesh | undefined;
      if (gem) (gem.material as THREE.MeshBasicMaterial).color.copy(HARD_LIGHT).multiplyScalar(0.55 + 0.3 * Math.min(3, g));
    }
    const live = this.constructs.find((m) => m.group.parent === this.constructWorld || (fp ? m.group.parent === this.constructFp : m.group.parent === this.constructTp));
    if (live && cs) {
      const c = live.group.localToWorld(live.centre.clone());
      if (live.group.parent === this.constructFp) c.applyMatrix4(cam.matrixWorld);
      this.cLight.position.copy(c);
      this.cLight.intensity = 6 * this.constructNow.alpha * this.constructNow.formed * (cs.anchor === "world" ? 1.6 : 0.5);
    } else this.cLight.intensity = 0;
    for (const m of this.armMats) m.emissive.copy(GLOW).multiplyScalar(0.05 * Math.min(3, g));
  }

  /**
   * 🏊 SAMEFEEL3 (J, 6 Dec 2026: "pressing right click is … changing it from the floating to the one in the hand? the
   * floating one"): the summoned lantern as LanternFirstPerson draws it (java:283-307). Handle top at SLOT_REST, gliding
   * to GRIP_RAISED by the raise (the take's track), bobbing 0.025 and rolling 3 deg on the world's clock while low,
   * swung back on its handle when the ring hits; Shift + R floats it in from SLOT_FROM growing from 35% and unspinning
   * 90 deg. No arm holds it. In 3rd person it floats before the chest (LanternCarry.java:32, 106, 123).
   */
  private placeFloat() {
    const L = this.lanternNow, raise = L?.raise ?? 0, low = 1 - raise;
    const time = performance.now() / 50;
    const a = smooth01(this.summon);
    const p = L ? L.p : SLOT_REST;
    const at = new THREE.Vector3(...p).add(this.v.set(SLOT_FROM[0] - SLOT_REST[0], SLOT_FROM[1] - SLOT_REST[1], SLOT_FROM[2] - SLOT_REST[2]).multiplyScalar((1 - a) * low));
    at.y += 0.025 * Math.sin(time * 0.08) * low;
    at.add(this.nudge.p);
    const q = new THREE.Quaternion();
    const turn = (axis: THREE.Vector3, deg: number) => q.multiply(new THREE.Quaternion().setFromAxisAngle(axis, D(deg)));
    turn(Z, 3 * Math.sin(time * 0.05) * low);
    turn(Y, 90 * (1 - a));
    turn(X, L ? L.r[0] : 0);
    turn(Y, (L ? L.r[1] : 0) + this.nudge.turn);
    this.gripFpL.position.copy(at);
    this.gripFpL.quaternion.copy(q);
    this.gripFpL.scale.setScalar(0.35 + 0.65 * a);
    const hs = GAME_LANTERN_S;
    this.gripFp.scale.setScalar(hs);
    this.gripFp.position.set(0, -ITEM_HEIGHT * hs * 0.92, 0);
    this.gripFp.rotation.set(0, 0, 0);
    this.gripFpL.visible = a > 0.01;
    /* 3rd person: before the chest, bobbing 0.6 px, turned to the ring as it rises (lens toward you at the top). */
    this.gripTp.position.set(TP_FLOAT[0], TP_FLOAT[1] - ITEM_HEIGHT * this.gripTp.scale.y * 0.92 + (0.6 / 16) * Math.sin(time * 0.08) * low, TP_FLOAT[2]);
    this.gripTp.rotation.set(L ? D(L.r[0]) : 0, Math.PI * low, 0);
    this.gripTp.visible = a > 0.01;
  }

  /** The floating lantern's handle top and size, in 1st-person hand space (tests). */
  floatState() {
    return this.floating ? { p: this.gripFpL.position.toArray().map((x) => Math.round(x * 1000) / 1000), size: Math.round(this.gripFpL.scale.x * 1000) / 1000, visible: this.gripFpL.visible, leftArm: this.armL.visible, swing: Math.round((this.lanternNow?.r[0] ?? 0) * 10) / 10 } : null;
  }

  /** After the world: the hand pass on top (1st person only), depth cleared so the arm never sinks into a block. */
  overlay(renderer: THREE.WebGLRenderer) {
    if (this.view !== "fp") return;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    if (!handLit(renderer)) renderer.setRenderTarget(null);
    renderer.clearDepth();
    lightHand(renderer, this.handScene, () => renderer.render(this.handScene, this.handCam));
    renderer.autoClear = auto;
  }

  dispose() {
    this.unwear?.(); for (const s of this.skins) s.dispose();
    if (this.play.rider === this) this.play.rider = null;
    for (const c of this.constructs) c.dispose();
    for (const o of [this.body, this.light, this.cLight, this.constructWorld]) o.removeFromParent();
    this.handScene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mat = m.material; if (Array.isArray(mat)) mat.forEach((x) => { (x as THREE.MeshLambertMaterial).map?.dispose(); x.dispose(); }); else (mat as THREE.Material | undefined)?.dispose?.(); });
  }
}

const Y = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
/** The game's hand view (GameRenderer.renderItemInHand: getFov(camera, delta, false) = 70). */
export const HAND_FOV = 70;
/** 3rd person when a take names no camera: in front of you and to the right, looking back at the held item. */
const DEFAULT_TP_CAM: [V3, V3] = [[2.4, 2.1, -2.4], [0, 1.1, 0]];

/** ItemInHandRenderer.renderPlayerArm at rest (no swing, equipped), then the arm part's pivot (-5, 2, 0) px. */
export function armRest(f: 1 | -1) {
  const m = new THREE.Matrix4();
  const T = (x: number, y: number, z: number) => m.multiply(new THREE.Matrix4().makeTranslation(x, y, z));
  T(f * 0.64000005, -0.6, -0.71999997);
  m.multiply(new THREE.Matrix4().makeRotationY(D(f * 45)));
  T(f * -1, 3.6, 3.5);
  m.multiply(new THREE.Matrix4().makeRotationZ(D(f * 120)));
  m.multiply(new THREE.Matrix4().makeRotationX(D(200)));
  m.multiply(new THREE.Matrix4().makeRotationY(D(f * -135)));
  T(f * 5.6, 0, 0);
  T((-5 * f) / 16, 2 / 16, 0);
  return m;
}
/** The fist: the arm's far end (9 px down it), in the eye's space. */
function handAt(rest: THREE.Matrix4) { return new THREE.Vector3(-1 / 16, 9 / 16, 0).applyMatrix4(rest); }
/** The shoulder end of the arm (its top, 2 px above the pivot), in the eye's space: off the bottom of the view. */
function rootAt(rest: THREE.Matrix4) { return new THREE.Vector3(-1 / 16, -2 / 16, 0).applyMatrix4(rest); }
/** Moves a point in the eye's space so it shows: at least 0.45 m out, across within 85% of the view, its height
 * between `low` and `high` (view units, -1 bottom to 1 top); a right hand stays right of the middle, a left hand left. */
function keepInView(p: THREE.Vector3, cam: THREE.PerspectiveCamera, f: 1 | -1, low: number, high: number) {
  if (p.z > -0.45) p.z = -0.45;
  const ty = Math.tan(D(cam.fov / 2)), tx = ty * cam.aspect, z = -p.z;
  const x = Math.max(f > 0 ? 0.05 : -0.85, Math.min(f > 0 ? 0.85 : -0.05, p.x / (z * tx)));
  const y = Math.max(low, Math.min(high, p.y / (z * ty)));
  p.x = x * z * tx; p.y = y * z * ty;
}
function keyMatrix(k: { p: V3; r: V3 }) {
  return new THREE.Matrix4().compose(new THREE.Vector3(...k.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(D(k.r[0]), D(k.r[1]), D(k.r[2]))), new THREE.Vector3(1, 1, 1));
}
function firstLeft(take: Take) {
  for (let t = 0; t <= take.duration; t += take.duration / 40) { const s = sampleTake(take, t); if (s.fpL) return s.fpL; }
  return null;
}

/** The arm's skin, pixel by pixel (16 px a block): skin down to the hand, the shirt's short sleeve at the shoulder. */
function armTexture(kind: "side" | "hand" | "sleeve") {
  const c = document.createElement("canvas");
  c.width = 4; c.height = kind === "side" ? 12 : 4;
  const g = c.getContext("2d")!;
  let seed = kind === "side" ? 11 : kind === "hand" ? 23 : 37;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < 4; x++) {
    /* Canvas top is the hand end (the box's +y); the bottom 4 rows of a side are the sleeve. */
    const sleeve = kind === "sleeve" || (kind === "side" && y >= 8);
    const v = 0.9 + rnd() * 0.14;
    const [r, gg, b] = sleeve ? [0, 168, 168] : [198, 148, 119];
    g.fillStyle = `rgb(${Math.round(r * v)},${Math.round(gg * v)},${Math.round(b * v)})`;
    g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  return t;
}
