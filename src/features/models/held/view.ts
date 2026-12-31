import { prepare, applyAssembly, type Assembly } from "./magnum";
/**
 * 🎭 SKINFIT: the three views of one option, drawn by one renderer: the thing alone, in your hands in first person, and on
 * you in third person, all playing the same move at the same time.
 *
 * 🎛 SANDGUN (J, 15-16 Dec 2026: "I want to be in control of the middle one", "the guns work much better in game than they did
 * in the simulation … it feels like im reviewing them in game", "if its new attachments i shouldnt even have to reload sandbox
 * or swap guns ornothing just swap the attachments off my hand in real time", "I cant see the light so its useless"):
 *   - the big view is yours: the mouse looks (the gun's front leads where you look, the way the game sways it), the right
 *     button aims, the left fires, R reloads, W walks; the corners keep the gun by itself (its left side) and you from outside
 *   - what is on the gun is what the anvil says now (`anvil/tune`): taking a part off or putting it back shows at once
 *   - a laser is one bright dot where you look, a soft glow round it and no lit path, as in the game (🎯 GUNFEEL)
 *   - a rail light lights the world from beside your eye; night comes on by itself for a gun with one, so you see it
 *   - rating its parts, the gun by itself takes the big view and each part is found on the screen for its box
 *
 * A small yard of grass with a straw target ten blocks off stands in for the world; walking, the yard goes by.
 */
import * as THREE from "three";
import { watchContext, type ContextCare } from "@/features/hub/floor/contextCare";
import { ScopeLens, throughScope } from "./scope";
import { posePreviewGun, previewEye, sightFov, sightLine } from "./place";
import { defaultAdsSize, previewAdsPersp, solveAdsPerspective } from "@/features/play/adsViewmodelRules";
import { sniperSight } from "@/features/play/sniperAds";
import { fileOf } from "@/features/creatures/behave";
import { onWorn } from "@/features/skins/worn";
import { HandMotion } from "@/features/play/hand";
import { PracticeBoard } from "./PracticeBoard";
import { shotMotion } from "../../play/shotPattern";
import { bindPartSliders, partRatio } from "./partScale";
import { Recoil } from "@/features/play/gunRules";
import { HandLamp, wearSet, type Worn } from "@/features/play/gunSet";
import { groupOf, slotOf } from "@/features/models/anvil/forgeRules";
import { partOff, partValues, partWords, useTune } from "@/features/models/anvil/tune";
import { partOfMesh } from "@/features/rounds/rateRules";
import { heard, setFor } from "@/features/sandrounds/rules";
import { releaseGunInHand, setGunInHand } from "@/features/play/inHand";
import { playSound } from "@/features/sandrounds/shot";
import type { Feel } from "@/features/sandrounds/rules";
import { noisy, pixelBox } from "@/features/models/anvil/pixels";
import { movesOf, ringLight, secondsOf, tour, type Move, type Pane } from "./fit";
import { FpHands, HandPass, rebakeRoom, room } from "./hands";
import { handPlace } from "./handPlace";
import { lookDir } from "./aimRules";
import { HeldCopy, lightTint, loadHeld, ringLevel, type HeldModel } from "./item";
import { HeldMan } from "./man";
import { GenWorld } from "@/features/models/genWorld";
import { chosenFov } from "@/features/playtest/fov";
import { FIRST_FOV } from "@/features/models/stage/common";
import { sigOf } from "./partRates";

const EYE = 1.62, WALK = 4.3, SKY = 0x9cc7f2, NIGHT = 0x0a1024;
/** Where the camera on you stands: before you to the left, before you to the right, or behind. */
export type Side = "front" | "right" | "behind";
export const SIDES: readonly Side[] = ["front", "right", "behind"];
/** A part of the gun found on the screen, for its rating box. */
export type Tag = { part: string; group: string | null; x: number; y: number; off: boolean; /** what the part is made of (its meshes' points), so the same part in another option is known */ sig: string };
/** Attachment slot labels in the design view. */

const KIND_PART: Record<string, string> = { Magazine: "Magazine", Light: "Light", Laser: "Laser", Silencer: "Silencer", Sight: "Sight", Grip: "Grip" };
/** 💍 RINGTEN2: the ring's light on your own fist is this much of its light on you (the fist is a hand's breadth from it). */
const FIST = 0.03;

/** A soft round glow: white in the middle, nothing at the edge. */
function softDot(): THREE.Texture {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.18, "rgba(255,255,255,.85)"); r.addColorStop(0.45, "rgba(255,255,255,.22)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class HeldStage {
  readonly r: THREE.WebGLRenderer;
  private yard = new THREE.Scene();
  private table = new THREE.Scene();
  private shade = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }",
    uniforms: { studio: { value: 0 } },
    fragmentShader: `
      varying vec2 v;
      uniform float studio;
      void main() {
        vec2 centered = v - vec2(.5, .53);
        float d = length(centered * vec2(1., .78));
        vec3 col = mix(vec3(.24,.32,.39), vec3(.045,.075,.12), smoothstep(.02,.69,d));
        // Keep dark finishes legible through the full horizontal sweep of the barrel.
        float light = 1. - smoothstep(.08, .55, length((centered - vec2(.015,.04))*vec2(.83,1.32)));
        col += studio * light * vec3(.16,.145,.126);
        gl_FragColor = vec4(col, 1.);
      }`,
    transparent:true, depthTest:false, depthWrite:false
  }));
  private hand = new HandPass();
  private hands = new FpHands();
  private man = new HeldMan();
  private eye = new THREE.PerspectiveCamera(70, 1, 0.05, 90);
  private cam = new THREE.PerspectiveCamera(38, 1, 0.05, 90);
  private lens = new THREE.PerspectiveCamera(30, 1, 0.01, 60);
  private backdrop: THREE.Scene;
  private spin = new THREE.Group();
  private alone: HeldCopy | null = null;
  private readonly handOwner = Symbol();
  private named = "";
  private part: THREE.Object3D | null = null;
  /** 🎛 SANDGUN3 (J, 16 Dec, note 168: "cant move in here, it should be a simulation of the builder … want it to look the same"):
   *  the Builder's own generated world (grass, trees, lakes), you walk it with WASD; a target ahead and a lava pool beside you. */
  private gen = new GenWorld("land", undefined, true);
  private world = new THREE.Group();
  private me = { x: 0, z: 0, y: 0 };
  private lavaLight = new THREE.PointLight(0xff6a1c, 0, 9, 1.6);
  private lavaMat: THREE.MeshStandardMaterial | null = null;
  /** 🎛 SANDGUN3 (notes 166, 208: "i need ray tracing on this now … which i should be indicated", "reflective with water or lava
   *  nearby or the sun even"): the light J asked for. On: soft sun shadows over the whole view, mirror-bright water, lava that
   *  lights what is near it, the sun's disc in the sky. A look made with the renderer's lights, not path tracing (said on its chip). */
  rt = false;
  /** `setRt` has run: its "off" look is on too (the lava lit, the trees' shadows out), not only never asked for. */
  private rtSet = false;
  private sunDisc: THREE.Sprite | null = null;
  /** 🎛 SANDGUN3 (note 169: "this is how the selected box is supposed to highlight the part when i click its floating box but in and
   *  out and never any lines except for the one blue one"): the part whose box was pressed glows blue, in and out. */
  lit = "";
  private shells: THREE.Mesh[] = [];
  private shellMat = new THREE.MeshBasicMaterial({ color: 0x3d8bff, transparent: true, opacity: 0.25, side: THREE.BackSide, depthTest: true, depthWrite: false, fog: false, toneMapped: false });
  private fillMat = new THREE.MeshBasicMaterial({ color: 0x4da6ff, transparent: true, opacity: 0.04, side: THREE.FrontSide, depthTest: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: false, toneMapped: false });
  private flash = new THREE.PointLight(0xffc070, 0, 8, 2);
  private glow = new THREE.PointLight(0xffc070, 0, 7, 1.8);
  private sky = new THREE.HemisphereLight(0xdcebff, 0x6d7a52, 1.7);
  private sun = new THREE.DirectionalLight(0xfff2da, 2.1);
  private lamp = new HandLamp();
  private laser = new THREE.Group();
  private hits: THREE.Object3D[] = [];
  private ray = new THREE.Raycaster();
  private fistLight = new THREE.PointLight(0x3cff6e, 0, 0.6, 2);
  private motion = new HandMotion();
  private recoil = new Recoil();
  private sequence = 0;
  readonly board = new PracticeBoard();
  resetBoard() {
    this.take(); this.yaw = this.pitch = 0;
    this.board.reset();
    this.board.root.position.set(this.me.x, this.me.y + EYE, this.me.z + 5);
    this.world.add(this.board.root);
    this.dirty = true; this.onChange?.(); this.wake();
  }
  blastBoard() {
    this.placeEye(this.eye.aspect || 1);
    this.board.strike(this.eye, this.named, this.sequence, this.aim, true);
    this.dirty = true; this.onChange?.(); this.wake();
  }
  clearBoard() {
    this.board.root.removeFromParent(); this.dirty=true; this.onChange?.(); this.wake();
  }
  /** 🎛 SANDGUN2 (J, 15 Dec: "every shot needs to feel heavy"; "give me a better kickbacks physics"): each shot kicks as hard as
   *  the gun's own numbers (its card's degrees up against the plain 1911's 6, times the anvil's Kick), pushes the view out
   *  3.5% and back over half a second, and takes up to 12% x (kick / 4°) off the walk, as 🎯 GUNFEEL does in game. */
  private push = { at: 9, by: 0 };
  private slow = 0;
  /** A silencer is on: its own muffled recording (set S). */
  silenced = false;
  private partCan = false;
  private wordsCan = false;
  /** The option's words: a silencer made into the gun has no part to find. */
  setCanWords(words: string) { this.wordsCan = setFor(words) === "S"; this.silenced = this.partCan || this.wordsCan; this.sound(); }
  private raf = 0;
  private last = 0;
  private clock = 0;
  private gone = 0;
  aim = 0;
  private walk = 0;
  private gate = 0;
  private queue: Move[] = [];
  private at = 0;
  private t = 0;
  private swing = -1;
  private turn = 0;
  private dead = false;
  private dirty = true;
  /** The parts of the gun by itself that get a rating box, found once for each model. */
  private rated: { part: string; group: string | null; meshes: THREE.Mesh[] }[] = [];
  model: HeldModel | null = null;
  moves: Move[] = [];
  now: Move | null = null;
  /** Going through every move by itself. */
  touring = true;
  paused = false;
  side: Side = "front";
  panes: Pane[] = [];
  /** How each view was turned: round him, and the thing alone (its left side to you, as J asked). */
  private orbit = { yaw: 0, tilt: 0, far: 1 };
  private look = { yaw: Math.PI, tilt: 0.12, far: 1, own: false };
  /** 🎛 SANDGUN: you, driving the big view: where you look (radians; + is to your left), the buttons held. */
  yaw = 0;
  pitch = 0;
  previewPose?: import("./place").PoseMode;
  drive = { on: false, aim: false, walk: 0, side: 0 };
  night = false;
  lampOn = true;
  laserOn = true;
  /** What the gun wears now: its light, its laser, its numbers. */
  worn: Worn | null = null;
  hasLaser = false;
  /** Where the laser's dot is (in the world), or null. */
  dotAt: THREE.Vector3 | null = null;
  tags: Tag[] = [];
  feel: Feel | null = null;
  onChange: (() => void) | null = null;
  frames = 0;
  private offTune: () => void = () => {};

  private unbindSliders: () => void;
  private care: ContextCare;
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true });
    /* Paused, it draws only when something changed: a picture the browser took and gave back stayed black until then. */
    this.care = watchContext(canvas, { onRestored: () => { this.relight(); this.dirty = true; this.wake(); } });
    this.r.setScissorTest(true); this.r.autoClear = false; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    const y = this.yard; y.background = new THREE.Color(SKY); y.fog = new THREE.Fog(SKY, 18, 46);
    const sun = this.sun; sun.position.set(-5, 9, -4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 24 }); sun.shadow.bias = -0.001; sun.shadow.normalBias = 0.02;
    y.add(this.sky, sun, this.man.root, this.flash, this.glow, this.laser);
    this.world.add(this.gen.group); y.add(this.world); this.hits.push(this.gen.group);
    this.gen.group.traverse((o) => { o.receiveShadow = true; });
    const [sx, sz] = this.gen.nearestDry(8, 8); this.me = { x: sx + 0.5, z: sz + 0.5, y: this.gen.groundAt(sx + 0.5, sz + 0.5) };
    this.scenery();
    /* the laser: a bright core and a soft glow, drawn over what it lands on, lighting nothing */
    const tex = softDot(), sprite = (size: number, op: number) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xff2a2a, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false })); s.scale.setScalar(size); s.renderOrder = 5; return s; };
    this.laser.add(sprite(0.05, 0.55), sprite(0.016, 1)); this.laser.visible = false; this.laser.name = "laser_dot";
    const t = this.table; t.background = null;
    this.shade.frustumCulled = false; this.shade.renderOrder = -100;
    const backdrop = new THREE.Scene(); backdrop.add(this.shade); this.backdrop = backdrop; t.add(new THREE.HemisphereLight(0xeaf0ff, 0x40405c, 1.15)); const key = new THREE.DirectionalLight(0xffffff, 2); key.position.set(1.2, 2, 2.4); t.add(key, this.spin);
    this.hand.scene.add(this.hands.group, this.fistLight);
    this.glow.shadow.mapSize.set(256, 256); this.glow.shadow.camera.near = 0.02; this.glow.shadow.bias = -0.002;
    void room(this.r).then((e) => { if (this.dead) return; this.table.environment = e; this.table.environmentIntensity = .64; this.yard.environment = e; this.yard.environmentIntensity = this.night ? 0.06 : this.rt ? 0.6 : 0.35; this.dirty = true; });
    /* A skin put on while it is held still is drawn too (it waited for the next move). */
    this.unbindSliders = bindPartSliders(canvas);
    this.offWorn = onWorn(() => { this.dirty = true; this.wake(); });
    /* a part taken off or put back (here or on the anvil) shows on the gun in your hand at once */
    this.offTune = useTune.subscribe((s, was) => {
      if (s.all === was.all) return;
      this.dress();
      // A paused comparison still needs the new proportions at the same clip time.
      if (this.paused && this.model?.kind === "gun") this.step(0);
    });
    this.wake();
  }
  private offWorn: () => void = () => {};
  /** The picture came back: what metal mirrors is made again, as bright as it was. */
  private relight() {
    rebakeRoom(this.r)?.then((e) => { if (this.dead) return; this.table.environment = e; this.yard.environment = e; this.dirty = true; this.wake(); }, () => {});
  }
  /** A target ten blocks ahead and a lava pool two blocks to your right, standing on the world's own ground. */
  private scenery() {
    const on = (o: THREE.Object3D, x: number, z: number, lift = 0) => { o.position.set(x, this.gen.groundAt(x, z) + lift, z); this.world.add(o); this.hits.push(o); };
    const bale = new THREE.Group(); bale.add(pixelBox(2, 12, 2, [0, 0, 0], noisy("#6b5233", 0.1, 82)), pixelBox(16, 16, 4, [0, 12, 0], (c, w, h, f) => { noisy("#d8b45a", 0.12, 81)(c, w, h, f); if (f === "front" || f === "back") for (const [r, col] of [[7, "#f1efe6"], [5, "#c8322c"], [3, "#f1efe6"], [1, "#c8322c"]] as const) { c.fillStyle = col; c.fillRect(8 - r, 8 - r, r * 2, r * 2); } }));
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1, 0.3).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0x7a7a7a, roughness: 0.9 })); post.name = "target_post"; bale.add(post); this.post = post;
    on(bale, this.me.x, this.me.z + 10); this.bale = bale; this.standTarget();
    /* the lava: a 3x2 pool set into the ground, glowing, lighting the grass and the gun near it */
    const lava = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0xff5a14, emissive: 0xff4a00, emissiveIntensity: 1.6, roughness: 0.35 });
    this.lavaMat = mat;
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.12, 1), mat); b.position.set(i, -0.08, k); lava.add(b); }
    on(lava, this.me.x - 3.5, this.me.z + 3);
    this.lavaLight.position.set(this.me.x - 2.5, this.gen.groundAt(this.me.x - 3.5, this.me.z + 3) + 0.8, this.me.z + 3.5); this.world.add(this.lavaLight);
    this.place();
  }
  /** You stand where you walked: the world moves round your feet, the ground's height under you eased. */
  private bale: THREE.Object3D | null = null;
  private post: THREE.Mesh | null = null;
  /** The target at your own height, on a stone post down to its ground (on low ground it would be under your eye line). */
  private standTarget() { const b = this.bale; if (!b) return; const g = this.gen.groundAt(b.position.x, b.position.z), y = Math.max(g, this.me.y); b.position.y = y; if (this.post) { this.post.scale.y = Math.max(0.001, y - g); this.post.visible = y - g > 0.05; } }
  private place(dt = 1) {
    /* the target stays ten blocks ahead of where you walk (you never walk past it into an empty view) */
    const b = this.bale; if (b && (this.me.z > b.position.z - 4 || Math.abs(b.position.x - this.me.x) > 6)) { const z = this.me.z + 10, x = this.me.x; b.position.set(x, this.gen.groundAt(x, z), z); this.standTarget(); }
    const g = this.gen.groundAt(this.me.x, this.me.z);
    this.me.y = Number.isFinite(g) ? this.me.y + (g - this.me.y) * (1 - Math.exp(-dt * 14)) : this.me.y;
    this.world.position.set(-this.me.x, -this.me.y, -this.me.z);
    /* ground built as you walk takes the look that is on */
    if (this.gen.follow(this.me.x, this.me.z, true) && this.rtSet) this.dressGround();
    /* the sun's shadow box follows you (wide while the light is on) */
    const s = this.sun; s.target.position.set(0, 0, 4); s.position.set(-5, 9, 0); if (!s.target.parent) this.yard.add(s.target);
  }
  /** The ground in the look that is on: its shadows, its water (one material for all of it, so changed once). */
  private dressGround() {
    const on = this.rt, rough = on ? 0.04 : 0.3;
    this.gen.group.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      if (!/water/.test(o.name)) { o.castShadow = on; return; }
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (o.name === "gen_water" && m.roughness !== rough) { m.roughness = rough; m.metalness = on ? 0.55 : 0; m.envMapIntensity = on ? 2.4 : 1; m.needsUpdate = true; }
    });
  }
  /** 🎛 SANDGUN3: the light J asked for, on or off. */
  setRt(on: boolean) {
    /* asked again for what is on (every model that opens asks): the sun's big shadow picture stays */
    if (on === this.rt && (on ? this.sunDisc : this.rtSet)) return;
    this.rt = on; this.rtSet = true; const s = this.sun, size = on ? 22 : 4;
    this.r.shadowMap.type = on ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    s.shadow.mapSize.set(on ? 4096 : 1024, on ? 4096 : 1024); Object.assign(s.shadow.camera, { left: -size, right: size, top: size, bottom: -size, far: on ? 60 : 24 }); s.shadow.camera.updateProjectionMatrix();
    s.shadow.radius = on ? 4 : 1; s.shadow.map?.dispose(); s.shadow.map = null as unknown as THREE.WebGLRenderTarget;
    this.dressGround();
    this.lavaLight.castShadow = on; this.lavaLight.intensity = this.night ? 6 : on ? 4 : 1.5;
    if (on && !this.sunDisc) { this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xfff1c8, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); this.sunDisc.scale.setScalar(9); this.yard.add(this.sunDisc); }
    if (this.sunDisc) this.sunDisc.visible = on && !this.night;
    this.r.toneMappingExposure = on ? 1.12 : 1.05; this.yard.environmentIntensity = this.night ? 0.06 : on ? 0.6 : 0.35;
    this.dirty = true; this.onChange?.(); this.wake();
  }
  /** The part with this name glows blue, in and out ("" for none). On the gun by itself, where its box is. */
  setLit(part: string) {
    for (const m of this.shells) { m.removeFromParent(); if (m.material !== this.fillMat) (m.material as THREE.Material).dispose(); }
    this.shells = []; this.lit = "";
    const row = part.trim() ? this.rated.find((x) => x.part === part) : undefined;
    const visible = (mesh: THREE.Mesh) => {
      for (let o: THREE.Object3D | null = mesh; o; o = o.parent) {
        if (!o.visible) return false;
        if (o === this.alone?.root) return true;
      }
      return false;
    };
    // A common parent can give every mesh the same rating label. Never light that as a part.
    if (row && this.alone && this.rated.some(other => other !== row && other.meshes.some(visible))) {
      const len = this.model?.all.getSize(new THREE.Vector3()).length() ?? 1, root = this.alone.root, inv = new THREE.Matrix4();
      root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
      row.meshes.forEach((m) => {
        if (m === root || !m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || !visible(m)) return;
        const rel = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), k = new THREE.Vector3().setFromMatrixScale(rel), push = (0.002 * len) / Math.max(1e-4, Math.max(k.x, k.y, k.z));
        const shell = new THREE.Mesh(m.geometry, this.shellMat.clone()); (shell.material as THREE.MeshBasicMaterial).onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normal * ${push.toFixed(6)};`); };
        const fill = new THREE.Mesh(m.geometry, this.fillMat); fill.renderOrder = 4; shell.renderOrder = 3; shell.raycast = fill.raycast = () => {};
        shell.name = "__held_outline"; fill.name = "__held_fill";
        m.add(shell, fill); this.shells.push(shell, fill);
      });
      if (this.shells.length) { this.lit = part; this.pulsePart(); }
    }
    this.dirty = true; this.onChange?.(); this.wake();
  }

  /** Puts an option in the three views. `part`: a file shown alone in the first view (an attachment, on its gun in the others). */
  async show(url: string, name: string, o: { clip?: string; part?: string } = {}): Promise<string> {
    const me = `${url}|${o.part ?? ""}`; this.asked = me;
    let m: HeldModel, part: HeldModel | null = null;
    try { m = await loadHeld(url, name); if (o.part) part = await loadHeld(o.part, "part").catch(() => null); } catch (e) { return (e as Error).message; }
    if (this.dead || this.asked !== me) return "";
    const same = this.now?.id;
    this.setLit(""); this.borrowed.clear(); this.assemblyId++; this.freeCoatings();
    this.recoil = new Recoil();
    this.model = m; setGunInHand(m.kind === "gun" ? m.url : null, this.handOwner);
    this.hands.hold(new HeldCopy(m)); this.man.hold(new HeldCopy(m));
    this.alone?.dispose(); this.spin.clear(); this.part = null;
    this.alone = new HeldCopy(m); this.named = `${name} ${url}`;
    const fitOf = (o: THREE.Object3D, box: THREE.Box3) => { const mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), inner = new THREE.Group(), fit = new THREE.Group(); inner.add(o); inner.position.copy(mid).negate(); fit.add(inner); fit.scale.setScalar(1 / Math.max(1e-4, size.length())); return fit; };
    /* 🎛 SANDGUN: an attachment's round shows the part by itself in the corner, and the whole gun when you rate its parts; a
       beam (a laser's path, a light's rays) is never drawn by itself either */
    const shown = part ? part.scene.clone(true) : null;
    shown?.traverse((o) => { if (/^a_beam/i.test(o.name)) o.visible = false; });
    this.fits = { gun: fitOf(this.alone.root, m.all), part: shown && part ? fitOf(shown, part.all) : null };
    const size = (part ?? m).all.getSize(new THREE.Vector3());
    this.part = shown; this.turn = size.z > size.x ? Math.PI / 2 : 0;
    if (m.url.includes("astra96_gun_mag96_")) this.turn = Math.PI - .18;
    if (m.kind === "glove") this.turn = Math.PI;
    if (m.kind === "lantern") this.turn = Math.PI;
    this.showFit();
    this.tags = []; this.rated = this.partsOf(this.alone.root); this.shells = []; this.lit = "";
    this.dress();
    this.nightForLight();
    this.moves = movesOf(m.kind, m.clips.map((c) => c.name));
    /* a ring that carries its own light casts your shadow in it (note 56: "light traced shadow") */
    this.glow.castShadow = m.kind === "ring" && ringLevel(m.scene) !== null;
    const clip = o.clip ? this.moves.find((x) => x.clip === o.clip && (x.own || x.id === "use" || x.id === "reload" || x.id === "idle")) : undefined;
    // Start a comparison at rest. On a variant switch replay the chosen move
    // if the new model supports it. Player controls and explicit clips win.
    if (this.drive.on) this.toIdle();
    else if (clip) this.go(clip.id);
    else if (!this.touring && same && this.moves.some((x) => x.id === same)) this.go(same);
    else if (m.kind === "gun") this.toIdle();
    else this.all();
    this.dirty = true; this.onChange?.(); this.wake();
    return "";
  }
  private asked = "";

  private nightSet = false;
  /** A gun with a light is seen at night, or its light is not seen at all (note 57); the next thing without one is seen by day
   *  again. Once J has pressed Night or Day himself it stays as he set it. */
  private nightForLight() { const on = !!this.worn?.light; if (!this.nightSet && this.night !== on) this.setNight(on, false); }
  private fits: { gun: THREE.Group | null; part: THREE.Group | null } = { gun: null, part: null };
  /** Rating its parts: the whole gun by itself, big. */
  rating = false;
  setRating(on: boolean) { this.rating = on; if (!on && this.shells.length) this.setLit(""); this.showFit(); this.dirty = true; this.wake(); }
  private dockSide=0;
  dockPart(side:number) { this.dockSide=side; this.dirty=true; this.wake(); }
  private showFit() { this.spin.clear(); const f = this.rating || !this.fits.part ? this.fits.gun : this.fits.part; if (f) this.spin.add(f); }
  private copies() { return [this.hands.item, this.man.item, this.alone].filter((x): x is HeldCopy => !!x); }
  /** What a gun wears, from the anvil's list, on all three copies; a laser's beam is never drawn (only its dot). */
  private dress() {
    if (!this.model || this.model.kind !== "gun") {
      /* the last gun's torch and silencer do not stay on what is not a gun */
      this.worn = null; this.hasLaser = this.partCan = false; this.silenced = this.wordsCan; this.lamp.set(this.yard, null); this.sound(); return;
    }
    let worn: Worn | null = null, laser = false, colour: THREE.Color | null = null;
    for (const c of this.copies()) {
      const w = wearSet(c.root, this.model.url); if (c === this.hands.item) worn = w;
      c.root.traverse((o) => {
        if (/^a_beam/i.test(o.name)) { o.visible = false; if (!colour) o.traverse((x) => { const mt = (x as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (mt?.emissive && mt.emissive.getHex()) colour = mt.emissive.clone(); else if (mt?.color && !colour) colour = mt.color.clone(); }); }
        const s = slotOf(o.name); if (c === this.hands.item && s?.kind === "Laser" && o.visible) laser = true;
      });
    }
    this.worn = worn; this.hasLaser = laser;
    let can = false; this.hands.item?.root.traverse((o) => { const s = slotOf(o.name); if (s?.kind === "Silencer" && o.visible) can = true; });
    this.partCan = can; this.silenced = can || this.wordsCan; this.sound();
    for (const s of this.laser.children as THREE.Sprite[]) s.material.color.copy(colour ?? new THREE.Color(0xff2a2a));
    this.lamp.set(this.yard, this.lampOn ? worn?.light ?? null : null); this.brighten();
    this.dirty = true; this.onChange?.(); this.wake();
  }
  /** The parts that get a rating box: what comes off (`a_*`) by what it is, then the gun's own named parts. */
  private partsOf(root: THREE.Object3D) {
    const out: typeof this.rated = [];
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || this.shells.includes(o)) return;
      let part = partOfMesh(o.name), group: string | null = null;
      if (/^(flash|casing|bullet|beam|glow|fx)\b/i.test(o.name.replaceAll("_", " "))) return;
      for (let node: THREE.Object3D | null = o; node; node = node.parent) {
        if (/^g_(casing|flash|bullet)$/i.test(node.name)) return;
        const slot = slotOf(node.name);
        if (slot) { part = KIND_PART[slot.kind] ?? slot.kind; group = groupOf(slot.slot); break; }
        if (!part || /^mesh/i.test(part)) part = partOfMesh(node.name);
      }
      if (!group) {
        const families: [RegExp, string][] = [
          [/^plate inlay$/i, "Inlay"], [/^grip inlay$/i, "Grip inlay"], [/^slide inlay$/i, "Slide inlay"],
          [/sight|bead|optic|scope/i, "Sight"], [/trigger/i, "Trigger"], [/hammer/i, "Hammer"],
          [/safety|lever|button|selector|release|catch|stop/i, "Controls"],
          [/grip|strap|mainspring/i, "Grip"], [/stock|butt/i, "Stock"], [/forend|handguard/i, "Handguard"],
          [/magazine|^mag$|round|shell/i, "Magazine"], [/barrel|muzzle|chamber|bushing/i, "Barrel"],
          [/slide|hatch|rail|spring|ribs|port|bolt/i, "Slide"], [/letter|inlay|engraving|crest/i, "Inlay"],
          [/frame|action|receiver|plate|pins|lower|upper/i, "Frame"],
        ];
        part = families.find(([re]) => re.test(part))?.[1] ?? (part || "Body");
      }
      if (this.model?.url.includes("gun_mag96_") && typeof o.userData.slot === "string") part = o.userData.slot;
      let row = out.find(x => x.part === part && x.group === group);
      if (!row) {
        if (out.some(x => x.part === part)) part += group ? " mount" : " base";
        row = out.find(x => x.part === part && x.group === group);
        if (!row) { row = {part, group, meshes: []}; out.push(row); }
      }
      row.meshes.push(o);
    });
    return out;
  }
  pickPart(x: number, y: number) {
    const ray = new THREE.Raycaster();

    const objects = this.rated.flatMap(r => r.meshes).filter(m => {
      for (let o: THREE.Object3D | null = m; o; o = o.parent) if (!o.visible) return false;
      return true;
    });
    const pane = this.panes[0];
    if (!pane) return;
    // Exact hits win. Allow a four-pixel margin around thin details against the sky.
    for (const [dx,dy] of [[0,0],[0,4],[0,-4],[4,0],[-4,0]] as const) {
      ray.setFromCamera(new THREE.Vector2(x+2*dx/pane.w, y-2*dy/pane.h), this.lens);
      const hit = ray.intersectObjects(objects, false)[0];
      if (hit) return this.rated.find(r => r.meshes.includes(hit.object as THREE.Mesh))?.part;
    }
  }
  partNames() { return this.rated.map(r => r.part); }
  // Only borrow surfaces on the same named joints. Retain the original animation targets.
  private borrowed = new Map<string, () => void>();
  private assemblyId = 0;
  private coatings = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  private freeCoatings() {
    for (const m of this.coatings.values()) m.dispose();
    this.coatings.clear();
  }
  async assemble(url: string, selection: Assembly) {
    const ticket = ++this.assemblyId, base = this.model, fit = this.fits.gun;
    if (!base || base.url !== url || !fit) return false;
    const source = await prepare(base,selection);
    if (this.dead || this.model !== base || ticket !== this.assemblyId) return false;
    const lit = this.lit;
    this.setLit("");
    this.freeCoatings();
    for (const copy of this.copies()) applyAssembly(copy.root,source,selection.finish,this.coatings);
    const bounds=new THREE.Box3();
    for(const m of source.pieces.values()){
      if(!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      const box=m.geometry.boundingBox!.clone();
      if(m.name==="g_crown") box.translate(new THREE.Vector3((source.end-Number(m.userData.end))*.00203,0,0));
      if(!m.name.startsWith("g_sight"))bounds.union(box);
    }
    if (!bounds.isEmpty()) {
      fit.children[0]!.position.copy(bounds.getCenter(new THREE.Vector3())).negate();
      fit.scale.setScalar(1 / Math.max(.001,bounds.getSize(new THREE.Vector3()).length()));
    }
    this.setLit(lit);
    return true;
  }
  async exchange(part: string, url: string): Promise<boolean> {
    const restored = this.borrowed.get(part);
    if (restored) {
      this.setLit(""); restored(); this.borrowed.delete(part); this.setLit(part);
      return true;
    }
    const current = this.alone;
    if (!current) return false;
    const donor = await loadHeld(url, "gun");
    if (this.dead || current !== this.alone || this.borrowed.has(part)) return false;
    const targets = this.copies().flatMap(c => this.partsOf(c.root).find(r => r.part === part)?.meshes ?? []);
    const matches: [THREE.Mesh, THREE.Mesh][] = [];
    for (const target of targets) {
      const source = donor.scene.getObjectByName(target.name);
      if (source instanceof THREE.Mesh && source.parent?.name === target.parent?.name) matches.push([target, source]);
    }
    if (!matches.length) return false;
    this.setLit("");
    const apply = (target: THREE.Mesh, source: THREE.Mesh) => {
      target.geometry = source.geometry; target.material = source.material;
      target.position.copy(source.position); target.quaternion.copy(source.quaternion); target.scale.copy(source.scale);
      this.baseScales.delete(target);
      this.basePos.delete(target);
    };
    const undo = matches.map(([target, source]) => {
      const original = target.clone(false);
      const bs = this.baseScales.get(target);
      if (bs) original.scale.set(bs.x, bs.y, bs.z);
      apply(target, source);
      return () => apply(target, original);
    });
    this.borrowed.set(part, () => undo.forEach(fn => fn()));
    this.setLit(part);
    return true;
  }
  private baseScales = new WeakMap<THREE.Object3D, { x: number; y: number; z: number }>();
  private basePos = new WeakMap<THREE.Object3D, { x: number; y: number; z: number }>();
  /** Scales a gun/model part smoothly along length, thickness, or height. Vertical parts (grip/mag/trigger) scale length along Y. */
  stretch(part: string, percent: number, dim: "length" | "thickness" | "height" = "length") {
    const ratio = partRatio(percent);
    const isVertical = /grip|mag|trigger|handle|leg/i.test(part);
    const axis: "x" | "y" | "z" =
      dim === "thickness" ? "z" :
      dim === "height" ? (isVertical ? "x" : "y") :
      (isVertical ? "y" : "x");
    for (const copy of this.copies()) {
      if (part === "Barrel" && dim === "length" && this.model?.url.includes("gun_mag96_")) {
        const barrel = copy.root.getObjectByName("g_barrel");
        if (barrel) {
          const end = Number(barrel.userData.end);
          barrel.position.x = (1 - ratio) * 23 * .00203;
          for (const name of ["g_crown", "g_sight_front"]) {
            const piece = copy.root.getObjectByName(name);
            if (piece) piece.position.x = (end - Number(piece.userData.end) + (end - 23) * (ratio - 1)) * .00203;
          }
        }
      }
      const meshes = this.partsOf(copy.root).find(r => r.part === part)?.meshes ?? [];
      for (const m of meshes) {
        if (!this.baseScales.has(m)) this.baseScales.set(m, { x: m.scale.x, y: m.scale.y, z: m.scale.z });
        if (!this.basePos.has(m)) this.basePos.set(m, { x: m.position.x, y: m.position.y, z: m.position.z });
        const base = this.baseScales.get(m)!;
        const pos = this.basePos.get(m)!;
        m.scale[axis] = base[axis] * ratio;
        if (m instanceof THREE.Mesh && m.geometry) {
          if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
          const bb = m.geometry.boundingBox;
          if (bb) {
            if (isVertical && axis === "y") {
              // Keep top edge of grip/mag anchored against the receiver so shortening pulls bottom up without detaching
              m.position.y = pos.y + bb.max.y * base.y * (1 - ratio);
            } else {
              // Scale symmetrically around the part's own center so thickening never teleports the part out of the hand!
              const center = (bb.min[axis] + bb.max[axis]) * 0.5;
              m.position[axis] = pos[axis] + center * base[axis] * (1 - ratio);
            }
          }
        } else if (isVertical && axis === "y") {
          m.position.y = pos.y + (1 - ratio) * 0.03;
        }
      }
    }
    this.dirty = true; this.wake();
  }
  /** One move, again and again, until another is pressed. */
  go(id: string, loud = false) { const m = this.moves.find((x) => x.id === id); if (!m) return;
    // A selected clip owns the preview until the player takes control again.
    this.drive = { on: false, aim: false, walk: 0, side: 0 };
    this.touring = false; this.queue = [m]; this.at = 0; this.paused = false; this.begin(m, loud); }
  /** Every move, one after the other. */
  all() { this.touring = true; this.drive.on = false; this.queue = tour(this.moves); this.at = 0; this.paused = false; if (this.queue[0]) this.begin(this.queue[0], false); }
  pause(on: boolean) { this.paused = on; this.dirty = true; this.onChange?.(); this.wake(); }
  private begin(m: Move, loud: boolean) {
    this.now = m; this.t = 0; this.swing = -1;
    /* 🔊 SOUNDEAR: a move he pressed is heard (one of the three copies speaks); the tour is quiet */
    const own = !this.alone || this.alone.shot.want.set === this.alone.shot.own.set;
    if (this.alone) { this.alone.shot.ear?.hush(); this.alone.shot.ear = null; if (loud && own) this.alone.shot.speak(this.named); }
    for (const c of this.copies()) {
      if (this.feel) c.shot.want = this.feel;
      if (m.clip) c.shot.play(m.clip, !!m.loop); else c.shot.rest();
    }
    if (m.id === "use" && !m.clip) this.swing = 0;
    if (/(^|_)(fire|burst)/i.test(m.clip ?? "") && this.model?.kind !== "lantern") {
      const by = this.heavy(), aimed = this.drive.on ? (this.drive.aim ? 1 : 0) : m.aim ? 1 : 0;
      for (let i = 0, n = /burst/i.test(m.clip!) ? 2 : 1; i < n; i++) {
        const motion = shotMotion(this.named, this.sequence++);
        this.recoil.kick(aimed, motion.rand, by * motion.strength, motion.shape);
      }
      this.push = { at: 0, by: Math.min(1.6, by) }; this.slow = Math.min(0.3, 0.12 * (this.kickDeg() / 4));
      if (loud && !own && this.model?.kind === "gun") { const f = this.alone!.shot.want; playSound(f.set, "shot", heard(f, 1) * 0.6); }
    }
    this.onChange?.(); this.wake();
  }
  /** The thing in the hand has a fire clip with this option's own numbers (the round's mix). */
  setFeel(f: Feel | null) { this.feel = f; for (const c of this.copies()) if (f) c.shot.want = f; this.sound(); }
  /** The recording each copy plays: the can's own (S) while a silencer is on, else the option's or its own. */
  private sound() {
    for (const c of this.copies()) {
      const w = c.shot.want;
      if (this.silenced && w.set !== "S") c.shot.want = { ...w, set: "S" };
      else if (!this.silenced && w.set === "S") c.shot.want = { ...w, set: this.feel?.set && this.feel.set !== "S" ? this.feel.set : c.shot.own.set };
    }
  }
  /** Degrees up this gun kicks (its card's, or its own clip's). */
  private kickDeg() { return (this.feel ?? this.alone?.shot.want)?.kick ?? 6; }
  /** How hard a shot kicks, against the plain 1911. */
  heavy() { return Math.max(0.35, Math.min(2.2, (this.kickDeg() / 6) * (this.worn?.tune.kick ?? 1))); }

  /* ------------------------------------------------------------------------------------------- 🎛 SANDGUN: you drive */
  /** Your hands take over from the tour: it stops on its idle, and from now the buttons say what the body does. */
  private take() {
    if (!this.drive.on || this.touring) {
      this.drive.on = true;
      if (this.now?.id === "reload") {
        this.touring = this.paused = false;
        this.queue = this.moves.filter(m => m.id === "idle");
        this.at = 0;
      } else this.toIdle();
    }
  }
  private toIdle() { const idle = this.moves.find((m) => m.id === "idle"); this.touring = false; this.paused = false; if (idle) { this.queue = [idle]; this.at = 0; this.begin(idle, false); } }
  /** The mouse moved this far (pixels): you look that way; the gun's front leads after it. */
  lookBy(dx: number, dy: number) { this.yaw = Math.max(-1.1, Math.min(1.1, this.yaw - dx * 0.0024)); this.pitch = Math.max(-0.6, Math.min(0.5, this.pitch - dy * 0.0024)); this.dirty = true; this.wake(); }
  aimHeld(on: boolean) { this.take(); this.drive.aim = on; this.onChange?.(); this.wake(); }
  walkHeld(v: number) { if (v) this.take(); this.drive.walk = v; this.wake(); }
  /** A and D: a step to the side (-1 left, 1 right, 0 still). */
  strafeHeld(v: number) { if (v) this.take(); this.drive.side = v; this.wake(); }
  /** One shot, if the last has gone; back to its idle after. */
  fire() {
    if (this.now?.id === "reload") return;
    this.take(); const use = this.moves.find((m) => m.id === "use"); if (!use) return;
    if (this.now?.id === "use" && this.t < 0.14) return;
    const idle = this.moves.find((m) => m.id === "idle"); this.queue = idle ? [idle] : [use]; this.at = 0; this.begin(use, true);
    /* the round goes where the reticle is, from the eye as it is now */
    if (this.model?.kind === "gun") { this.placeEye(this.eye.aspect || 1); this.shotAt = this.aimHit();
      if (this.board.root.parent) { this.board.strike(this.eye,this.named,this.sequence,this.aim); this.onChange?.(); }
     }
  }
  /** A move of its own (reload, inspect, …) once, then back to its idle. */
  once(id: string, loud = true) { if (this.now?.id === "reload") return; this.take(); const m = this.moves.find((x) => x.id === id); if (!m) return; const idle = this.moves.find((x) => x.id === "idle"); this.queue = idle ? [idle] : [m]; this.at = 0; this.begin(m, loud); }
  setNight(on: boolean, own = true) {
    if (own) this.nightSet = true;
    this.night = on; const c = new THREE.Color(on ? NIGHT : SKY); this.yard.background = c; (this.yard.fog as THREE.Fog).color = c.clone();
    this.sky.intensity = on ? 0.12 : 1.7; this.sun.intensity = on ? 0.04 : 2.1; this.yard.environmentIntensity = on ? 0.06 : this.rt ? 0.6 : 0.35;
    this.lavaLight.intensity = on ? 6 : this.rt ? 4 : 1.5; if (this.sunDisc) this.sunDisc.visible = this.rt && !on;
    this.dirty = true; this.onChange?.(); this.wake();
  }
  setLamp(on: boolean) { this.lampOn = on; this.lamp.set(this.yard, on ? this.worn?.light ?? null : null); this.brighten(); this.dirty = true; this.onChange?.(); this.wake(); }
  /** The yard is a few blocks, the game's world is not: the light is made bright enough to read on the grass ten blocks off (note 57). */
  private brighten() { const l = this.yard.getObjectByName("gun_lamp") as THREE.SpotLight | undefined; if (l && l.intensity > 0) { l.intensity = Math.max(l.intensity * 4, 60); l.decay = 1; l.distance = 30; } }
  setLaser(on: boolean) { this.laserOn = on; this.dirty = true; this.onChange?.(); this.wake(); }

  setSide(s: Side) { this.side = s; this.orbit.yaw = this.orbit.tilt = 0; this.dirty = true; this.onChange?.(); this.wake(); }
  drag(p: Pane["id"], dx: number, dy: number) {
    if (p === "third") { this.orbit.yaw -= dx * 0.01; this.orbit.tilt = Math.max(-0.5, Math.min(0.9, this.orbit.tilt + dy * 0.006)); }
    else if (p === "alone") { this.look.own = true; this.look.yaw += dx * 0.01; this.look.tilt = Math.max(-1.5, Math.min(1.5, this.look.tilt + dy * 0.01)); }
    else this.lookBy(dx * 1.6, dy * 1.6);
    this.dirty = true; this.wake();
  }
  zoom(p: Pane["id"], k: number) { const o = p === "third" ? this.orbit : p === "alone" ? this.look : null; if (!o) return false; o.far = Math.max(0.35, Math.min(2.2, o.far * k)); this.dirty = true; this.wake(); return true; }
  /** Taken by the next draw: a new size empties the canvas, so set on its own it showed black until then. */
  size(w: number, h: number, panes: Pane[]) { this.panes = panes; this.sizeDue = [w, h]; this.dirty = true; this.wake(); }
  private sizeDue: [number, number] | null = null;

  wake() { if (!this.raf && !this.dead) { this.raf = requestAnimationFrame(this.frame); } }
  private frame = (ms: number) => {
    this.raf = 0;
    if (this.dead) return;
    const dt = this.last ? Math.min(0.1, (ms - this.last) / 1000) : 0; this.last = ms;
    if (!this.paused) this.step(dt);
    if (!this.paused || this.dirty) {
      this.dirty = false;
      if (this.sizeDue) { this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); /* 🔦 LABFIX: full sharpness */ this.r.setSize(...this.sizeDue, false); this.sizeDue = null; }
      this.draw();
    }
    if (!this.paused) this.wake(); else this.last = 0;
  };
  private pulsePart() {
    const k = 0.5 + 0.5 * Math.sin(this.clock * 3);
    this.fillMat.opacity = this.dockSide ? 0.02 + 0.03 * k : 0.04 + 0.06 * k;
    for (const m of this.shells) {
      if (m.material !== this.fillMat) (m.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.22 * k;
    }
    this.dirty = true;
  }

  private step(dt: number) {
    const m = this.now, kind = this.model?.kind;
    const clipDt = dt * (m?.id === "reload" ? this.worn?.tune.reload ?? 1 : 1);
    this.clock += dt; this.t += clipDt;
    if (!m || !this.model) return;
    const clip = m.clip ? this.model.clips.find((c) => c.name === m.clip)?.duration ?? 0 : 0;
    if (this.t > secondsOf(m, clip) && (this.queue.length > 1 || !m.loop || this.queue[0] !== m)) { this.at = (this.at + 1) % this.queue.length; this.begin(this.queue[this.at]!, false); }
    const ease = (from: number, to: number, k: number) => to + (from - to) * Math.exp(-dt * k), now = this.now!, d = this.drive.on;
    /* 🎛 SANDGUN: no aiming while walking flat out is the game's rule; here a walk while aimed is slowed instead */
    this.aim = ease(this.aim, (d ? this.drive.aim : now.aim) ? 1 : 0, 9); this.walk = ease(this.walk, d ? Math.min(1, Math.hypot(this.drive.walk, this.drive.side)) : now.walk ? 1 : 0, 7);
    this.push.at += dt; this.slow *= Math.exp(-dt * 6);
    const v = WALK * this.walk * 0.75 * (d ? Math.sign(this.drive.walk || 1) : 1) * (1 - 0.45 * this.aim) * (1 - this.slow); this.gone += v * dt; this.gate += v * dt;
    /* where you walk: ahead and to the side as you look (the tour walks straight on) */
    { const yw = d ? this.yaw : 0, fw = d ? this.drive.walk : now.walk ? 1 : 0, sd = d ? this.drive.side : 0, n = Math.hypot(fw, sd) || 1, sp = WALK * this.walk * 0.75 * (1 - 0.45 * this.aim) * (1 - this.slow) * dt;
      this.me.x += ((Math.sin(yw) * fw - Math.cos(yw) * sd) / n) * sp; this.me.z += ((Math.cos(yw) * fw + Math.sin(yw) * sd) / n) * sp; this.place(dt); }
    if (this.lavaMat) this.lavaMat.emissiveIntensity = 1.4 + Math.sin(this.clock * 2.3) * 0.25 + Math.sin(this.clock * 5.1) * 0.1;
    if (this.sunDisc) this.sunDisc.position.set(-30, 45, -20);
    if (this.shells.length) this.pulsePart();
    // Undo procedural offsets before the mixer writes the next absolute pose.
    this.hands.item?.follow.proceduralReload(0);
    for (const c of this.copies()) c.shot.step(clipDt);
    this.board.step(dt); this.recoil.step(dt);
    if (this.swing >= 0) { this.swing += dt / 0.45; if (this.swing >= 1) this.swing = kind === "lantern" ? 1 : -1; }
    /* 🔦 LABFIX: your own look is yours; the tour holds it still (it breathed it, so the gun drifted with nobody moving) */
    const look = d ? { yaw: -this.yaw, pitch: this.pitch } : { yaw: 0, pitch: 0 };
    const p = this.motion.step(dt, look, { dx: 0, dz: -Math.abs(v) * dt }, true), swing = this.swing >= 0 && this.swing < 1 ? this.swing : 0;
    const lit = kind === "lantern" && (/charge|release/i.test(now.clip ?? "") || (now.id === "use" && !now.clip));
    const reloadProgress = now.id === "reload" ? this.t / (clip || now.for || 1.8) : undefined;
    const gunTune = kind === "gun" ? partValues(this.model.url, "gun") : {};
    const { fpScale, fpWidth, tpScale, tpWidth } = gunTune;
    this.hands.pose({ dt, fpScale, fpWidth, place: kind === "gun" ? handPlace(this.model.url) : undefined, reloadProgress, mode: this.previewPose ?? (this.walk > 0.1 ? "walk" : "rest"), aim: this.aim, swing, sway: p.sway, bob: p.bob, hang: p.lantern, kick: this.recoil, lit });
    const { item, group, holder } = this.hands;
    if (item?.kind === "gun" && item.m.gun) {
      const aimBlend = this.aim * (1 - this.hands.load);
      const hasCustomAds = gunTune.adsSize !== undefined || gunTune.adsDist !== undefined || gunTune.adsPersp !== undefined || gunTune.adsX !== undefined || gunTune.adsY !== undefined;
      const dot = !!this.worn?.dot;
      const { extraDist } = solveAdsPerspective(70, previewEye(item.root, item.m.gun, gunTune.adsDist, dot).eye, this.persp(gunTune), aimBlend);
      posePreviewGun(group, holder, item.root, item.m.gun, this.clock, aimBlend, hasCustomAds || extraDist || dot ? {
        adsSize: gunTune.adsSize != null && Number.isFinite(gunTune.adsSize) ? gunTune.adsSize / Math.max(0.01, defaultAdsSize(this.named)) : 1,
        adsDist: gunTune.adsDist ?? 0,
        adsX: gunTune.adsX ?? 0,
        adsY: gunTune.adsY ?? 0,
        extraDist,
        dot,
      } : undefined);
      if (aimBlend > 0) this.hands.syncArms();
    }
    this.man.pose({ dt, speed: Math.abs(v), aim: this.aim, pitch: d ? this.pitch : 0, swing, lit, tpScale, tpWidth });
    this.man.root.rotation.y = d ? this.yaw : 0;
    this.alone?.glow(lit);
    /* the shot's flash on you and the grass; a charging lantern's light */
    const firing = kind === "gun" && /fire|burst/i.test(now.clip ?? "") && this.t < 0.09, muzzle = this.man.root.position;
    this.flash.intensity = firing ? 14 : 0; this.flash.position.set(muzzle.x, 1.4, muzzle.z + 0.9);
    const world = this.man.item;
    if (firing && world?.m.gun && ((tpScale ?? 1) !== 1 || (tpWidth ?? 1) !== 1)) {
      /* his pose has just brought this gun's matrices up to date */
      this.flash.position.copy(world.root.localToWorld(world.follow.now(world.m.gun.muzzle, false)));
    }
    if (kind === "ring") this.ringLights(now.clip ?? "", dt);
    else { this.glow.intensity = ease(this.glow.intensity, lit ? 10 : 0, 6); this.glow.position.set(0.25, 1.35, 0.65); this.fistLight.intensity = 0; }
    const tint = lightTint(this.man.item?.root ?? this.hands.item?.root); /* 💍 RINGREDO: a model that carries its light colour shines in it */
    if (tint) { this.glow.color.copy(tint); this.fistLight.color.copy(tint); }
    else { this.glow.color.set(kind === "ring" ? 0x58ff86 : /blue/i.test(this.model.url) ? 0x6fb7ff : /red/i.test(this.model.url) ? 0xff6a55 : 0x9dffb0); this.fistLight.color.set(0x3cff6e); }
  }
  /** Your eye: bobbing with the walk, turned where you look, the kick lifting it. */
  private placeEye(a: number) {
    const b = this.motion, bob = { x: Math.sin(b.walk * Math.PI) * b.bob * 0.5, y: -Math.abs(Math.cos(b.walk * Math.PI) * b.bob) }, zoom = 1 - 0.22 * this.aim * (this.model?.kind === "gun" ? 1 : 0);
    /* the kick lifts the eye with the gun, a little to the side with it, and the view is pushed out and comes back;
       🔦 LABFIX: aiming no longer tips the world 2° down (the target jumped under the reticle); the sight comes to the middle instead */
    const jolt = THREE.MathUtils.degToRad(this.recoil.cameraGain(this.aim)), yaw = (this.drive.on ? this.yaw : 0) + this.recoil.yaw * jolt * 0.5, pitch = (this.drive.on ? this.pitch : 0) + this.recoil.pitch * jolt, f = lookDir(yaw, pitch);
    const pt = this.push.at, out = pt < 0.04 ? pt / 0.04 : Math.exp(-(pt - 0.04) * 8), wide = 1 + 0.035 * this.push.by * out;
    this.eye.position.set(-bob.x, EYE + bob.y, 0);
    this.eye.lookAt(this.eye.position.x + f[0] * 10, this.eye.position.y + f[1] * 10, this.eye.position.z + f[2] * 10);
    this.eye.fov = (chosenFov() ?? FIRST_FOV) * zoom * wide; this.eye.aspect = a; this.eye.updateProjectionMatrix(); this.eye.updateMatrixWorld();
    /* the laser's dot lands where you look; the light goes from beside your eye */
    this.dotAt = null;
    if (this.hasLaser && this.laserOn) { const hit = this.aimHit(); if (hit) { this.dotAt = hit.clone(); this.laser.position.copy(hit).addScaledVector(this.ray.ray.direction, -0.02); } }
    this.laser.visible = !!this.dotAt;
    this.lamp.aim(this.eye);
  }
  /** 🔦 LABFIX: the one line the reticle, the laser and the shot share: out of the middle of your eye. Where it lands, or null. */
  private aimHit(): THREE.Vector3 | null { this.ray.setFromCamera(new THREE.Vector2(0, 0), this.eye); return this.ray.intersectObjects(this.hits, true)[0]?.point.clone() ?? null; }
  /** Where the last shot landed (the same line as the reticle). */
  shotAt: THREE.Vector3 | null = null;
  /** 💍 RINGTEN2: a ring's own light, as its clip sets it, on you and the grass (third person) and on your fist (first). */
  private ringLights(clip: string, dt: number) {
    const man = this.man.item?.root, fp = this.hands.item?.root, at = man?.getObjectByName("fx_light"), f = fp?.getObjectByName("fx_light");
    this.glow.intensity += (ringLight(ringLevel(man), clip) - this.glow.intensity) * (1 - Math.exp(-dt * 14));
    if (at) at.getWorldPosition(this.glow.position); else this.glow.position.set(-0.25, 1.35, 0.65);
    this.fistLight.intensity = f ? ringLight(ringLevel(fp), clip) * FIST : 0;
    if (f) f.getWorldPosition(this.fistLight.position);
  }
  /** How far this gun's rear end shrinks aimed: J's own number, or the start Play gives a gun nobody tuned. A scope keeps its own picture. */
  private persp(tune: ReturnType<typeof partValues>) {
    const item = this.hands.item, url = this.model?.url ?? "", said = this.named ?? url, name = `${said.slice(0, said.length - url.length).trim()} ${fileOf(url)}`;
    const line = item?.m.gun ? sightLine(item.root, item.m.gun) : null;
    const baked = !line?.measured && sniperSight(name, partOff(url).includes("sight") ? "off" : partWords(url, "sight"), !!this.worn?.dot) === "sniper_scope";
    const peep = !!item?.m.gun && previewEye(item.root, item.m.gun, tune.adsDist, !!this.worn?.dot).peep;
    return previewAdsPersp(tune, name, !!line?.hasOptic || baked, peep);
  }
  private lensMask?: ScopeLens;
  get scoped() {
    return throughScope(this.named, this.aim, this.hands.load, this.model?.kind === "gun" && !this.worn?.dot && !partOff(this.model.url).includes("sight"));
  }
  private draw() {
    const r = this.r, H = r.domElement.height / r.getPixelRatio();
    this.frames++;
    for (const p of this.panes) {
      if (p.w < 4 || p.h < 4) continue;
      const y = H - p.y - p.h, a = p.w / p.h;
      r.setViewport(p.x, y, p.w, p.h); r.setScissor(p.x, y, p.w, p.h);
      r.clear();
      if (p.id === "alone") {
        const far = (a < 1 ? 1.18 / a : 1.18) * 1.62 * this.look.far * (p === this.panes[0] ? 1.15 : 1);
        this.spin.rotation.set(0, this.turn + this.look.yaw, 0);
        const inset = this.rating && this.dockSide;
        if (inset) {
          this.lens.setViewOffset(p.w,p.h, inset*40,0,p.w,p.h);
          this.lens.zoom=Math.min(1,Math.max(.45,(p.w-374)/(.72*p.w)));
        } else if(this.lens.view?.enabled) {
          this.lens.clearViewOffset();
          this.lens.zoom=1;
        }
        this.lens.aspect = a; this.lens.position.set(0, Math.sin(this.look.tilt) * far, Math.cos(this.look.tilt) * far); this.lens.lookAt(0, 0, 0); this.lens.updateProjectionMatrix(); this.lens.updateMatrixWorld();
        if (this.rating) {
          this.placeEye(a);
          // Use the studio plate for Design. Terrain remains visible in the live camera panes.
          this.shade.material.uniforms.studio!.value = this.model?.url.includes("astra96_gun_mag96_") ? 1 : 0;
          r.render(this.backdrop, this.lens); r.clearDepth();
        }
        r.render(this.table, this.lens);
        if (p === this.panes[0]) this.findTags(p);
      } else if (p.id === "first") {
        this.placeEye(a);
        this.man.root.visible = false; r.render(this.yard, this.eye); this.man.root.visible = true;
        if (this.scoped) {
          (this.lensMask ??= new ScopeLens()).render(r);
          continue;
        }
        /* a narrow view shows less to the sides than a screen does: the hands keep their place by widening */
        const baseFov = a < 1.25 ? (2 * Math.atan(Math.tan((35 * Math.PI) / 180) * Math.min(1.5, 1.25 / a)) * 180) / Math.PI : 70;
        const aimBlend = this.aim * (1 - this.hands.load);
        let handFov = this.model?.kind === "gun" ? sightFov(aimBlend, p === this.panes[0] ? baseFov : Math.min(baseFov, 67)) : baseFov;
        if (this.model?.kind === "gun") {
          const tune = partValues(this.model.url, "gun");
          handFov = solveAdsPerspective(handFov, 0.2, this.persp(tune), aimBlend).fov; // the distance does not change the lens
        }
        this.hand.render(r, a, handFov, () => { this.dirty = true; this.wake(); });
      } else {
        if (!this.panes.some((x) => x.id === "first")) this.placeEye(a);
        const base = this.side === "behind" ? Math.PI + 1.05 : this.side === "right" ? 0.62 : -0.62, face = this.drive.on ? this.yaw : 0;
        const yaw = base + face + this.orbit.yaw, tilt = (this.side === "behind" ? 0.24 : 0.1) + this.orbit.tilt, far = (a < 0.75 ? 3.1 / Math.max(0.5, a / 0.75) : 3.1) * this.orbit.far, at = new THREE.Vector3(0, 1.04, 0.18).applyAxisAngle(new THREE.Vector3(0, 1, 0), face);
        this.cam.position.set(at.x + Math.sin(yaw) * Math.cos(tilt) * far, Math.max(0.1, at.y + Math.sin(tilt) * far), at.z + Math.cos(yaw) * Math.cos(tilt) * far); this.cam.lookAt(at); this.cam.aspect = a; this.cam.updateProjectionMatrix();
        r.render(this.yard, this.cam);
      }
    }
  }
  /** Each rated part of the gun by itself, where it is on the screen now (the big view's pixels). */
  private findTags(p: Pane) {
    const off = new Set(this.model ? partOff(this.model.url) : []), v = new THREE.Vector3(), b = new THREE.Box3();
    this.spin.updateMatrixWorld(true);
    if (!this.tags.length) this.rated.sort((a,b) => a.meshes[0]!.getWorldPosition(new THREE.Vector3()).project(this.lens).x - b.meshes[0]!.getWorldPosition(new THREE.Vector3()).project(this.lens).x);
    this.tags = this.rated.map(({ part, group, meshes }) => {
      b.makeEmpty(); for (const m of meshes) b.expandByObject(m); b.getCenter(v);
      v.project(this.lens);
      return { part, group, x: Math.round(p.x + ((v.x + 1) / 2) * p.w), y: Math.round(p.y + ((1 - v.y) / 2) * p.h), off: !!group && (off.has(group)), sig: meshes.map(sigOf).join("|") };
    });
  }
  /** What tests and the page read. */
  state() {
    const n = (v: number) => Math.round(v * 1000) / 1000;
    return {
      url: this.model?.url ?? null, kind: this.model?.kind ?? null, light: { you: n(this.glow.intensity), fist: n(this.fistLight.intensity), shadow: this.glow.castShadow }, move: this.now?.id ?? null, clip: this.hands.item?.shot.now ?? "", touring: this.touring, paused: this.paused, moves: this.moves.map((m) => m.id), aim: n(this.aim), walk: n(this.walk), gone: n(this.gone), skin: this.man.body.worn,
      miss: { right: n(this.man.miss.right), left: n(this.man.miss.left) }, frames: this.frames, side: this.side, panes: this.panes.map((p) => p.id), gun: this.model?.gun ?? null, part: !!this.part, kick: n(this.recoil.pitch), ok: [this.hands.group, this.man.root].every((g) => { let ok = true; g.traverse((o) => { if (![...o.position.toArray(), ...o.quaternion.toArray()].every((x) => Number.isFinite(x))) ok = false; }); return ok; }),
      remaining: this.board.remaining, broken: this.board.last, motion: this.sequence, drive: this.drive.on, yaw: n(this.yaw), pitch: n(this.pitch), night: this.night, lamp: this.lamp.on, laser: this.hasLaser && this.laserOn, dot: this.dotAt ? this.dotAt.toArray().map(n) : null, shot: this.shotAt ? this.shotAt.toArray().map(n) : null, tags: this.tags.map((t) => t.part), hidden: this.hiddenParts(),
      hand: n(this.hands.holder.scale.x), heavy: n(this.heavy()), fov: n(this.eye.fov), slow: n(this.slow), silenced: this.silenced, set: this.alone?.shot.want.set ?? null, turn: { ...this.hands.look.turn }, rt: this.rt, lit: this.lit, shells: this.shells.length, me: [n(this.me.x), n(this.me.y), n(this.me.z)], seed: this.gen.seed, world: this.gen.stats().chunks,
    };
  }
  /** What comes off the gun in your hand: each slot once, by what it is, and whether it is on now. */
  slots(): { group: string; kind: string; on: boolean }[] {
    const out = new Map<string, { group: string; kind: string; on: boolean }>(), off = this.model ? partOff(this.model.url) : [];
    this.hands.item?.root.traverse((o) => { const s = slotOf(o.name); if (!s) return; const g = groupOf(s.slot); if (!out.has(g)) out.set(g, { group: g, kind: KIND_PART[s.kind] ?? s.kind, on: !off.includes(g) }); });
    return [...out.values()];
  }
  /** The parts of the gun in your hand that are off now. */
  private hiddenParts() { const out: string[] = []; this.hands.item?.root.traverse((o) => { const s = slotOf(o.name); if (s && !o.visible) out.push(groupOf(s.slot)); }); return [...new Set(out)]; }
  dispose() {
    this.lensMask?.dispose();
    this.onChange = null; this.setLit(""); this.borrowed.clear();
    this.freeCoatings();
    this.board.root.removeFromParent(); this.board.dispose(); this.dead = true; releaseGunInHand(this.handOwner); this.unbindSliders(); this.offWorn(); this.offTune(); cancelAnimationFrame(this.raf); this.hands.dispose(); this.man.dispose(); this.alone?.dispose(); this.gen.dispose(); this.shade.geometry.dispose(); this.shade.material.dispose(); this.shellMat.dispose(); this.fillMat.dispose();
    this.sun.shadow.map?.dispose(); this.glow.shadow.map?.dispose(); this.lavaLight.shadow.map?.dispose();
    /* you and the ground have freed their own */
    const free = (o: THREE.Object3D) => {
      if (o === this.man.root || o === this.gen.group) return;
      const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of [m.material].flat() as THREE.MeshLambertMaterial[]) { x?.map?.dispose(); x?.dispose(); }
      for (const c of o.children) free(c);
    };
    free(this.yard);
    this.care.stop();
    this.r.dispose();
    /* The context goes with its canvas. While the canvas is still on the page the next stage draws on it (React mounts a
       view twice in development): a context lost here left that one black and "Opening…" for ever (⚡ GROUNDWORK). */
    const r = this.r; window.setTimeout(() => { if (!r.domElement.isConnected) r.forceContextLoss(); }, 0);
  }
}
