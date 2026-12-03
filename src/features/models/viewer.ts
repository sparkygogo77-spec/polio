/**
 * The Models view's 3D stage: three.js, loaded only when `/models` opens
 * (`ModelsPage` imports this file dynamically, so no other page carries it).
 *
 * Blender's way of looking at a model: drag orbits round the middle (360°,
 * over the top too), the wheel zooms, Shift + wheel turns it like a
 * turntable, right-drag (or Ctrl-drag) pans, double-click frames a part.
 * Front / Right / Top and the Ctrl ones are numpad 1 / 3 / 7, as in Blender.
 * Blender's Z-up is the glTF exporter's Y-up, so Blender front (from -Y) is
 * +Z here, Blender right (+X) is +X, and Blender top (+Z) is +Y.
 */
import { deadZone, hurtClip, hurtRed, keepInBox, outOfBox, type V3 } from "@/features/hub/simRules";
import { glowLevels } from "@/features/hub/glow";
import { actAfter, isLimb, kindOf, pick, restFor, rng, sortClips, turnTo, wanderTo, type ClipFacts } from "@/features/creatures/life";
import { fly, isLooseBlock, seeded, throwFrom, touches, wentBack, type Vec } from "@/features/hub/shatter";
import * as THREE from "three";
import { hexOf, partPalette, rgbOf, type PartPalette } from "./partPalette";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { gradientSky, REVIEW_BLOOM, SKY, TrueLight } from "./float/light";
import { chargeOf, ChargePlayer } from "./float/charge";
import { AimOverlay } from "./aimOverlay";
import { findShots, type AimSample, type AimShot } from "@/features/playtest/aim";
import { Pace, Sun, SUN_DIR, watchInFrame } from "./engine/sun";
import { GenWorld } from "./genWorld";
import { PlaceWorld } from "./placeWorld";
import type { PlaceFile } from "@/features/creatures/place";
import { Bend, Guest, HeadLook, STAGE_PIECE, bodyRadius, contactGap, footGap, tagSpot, mergeParts, setPieces, type Blow, type Foe, type GuestState, type Other } from "@/features/creatures/guest";
import { CONTACT, SHAKE_MODES, closeGap, contactOf, fleshGap, holdOn, knockOf, makeFighter, massOf, reachNow, ringsOf, shakeAt, strikeGap, tipOf, waveOf, windUpOf, type FightEvent, type Fighter, type ShakeMode } from "@/features/creatures/fight";
import { MC_TUNE, TUNE, perceive, sensesDefault, sensesOf, setTune, type SenseOverride, type Senses, type Tune } from "@/features/creatures/senses";
import { rigOf, shapeOf, type Shape } from "@/features/creatures/sensesBody";
import { separateBodies, type Cap, type V3c } from "@/features/creatures/sensesContact";
import { SenseView, type DragKind } from "@/features/creatures/sensesView";
import { Mind, natureOf, type Choice } from "@/features/creatures/mind";
import { makeSchools, stepFish, type Fish, type School } from "@/features/creatures/fish";
import { bodyParts, clipFor, type Scene } from "@/features/creatures/scenes";
import { wearJSpider } from "@/features/creatures/looks";
import { savedSize } from "@/features/creatures/sizes";
import { separate, spots, type Body } from "@/features/creatures/herd";
import { actBy, deathClip, fastMove, freshStatus, hit, moveFor, restBy, revive, speedBy, type Mood, type Status } from "@/features/creatures/status";
import { groupKey } from "./clipGroups";
import { Flyer, type FlyMode } from "./fly";

export type ViewName = "front" | "back" | "right" | "left" | "top" | "bottom";
export type Look = "material" | "solid";
export type CameraInfo = { azimuth: number; polar: number; distance: number; target: [number, number, number]; fov: number };
/**
 * 🎞 VIEWER (J, 28 Nov 2026: "first person view, third person back camera angles that follow of course … 1st and 3rd
 * person front please always an option"): the three game cameras, named by 🎥 ANGLES' codes.
 */
export type FollowCode = "1P" | "3P-BACK" | "3P-FRONT";
export const FOLLOWS: { code: FollowCode; label: string; title: string }[] = [
  { code: "1P", label: "1st", title: "First person: from his eyes, following the body" },
  { code: "3P-BACK", label: "3rd back", title: "Third person back (F5): 4 blocks behind, following the body" },
  { code: "3P-FRONT", label: "3rd front", title: "Third person front (F5 twice): 4 blocks in front, facing him" },
];
/** Where a take is: seconds, its 1-based frame at its own rate, how many frames, the rate, and whether it is paused. */
export type TakeTime = { time: number; frame: number; frames: number; fps: number; duration: number; paused: boolean };
/** 🎞 VIEWER: the take's time and frame on a stage (null for a still model), for Mark up to save on each mark. */
export const takeTimeOf = (stage: { takeTime(): TakeTime | null } | null | undefined): TakeTime | null => stage?.takeTime() ?? null;
/** Player eyes above the feet, and the game's third-person distance, in blocks (one model unit is one block). */
export const EYE = 1.62;
/** 🎥 KEEPZOOM: a camera carried from one file to the next (see `ModelStage.carryView`). */
export type CarriedView = { offset: [number, number, number]; aim: [number, number, number]; follow: FollowCode | null };
/** 🎥 1st person's lens: Minecraft's Quake Pro, 110° up and down (J asked for "quake pro" on 29 Nov; FPARM, 30 Nov, matched it exactly). */
export const FIRST_FOV = 110;
/** 🎥 FPARM: an arm, or what it holds, the parts 1st person keeps. */
const ARM_PART = /arm(?!or)|hand|fist|glove|wrist|finger|ring/i;
/**
 * 🎥 FPARM: the player's whole body above the head: the highest ancestor named as a player (…_player, a rig), else the
 * nearest one that also holds an arm. Null when the head stands alone (nothing else is hidden then).
 */
function bodyOf(head: THREE.Object3D, root: THREE.Object3D): THREE.Object3D | null {
  let named: THREE.Object3D | null = null, holding: THREE.Object3D | null = null;
  for (let n = head.parent; n && n !== root; n = n.parent) {
    if (/player|character|rig\b/i.test(n.name)) named = n;
    if (!holding) { let arm = false; n.traverse((c) => { if (ARM_PART.test(c.name)) arm = true; }); if (arm) holding = n; }
  }
  return named ?? holding;
}
/** 🎥 TAKEVIEW part 2: a part that is the head itself, under a head group that holds more. */
const HEAD_PART = /head(?!\s*group)|skull|hair|hat|helmet|eye|face|brow|mouth|nose|ear\b/i;
/** 🎥 TAKEVIEW: the biggest part first person may hide when the take has no head (a helmet's box corner to corner). */
const HEAD_SIZE = 0.9;
/** 🎥 TAKEVIEW: a glow, flash, strand, boost or particle: see-through, added light, points or sprites. Never hidden in 1st. */
function isEffect(m: THREE.Object3D): boolean {
  const o = m as THREE.Mesh;
  if ((o as unknown as THREE.Points).isPoints || (o as unknown as THREE.Sprite).isSprite) return true;
  const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
  return mats.some((x) => x.transparent || x.blending === THREE.AdditiveBlending || ((x as THREE.MeshStandardMaterial).emissiveIntensity ?? 0) > 1);
}
export const THIRD = 4;
/** Which of the file's own cameras is which code: its name, by 🎥 ANGLES' codes or plain words. */
export function followOfName(name: string): FollowCode | null {
  const n = name.toLowerCase().replace(/[\s_.-]+/g, "");
  if (/(3pback|thirdpersonback|tpback|f5back|back3p)/.test(n)) return "3P-BACK";
  if (/(3pfront|thirdpersonfront|tpfront|f5front|front3p)/.test(n)) return "3P-FRONT";
  if (/^(cam(era)?)?(1p|firstperson|fp|pov|eyes?)(cam(era)?)?\d*$/.test(n)) return "1P";
  return null;
}
/**
 * The frame rate a take was recorded at, from its keys: one over the shortest step between two keys of any track
 * (Blender bakes a key per frame; a sparse take's keys still sit on whole frames). Null with no keys.
 */
export function fpsOfTimes(tracks: ArrayLike<number>[]): number | null {
  let step = Infinity;
  for (const t of tracks) for (let i = 1; i < t.length; i++) { const d = t[i]! - t[i - 1]!; if (d > 1e-4 && d < step) step = d; }
  if (!Number.isFinite(step)) return null;
  const f = Math.round(1 / step);
  return f >= 1 && f <= 240 ? f : null;
}

/** The angle the review site opened takes at ("35deg 75deg auto"). */
const HOME = { azimuth: 35, polar: 75 };
const DIRS: Record<ViewName, THREE.Vector3> = {
  front: new THREE.Vector3(0, 0, 1),
  back: new THREE.Vector3(0, 0, -1),
  right: new THREE.Vector3(1, 0, 0),
  left: new THREE.Vector3(-1, 0, 0),
  top: new THREE.Vector3(0, 1, 0.0001),
  bottom: new THREE.Vector3(0, -1, 0.0001),
};
const SOLID = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.85, metalness: 0 });
const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

/**
 * 🐢 STUTTER (J, 28 Nov 2026: "check the builder for stutters … if i go model to model"): what a stage needs from the GPU
 * (the WebGL renderer and its context, the sky the model is lit by, a floating model's glow passes, and the shaders all of
 * them compiled) cost most of a second to make again on every step to the next model. A stage that closes hands them to
 * the next one instead: one spare kit of each kind is kept, and any more let go of the GPU at once.
 */
type Kit = { renderer: THREE.WebGLRenderer; env: THREE.Texture; light: TrueLight | null; floating: boolean; sun: Sun };
const spare: Kit[] = [];
function makeKit(floating: boolean): Kit {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: floating, premultipliedAlpha: true });
  /* ⚙ ENGINE: the sun's shadows, drawn again only when something that casts moved (engine/sun.ts). */
  /* 🔮 FABLEVIEW: on the live site a program's log is not read back after every link (three.js does by default, and each
     read waits for that program: 0.9 s of a sandbox's opening). A local dev build still reads them, so a broken shader shows. */
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  if (floating) return { renderer, env: gradientSky(renderer), light: new TrueLight(renderer), floating, sun: new Sun() };
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  return { renderer, env, light: null, floating, sun: new Sun() };
}
function takeKit(floating: boolean): Kit {
  const at = spare.findIndex((k) => k.floating === floating);
  if (at < 0) return makeKit(floating);
  const kit = spare.splice(at, 1)[0]!;
  if (kit.light) Object.assign(kit.light.bloom, REVIEW_BLOOM);
  return kit;
}
function giveKit(kit: Kit) {
  const r = kit.renderer;
  r.setRenderTarget(null);
  r.setAnimationLoop(null);
  r.renderLists.dispose();
  r.clear();
  r.domElement.remove();
  if (!r.getContext().isContextLost() && !spare.some((k) => k.floating === kit.floating)) { spare.push(kit); return; }
  kit.light?.dispose();
  kit.sun.dispose();
  kit.env.dispose();
  r.dispose();
  r.forceContextLoss();
}
/** Everything a scene holds on the GPU (geometries, materials and their pictures), let go of. */
function freeScene(obj: THREE.Object3D, keep?: THREE.Texture) {
  const mats = new Set<THREE.Material>();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material;
    if (mat) for (const x of Array.isArray(mat) ? mat : [mat]) mats.add(x);
    (o as THREE.SkinnedMesh).skeleton?.dispose();
  });
  for (const mat of mats) {
    if (mat === SOLID) continue;
    for (const v of Object.values(mat)) if (v instanceof THREE.Texture && v !== keep) v.dispose();
    mat.dispose();
  }
}

/** ⚔ FIGHTS: one recorded frame of the sandbox (for the replay of the last hit). */
type ReplayFrame = { t: number; poses: { o: THREE.Object3D; mixer: THREE.AnimationMixer; p: THREE.Vector3; q: THREE.Quaternion; acts: { a: THREE.AnimationAction; time: number; w: number }[] }[] };

export class ModelStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private host: HTMLElement;
  /** 🎮 PLAYTEST: the crosshair over 1st, and each web shot of this take measured against it (null: not measured yet). */
  private aimOverlay: AimOverlay | null = null;
  private aimShotsCache: AimShot[] | null = null;
  private root: THREE.Object3D | null = null;
  /** 🎬 SIMONE: the size the pane set (1 = as loaded); back to 1 with each new file. */
  private sized = 1;
  /** 🎬 SIMONE part 4: the model's loose blocks (`…_chunk_…`), the parts that knock them, the floor they land on. */
  private loose: { node: THREE.Object3D; rest: [THREE.Vector3, THREE.Quaternion, THREE.Vector3]; free: boolean; moving: boolean; p: Vec; v: Vec; spin: Vec; q: THREE.Quaternion; s: THREE.Vector3; half: number }[] = [];
  private hitters: THREE.Object3D[] = [];
  private looseFloor = 0;
  private looseTime = 0;
  private looseRand = seeded(7);
  private shatterOn = true;
  /** 🎬 SIMONE part 3: a lantern's glow layer (its own file), its light and its strength. */
  private glowLayer: { obj: THREE.Object3D; mats: THREE.MeshBasicMaterial[]; light: THREE.PointLight; f: number } | null = null;
  private looseBones: THREE.Object3D[] = [];
  private looseGap = Infinity;
  private looseNear = "";
  private grid: THREE.Group;
  private marker: THREE.BoxHelper | null = null;
  private originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private radius = 1;
  private center = new THREE.Vector3();
  private raf = 0;
  private ro: ResizeObserver;
  private ray = new THREE.Raycaster();
  private disposed = false;
  /** What is drawn on the model (🎯 MARK3D): kept across a model change; the mark-up clears it. */
  readonly overlay = new THREE.Group();
  /**
   * Something changed that the camera does not know about (a look, a mark, a size): draw the next frame.
   * ⚙ ENGINE: it may have moved a part, so the sun's shadows are drawn again too (a camera turn alone never does).
   */
  private isDirty = true;
  get dirty() { return this.isDirty; }
  set dirty(v: boolean) { this.isDirty = v; if (v && this.sun) this.sun.stale = true; }
  /** ⚙ ENGINE: the one sun (engine/sun.ts), its light and shadows. */
  readonly sun: Sun;
  /** ⚙ ENGINE: on the screen? Out of frame (scrolled away, behind Play, another tab) nothing is drawn and nothing ticks. */
  inFrame = true;
  /**
   * 🪟 WORKSPACE5 (J: "the others need to be off in the distance"; ⚡ CPANELPERF: keep the workspace light): a view far
   * back in the ring draws a moment more (so its still settles) and then its loop stops until it comes to the front.
   * -1 awake; otherwise the time (performance.now) its loop stops at.
   */
  private restLeft = -1;
  private wakeLoop: () => void = () => {};
  rest(on: boolean) {
    if (on) { if (this.restLeft < 0) this.restLeft = performance.now() + 900; return; }
    if (this.restLeft < 0) return;
    this.restLeft = -1;
    this.wakeLoop();
  }
  get resting() { return this.restLeft >= 0; }
  private unwatch: () => void = () => {};
  private pace: Pace;
  private lastDrawn = 0;
  private counts = { ticks: 0, drawn: 0, woke: 0, warmed: 0 };
  /** Everything in the model (flat ground too): how far the sun's shadows and the far plane must reach. */
  private whole = { center: new THREE.Vector3(), radius: 1 };
  look: Look = "material";
  /** Degrees a second the turntable turns at. */
  turntableSpeed = 30;
  turntable = false;
  name = "";
  onChange: () => void = () => {};
  /**
   * 🪐 FLOATMODEL: the model alone, nothing round it (J, 26 Nov 2026: "blender models ALONE floating in the builder
   * not over an imported background or nothing"). No grey ground, no floor grid, a clear canvas: what is not the
   * model shows the board's nebula through it. Its wheel and its pan are the board's (`float/FloatModels.tsx`).
   */
  readonly floating: boolean;
  /** 💡 LIGHTLOOP: a floating model's light as Blender renders it (Standard, compositor Bloom), `float/light.ts`. */
  readonly light: TrueLight | null = null;
  /** 🐢 STUTTER: the GPU half, borrowed and handed on (`takeKit`). */
  private kit: Kit;
  /** The file's own glTF animations, playing on a loop by themselves. */
  private mixer: THREE.AnimationMixer | null = null;
  /** 🏠 HUB 5: the creature's own scene round it (`setWorld`), or null. */
  private world: { env: THREE.Object3D; person: THREE.Object3D; look: THREE.Object3D; last: THREE.Vector3; base: THREE.Vector3; bounds: { min: V3; max: V3 }; margin: number; low: number; grounds: Map<string, number | null>; follow: V3; sway: number; hurtAt: number; back: string | null; reds: Map<THREE.Material, { c: THREE.Color; i: number }>; water: boolean; props: THREE.Object3D[]; clips: THREE.AnimationClip[]; moves: Record<string, { distance: number; time: number }>; sky: THREE.Color; deep: THREE.Color; under: THREE.FogExp2; far: THREE.Fog } | null = null;
  /**
   * 🌊 SIMVIEW (J, 1 Dec: "I need my simulated environment for everything with the behaviours and animations within it,
   * that will be the standard view"): the creature's life in its world (`creatures/life.ts` decides): a move or a rest
   * as its base (in place; the brain walks it along a wander route), acts layered on top in a second mixer.
   */
  private life: {
    r: () => number; sort: ReturnType<typeof sortClips>; motion: string; floor: boolean; home: THREE.Vector3; reach: number;
    forward: number; heading: number; speed: number; state: "move" | "rest"; target: [number, number] | null; restLeft: number; actLeft: number;
    base: THREE.AnimationAction | null; baseName: string; inPlace: Map<string, THREE.AnimationClip>; layer: THREE.AnimationMixer;
    layers: Map<string, THREE.AnimationAction>; auto: boolean; travelled: number;
  } | null = null;
  /** 🌊 SIMVIEW (J: "this button is supposed to toggle shaders"): sun, shadows and reflections on, or plain light. */
  private shaded = true;
  private plainLight: THREE.AmbientLight | null = null;
  /** 🌊 SIMVIEW part 2: the endless generated world round the creature (sea or land). */
  private gen: GenWorld | PlaceWorld | null = null;
  private clips: THREE.AnimationClip[] = [];
  /** 🎬 SIMONE: every clip the file carries (`clips` is what plays now). */
  private allClips: THREE.AnimationClip[] = [];
  private lastPlay = 0;
  /**
   * 🏮 MODELBOARD (J, 28 Nov 2026: "I should be able to press play to play the animation sequences and pause"): held
   * still on its frame while true; `seek` moves it by hand. Plays on a loop by itself until J pauses it.
   */
  paused = false;
  /** 🎞 VIEWER: the game camera riding with the body, or null for the free orbit. */
  follow: FollowCode | null = null;
  /** The file's own cameras, by code (glTF cameras named 1P / 3P-BACK / 3P-FRONT). */
  private fileCams = new Map<FollowCode, THREE.Camera>();
  /** 🏮 MODELBOARD: a faint floor grid under a floating model (the background J picks; `float/store.ts` `bg`). */
  private floorOn = false;
  /** A baked light timeline in the file (the Dark Lantern's G3 charge), playing on a loop by itself (`float/charge.ts`). */
  charge: ChargePlayer | null = null;
  /** The viewer's suns, kept to describe them to Blender (`rig`). */
  private suns: { light: THREE.DirectionalLight; name: string }[] = [];

  constructor(host: HTMLElement, opts: { floating?: boolean } = {}) {
    this.host = host;
    this.floating = !!opts.floating;
    this.kit = takeKit(this.floating);
    this.renderer = this.kit.renderer;
    this.sun = this.kit.sun;
    this.pace = new Pace(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setPixelRatio(this.pace.ratio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    /* Floating: Blender's Standard view transform (no tone curve), as the Lantern renders are made. */
    this.renderer.toneMapping = this.floating ? THREE.NoToneMapping : THREE.NeutralToneMapping;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.setAttribute("data-model-canvas", "");
    host.appendChild(this.renderer.domElement);

    /* Blender's viewport: a dark grey ground, studio light from the camera's side, soft fill. */
    if (this.floating) this.renderer.setClearColor(0x000000, 0);
    else this.scene.background = new THREE.Color(0x303030);
    if (this.floating) {
      /* One sky, light above and dark below, fills the model and shows in its reflections; Blender gets the same as its World. */
      this.scene.environment = this.kit.env;
      this.scene.environmentIntensity = 0.45;
      this.light = this.kit.light;
    } else {
      this.scene.environment = this.kit.env;
      this.scene.environmentIntensity = 0.35;
      /* Kept low: a light grey part (Workbench's 0.8) under more than about 1.2 of light saturates to white. */
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x303030, 0.4));
    }
    const rim = new THREE.DirectionalLight(0xffffff, 0.15);
    rim.position.set(-4, 2, -3);
    this.scene.add(rim);
    this.suns.push({ light: rim, name: "rim" });
    /* ⚙ ENGINE (J: "give me a sun too like the game out far that lights up every workspace"): the one sun, in the same
       place in every view, with shadows. It is the main light now; the light that rode with the camera is a faint fill. */
    this.sun.light.intensity = this.floating ? 1.5 : 1.1;
    /* The game never leaves a face black: the under side of a block is half as bright as its top. A flat floor of light does that. */
    if (this.floating) this.scene.add(new THREE.AmbientLight(0xdfe6ff, 0.3));
    this.sun.addTo(this.scene);
    this.suns.push({ light: this.sun.light, name: "sun" });

    this.grid = this.makeGrid(1);
    if (!this.floating) this.scene.add(this.grid);
    this.overlay.name = "__mark3d";
    this.scene.add(this.overlay);

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.01, 1000);
    /* Workbench's studio light rides with the view: from above and to the left of the camera, whichever side is shown. */
    const key = new THREE.DirectionalLight(0xffffff, 0.2);
    key.position.set(-1, 1.2, 0.6);
    key.target.position.set(0, 0, -1);
    this.camera.add(key, key.target);
    this.suns.push({ light: key, name: "key" });
    this.scene.add(this.camera);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.zoomToCursor = true;
    this.controls.screenSpacePanning = true;
    /*
     * Left orbits (the review site's habit); the frame moves (pan) with a middle drag, a right drag or Shift + left
     * drag (OrbitControls pans a left drag held with Shift, Ctrl or ⌘). 🔭 MODELFOCUS (J, 27 Nov 2026: "i can currently
     * zoomin in out and rotate … but i still cant move the frame"): a floating model pans too; its zoom stays the wheel's.
     */
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
    if (this.floating) this.controls.enableZoom = false;
    this.controls.addEventListener("change", () => {
      /* The camera only: a frame, but not the shadows again. */
      this.isDirty = true;
      this.onChange();
    });

    /* Shift + wheel turns the model like a turntable instead of zooming: caught before OrbitControls sees it. */
    this.renderer.domElement.addEventListener("wheel", this.onWheel, { capture: true, passive: false });
    this.renderer.domElement.addEventListener("dblclick", this.onDouble);
    this.renderer.domElement.addEventListener("pointerup", this.onUp);
    this.ro = new ResizeObserver(() => { this.canvasAt = null; this.resize(); });
    this.ro.observe(host);
    this.resize();
    this.frameAll(false);
    let last = performance.now();
    const tick = (now: number) => {
      if (this.disposed) return;
      /* ⚙ ENGINE (J: "only render them when in frame when i need them"): out of frame the loop stops; `wake` starts it. */
      if (!this.inFrame) { this.raf = 0; return; }
      if (this.restLeft >= 0 && now >= this.restLeft) { this.raf = 0; return; }
      this.counts.ticks++;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (this.turntable) this.spin(this.turntableSpeed * dt);
      /* What plays keeps the clock's time even when frames come slowly (the 0.1 s cap is for the turntable's steps). */
      const clock = performance.now();
      const real = Math.min(1, (clock - (this.lastPlay || clock)) / 1000) * this.slowBy;
      this.lastPlay = clock;
      /* ⚔ FIGHTS: a replay of the last hit holds the sandbox and plays what was recorded, slowly. */
      if (this.replaying) this.stepReplay(real / this.slowBy);
      this.mainHead?.restore();
      const held = this.paused || !!this.replaying;
      if (this.mixer && !held) { this.mainBend?.undo(); this.mixer.update(real); this.dirty = true; }
      if (this.life && !held) { this.stepLife(real); this.stepMainTask(real); this.stepMainFall(real); }
      if (this.guests.length && !held) this.stepGuests(real);
      if (this.world && (this.ringIds.size || this.waves.length || this.shakeAmp > 0.001)) this.drawFightRings(held ? 0 : real);
      if (this.loose.length) this.stepLoose(this.paused ? 0 : real * (this.mixer?.timeScale ?? 1));
      if (this.charge && !this.paused) { this.charge.tick(real); this.dirty = true; }
      /* 🎥 TAKEVIEW: a side take plays its climax round and round. */
      if (this.show) { const tl = this.timeline(); if (tl && (tl.time > this.show.to || tl.time < this.show.from - 0.05)) this.seek(this.show.from); this.trackShow(); }
      if (this.follow) this.ride();
      /* 🦅 PLAYIN: flying or walking in the sandbox moves the camera; everything else keeps living. */
      if (this.flyer?.on) { this.flyer.step(dt, this.camera, this.controls.target, (x, z) => this.groundAt(x, z), (x, z) => this.gen?.waterAt(x, z) ?? null); if (this.flyer.busy()) this.isDirty = true; }
      if (this.world) this.rideWorld(this.paused ? 0 : real);
      if (this.pingMark) this.stepPing(real);
      if (this.guests.length) this.cullFar();
      /* 🌊 SIMVIEW3: its head turns to face you (or what it fights); the fish school round it. */
      if (this.world && this.mainHead && this.life && !this.paused) { this.root?.updateMatrixWorld(true); const foe = this.mainTask?.foe.at(); this.mainHead.apply(this.life.heading, foe ?? (this.followId === "main" ? this.camera.position : this.mainLook), real); }
      if (this.thoughts) this.drawThoughts();
      if (this.fish && !this.paused) this.stepFishNow(real);
      /* Drawn only when something moved: a pass of two thousand meshes would otherwise hold the page every frame. */
      const moved = this.controls.update();
      /* 🔮 FABLEVIEW: new things in the scene get their shaders compiled off the main thread first; the page stays alive. */
      if ((moved || this.isDirty) && this.warmUp()) this.isDirty = true;
      else if (moved || this.isDirty) {
        this.isDirty = false;
        /* Keeps the frame rate: a view that runs slow for a while is drawn a step less sharp, and sharp again when it can. */
        if (this.pace.tick(this.lastDrawn ? now - this.lastDrawn : 0)) { this.renderer.setPixelRatio(this.pace.ratio); this.resize(); this.isDirty = false; }
        this.lastDrawn = now;
        this.draw();
      } else this.lastDrawn = 0;
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
    this.wakeLoop = () => {
      if (this.disposed || !this.inFrame) return;
      this.counts.woke++;
      this.lastPlay = 0; this.lastDrawn = 0;
      last = performance.now();
      this.isDirty = true;
      if (!this.raf) this.raf = requestAnimationFrame(tick);
    };
    this.unwatch = watchInFrame(host, (on) => {
      this.inFrame = on;
      if (!on || this.disposed) return;
      /* Back in frame: at once, from where the clock is (nothing to load, nothing to compile). */
      this.counts.woke++;
      this.lastPlay = 0; this.lastDrawn = 0;
      last = performance.now();
      this.isDirty = true;
      if (!this.raf) this.raf = requestAnimationFrame(tick);
    });
  }

  /** ⚙ ENGINE (tests/engine.mjs): what the view did: loop turns, frames drawn, shadow maps drawn, how sharp, in frame. */
  engineStats() {
    return { ...this.counts, inFrame: this.inFrame, ratio: this.pace.ratio, sun: this.sun.stats(), sunDir: SUN_DIR.toArray(), near: this.camera.near, far: this.camera.far, calls: this.renderer.info.render.calls };
  }
  /** ⚙ ENGINE (tests): the picture's colour where a point of the model is drawn (null when it is off the picture). */
  pixelAt(p: readonly number[]): [number, number, number, number] | null {
    this.draw();
    const c = this.renderer.domElement, v = new THREE.Vector3(p[0], p[1], p[2]).project(this.camera);
    if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) return null;
    const o = document.createElement("canvas");
    o.width = c.width; o.height = c.height;
    const g = o.getContext("2d")!;
    g.drawImage(c, 0, 0);
    const d = g.getImageData(Math.min(c.width - 1, Math.floor(((v.x + 1) / 2) * c.width)), Math.min(c.height - 1, Math.floor(((1 - v.y) / 2) * c.height)), 1, 1).data;
    return [d[0]!, d[1]!, d[2]!, d[3]!];
  }
  /**
   * ⚙ ENGINE: turns the free camera to where the sun shows (J: "at one point i can look at"): back a little, the model
   * in the lower part of the view and the sun over it, 15° above the middle.
   */
  static readonly SUN_ABOVE = 15;
  lookAtSun() {
    const t = (this.follow ? this.center : this.controls.target).clone();
    const d = this.fitDistance(this.radius) * 1.5;
    const side = new THREE.Vector3().crossVectors(SUN_DIR, new THREE.Vector3(0, 1, 0)).normalize();
    const axis = SUN_DIR.clone().applyAxisAngle(side, -THREE.MathUtils.degToRad(ModelStage.SUN_ABOVE));
    this.setView(t.clone().addScaledVector(axis, -d), t);
  }

  private makeGrid(size: number) {
    /* Blender's floor: grey lines, a red X axis and a green Y axis (Blender's Y is -Z here). */
    const g = new THREE.Group();
    const step = 10 ** Math.floor(Math.log10(Math.max(size, 0.001)));
    const half = Math.ceil(size / step) * step * 2;
    const divisions = Math.round((half * 2) / step);
    const lines = new THREE.GridHelper(half * 2, divisions, 0x5a5a5a, 0x444444);
    g.add(lines);
    if (this.floorOn) this.faint(g, lines);
    const axis = (color: number, a: THREE.Vector3, b: THREE.Vector3) => {
      const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
      g.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color })));
    };
    axis(0xd2404f, new THREE.Vector3(-half, 0.0005, 0), new THREE.Vector3(half, 0.0005, 0));
    axis(0x6ea72a, new THREE.Vector3(0, 0.0005, -half), new THREE.Vector3(0, 0.0005, half));
    g.name = "__grid";
    return g;
  }

  /** Opens a model from a URL, or from dropped files (a .glb, or a .gltf with its .bin and pictures). */
  async load(src: string | File[], name?: string): Promise<{ meshes: number; parts: string[] }> {
    const manager = new THREE.LoadingManager();
    const urls: string[] = [];
    let url: string;
    if (typeof src === "string") {
      url = src;
      this.src = src;
    } else {
      const byName = new Map(src.map((f) => [f.name, f]));
      const main = src.find((f) => /\.(glb|gltf)$/i.test(f.name));
      if (!main) throw new Error("No .glb or .gltf among the files");
      manager.setURLModifier((u) => {
        const file = byName.get(decodeURIComponent(u.split("/").pop() || ""));
        if (!file) return u;
        const b = URL.createObjectURL(file);
        urls.push(b);
        return b;
      });
      url = URL.createObjectURL(main);
      urls.push(url);
      name = name ?? main.name;
    }
    try {
      const gltf = await new GLTFLoader(manager).loadAsync(url);
      this.setModel(gltf.scene, name ?? url.split("/").pop() ?? "model");
      /* 🏮 MODELBOARD: the Models page plays the file's animation too (it has Play / Pause now). */
      this.play(gltf);
      this.fileCams.clear();
      for (const c of gltf.cameras ?? []) { const code = followOfName(c.name) ?? followOfName(c.parent?.name ?? ""); if (code && !this.fileCams.has(code)) this.fileCams.set(code, c); }
      /* 🐙 KRAKENVIEW (J, 1 Dec: "I also can't view .blend scenes"): a scene's own cameras (the Helper keeps them, and
         names the .blend's active one in the scene's extras): it opens from that shot, not a frame round everything. */
      this.sceneCams = (gltf.cameras ?? []).filter((c) => !followOfName(c.name) && !followOfName(c.parent?.name ?? ""));
      const active = (gltf.scene.userData as { polio_camera?: unknown } | undefined)?.polio_camera;
      /* three.js cleans node names (spaces to "_"): the extras keep Blender's. */
      if (typeof active === "string" && !this.follow) this.fromCamera(active) || this.fromCamera(THREE.PropertyBinding.sanitizeNodeName(active));
      if (this.follow) this.setFollow(this.follow);
    } finally {
      for (const u of urls) URL.revokeObjectURL(u);
    }
    return { meshes: this.meshes().length, parts: this.parts() };
  }

  private setModel(obj: THREE.Object3D, name: string) {
    if (this.root) {
      this.scene.remove(this.root);
      this.restoreLooks();
      freeScene(this.root);
    }
    this.clearMark();
    this.originals.clear();
    this.aimShotsCache = null;
    this.climaxCache = undefined;
    this.show = null;
    this.root = obj;
    this.sized = 1;
    this.life = null;
    this.glowLayer = null;
    this.findLoose(obj);
    this.name = name;
    this.scene.add(obj);
    const box = fitBox(obj);
    const size = box.getSize(new THREE.Vector3());
    this.radius = Math.max(size.length() / 2, 0.001);
    box.getCenter(this.center);
    this.ownFrame = { center: this.center.toArray() as [number, number, number], radius: this.radius };
    this.scene.remove(this.grid);
    this.grid = this.makeGrid(Math.max(size.x, size.z, 0.01));
    this.grid.position.y = box.min.y;
    if (!this.floating || this.floorOn) this.scene.add(this.grid);
    this.camera.near = this.radius / 500;
    this.camera.far = this.radius * 500;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = this.radius / 50;
    this.controls.maxDistance = this.radius * 50;
    this.setLook(this.look);
    const all = new THREE.Box3().setFromObject(obj);
    all.getCenter(this.whole.center);
    this.whole.radius = Math.max(all.getSize(new THREE.Vector3()).length() / 2, this.radius);
    this.sun.dress(obj);
    this.reset();
    this.dirty = true;
  }

  /**
   * ⚙ ENGINE: before a frame. The far plane sits just behind the model (it was 500 radii out, so first person, with
   * its near plane at the hand, had too little depth left to tell two close faces apart: they flickered), and the
   * sun's shadow box goes round what is looked at.
   */
  private prepare() {
    const cam = this.camera, w = this.whole;
    const far = Math.max((cam.position.distanceTo(w.center) + w.radius) * 1.15, cam.near * 100);
    if (Math.abs(far - cam.far) > cam.far * 0.02) { cam.far = far; cam.updateProjectionMatrix(); }
    /* Free camera: as much as the view shows round its middle. A game camera: the game's shadow distance (112 across). */
    const looked = this.follow || this.show ? 56 : cam.position.distanceTo(this.controls.target) * 1.3;
    const half = Math.min(w.radius, Math.max(looked, w.radius / 64));
    const at = half >= w.radius ? w.center : this.follow ? cam.position : this.controls.target;
    this.sun.fit(at, half, w.radius + at.distanceTo(w.center));
    this.sun.frame(this.renderer, cam);
  }

  /**
   * 🏠 HUB 5 (J, 1 Dec: "put everything into a shaded simulation that looks just like our blender models … in the
   * workspace"): the creature in its real scene (🦈 MOBS's patch of J's world, a .glb), lit and shadowed as this stage
   * lights every model, with the 1.8-block person for size. `anchor` is where the clips start (glTF y up; the ocean's
   * surface is y 0); `floor` stands it on the ground found under the spot. The camera follows `look` (the body node)
   * when a clip moves it. Props of the file (`<prefix>_prey|chunk|crab|splash|fish`) show only while a clip moves them.
   */
  async setWorld(w: { envUrl: string; water: boolean; anchor: readonly [number, number, number]; floor: boolean; person: readonly [number, number, number]; look: string }) {
    const root = this.root;
    if (!root) return;
    /* 🌊 SIMVIEW part 2 (J: "they were walking off the generated area … I should have an entire optimally generated sea"):
       an endless generated world (sea or land) built in chunks round the creature as it goes, instead of a fixed patch. */
    this.gen?.dispose();
    const gen = new GenWorld(w.water ? "sea" : "land");
    this.gen = gen;
    const env = gen.group;
    this.scene.add(env);
    gen.follow(w.anchor[0], w.anchor[2]);
    const ground = (x: number, z: number): number | null => gen.groundAt(x, z);
    root.position.set(w.anchor[0], w.floor ? ground(w.anchor[0], w.anchor[2]) ?? w.anchor[1] : w.anchor[1], w.anchor[2]);
    root.updateMatrixWorld(true);
    const person = new THREE.Group();
    person.name = "sim_person_1_8";
    const mat = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
    const box = (wd: number, h: number, d: number, y: number, m: THREE.Material, x = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(wd, h, d), m); b.position.set(x, y, 0); b.castShadow = b.receiveShadow = true; person.add(b); };
    const legs = mat("#2b2f5a");
    box(0.25, 0.75, 0.25, 0.375, legs, -0.13); box(0.25, 0.75, 0.25, 0.375, legs, 0.13); box(0.5, 0.65, 0.25, 1.075, mat("#3f7fd0")); box(0.4, 0.4, 0.4, 1.6, mat("#e0b48c"));
    person.position.set(w.person[0], w.floor ? ground(w.person[0], w.person[2]) ?? w.person[1] : w.person[1], w.person[2]);
    this.scene.add(person);
    let look: THREE.Object3D | null = null;
    root.traverse((o) => { if (!look && o.name.toLowerCase().endsWith(w.look)) look = o; });
    const body: THREE.Object3D = look ?? root;
    const prefix = body.name.split("_")[0] ?? "";
    const propRe = new RegExp(`^${prefix}_(prey|chunk|crab|splash|fish)`, "i");
    const props: THREE.Object3D[] = [];
    if (prefix) root.traverse((o) => { if (o !== body && propRe.test(o.name) && !(o.parent && propRe.test(o.parent.name))) props.push(o); });
    /* Endless: the box is far out (nothing reaches it); the light and the far plane reach round the camera's spot. */
    const all = new THREE.Box3(new THREE.Vector3(-1e4, w.water ? -80 : -60, -1e4), new THREE.Vector3(1e4, 80, 1e4));
    this.whole.center.copy(root.position);
    this.whole.radius = Math.max(140, this.radius);
    const sky = new THREE.Color("#9cc8e8"), deep = new THREE.Color("#0b3550");
    /* 🎬 SIMSTUDIO part 2: the box it lives in (the scene's), how far its centre sits above its lowest point, the camera's still spot. */
    /* J, 1 Dec ~19:45 (camera inside the mammoth, "a mess of inner box faces … just the shell?"): a creature is drawn as a shell, front faces only. */
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) if (mat && mat.side !== THREE.FrontSide) { mat.side = THREE.FrontSide; mat.needsUpdate = true; } });
    const restAt = body.getWorldPosition(new THREE.Vector3());
    const own = new THREE.Box3().setFromObject(root);
    const span = own.getSize(new THREE.Vector3());
    const bounds = { min: all.min.toArray() as V3, max: all.max.toArray() as V3 };
    /* J (2 Dec: "the spider should be freeroaming"): the clip's set pieces (a cave, a web no clip moves) are dropped. */
    for (const p of setPieces(root, body, [...this.allClips, ...this.clips])) p.visible = false;
    /* 🌊 SIMVIEW3 (J, 03:25: "what happened to my spider recolor?"): a spider in its world wears J's colours; its head looks at you. */
    wearJSpider(root as unknown as Parameters<typeof wearJSpider>[0]);
    this.mainHead = new HeadLook(body);
    this.mainR = bodyRadius(body, props);
    this.mainBend = null;
    this.world = { env, person, look: body, last: restAt.clone(), base: root.position.clone(), bounds, margin: Math.min(6, Math.max(1, Math.max(span.x, span.z) * 0.35)), low: Math.max(0.2, Math.min(restAt.y - own.min.y, span.y * 0.5)), grounds: new Map(), follow: restAt.toArray() as V3, sway: Math.min(6, Math.max(1.5, Math.max(span.x, span.y, span.z) * 0.4)), hurtAt: -1, back: null, reds: new Map(), water: w.water, props, clips: mergeParts(this.clips), moves: {}, sky, deep, under: new THREE.FogExp2(deep.getHex(), 0.014), far: new THREE.Fog(sky.getHex(), 90, 320) };
    const at = body.getWorldPosition(new THREE.Vector3());
    const size = Math.min(60, Math.max(4, new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3()).length()));
    this.controls.target.copy(at);
    this.camera.position.copy(at).add(new THREE.Vector3(size * 0.9, size * 0.3, size * 0.9));
    if (w.water && at.y < 0) this.camera.position.y = Math.min(this.camera.position.y, -1.5);
    this.camera.near = 0.05;
    this.camera.updateProjectionMatrix();
    this.controls.maxDistance = Math.max(this.controls.maxDistance, this.whole.radius * 2);
    /* 🌊 SIMVIEW: it lives here: one move or rest at a time (never the file's clips heaped together), acts on top. */
    this.startLife(w.floor);
    /* J (2 Dec: "why is the spider still floating"): its lowest foot on the ground, whatever height the file's origin is at. */
    this.footLift = 0;
    if (w.floor && this.mixer) { this.mixer.update(0); root.position.copy(this.world.base); this.footLift = -footGap(root, body, props); }
    if (!this.life) {
      const first = this.world.clips.find((c) => /swim|walk|idle|roam|crawl/i.test(c.name)) ?? this.world.clips[0];
      if (first) this.playOnly(first.name);
    }
    this.rideWorld();
    this.spawnFish(w.anchor[0], w.anchor[2]);
    this.dirty = true;
  }

  /* ------------------------------------------------------------------ 🌊 SIMVIEW3: fish, foes, scenarios */

  private mainHead: HeadLook | null = null;
  private r01 = rng(29);
  private fish: { list: Fish[]; schools: School[]; mesh: THREE.InstancedMesh; r: () => number; at: THREE.Vector3; fleeing: number } | null = null;
  /** J (03:16: "can i have realistically populated fish simmed"): schools by the water there is, one instanced mesh. */
  private spawnFish(x: number, z: number) {
    const gen = this.gen;
    if (this.fish) { this.fish.mesh.removeFromParent(); this.fish.mesh.geometry.dispose(); (this.fish.mesh.material as THREE.Material).dispose(); this.fish = null; }
    if (!gen) return;
    const r = rng(17 + Math.round(x) * 7 + Math.round(z) * 13);
    const w = { water: (a: number, b: number) => gen.waterAt(a, b), ground: (a: number, b: number) => gen.groundAt(a, b) };
    const { fish, schools } = makeSchools(w, x, z, r, 64);
    if (!fish.length) return;
    const geo = new THREE.BoxGeometry(0.16, 0.3, 0.62);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.2 }), fish.length);
    mesh.name = "sim_fish";
    const c = new THREE.Color();
    fish.forEach((f, i) => { c.set(schools[f.school]!.colour).offsetHSL(0, 0, ((i % 5) - 2) * 0.02); mesh.setColorAt(i, c); });
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.fish = { list: fish, schools, mesh, r, at: new THREE.Vector3(x, 0, z), fleeing: 0 };
    this.placeFish();
  }
  private placeFish() {
    const f = this.fish!, m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    f.list.forEach((x, i) => { q.setFromAxisAngle(up, Math.atan2(x.v[0], x.v[2])); m.compose(new THREE.Vector3(...x.p), q, s); f.mesh.setMatrixAt(i, m); });
    f.mesh.instanceMatrix.needsUpdate = true;
  }
  private stepFishNow(dt: number) {
    const f = this.fish!, gen = this.gen;
    if (!gen) return;
    /* The schools stay round what you look at: far behind, they are set out again round it. */
    const t = this.controls.target;
    if (Math.hypot(t.x - f.at.x, t.z - f.at.z) > 90) { this.spawnFish(t.x, t.z); return; }
    const threats = [...this.guests.filter((g) => g.water).map((g) => ({ x: g.base.x, y: g.base.y, z: g.base.z, r: g.radius })), ...(this.world?.water && this.world ? [{ x: this.world.base.x, y: this.world.base.y, z: this.world.base.z, r: this.mainR * this.sized }] : [])];
    f.fleeing = stepFish(f.list, f.schools, { water: (a, b) => gen.waterAt(a, b), ground: (a, b) => gen.groundAt(a, b) }, threats, dt, f.r);
    this.placeFish();
    this.dirty = true;
  }
  /** Tests: how many fish, how many fleeing, and the worst one out of the water (blocks over the surface; ≤ 0 = all in it). */
  fishState(): { count: number; schools: number; fleeing: number; worstOut: number; underBed: number } | null {
    const f = this.fish, gen = this.gen;
    if (!f || !gen) return null;
    let worst = -Infinity, under = 0;
    for (const x of f.list) { const top = gen.waterAt(x.p[0], x.p[2]); worst = Math.max(worst, top === null ? 99 : x.p[1] - top); if (x.p[1] < gen.groundAt(x.p[0], x.p[2])) under++; }
    return { count: f.list.length, schools: f.schools.length, fleeing: f.fleeing, worstOut: Math.round(worst * 100) / 100, underBed: under };
  }

  /** Any model of the sandbox as a foe (to fight, chase or flee). */
  foe(id: string): Foe | null {
    if (id === "main") {
      if (!this.world) return null;
      return {
        id: "main", at: () => (this.world ? this.world.base.clone() : null), radius: () => this.mainR * this.sized, hurt: (by, blow) => this.hurtMain(by, blow), dead: () => this.status.dead,
        fighter: () => { const f = this.mainFighter(); return f ? this.shaped("main", f) : null; }, parts: () => this.mainNow().parts,
        dodge: (from) => { const w = this.world; if (!w) return; const nx = w.base.x - from.x, nz = w.base.z - from.z, n = Math.max(1e-6, Math.hypot(nx, nz)); this.mainKnock[0] += (-nz / n) * 3; this.mainKnock[1] += (nx / n) * 3; },
      };
    }
    const g = this.guest(id);
    return g ? {
      id, at: () => (this.guests.includes(g) ? g.base.clone() : null), radius: () => g.radius, hurt: (by, blow) => g.hurt(by, blow?.part, blow), dead: () => g.status.dead,
      /* Not fighting: it stands ready (it can still dodge or block). */
      fighter: () => g.fighter ? this.shaped(id, g.fighter) : this.shaped(id, { ...makeFighter({ id, name: g.name + " " + g.url, x: g.base.x, z: g.base.z, heading: g.heading, r: g.radius, walk: 0, hp: g.status.hp, maxHp: g.status.maxHp, fear: 0.2, anger: 0.4 }, () => 0.5), phase: g.status.dead ? "dead" as const : "circle" as const }),
      parts: () => g.parts(), dodge: (from) => g.dodge(from),
    } : null;
  }
  /** The nearest other model alive (null: it is alone). */
  nearest(id: string): string | null {
    const me = this.whereIs(id);
    if (!me) return null;
    let best: string | null = null, d = Infinity;
    for (const o of ["main", ...this.guests.map((g) => g.id)]) {
      if (o === id) continue;
      const at = this.whereIs(o), f = this.foe(o);
      if (!at || !f || f.dead()) continue;
      const k = Math.hypot(at[0] - me[0], at[2] - me[2]);
      if (k < d) { d = k; best = o; }
    }
    return best;
  }

  private mainTask: { kind: "fight" | "chase" | "flee"; foe: Foe; left: number; strike: number; winding?: boolean } | null = null;
  /** J (03:28: "if i click on something while on its pane it should attack and try to kill it"). */
  attack(id: string, target: string, kind: "fight" | "chase" | "flee" = "fight"): boolean {
    const foe = this.foe(target);
    if (!foe || target === id) return false;
    if (id !== "main") { const g = this.guest(id); if (!g || g.status.dead) return false; g.go(kind, foe); return true; }
    if (!this.life || this.status.dead) return false;
    this.mainTask = { kind, foe, left: kind === "fight" ? 60 : kind === "chase" ? 14 : 9, strike: 0 };
    this.dirty = true;
    return true;
  }
  /** The first model's fight, chase or flee, each frame (its life walks it; strikes are layered on). */
  private stepMainTask(dt: number) {
    const T = this.mainTask, L = this.life, w = this.world;
    if (!T || !L || !w) return;
    T.left -= dt;
    const at = T.foe.at();
    if (!at || T.left <= 0 || this.status.dead || (T.kind !== "flee" && T.foe.dead())) { this.mainTask = null; this.mainWhy = at && T.foe.dead() ? `killed ${T.foe.id}` : ""; return; }
    const dx = at.x - w.base.x, dz = at.z - w.base.z, far = Math.hypot(dx, dz);
    /* 👁 SENSES: in reach when its striking part (facing the foe) is within its reach of the foe's body. */
    const meF = this.mainFighter(), themF = T.foe.fighter?.() ?? null;
    if (meF) this.shaped("main", meF);
    const reach = meF && themF ? reachNow(meF) : CONTACT, close = meF && themF ? closeGap(meF, themF) : far - this.mainR * this.sized - T.foe.radius();
    if (T.kind === "flee") { const k = 12 / Math.max(0.1, far); this.walkTo("main", w.base.x - dx * k, w.base.z - dz * k); this.mainWhy = `fleeing ${T.foe.id}`; return; }
    if (close > reach) { if (L.state !== "move" || !L.target || Math.hypot(L.target[0] - at.x, L.target[1] - at.z) > 1) this.walkTo("main", at.x, at.z); this.mainWhy = `${T.kind === "fight" ? "going for" : "chasing"} ${T.foe.id}`; return; }
    if (T.kind !== "fight") return;
    if (L.state === "move") this.lifeRest(30);
    L.heading += Math.max(-0.2, Math.min(0.2, turnTo(L.heading, Math.atan2(dx, dz))));
    /* ⚔ FIGHTS: in contact it winds up (slower the heavier), then the blow lands with knockback by mass. */
    const mass = massOf(this.mainR * this.sized), wind = windUpOf(mass);
    if (T.strike <= 0 && !T.winding) { T.winding = true; T.strike = wind; const s = clipFor("strike", (w.clips ?? []).map((c) => c.name)); if (s) this.layerClip(s); this.mainWhy = `winding up at ${T.foe.id}`; return; }
    T.strike -= dt;
    if (T.strike <= 0 && T.winding) {
      T.winding = false; T.strike = 0.4 + wind * 0.6;
      const them = T.foe.fighter?.(), tm = them?.mass ?? massOf(T.foe.radius()), n = Math.max(1e-6, far);
      /* 👁 SENSES: the blow lands only if its striking part touches the foe's body now (it may have moved away). */
      const me = this.mainFighter(); if (me) { this.shaped("main", me); me.heading = Math.atan2(dx, dz); }
      const touch = me && them ? contactOf(me, them) : null, gap = touch ? touch.gap : close;
      if (me && them && gap > reachNow(me)) { this.fightEvent({ kind: "whiff", from: "main", to: T.foe.id, at: tipOf(me) }); this.mainWhy = "missed"; return; }
      const e: Extract<FightEvent, { kind: "hit" }> = { kind: "hit", from: "main", to: T.foe.id, at: me ? tipOf(me) : [w.base.x + (dx / n) * (n - T.foe.radius()), w.base.z + (dz / n) * (n - T.foe.radius())], gap, damage: Math.round((1.5 + 2.5 * Math.cbrt(mass)) * TUNE.damage * 10) / 10, knock: knockOf(mass, tm) * TUNE.knock, dir: [dx / n, dz / n], mass, speed: 1, blocked: false, ...(touch ? { at3: touch.at.map((v) => Math.round(v * 1000) / 1000) as V3c } : {}) };
      this.fightEvent(e);
      const parts = T.foe.parts?.() ?? [];
      const killed = T.foe.hurt(e.damage, { from: "main", part: parts.length ? parts[Math.floor(Math.random() * parts.length)] : undefined, hit: e });
      if (killed) this.fightEvent({ kind: "death", from: "main", to: T.foe.id, at: [at.x, at.z] });
      this.mainWhy = killed ? `killed ${T.foe.id}` : `hit ${T.foe.id}`;
    }
  }
  private mainWhy = "";
  /** The first model's mind (in a generated world); held while a scenario, a task or a click drives it. */
  private mainMind: Mind | null = null;
  private mainHold = 0;
  private mainWas = "rest";
  private mainLook: THREE.Vector3 | null = null;
  private stepMainMind(t: number) {
    const L = this.life, w = this.world;
    if (!L || !w) return;
    if (!this.mainMind) this.mainMind = new Mind(natureOf(w.look.name || "creature", this.mainR), rng(41));
    const M = this.mainMind;
    if (!this.guests.length) this.othersNow = this.sandboxOthers();
    const arrived = this.mainWas === "move" && L.state === "rest";
    this.mainWas = L.state;
    if (this.mainTask || this.fallMain) { M.held = true; return; }
    if (this.mainHold > 0) { this.mainHold -= t; if (arrived) this.mainHold = 0; M.tick(t, this.mainSense()); if (this.mainHold > 0) return; this.mainScene = ""; M.left = 0; }
    M.held = false;
    const c = M.tick(t, this.mainSense(), arrived);
    if (c) this.mainEnact(c);
  }
  private mainSense() {
    const w = this.world!, me = this.mainR * this.sized, L = this.life!;
    const list = this.othersNow.filter((o) => o.id !== "main" && !o.dead);
    const near = (o: Other, d: number) => Math.hypot(o.at.x - w.base.x, o.at.z - w.base.z) < d;
    const names = w.clips.map((c) => c.name);
    return { prey: list.some((o) => o.radius < me * 1.3 && near(o, 60)), threat: list.some((o) => o.hunter > 0.5 && o.radius > me * 1.5 && near(o, 14 + o.radius * 2)), kin: false, canEat: !!clipFor("eat", names), canSleep: L.sort.rests.length > 0, canMove: L.sort.moves.length > 0 };
  }
  private mainEnact(c: Choice) {
    const L = this.life!, w = this.world!, names = w.clips.map((x) => x.name);
    this.mainWhy = c.why; this.mainLook = null;
    const list = this.othersNow.filter((o) => o.id !== "main" && !o.dead);
    const dist = (o: Other) => Math.hypot(o.at.x - w.base.x, o.at.z - w.base.z);
    const me = this.mainR * this.sized;
    switch (c.action) {
      case "wander": this.lifeMove(); return;
      case "explore": this.lifeMove(); if (L.target) L.target = [w.base.x + (L.target[0] - w.base.x) * 2.2, w.base.z + (L.target[1] - w.base.z) * 2.2]; return;
      case "rest": this.lifeRest(c.seconds); return;
      case "sleep": this.lifeRest(c.seconds, clipFor("sleep", names) ?? undefined); return;
      case "look": { this.lifeRest(c.seconds); const a = L.r() * Math.PI * 2; this.mainLook = new THREE.Vector3(w.base.x + Math.sin(a) * 10, w.base.y + 1, w.base.z + Math.cos(a) * 10); return; }
      case "eat": { const e = clipFor("eat", names); this.lifeRest(c.seconds); if (e) this.layerClip(e); this.mainMind?.feel("ate"); return; }
      case "hunt": case "flee": {
        const o = list.filter((x) => (c.action === "hunt" ? x.radius < me * 1.3 : x.hunter > 0.5 && x.radius > me * 1.2)).sort((a, b) => dist(a) - dist(b))[0];
        if (!o || !this.attack("main", o.id, c.action === "hunt" ? "fight" : "flee")) { this.lifeMove(); return; }
        if (this.mainTask) this.mainTask.left = c.seconds;
        this.mainWhy = c.why + ` (${o.name})`;
        return;
      }
      case "follow": this.lifeMove(); return;
    }
  }
  private mainScene = "";
  private fallMain: { from: number; vy: number } | null = null;
  /** The first model's scenario (the guests have their own, `Guest.doScene`). */
  doScene(id: string, s: Scene, part?: string): boolean {
    if (id !== "main") {
      const g = this.guest(id);
      if (!g) return false;
      const near = s === "fight" || s === "chase" || s === "flee" ? this.nearest(id) : null;
      g.doScene(s, { part, foe: near ? this.foe(near) : null });
      return true;
    }
    const L = this.life, w = this.world;
    if (!L || !w) return false;
    const names = w.clips.map((c) => c.name);
    if (s !== "die" && this.status.dead) this.revive();
    this.mainScene = s;
    this.mainHold = s === "sleep" ? 14 : 6;
    if (s === "die") { if (!this.status.dead) { this.status.hp = 0; this.status.dead = true; this.flashHurt(); w.hurtAt = performance.now(); this.dieNow(); } this.mainWhy = "you pressed Dying"; }
    else if (s === "hurt") { this.hurt(); this.mainWhy = `hit on the ${(part ?? "body").toLowerCase()}`; }
    else if (s === "fall") { const g = this.groundAt(w.base.x, w.base.z) ?? w.base.y; this.fallMain = { from: g + 24, vy: 0 }; w.base.y = g + 24; L.target = null; this.lifeRest(30); this.mainWhy = "dropped from 24 blocks"; }
    else if (s === "eat") { const c = clipFor("eat", names); if (c) this.doClip(c); this.mainWhy = "eating"; }
    else if (s === "sleep") { const c = clipFor("sleep", names); this.lifeRest(14, c ?? undefined); this.mainWhy = "sleeping"; }
    else { const n = this.nearest("main"); if (!n) { this.mainWhy = `no one near to ${s}`; return false; } this.attack("main", n, s); }
    this.dirty = true;
    return true;
  }
  /** A fall of the first model, each frame: down at Minecraft's pull, the fall damage when it lands. */
  private stepMainFall(dt: number) {
    const F = this.fallMain, w = this.world;
    if (!F || !w) return;
    F.vy -= 32 * dt; w.base.y += F.vy * dt;
    const g = this.groundAt(w.base.x, w.base.z) ?? 0;
    if (w.base.y > g) return;
    w.base.y = g; this.fallMain = null;
    const dmg = Math.max(0, Math.floor(F.from - g - 3));
    this.mainWhy = `fell ${Math.round(F.from - g)} blocks: ${dmg} damage`;
    for (let k = dmg; k > 0 && !this.status.dead; k -= 4) this.hurt();
    if (this.status.dead) this.mainWhy += ", it died";
  }
  /** What the first model is up to (the pane's line): its scenario or task, and why. */
  mainNow(): { scene: string; why: string; foe: string | null; parts: string[]; headYaw: number | null; needs: Record<string, number> | null; action: string | null; log: { t: number; action: string; why: string }[] } {
    const nodes: string[] = [];
    this.world?.look.traverse((o) => { if (o.name) nodes.push(o.name); });
    return { scene: this.mainTask?.kind ?? this.mainScene, why: this.status.dead ? "dead" : this.mainWhy, foe: this.mainTask?.foe.id ?? null, parts: bodyParts(nodes), headYaw: this.mainHead?.head ? Math.round(this.mainHead.yaw * 100) / 100 : null, needs: this.mainMind?.now() ?? null, action: this.mainTask?.kind ?? this.mainMind?.action ?? null, log: this.mainMind?.log.slice(-40) ?? [] };
  }

  /**
   * 🌊 SIMVIEW3 (J, 03:32: "i want to see the status of what its thinking"): a small label over each creature with what
   * it is thinking now ("hungry 0.80 → hunt"); the pane's "Thoughts over them" turns them off.
   */
  private thoughts = true;
  private labels = new Map<string, HTMLDivElement>();
  setThoughts(on: boolean) { this.thoughts = on; if (!on) { for (const d of this.labels.values()) d.remove(); this.labels.clear(); } this.dirty = true; }
  thoughtsOn(): boolean { return this.thoughts; }
  /**
   * 🔮 FABLEVIEW (measured 2 Dec: 450 ms of every 10 s went on asking the page where the canvas is, every frame, which
   * forces a layout each time): where the canvas sits in its host, read at most twice a second and after a resize.
   */
  private canvasAt: { t: number; left: number; top: number; width: number; height: number } | null = null;
  private canvasBox(): { left: number; top: number; width: number; height: number } {
    const now = performance.now();
    if (!this.canvasAt || now - this.canvasAt.t > 500) {
      const r = this.renderer.domElement.getBoundingClientRect(), h = this.host.getBoundingClientRect();
      this.canvasAt = { t: now, left: r.left - h.left, top: r.top - h.top, width: r.width, height: r.height };
    }
    return this.canvasAt;
  }
  private drawThoughts() {
    const w = this.world;
    if (!w || !this.gen) return;
    const r = this.canvasBox();
    /* 🖼 SHOWCASE (J, 2 Dec ~22:50: "make it look like a actual in game minecraft name tag right over its head"): each
       tag sits just above the top of the creature's body, over its head, and is drawn like the game's: a see-through
       dark box, white text with its shadow, always facing you, smaller the further it is (its own size in blocks). */
    const all: { id: string; at: THREE.Vector3; text: string }[] = [];
    const lift = (v: THREE.Vector3 | null, fb: THREE.Vector3, up: number) => (v ? v.setY(v.y + 0.25) : fb.clone().setY(fb.y + up));
    const spot = (_id: string, f: () => THREE.Vector3 | null, fb: THREE.Vector3, up: number) => lift(f(), fb, up);
    all.push({ id: "main", at: spot("main", () => (this.root ? tagSpot(this.root, w.look, w.props) : null), w.base, Math.max(1.5, this.mainR * this.sized * 1.8)), text: this.status.dead ? "dead" : this.mainWhy || "waking up" });
    for (const g of this.guests) all.push({ id: g.id, at: spot(g.id, () => g.tagAt(), g.base, Math.max(1.5, g.radius * 1.8)), text: g.thinks() });
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const seen = new Set<string>();
    for (const m of all) {
      seen.add(m.id);
      let d = this.labels.get(m.id);
      if (!d) {
        d = document.createElement("div");
        d.dataset.thought = m.id;
        d.dataset.nametag = "";
        d.style.cssText = "position:absolute;pointer-events:none;transform:translate(-50%,-100%);padding:0.1em 0.3em 0;border-radius:0;background:rgba(0,0,0,.25);color:#fff;font-family:Monocraft,Minecraftia,'Courier New',monospace;font-weight:700;line-height:1.15;text-shadow:0.1em 0.1em 0 #3f3f3f;white-space:nowrap;z-index:3";
        this.host.appendChild(d);
        this.labels.set(m.id, d);
      }
      const dist = this.camera.position.distanceTo(m.at);
      const p = m.at.clone().project(this.camera);
      /* the game's tag is a fixed size in the world (~0.3 block of text): it shrinks with distance, kept readable */
      const px = Math.max(8, Math.min(22, (0.3 / (2 * Math.max(0.1, dist) * Math.tan(fov / 2))) * r.height * 2.2));
      const behind = p.z > 1 || p.z < -1;
      d.style.display = behind ? "none" : "block";
      d.style.fontSize = `${px.toFixed(1)}px`;
      d.style.left = `${r.left + ((p.x + 1) / 2) * r.width}px`;
      d.style.top = `${r.top + ((1 - p.y) / 2) * r.height}px`;
      if (d.textContent !== m.text) d.textContent = m.text;
    }
    for (const [id, d] of this.labels) if (!seen.has(id)) { d.remove(); this.labels.delete(id); }
  }

  /** 🖼 SHOWCASE (tests): the water being drawn (colour, see-through, both sides, tinted per block, has sides) and each
   *  name tag's bottom against the top of its creature on screen (px; + = above), with its font size. */
  showcaseState() {
    const meshes: THREE.Mesh[] = [];
    this.gen?.group.traverse((o) => { if (/water/.test(o.name) && (o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    const water = meshes.slice(0, 1).map((m) => { const mat = m.material as THREE.MeshStandardMaterial; return { name: m.name, color: "#" + mat.color.getHexString(), opacity: mat.opacity, both: mat.side === THREE.DoubleSide, tinted: !!(m as THREE.InstancedMesh).instanceColor, sides: m.geometry.type === "BoxGeometry" }; })[0] ?? null;
    const r = this.renderer.domElement.getBoundingClientRect(), h = this.host.getBoundingClientRect();
    const tops: Record<string, number | null> = {};
    const w = this.world;
    const onScreen = (v: THREE.Vector3 | null) => { if (!v) return null; const p = v.clone().project(this.camera); return r.top - h.top + ((1 - p.y) / 2) * r.height; };
    if (w && this.root) tops.main = onScreen(tagSpot(this.root, w.look, w.props));
    for (const g of this.guests) tops[g.id] = onScreen(g.tagAt());
    const tags = [...this.labels].map(([id, d]) => ({ id, text: d.textContent, nametag: d.dataset.nametag !== undefined, font: parseFloat(d.style.fontSize), bottom: parseFloat(d.style.top), top: tops[id] ?? null, bg: d.style.background, radius: d.style.borderRadius }));
    return { water, place: this.gen instanceof PlaceWorld ? this.gen.id : null, tags };
  }

  /** 🏠 HUB 5: in a scene, play this one clip of the file (looping); the bar's time and scrubber follow it. */
  playOnly(name: string) {
    /* 🌊 SIMVIEW (J: "when I press one of the animations in the panel it does it like it's doing it in game, along with whatever it's doing"). */
    if (this.life) { this.doClip(name); return; }
    const w = this.world;
    /* 🎬 SIMONE: outside a scene too, so a file with several clips (walk, threat, crush …) plays one at a time. */
    const c = (w?.clips ?? this.allClips).find((x) => x.name === name);
    if (!c || !this.mixer) return;
    this.mixer.stopAllAction();
    this.clips = [c];
    this.mixer.clipAction(c).reset().setLoop(THREE.LoopRepeat, Infinity).play();
    this.mixer.update(0);
    this.paused = false;
    if (w) w.look.getWorldPosition(w.last);
    this.dirty = true;
  }

  /**
   * 🐙 KRAKENVIEW: one animation with all its parts (every clip named `key` or `key|part`, clipGroups.ts), looping
   * together: what "Kill quick bite" means when the export split it into one clip per moving part.
   */
  playGroup(key: string) {
    const w = this.world;
    const cs = (w?.clips ?? this.allClips).filter((x) => groupKey(x.name) === key);
    if (!cs.length || !this.mixer) return;
    if (cs.length === 1) return this.playOnly(cs[0]!.name);
    this.mixer.stopAllAction();
    this.clips = cs;
    for (const c of cs) this.mixer.clipAction(c).reset().setLoop(THREE.LoopRepeat, Infinity).play();
    this.mixer.update(0);
    this.paused = false;
    if (w) w.look.getWorldPosition(w.last);
    this.dirty = true;
  }

  /** 🎬 SIMONE: every clip of the file again, together (as it opens). */
  playAll() {
    if (!this.mixer || this.world) return;
    this.mixer.stopAllAction();
    this.clips = [...this.allClips];
    for (const c of this.clips) this.mixer.clipAction(c).reset().setLoop(THREE.LoopRepeat, Infinity).play();
    this.mixer.update(0);
    this.dirty = true;
  }

  /** 🎬 SIMONE: the file's clips, and which play now (the pane). */
  clipList(): { name: string; duration: number; running: boolean }[] {
    const on = this.runningNames();
    return (this.world?.clips ?? this.allClips).map((c) => ({ name: c.name, duration: c.duration, running: on.has(c.name) }));
  }

  /** What plays now, by name: the base clip and every act layered on it. */
  private runningNames(): Set<string> {
    const s = new Set(this.clips.map((c) => c.name));
    if (this.life) for (const n of this.life.layers.keys()) s.add(n);
    return s;
  }

  /**
   * 🌊 SIMVIEW: starts the creature's life in its world. The node that carries its travel is `<name>_motion` (else the
   * body's top node); each clip's travel is read off that node's track, so the brain knows which clips move it, how fast
   * and which way its front is. No clips: nothing to live by, it stays as the file has it.
   */
  private startLife(floor: boolean) {
    const w = this.world, root = this.root;
    this.life = null;
    if (!w || !root || !this.mixer || !w.clips.length) return;
    const prefix = (w.look.name.split("_")[0] ?? "").toLowerCase();
    let motion: THREE.Object3D | null = null;
    if (prefix) root.traverse((o) => { if (!motion && o.name.toLowerCase() === `${prefix}_motion`) motion = o; });
    if (!motion) { let o: THREE.Object3D = w.look; while (o.parent && o.parent !== root) o = o.parent; motion = o; }
    const mName = THREE.PropertyBinding.sanitizeNodeName((motion as THREE.Object3D).name);
    const facts: ClipFacts[] = w.clips.map((c) => {
      const v = c.tracks.find((t) => t.name === `${mName}.position`)?.values;
      const n = v ? v.length / 3 : 0;
      return { name: c.name, duration: c.duration, travel: v && n > 1 ? [v[(n - 1) * 3]! - v[0]!, v[(n - 1) * 3 + 1]! - v[1]!, v[(n - 1) * 3 + 2]! - v[2]!] : [0, 0, 0] };
    });
    const sort = sortClips(facts);
    if (!sort.moves.length && !sort.rests.length) return;
    const span = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    const forward = sort.forward ?? 0;
    const seed = [...this.name].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) ^ Math.floor(performance.now());
    this.mixer.stopAllAction();
    this.life = {
      r: rng(seed), sort, motion: mName, floor, home: w.base.clone(), reach: Math.min(40, Math.max(8, Math.max(span.x, span.z) * 2.5)),
      forward, heading: forward, speed: 0, state: "rest", target: null, restLeft: 1.5, actLeft: 4, base: null, baseName: "",
      inPlace: new Map(), layer: new THREE.AnimationMixer(root), layers: new Map(), auto: true, travelled: 0,
    };
    this.lifeRest(1.5);
  }

  /** A clip played where the creature is: its travel and heading taken off (the brain moves and turns it). */
  private inPlaceOf(name: string): THREE.AnimationClip | null {
    const L = this.life, c = this.world?.clips.find((x) => x.name === name);
    if (!L || !c) return null;
    if (!L.inPlace.has(name)) {
      const k = c.clone();
      k.tracks = k.tracks.filter((t) => t.name !== `${L.motion}.quaternion`).map((t) => {
        if (t.name !== `${L.motion}.position`) return t;
        const v = t.values.slice();
        for (let i = 3; i < v.length; i += 3) { v[i] = v[0]!; v[i + 2] = v[2]!; }
        const nt = t.clone(); nt.values = v; return nt;
      });
      L.inPlace.set(name, k);
    }
    return L.inPlace.get(name)!;
  }

  /** The base clip, faded in over what it was doing. */
  private setBase(name: string) {
    const L = this.life, clip = this.inPlaceOf(name);
    if (!L || !clip || !this.mixer) return;
    const next = this.mixer.clipAction(clip);
    if (L.base !== next) {
      next.reset().setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(1);
      next.fadeIn(L.base ? 0.5 : 0).play();
      if (L.base) L.base.fadeOut(0.5);
      L.base = next;
    }
    L.baseName = name;
    this.clips = [clip];
  }

  private lifeMove(name?: string) {
    const L = this.life, w = this.world;
    if (!L || !w) return;
    if (this.status.dead) return;
    const m = name ?? (fastMove(this.status.mood) ? moveFor(L.sort.moves, L.sort.speed, true) : L.r() < 0.7 ? [...L.sort.moves].sort((a, b) => (L.sort.speed[a] ?? 0) - (L.sort.speed[b] ?? 0))[0] : pick(L.r, L.sort.moves));
    if (!m) { this.lifeRest(); return; }
    L.state = "move";
    L.speed = (L.sort.speed[m] ?? 1) * speedBy(this.status.mood);
    /* An endless world: each leg sets off from where it is, so it roams on (never walks off: the ground is made as it goes). */
    if (this.gen) L.home.copy(w.base);
    L.target = wanderTo(L.r, L.home.toArray(), w.base.toArray(), { min: w.bounds.min, max: w.bounds.max }, w.margin + 1, L.reach);
    this.setBase(m);
  }

  private lifeRest(seconds?: number, name?: string) {
    const L = this.life;
    if (!L) return;
    const r = name ?? pick(L.r, L.sort.rests);
    if (!r) { this.lifeMove(); return; }
    L.state = "rest";
    L.target = null;
    L.restLeft = seconds ?? restBy(this.status.mood, restFor(L.r));
    this.setBase(r);
  }

  /**
   * 🌊 SIMVIEW: an act ON TOP of what the creature is doing, where it is (J: "eating while moving … multiple behaviours
   * and animations at once"): its travel taken off, parts it never moves left alone, and while it travels its legs left
   * to the walk. It plays once and fades, and the creature carries on. Several at once mix where they share a part.
   */
  private layerClip(name: string) {
    const L = this.life, c = this.world?.clips.find((x) => x.name === name);
    if (!L || !c) return;
    const old = L.layers.get(name);
    if (old) { old.stop(); L.layer.uncacheAction(old.getClip()); L.layers.delete(name); }
    const moving = L.state === "move";
    const k = c.clone();
    k.tracks = k.tracks.filter((t) => {
      const node = t.name.slice(0, t.name.lastIndexOf("."));
      if (node === L.motion || (moving && isLimb(node))) return false;
      const v = t.values, s = t.getValueSize();
      for (let i = s; i < v.length; i++) if (Math.abs(v[i]! - v[i % s]!) > 1e-4) return true;
      return false;
    });
    const a = L.layer.clipAction(k);
    a.reset().setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = false;
    a.fadeIn(0.25).play();
    L.layers.set(name, a);
    this.dirty = true;
  }

  /** A clip pressed in the pane: a move or a rest becomes what it does now; anything else is layered on top. */
  doClip(name: string) {
    const L = this.life, c = this.world?.clips.find((x) => x.name === name);
    if (!L || !c) return;
    const kind = kindOf({ name, duration: c.duration, travel: [0, 0, 0] });
    if (L.sort.moves.includes(name)) this.lifeMove(name);
    else if (L.sort.rests.includes(name) && kind !== "act") this.lifeRest(8, name);
    else this.layerClip(name);
    this.paused = false;
    this.dirty = true;
  }

  /** Each frame: the brain walks, turns and rests the creature; acts come on their own now and then; the layers play on top. */
  private stepLife(dt: number) {
    const L = this.life, w = this.world, root = this.root;
    if (!L || !w || !root || this.status.dead) return;
    const pace = this.mixer?.timeScale ?? 1, t = dt * pace;
    if (L.state === "move" && L.target) {
      const p = w.base, dx = L.target[0] - p.x, dz = L.target[1] - p.z, far = Math.hypot(dx, dz);
      if (far < 1.2) this.lifeRest();
      else {
        /* J: "models should act according to their size": travel scales with the size, a big one turns slower. */
        const turn = turnTo(L.heading, Math.atan2(dx, dz)), most = (1.3 * t) / Math.sqrt(this.sized);
        L.heading += Math.max(-most, Math.min(most, turn));
        const go = L.speed * this.sized * t * (Math.abs(turn) > 1.2 ? 0.35 : 1);
        p.x += Math.sin(L.heading) * go; p.z += Math.cos(L.heading) * go;
        L.travelled += go;
        if (L.floor && !this.fallMain) { const g = this.groundAt(p.x, p.z); if (g !== null) p.y += (g - p.y) * Math.min(1, t * 6); }
      }
    } else if (L.auto && !this.gen) { L.restLeft -= t; if (L.restLeft <= 0) this.lifeMove(); }
    /* 🌊 SIMVIEW3 part B: in a generated world it lives by its mind (needs, a weighted random pick, why). */
    if (L.auto && this.gen) this.stepMainMind(t);
    if (L.auto && !this.gen) {
      L.actLeft -= t;
      if (L.actLeft <= 0) { L.actLeft = actBy(this.status.mood, actAfter(L.r)); const a = pick(L.r, L.sort.acts); if (a && !L.layers.size) this.layerClip(a); }
    }
    root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), L.heading - L.forward);
    /* The layers blend from the pose the base just put on (not the file's rest pose), so a fade never snaps to a T-pose. */
    if (L.layers.size) {
      for (const b of (L.layer as unknown as { _bindings: { saveOriginalState(): void }[] })._bindings) b.saveOriginalState();
      L.layer.timeScale = pace;
      L.layer.update(dt);
      for (const [n, a] of [...L.layers]) {
        const d = a.getClip().duration;
        if (!a.isRunning() && a.time >= d - 1e-3) { a.stop(); L.layer.uncacheAction(a.getClip()); L.layers.delete(n); }
        else if (a.time > d - 0.3 && a.getEffectiveWeight() >= 1) a.fadeOut(0.3);
      }
    }
    this.dirty = true;
  }

  /* ------------------------------------------------------------------ 🌊 SIMVIEW2 step 0: the sandbox's other models */

  private guests: Guest[] = [];
  private guestChain: Promise<unknown> = Promise.resolve();
  /** The first model's radius on the ground at size 1 (set with its world). */
  private mainR = 1;
  /** How far the first model's origin is lifted so its lowest foot stands on the ground (at size 1). */
  private footLift = 0;
  /** Its lowest foot's height above the ground under it now (tests: 0 = standing on it). */
  feetNow(): number | null {
    const w = this.world, root = this.root;
    if (!w || !root || !this.gen) return null;
    const g = this.gen.groundAt(w.base.x, w.base.z);
    return Math.round((root.position.y + footGap(root, w.look, w.props) - g) * 100) / 100;
  }
  /** Each guest's lowest foot above the ground (tests). */
  /** 🦶 GROUNDUP (tests): where the first model's loop and each guest's clip are (seconds). */
  clipTimes() { const f = this.followId; this.followId = "main"; const main = this.timeline()?.time ?? null; this.followId = f; return { main, guests: Object.fromEntries(this.guests.map((g) => [g.id, g.clipTime()?.time ?? null])), all: this.rewindAll }; }
  /** 🦶 GROUNDUP (tests): each one's lowest contact above the ground under that part, measured on the pose drawn now. */
  contacts(): { main: number | null; guests: Record<string, { gap: number | null; inWater: boolean; state: string; doing: string; hop: number }> } {
    const ground = (x: number, z: number) => this.groundAt(x, z), w = this.world, r = (v: number | null) => (v === null ? null : Math.round(v * 100) / 100);
    return { main: w && this.root ? r(contactGap(this.root, w.look, w.props, ground)) : null, guests: Object.fromEntries(this.guests.map((g) => [g.id, { gap: r(g.contact(ground)), inWater: g.inWater(ground), state: g.state, doing: g.stateNow().doing, hop: Math.round((g.fighter?.y ?? 0) * 100) / 100 }])) };
  }
  guestFeet(): Record<string, number | null> { return Object.fromEntries(this.guests.map((g) => [g.id, g.feet((x, z) => this.groundAt(x, z))])); }
  /** The model the camera goes with: "main" or a guest's id (the one selected in the pane). */
  private followId = "main";

  /**
   * J (2 Dec ~01:00: "each round just put all of the models into the same sandbox"): the other models of the sandbox, in
   * the same world as this one, each alive. A guest whose file changed (Swap) keeps its place, heading and size; new ones
   * stand in a row beside the first, each its own width apart. A model with no world gets the land one first.
   * Calls run one after another, so a quick add then remove never leaves a stray. Returns what did not load.
   */
  setGuests(list: { id: string; name: string; url: string; floor: boolean; y: number; water?: boolean }[]): Promise<string[]> {
    const run = this.guestChain.then(() => this.applyGuests(list));
    this.guestChain = run.catch(() => {});
    return run;
  }

  private async applyGuests(list: { id: string; name: string; url: string; floor: boolean; y: number; water?: boolean }[]): Promise<string[]> {
    if (!this.root || this.disposed) return [];
    if (list.length && !this.world) await this.setWorld({ envUrl: "", water: false, anchor: [0, 0, 0], floor: true, person: [4, 0, 4], look: "_root" });
    const errors: string[] = [];
    const want = new Map(list.map((g) => [g.id, g]));
    const kept = new Map<string, { x: number; z: number; heading: number; size: number }>();
    for (const g of [...this.guests]) {
      const w = want.get(g.id);
      if (w && w.url === g.url) continue;
      if (w) kept.set(g.id, { x: g.base.x, z: g.base.z, heading: g.heading, size: g.size });
      g.dispose();
      this.guests = this.guests.filter((x) => x !== g);
    }
    const ground = (x: number, z: number) => this.groundAt(x, z);
    const fresh = list.filter((w) => !this.guests.some((g) => g.id === w.id));
    const loaded = await Promise.all(fresh.map((w) => Guest.load(w.id, w.name, w.url, { floor: w.floor, y: w.y, water: w.water }).catch((e) => { errors.push(`${w.name}: ${(e as Error).message}`); return null; })));
    if (this.disposed) { for (const g of loaded) g?.dispose(); return errors; }
    const added: Guest[] = [];
    for (const g of loaded) {
      if (!g) continue;
      this.scene.add(g.root);
      this.sun.dress(g.root);
      this.guests.push(g);
      const gen = this.gen;
      if (gen) g.wet = { water: (x, z) => gen.waterAt(x, z), nearest: (x, z, deep) => gen.nearestWater(x, z, deep) };
      const first = this.startClips.get(g.id);
      if (first) { this.startClips.delete(g.id); window.setTimeout(() => g.play(first), 60); }
      /* 🌊 SIMVIEW3 (J: "size needs to be saved"): the size J last gave this model, in any sandbox. */
      const saved = savedSize(g.url);
      if (saved) g.setSize(saved);
      const k = kept.get(g.id);
      if (k) { g.setSize(k.size); g.heading = k.heading; g.place(k.x, k.z, ground); } else added.push(g);
    }
    const firstFill = this.guests.length === added.length && added.length > 0;
    const order = (id: string) => list.findIndex((x) => x.id === id);
    this.guests.sort((a, b) => order(a.id) - order(b.id));
    if (added.length) {
      const w = this.world;
      const sp = spots([this.mainR * this.sized, ...this.guests.map((g) => g.radius)], 2, w ? { x: w.base.x, z: w.base.z } : { x: 0, z: 0 });
      /* 🌊 SIMVIEW3 (J, 03:24: "it should add it to the sandbox were in"): one model added later stands near where you look. */
      const t = this.controls.target;
      this.guests.forEach((g, i) => {
        if (!added.includes(g)) return;
        let x = firstFill ? sp[i + 1]!.x : t.x + (this.r01() - 0.5) * 6, z = firstFill ? sp[i + 1]!.z : t.z + (this.r01() - 0.5) * 6;
        /* J (03:21: "when swimming it needs to be placed in water, we need this 1 to 1"): a creature of the water starts in it. */
        if (g.water && this.gen) { const wet = this.gen.nearestWater(x, z, Math.min(4, Math.max(2, g.radius * 0.5))); if (wet) [x, z] = wet; }
        else if (this.gen) [x, z] = this.gen.nearestDry(x, z);
        g.place(x, z, ground);
      });
      /* The far plane and the light reach the whole row. */
      const far = Math.max(...sp.map((s) => Math.hypot(s.x - (w?.base.x ?? 0), s.z - (w?.base.z ?? 0)))) + 20;
      this.whole.radius = Math.max(this.whole.radius, far);
      this.controls.maxDistance = Math.max(this.controls.maxDistance, far * 3);
      /* A sandbox just filled: the camera steps back (same angle) until the whole row is in view. */
      if (firstFill) {
        const xs = sp.map((s, i) => [s.x - (i ? this.guests[i - 1]!.radius : this.mainR * this.sized), s.x + (i ? this.guests[i - 1]!.radius : this.mainR * this.sized)]).flat();
        const lo = Math.min(...xs), hi = Math.max(...xs), mid = (lo + hi) / 2;
        const half = (hi - lo) / 2, fov = (this.camera.fov * Math.PI) / 180;
        const need = (half * 1.15) / Math.tan(Math.atan(Math.tan(fov / 2) * this.camera.aspect));
        const t = this.controls.target, dir = this.camera.position.clone().sub(t).normalize();
        t.set(mid, t.y, sp[0]!.z);
        this.camera.position.copy(t).addScaledVector(dir, Math.max(need, this.camera.position.distanceTo(t)));
      }
    }
    this.sun.stale = true;
    this.dirty = true;
    return errors;
  }

  /** Each frame: every guest lives a step, then no two models stand inside each other (J: "they never overlap"). */
  /** Every model of the sandbox as a mind sees it (worked out once a frame). */
  private othersNow: Other[] = [];
  private hunterOf = new Map<string, number>();
  private sandboxOthers(): Other[] {
    const w = this.world, out: Other[] = [];
    const hunter = (key: string, name: string, r: number) => { let h = this.hunterOf.get(key); if (h === undefined) { h = natureOf(name, r).hunter; this.hunterOf.set(key, h); } return h; };
    if (w) { const n = w.look.name || "main"; out.push({ id: "main", name: n, at: w.base.clone(), radius: this.mainR * this.sized, dead: this.status.dead, hunter: hunter("main:" + n, n, this.mainR) }); }
    for (const g of this.guests) out.push({ id: g.id, name: g.name, at: g.base.clone(), radius: g.radius, dead: g.status.dead, hunter: hunter(g.id + g.url, g.name + " " + g.url, g.radius) });
    return out;
  }

  private stepGuests(dt: number) {
    const ground = (x: number, z: number) => this.groundAt(x, z);
    this.othersNow = this.sandboxOthers();
    const led = this.followId === "main" ? null : this.guest(this.followId);
    const from = led ? led.base.clone() : null;
    const sel = this.followId;
    /* 👁 SENSES: each notices only what it sees, hears or feels; a fighter strikes with its real striking part. */
    this.feedShapes();
    for (const g of this.guests) { g.lookAt = g.id === sel ? () => this.camera.position : null; g.others = () => this.perceivedBy(g.id); g.foeOf ??= (id) => this.foe(id); g.step(dt, ground); }
    const w = this.world;
    /* ⚔ FIGHTS: what they sent out (hits, dodges, footfalls) shakes the camera and rings out; the first model is carried
       by a knockback; bodies that touch are pushed apart by weight (the lighter further), never through each other. */
    for (const g of this.guests) { for (const e of g.events) this.fightEvent(e); g.events.length = 0; }
    if (w && (this.mainKnock[0] || this.mainKnock[1])) {
      w.base.x += this.mainKnock[0] * dt; w.base.z += this.mainKnock[1] * dt;
      const k = Math.exp(-dt * 4); this.mainKnock[0] *= k; this.mainKnock[1] *= k;
      if (Math.hypot(this.mainKnock[0], this.mainKnock[1]) < 0.02) this.mainKnock = [0, 0];
    }
    {
      const all: { x: number; z: number; r: number; m: number; set: (x: number, z: number) => void }[] = [
        ...(w ? [{ x: w.base.x, z: w.base.z, r: this.apartR("main", this.mainR * this.sized), m: this.life ? massOf(this.mainR * this.sized) : 1e9, set: (x: number, z: number) => { w.base.x = x; w.base.z = z; } }] : []),
        ...this.guests.map((g) => ({ x: g.base.x, z: g.base.z, r: this.apartR(g.id, g.radius), m: g.mass, set: (x: number, z: number) => { g.base.x = x; g.base.z = z; if (g.fighter) { g.fighter.x = x; g.fighter.z = z; } } })),
      ];
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i]!, b = all[j]!, dx = b.x - a.x, dz = b.z - a.z, d = Math.max(1e-6, Math.hypot(dx, dz)), over = a.r + b.r - d;
        if (over <= 0) continue;
        const wa = b.m / (a.m + b.m), wb = 1 - wa;
        a.x -= (dx / d) * over * wa; a.z -= (dz / d) * over * wa; b.x += (dx / d) * over * wb; b.z += (dz / d) * over * wb;
        a.set(a.x, a.z); b.set(b.x, b.z);
      }
    }
    this.stepTeams(dt);
    const bodies: Body[] = [...(w ? [{ x: w.base.x, z: w.base.z, r: this.apartR("main", this.mainR * this.sized), fixed: !this.life }] : []), ...this.guests.map((g) => ({ x: g.base.x, z: g.base.z, r: this.apartR(g.id, g.radius) }))];
    if (separate(bodies)) {
      let i = 0;
      if (w) { const b = bodies[i++]!; w.base.x = b.x; w.base.z = b.z; }
      for (const g of this.guests) { const b = bodies[i++]!; g.base.x = b.x; g.base.z = b.z; g.root.position.x = b.x; g.root.position.z = b.z; }
    }
    this.touchApart();
    /* The camera goes with the selected guest as it goes with the first model (only what it travels, not its sway). */
    if (led && from && !this.flyer?.on) { const d = led.base.clone().sub(from); this.camera.position.add(d); this.controls.target.add(d); }
    this.record(dt);
    this.dirty = true;
  }

  /* ⚔ FIGHTS ─────────────────────────────────────────────────────────────────────────────────────────────────────────
     J (2 Dec): "give me good fights". J (1 Dec): "I need a camera shake setting and a radius around each mob that shows
     not only how far it can see, hear, but also how far it can be heard and the strength of the waves of the camera
     shake based on its movements". The engine is `creatures/fight.ts`; here: the shake, the rings and waves, who fights
     whom (a matchup, a brawl), slow motion and a replay of the last hit. */
  private mainKnock: [number, number] = [0, 0];
  private shakeMode: ShakeMode = (() => { try { const v = localStorage.getItem("polio.sandbox.shake.v1"); return (SHAKE_MODES as string[]).includes(v ?? "") ? (v as ShakeMode) : "full"; } catch { return "full"; } })();
  private shakeAmp = 0;
  private shakeT = 0;
  private shakeOff = new THREE.Vector3();
  private fightLog: (FightEvent & { t: number; shake: number; dist: number })[] = [];
  private fightClock = 0;
  private slowBy = 1;
  private ringIds = new Set<string>();
  private ringGroup: THREE.Group | null = null;
  private ringMeshes = new Map<string, THREE.LineLoop[]>();
  private waves: { mesh: THREE.Mesh; age: number; life: number; reach: number }[] = [];
  private teams = new Map<string, string>();
  private teamLeft = 0;
  private frames: ReplayFrame[] = [];
  private lastHitAt: number | null = null;
  private replaying: { from: number; to: number; at: number; end: ReplayFrame; pause: number; freeze: boolean; marked: boolean } | null = null;
  /** 🥊 CONTACT: the last hit as it landed: where the part met the flesh, which way it knocked and how far the body really slid. */
  private lastHit: { t: number; from: string; to: string; at3: V3c; dir: [number, number]; knock: number; gap: number; slid: number | null } | null = null;
  private hitMarks: THREE.Group | null = null;

  /** Starts the loop if it had stopped (a still view), without losing the clock of a running one. */
  private wakeFights() { if (!this.raf) this.wakeLoop(); this.isDirty = true; }
  /** Camera shake: off, low or full (kept for every sandbox). */
  setShake(mode: ShakeMode) { this.shakeMode = mode; try { localStorage.setItem("polio.sandbox.shake.v1", mode); } catch { /* private window */ } this.wakeFights(); }
  shake(): ShakeMode { return this.shakeMode; }
  /** Slow motion (a quarter speed) on or off. */
  setSlow(on: boolean) { this.slowBy = on ? 0.25 : 1; this.wakeFights(); }
  slow(): boolean { return this.slowBy < 1; }
  /** Rings round one creature ("main" or a guest id), or every one ("all"). */
  setRings(id: string, on: boolean) {
    const ids = id === "all" ? ["main", ...this.guests.map((g) => g.id)] : [id];
    for (const x of ids) if (on) this.ringIds.add(x); else this.ringIds.delete(x);
    if (!on && id === "all") this.ringIds.clear();
    this.senseView?.keep(new Set(this.ringIds));
    this.wakeFights(); this.dirty = true;
  }
  ringsOn(): string[] { return [...this.ringIds]; }

  /* 👁 SENSES ─────────────────────────────────────────────────────────────────────────────────────────────────────────
     J (2 Dec): sight cones from each eye, a hearing sphere from the ear, all 3D and draggable; strikes only when the
     striking part touches the other's body; every ring and range in one Settings. The maths: creatures/senses.ts; the
     model reading: sensesBody.ts; the volumes and handles: sensesView.ts. */
  private senseOver: Record<string, SenseOverride> = (() => { try { setTune(JSON.parse(localStorage.getItem("polio.sandbox.tune.v1") ?? "{}") as Partial<Tune>); return JSON.parse(localStorage.getItem("polio.sandbox.senses.v1") ?? "{}") as Record<string, SenseOverride>; } catch { return {}; } })();
  private senseView: SenseView | null = null;
  private shapes = new Map<string, { at: number; shape: Shape; senses: Senses }>();
  private senseClock = 0;
  /** A creature of the sandbox as the senses need it. */
  private creatureOf(id: string): { root: THREE.Object3D; at: THREE.Vector3; heading: number; headYaw: number; r: number; name: string; key: string; skip: (o: THREE.Object3D) => boolean; speed: number } | null {
    const w = this.world;
    if (id === "main") {
      if (!w) return null;
      const name = w.look.name || "creature";
      return { root: w.look, at: w.base, heading: this.life?.heading ?? 0, headYaw: this.mainHead?.yaw ?? 0, r: this.mainR * this.sized, name, key: "main:" + name, skip: (o) => w.props.includes(o) || STAGE_PIECE.test(o.name), speed: this.life?.state === "move" ? 1.5 : 0 };
    }
    const g = this.guest(id);
    if (!g) return null;
    const own = g as unknown as { headLook?: { yaw: number }; props?: THREE.Object3D[] };
    return { root: g.root, at: g.base, heading: g.heading, headYaw: own.headLook?.yaw ?? 0, r: g.radius, name: g.name + " " + g.url, key: g.id, skip: (o) => !!own.props?.includes(o) || STAGE_PIECE.test(o.name), speed: g.speedNow() };
  }
  /** Its shape and senses now (worked out each frame while it shows them or fights; else four times a second). */
  private shapeNow(id: string, fresh = false): { shape: Shape; senses: Senses } | null {
    const had = this.shapes.get(id);
    if (had && (had.at === this.senseClock || (!fresh && this.senseClock - had.at < 0.25))) return had;
    const c = this.creatureOf(id);
    if (!c) return null;
    const senses = sensesOf(c.name, c.r, this.senseOver[c.key]);
    const shape = shapeOf(rigOf(c.root, c.skip), c.root, c.at, c.heading, c.headYaw, senses.axis, c.r);
    const v = { at: this.senseClock, shape, senses };
    this.shapes.set(id, v);
    return v;
  }
  /** A fighter with its striking part, reach and body from the model (fight.ts strikes part to body). */
  private shaped<F extends Fighter>(id: string, f: F): F {
    const s = this.shapeNow(id, true);
    if (s) {
      f.tip = s.shape.tip; f.reach = s.senses.reach; f.body = s.shape.body;
      /* 🥊 CONTACT: its striking part's height and its body as capsules off the bones now; the ground under it. */
      const c = this.creatureOf(id);
      f.tipY = s.shape.tipY; f.caps = s.shape.caps.length ? s.shape.caps : undefined; f.grips = s.shape.grips || /snake|boa|crocodil|crab|shark|spider|cat/i.test(s.senses.species); f.gy = (c?.at.y ?? 0) - (f.y ?? 0);
    }
    return f;
  }
  /** Who `id` notices now: in either sight cone, inside its hearing and the other's sound, or felt through the ground. */
  private perceivedBy(id: string): Other[] {
    const me = this.shapeNow(id);
    if (!me) return this.othersNow;
    return this.othersNow.filter((o) => {
      if (o.id === id) return true;
      const c = this.creatureOf(o.id), sh = this.shapeNow(o.id);
      const at: V3 = sh ? [o.at.x, o.at.y + sh.shape.headY * 0.5, o.at.z] : [o.at.x, o.at.y, o.at.z];
      return perceive({ eyes: me.shape.eyes, ear: me.shape.ear, feet: me.shape.feet, s: me.senses }, { at, r: sh?.shape.core ?? o.radius, heard: ringsOf(o.radius, c?.speed ?? 0).heard, moving: (c?.speed ?? 0) > 0.1 }).any;
    });
  }
  /** Each frame: the fighters get their striking part and body. */
  private feedShapes() {
    this.senseClock += 1;
    for (const g of this.guests) if (g.fighter) this.shaped(g.id, g.fighter);
  }
  /** How far apart two bodies are held: in a fight, their narrower sides (so they can touch); else their whole width. */
  private apartR(id: string, r: number): number {
    /* 🥊 CONTACT: a body read off its model is held apart by its flesh (`touchApart`), in a fight or not; the circle
       only keeps its narrow core from stacking. */
    const s = this.shapeNow(id);
    if (s?.shape.caps.length) return Math.min(r, s.shape.core);
    const busy = id === "main" ? this.mainTask?.kind === "fight" : !!this.guest(id)?.fighter;
    return busy ? Math.min(r, s?.shape.core ?? r) : r;
  }
  /**
   * 🥊 CONTACT (J: "they dont touch eachother"): every two bodies held apart where their flesh meets in 3D (capsules
   * round the bones), so they touch, coil and bite at real distance and nothing passes through; then a fighter that
   * just landed a hit keeps its grip on the other.
   */
  private touchApart() {
    const w = this.world;
    /* Their bodies as they are posed now (the step just moved and animated them). */
    this.senseClock += 1;
    type B = { id: string; x: number; z: number; r: number; gy: number; y: number; heading: number; caps: Cap[]; mass: number; set: (x: number, z: number) => void };
    const all: B[] = [];
    const add = (id: string, at: THREE.Vector3, r: number, heading: number, mass: number, set: (x: number, z: number) => void) => {
      const s = this.shapeNow(id);
      if (s?.shape.caps.length) all.push({ id, x: at.x, z: at.z, r, gy: at.y, y: 0, heading, caps: s.shape.caps, mass, set });
    };
    if (w) add("main", w.base, this.mainR * this.sized, this.life?.heading ?? 0, this.life ? massOf(this.mainR * this.sized) : 1e9, (x, z) => { w.base.x = x; w.base.z = z; });
    for (const g of this.guests) add(g.id, g.base, g.radius, g.heading, g.mass, (x, z) => { g.base.x = x; g.base.z = z; g.root.position.x = x; g.root.position.z = z; if (g.fighter) { g.fighter.x = x; g.fighter.z = z; } });
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i]!, b = all[j]!;
      if (Math.hypot(b.x - a.x, b.z - a.z) > a.r + b.r + 0.5) continue;
      const ax = a.x, az = a.z, bx = b.x, bz = b.z;
      separateBodies(a, b);
      if (a.x !== ax || a.z !== az) a.set(a.x, a.z);
      if (b.x !== bx || b.z !== bz) b.set(b.x, b.z);
    }
    for (const g of this.guests) {
      const f = g.fighter, them = g.foe?.fighter?.();
      if (!f?.hold || !them) continue;
      this.shaped(g.id, f); f.x = g.base.x; f.z = g.base.z;
      if (holdOn(f, them)) { g.base.x = f.x; g.base.z = f.z; g.root.position.x = f.x; g.root.position.z = f.z; }
    }
  }
  /** One creature's senses, for its pane and the tests: the values, the species' own, where the handles are (screen). */
  senseState(id: string) {
    const s = this.shapeNow(id, true), c = this.creatureOf(id);
    if (!s || !c) return null;
    const hs = this.senseView?.handleAt(id) ?? null, rect = this.renderer.domElement.getBoundingClientRect();
    const screen = (p: V3) => { const v = new THREE.Vector3(...p).project(this.camera); return [Math.round(rect.left + ((v.x + 1) / 2) * rect.width), Math.round(rect.top + ((1 - v.y) / 2) * rect.height)]; };
    const r2 = (v: number) => Math.round(v * 100) / 100;
    return {
      id, ...s.senses, own: this.senseOver[c.key] ?? {}, species0: sensesDefault(c.name, c.r), tune: { ...TUNE },
      eyes: s.shape.eyes.map((e) => ({ at: e.at.map(r2), dir: e.dir.map(r2) })), ear: s.shape.ear.map(r2), tipAt: s.shape.tipAt.map(r2), tip: s.shape.tip.map(r2), core: r2(s.shape.core), parts: s.shape.body.length,
      eyeScreen: screen(s.shape.eyes[0]!.at), heading: r2(c.heading), headYaw: r2(c.headYaw),
      handles: hs ? Object.fromEntries(Object.entries(hs).map(([k, p]) => [k, { at: p.map(r2), screen: screen(p) }])) : null,
      notices: this.perceivedBy(id).filter((o) => o.id !== id).map((o) => o.id),
    };
  }
  /** J's own values for one creature (null: back to its species'); saved for the sandbox. */
  setSense(id: string, o: SenseOverride | null) {
    const c = this.creatureOf(id);
    if (!c) return;
    if (o === null) delete this.senseOver[c.key];
    else { const n = { ...this.senseOver[c.key], ...o }; for (const k of Object.keys(n) as (keyof SenseOverride)[]) if (!(typeof n[k] === "number" && isFinite(n[k]!))) delete n[k]; this.senseOver[c.key] = n; }
    try { localStorage.setItem("polio.sandbox.senses.v1", JSON.stringify(this.senseOver)); } catch { /* this visit only */ }
    this.shapes.delete(id); this.wakeFights(); this.dirty = true;
  }
  /** The Fights panel's Settings (null: back to Minecraft's). */
  setTuning(t: Partial<Tune> | null) {
    if (t === null) setTune(MC_TUNE); else setTune(t);
    try { localStorage.setItem("polio.sandbox.tune.v1", JSON.stringify(TUNE)); } catch { /* this visit only */ }
    this.shapes.clear(); this.wakeFights(); this.dirty = true;
  }
  tuning(): Tune { return { ...TUNE }; }
  /** A drag in the view: the value comes after the Settings' multiplier, J's own value is before it. */
  private senseDragged(id: string, kind: DragKind, value: number) {
    const k = kind === "see" ? TUNE.sight : kind === "hear" ? TUNE.hearing : kind === "reach" ? TUNE.reach : 1;
    this.setSense(id, { [kind]: Math.round((value / Math.max(0.01, k)) * 100) / 100 });
  }
  /** The camera on a creature's eyes from above and behind (the tests, before a real drag). */
  lookAtSense(id: string) {
    const s = this.shapeNow(id, true);
    if (!s) return false;
    const e = new THREE.Vector3(...s.shape.eyes[0]!.at), d = Math.max(6, s.senses.see * 1.6);
    this.controls.target.copy(e);
    this.camera.position.copy(e).add(new THREE.Vector3(0, d * 0.9, -d * 0.6));
    this.camera.lookAt(e); this.camera.updateMatrixWorld(); this.controls.update(); this.dirty = true;
    return true;
  }
  /** The tests drag a handle to a world point the same way the pointer does. */
  dragSense(id: string, kind: DragKind, p: V3): number | null {
    const v = this.senseView?.valueAt(id, kind, p) ?? null;
    if (v !== null) this.senseDragged(id, kind, v);
    return v;
  }
  /** Each frame with rings on: every shown creature's volumes. */
  private drawSenses() {
    if (!this.senseView) this.senseView = new SenseView(this.scene, this.camera, this.renderer.domElement, this.controls, (id, k, v) => this.senseDragged(id, k, v));
    const shown = new Set<string>();
    for (const id of this.ringIds) {
      const s = this.shapeNow(id, true), c = this.creatureOf(id);
      if (!s || !c) continue;
      const rings = ringsOf(c.r, c.speed);
      this.senseView.draw(id, s.shape, s.senses, rings.heard, s.senses.feel);
      shown.add(id);
    }
    this.senseView.keep(shown);
  }

  /** What the first model is in a fight (it has no fight engine of its own: it stands ready, so it can still dodge). */
  private mainFighter(): Fighter | null {
    const w = this.world;
    if (!w) return null;
    const r = this.mainR * this.sized;
    return { ...makeFighter({ id: "main", name: w.look.name || "creature", x: w.base.x, z: w.base.z, heading: this.life?.heading ?? 0, r, walk: 0, hp: this.status.hp, maxHp: this.status.maxHp, fear: 0.15, anger: 0.5 }, () => 0.5), phase: this.status.dead ? "dead" : this.mainTask?.winding ? "windup" : "circle" };
  }
  /** A blow on the first model: health, the knockback, and (not busy) it turns on the one that hit it. */
  private hurtMain(by: number, blow?: Blow): boolean {
    if (blow?.hit) { this.mainKnock[0] += blow.hit.dir[0] * blow.hit.knock; this.mainKnock[1] += blow.hit.dir[1] * blow.hit.knock; }
    this.hurt(by);
    if (!this.status.dead && blow && !this.mainTask && this.life) { this.attack("main", blow.from); this.mainWhy = `hit by ${blow.from}: fighting back`; }
    return this.status.dead;
  }

  /** One thing a fight sent out: a camera shake by its weight and distance, a wave on the ground, the log. */
  private fightEvent(e: FightEvent) {
    const y = this.groundAt(e.at[0], e.at[1]) ?? this.world?.base.y ?? 0;
    const p = new THREE.Vector3(e.at[0], y, e.at[1]), dist = p.distanceTo(this.camera.position);
    let amp = 0;
    if (e.kind === "hit") amp = shakeAt(e.mass, e.speed, dist, "hit", this.shakeMode);
    else if (e.kind === "step") amp = shakeAt(e.mass, e.speed, dist, "step", this.shakeMode);
    else if (e.kind === "death") amp = shakeAt(massOf(this.radiusOf(e.to)), 2, dist, "hit", this.shakeMode) * 0.8;
    this.shakeAmp = Math.min(1.5, Math.max(this.shakeAmp, amp));
    if (e.kind === "hit" || e.kind === "death" || (e.kind === "step" && e.mass > 0.6)) this.wave(p, e.kind === "step" ? e.mass : e.kind === "hit" ? e.mass : massOf(this.radiusOf(e.to)), e.kind === "step" ? 0.45 : 1);
    if (e.kind === "hit") {
      this.lastHitAt = this.fightClock; this.damageLabel(p, e.damage, !!e.crit);
      const a3: V3c = e.at3 ?? [e.at[0], y + this.radiusOf(e.to) * 0.5, e.at[1]];
      this.lastHit = { t: this.fightClock, from: e.from, to: e.to, at3: a3, dir: e.dir, knock: e.knock, gap: Math.round(e.gap * 1000) / 1000, slid: null };
    }
    if (e.kind === "fall") this.damageLabel(p, e.damage, false);
    this.fightLog.push({ ...e, t: Math.round(this.fightClock * 100) / 100, shake: Math.round(amp * 1000) / 1000, dist: Math.round(dist * 10) / 10 });
    if (this.fightLog.length > 200) this.fightLog.splice(0, this.fightLog.length - 200);
  }
  /** ⚔ FIGHTS 2: the damage of a hit, as a number and in hearts, rising over where it landed and fading (1.2 s). */
  private damageLabel(at: THREE.Vector3, dmg: number, crit: boolean) {
    const r = this.renderer.domElement.getBoundingClientRect(), h = this.host.getBoundingClientRect();
    const p = at.clone().project(this.camera);
    if (p.z > 1 || p.z < -1) return;
    const d = document.createElement("div");
    d.dataset.dmg = String(dmg);
    d.textContent = `${crit ? "✦ " : ""}−${dmg} (${Math.round((dmg / 2) * 10) / 10}♥)`;
    d.style.cssText = `position:absolute;pointer-events:none;transform:translate(-50%,-100%);left:${r.left - h.left + ((p.x + 1) / 2) * r.width}px;top:${r.top - h.top + ((1 - p.y) / 2) * r.height}px;padding:1px 6px;border-radius:6px;background:rgba(40,0,0,.7);color:${crit ? "#ffd479" : "#ff6b6b"};font:800 13px Inter,system-ui,sans-serif;white-space:nowrap;z-index:4;transition:transform 1.2s ease-out,opacity 1.2s ease-in`;
    this.host.appendChild(d);
    requestAnimationFrame(() => { d.style.transform = "translate(-50%,-180%)"; d.style.opacity = "0"; });
    window.setTimeout(() => d.remove(), 1300);
  }
  private radiusOf(id: string): number { return id === "main" ? this.mainR * this.sized : this.guest(id)?.radius ?? 1; }

  /** A shake wave: a ring on the ground that runs out to the mover's reach and fades. */
  private wave(at: THREE.Vector3, mass: number, strength: number) {
    const g = this.ringLayer();
    if (this.waves.length > 24) { const old = this.waves.shift()!; old.mesh.removeFromParent(); old.mesh.geometry.dispose(); (old.mesh.material as THREE.Material).dispose(); }
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), new THREE.MeshBasicMaterial({ color: strength >= 1 ? 0xff7a2a : 0xffc46b, transparent: true, opacity: 0.85 * strength, depthWrite: false, side: THREE.DoubleSide }));
    mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at).setY(at.y + 0.06); mesh.name = "sim_wave"; mesh.renderOrder = 5;
    g.add(mesh);
    this.waves.push({ mesh, age: 0, life: 0.5 + 0.25 * Math.cbrt(mass), reach: waveOf(mass) });
  }
  private ringLayer(): THREE.Group {
    if (!this.ringGroup) { this.ringGroup = new THREE.Group(); this.ringGroup.name = "sim_rings"; this.scene.add(this.ringGroup); }
    return this.ringGroup;
  }
  private static RING_LOOK: [keyof ReturnType<typeof ringsOf>, number][] = [["sees", 0x7fd4ff], ["hears", 0x5dffa8], ["heard", 0xffd479], ["wave", 0xff7a2a]];
  /** Each frame: the rings round the creatures that show them, the waves growing and fading, the shake dying away. */
  private drawFightRings(dt: number) {
    const g = this.ringLayer(), w = this.world;
    /* 👁 SENSES: 3D sight cones, hearing and sound spheres, the ground field and the reach (sensesView.ts). */
    this.drawSenses();
    for (const [id, loops] of this.ringMeshes) if (!this.ringIds.has(id)) { for (const l of loops) { l.removeFromParent(); l.geometry.dispose(); (l.material as THREE.Material).dispose(); } this.ringMeshes.delete(id); }
    for (const id of [] as string[]) {
      const gg = id === "main" ? null : this.guest(id);
      const at = id === "main" ? w?.base : gg?.base;
      if (!at || (id !== "main" && !gg)) continue;
      const r = id === "main" ? this.mainR * this.sized : gg!.radius, speed = id === "main" ? (this.life?.state === "move" ? 1.5 : 0) : gg!.speedNow();
      const radii = ringsOf(r, speed);
      let loops = this.ringMeshes.get(id);
      if (!loops) {
        const circle = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => new THREE.Vector3(Math.sin((i / 96) * Math.PI * 2), 0, Math.cos((i / 96) * Math.PI * 2))));
        loops = ModelStage.RING_LOOK.map(([k, color]) => { const l = new THREE.LineLoop(circle, new THREE.LineDashedMaterial({ color, transparent: true, opacity: k === "wave" ? 0.5 : 0.85, dashSize: 0.6, gapSize: 0.35, depthWrite: false })); l.name = `sim_ring_${k}`; l.renderOrder = 5; g.add(l); return l; });
        this.ringMeshes.set(id, loops);
      }
      ModelStage.RING_LOOK.forEach(([k], i) => { const l = loops![i]!; l.position.set(at.x, at.y + 0.08 + i * 0.02, at.z); l.scale.setScalar(radii[k]); l.userData.radius = radii[k]; });
    }
    for (const v of [...this.waves]) {
      v.age += dt;
      const k = Math.min(1, v.age / v.life);
      v.mesh.scale.setScalar(0.3 + v.reach * (1 - (1 - k) * (1 - k)));
      (v.mesh.material as THREE.MeshBasicMaterial).opacity *= Math.max(0, 1 - dt * 2.2);
      if (k >= 1) { v.mesh.removeFromParent(); v.mesh.geometry.dispose(); (v.mesh.material as THREE.Material).dispose(); this.waves.splice(this.waves.indexOf(v), 1); }
    }
    this.shakeT += dt;
    this.shakeAmp *= Math.exp(-dt * 5);
    if (this.shakeAmp < 0.001) this.shakeAmp = 0;
    this.dirty = true;
  }

  /** Any creatures against any others (each goes for the nearest of the other side); with no sides, everyone. */
  matchup(a: string[], b: string[]): boolean {
    this.teams.clear();
    for (const x of a) this.teams.set(x, "A");
    for (const x of b) if (!this.teams.has(x)) this.teams.set(x, "B");
    this.teamLeft = 0;
    this.stepTeams(1);
    this.wakeFights();
    return a.length > 0 && b.length > 0;
  }
  /** J's "Brawl": everyone present, each for itself. */
  brawl(): number {
    const ids = [...(this.world ? ["main"] : []), ...this.guests.map((g) => g.id)];
    this.teams = new Map(ids.map((x) => [x, x]));
    this.teamLeft = 0;
    this.stepTeams(1);
    this.wakeFights();
    return ids.length;
  }
  /** Stops the matchup (they go back to their own minds when their fight ends). */
  stopFights() { this.teams.clear(); }
  /** Twice a second: a fighter of a side with no fight goes for the nearest of another side, until one side is left. */
  private stepTeams(dt: number) {
    if (!this.teams.size || (this.teamLeft -= dt) > 0) return;
    this.teamLeft = 0.5;
    const alive = [...this.teams.keys()].filter((id) => { const f = this.foe(id); return f && !f.dead(); });
    if (new Set(alive.map((id) => this.teams.get(id))).size < 2) { this.teams.clear(); return; }
    for (const id of alive) {
      const busy = id === "main" ? this.mainTask?.kind === "fight" : this.guest(id)?.task?.kind === "fight";
      if (busy) continue;
      const me = this.whereIs(id);
      if (!me) continue;
      let best: string | null = null, d = Infinity;
      for (const o of alive) {
        if (this.teams.get(o) === this.teams.get(id)) continue;
        const at = this.whereIs(o);
        const k = at ? Math.hypot(at[0] - me[0], at[2] - me[2]) : Infinity;
        if (k < d) { d = k; best = o; }
      }
      if (best && this.attack(id, best)) { const g = this.guest(id); if (g?.task) g.task.left = 300; if (id === "main" && this.mainTask) this.mainTask.left = 300; }
    }
  }

  /** The last few seconds, frame by frame (every creature's place and its clips' times), for the replay. */
  private record(dt: number) {
    this.fightClock += dt;
    if (!this.lastHitAt && !this.teams.size && !this.guests.some((g) => g.fighter)) { this.frames.length = 0; return; }
    const objs: { o: THREE.Object3D; mixer: THREE.AnimationMixer }[] = [...(this.root && this.mixer ? [{ o: this.root, mixer: this.mixer }] : []), ...this.guests.map((g) => ({ o: g.root, mixer: g.mixer }))];
    this.frames.push({ t: this.fightClock, poses: objs.map(({ o, mixer }) => ({ o, mixer, p: o.position.clone(), q: o.quaternion.clone(), acts: (mixer as unknown as { _actions: THREE.AnimationAction[] })._actions.filter((a) => a.isRunning() || a.getEffectiveWeight() > 0).map((a) => ({ a, time: a.time, w: a.getEffectiveWeight() })) })) });
    while (this.frames.length && this.frames[0]!.t < this.fightClock - 5) this.frames.shift();
  }
  /** Replays the last hit: 2.5 s before it to 1 s after, at a third of the speed, then back to now. */
  replayLastHit(o: { freeze?: boolean } = {}): boolean {
    if (this.lastHitAt === null || this.frames.length < 4 || this.replaying) return false;
    const end = this.frames[this.frames.length - 1]!;
    const from = Math.max(this.frames[0]!.t, this.lastHitAt - 2.5), to = Math.min(end.t, this.lastHitAt + 1);
    /* 🥊 CONTACT: how far the struck body really slid (its place at the hit to a second after), for the arrow. */
    const H = this.lastHit, obj = H ? (H.to === "main" ? this.root : this.guest(H.to)?.root) : null;
    if (H && obj) {
      const at = (t: number) => (this.frames.find((f) => f.t >= t) ?? end).poses.find((x) => x.o === obj)?.p;
      const p0 = at(H.t), p1 = at(Math.min(end.t, H.t + 1));
      if (p0 && p1) H.slid = Math.round(Math.hypot(p1.x - p0.x, p1.z - p0.z) * 100) / 100;
    }
    this.replaying = { from, to, at: from, end, pause: 0, freeze: !!o.freeze, marked: false };
    this.wakeFights();
    return true;
  }
  replayingNow(): boolean { return !!this.replaying; }
  /** Ends a replay now (a frozen one too) and puts the sandbox back as it is. */
  endReplay() { if (!this.replaying) return; this.pose(this.replaying.end); this.replaying = null; this.markHit(false); this.dirty = true; }
  private pose(f: ReplayFrame) {
    for (const x of f.poses) {
      x.o.position.copy(x.p); x.o.quaternion.copy(x.q);
      /* Only what played then shows (any other clip of it is weighed out). */
      const on = new Set(x.acts.map((a) => a.a));
      for (const a of (x.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions) if (!on.has(a)) a.setEffectiveWeight(0);
      for (const a of x.acts) { a.a.enabled = true; if (!a.a.isScheduled()) a.a.play(); a.a.time = a.time; a.a.setEffectiveWeight(a.w); }
      x.mixer.update(0);
    }
  }
  /** 🥊 CONTACT: the replay's marks at the hit: a spark where the part met the flesh and an arrow the way (and as far as) it knocked. */
  private markHit(on: boolean) {
    if (!on && this.hitView) { this.camera.position.copy(this.hitView.p); this.controls.target.copy(this.hitView.t); this.hitView = null; }
    if (this.hitMarks) { this.hitMarks.removeFromParent(); this.hitMarks.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); }); this.hitMarks = null; }
    const H = this.lastHit;
    if (!on || !H) return;
    const g = new THREE.Group(); g.name = "sim_hit_marks";
    const size = Math.max(0.25, 0.18 * this.radiusOf(H.to));
    const hot = (c: number, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false });
    const core = new THREE.Mesh(new THREE.SphereGeometry(size * 0.45, 16, 12), hot(0xffffff)); core.name = "sim_spark";
    const glow = new THREE.Mesh(new THREE.SphereGeometry(size, 20, 14), hot(0xffb030, 0.45));
    g.add(core, glow);
    /* Rays out of the spark (a star). */
    for (let i = 0; i < 10; i++) {
      const ray = new THREE.Mesh(new THREE.ConeGeometry(size * 0.12, size * 2.2, 6), hot(0xffd24a, 0.9));
      const a = (i / 10) * Math.PI * 2, b = (i % 2 ? 0.5 : -0.4);
      ray.position.set(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)).multiplyScalar(size * 1.4);
      ray.lookAt(new THREE.Vector3()); ray.rotateX(-Math.PI / 2);
      g.add(ray);
    }
    g.position.set(H.at3[0], H.at3[1], H.at3[2]);
    /* The knock: from the contact, the way the blow pushed, as long as the body really slid (at least its size). */
    const len = Math.max(size * 3, H.slid ?? H.knock * 4);
    const arrow = new THREE.ArrowHelper(new THREE.Vector3(H.dir[0], 0, H.dir[1]).normalize(), new THREE.Vector3(), len, 0xff3b30, Math.min(len * 0.35, size * 2.5), size * 1.2);
    arrow.name = "sim_knock_arrow";
    arrow.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) { m.depthTest = false; m.transparent = true; } o.renderOrder = 10; });
    g.add(arrow);
    g.traverse((o) => { o.renderOrder = 10; });
    this.scene.add(g);
    this.hitMarks = g;
    /* The view turns to the hit (moved, not swung: it keeps its angle) and goes back when the replay ends. */
    if (!this.flyer?.on) {
      this.hitView = { p: this.camera.position.clone(), t: this.controls.target.clone() };
      const d = g.position.clone().sub(this.controls.target), want = Math.max(4, 10 * size);
      this.camera.position.add(d); this.controls.target.copy(g.position);
      const off = this.camera.position.clone().sub(g.position), k = off.length();
      if (k > want) this.camera.position.copy(g.position).add(off.multiplyScalar(want / k));
    }
  }
  private hitView: { p: THREE.Vector3; t: THREE.Vector3 } | null = null;
  private stepReplay(dt: number) {
    const R = this.replaying!;
    /* 🥊 CONTACT: at the moment of the hit the replay holds (a second; or until asked, frozen) with its spark and arrow. */
    if (R.pause > 0) { R.pause -= dt; this.shakeAmp = 0; this.dirty = true; if (R.pause > 0) return; }
    R.at += dt / 3;
    if (!R.marked && this.lastHitAt !== null && R.at >= this.lastHitAt) {
      R.marked = true; R.at = this.lastHitAt; R.pause = R.freeze ? Infinity : 1.2;
      this.pose(this.frames.find((x) => x.t >= R.at) ?? R.end); this.markHit(true); this.dirty = true; return;
    }
    if (R.at >= R.to) { this.pose(R.end); this.replaying = null; this.markHit(false); this.dirty = true; return; }
    const f = this.frames.find((x) => x.t >= R.at) ?? R.end;
    this.pose(f);
    this.shakeAmp = 0;
    this.dirty = true;
  }

  /** 🥊 CONTACT: each fighter's flesh gap to its foe now (3D; negative overlaps), whether it holds on, its capsules and head pitch. */
  private contactNow() {
    const r3 = (v: number) => Math.round(v * 1000) / 1000;
    return this.guests.filter((g) => g.fighter && g.foe).map((g) => {
      const f = this.shaped(g.id, g.fighter!), them = g.foe!.fighter?.(), s = this.shapeNow(g.id);
      return { id: g.id, foe: g.foe!.id, gap: them ? r3(fleshGap(f, them)) : null, part: them ? r3(contactOf(f, them).gap) : null, hold: r3(f.hold ?? 0), phase: f.phase, caps: f.caps?.length ?? 0, onGround: f.onGround && (them?.onGround ?? true), pitch: r3(s?.shape.pitch ?? 0), tipY: r3(f.tipY ?? 0) };
    });
  }
  /** The fights now (tests and the pane): each fighter, the shake, the rings drawn, the last events. */
  fightState() {
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const ring = (id: string) => { if (!this.ringIds.has(id)) return null; const s = this.shapeNow(id), c = this.creatureOf(id); if (!s || !c) return null; const k = ringsOf(c.r, c.speed); return { sees: s.senses.see, half: s.senses.half, hears: s.senses.hear, heard: k.heard, wave: k.wave, feel: s.senses.feel, reach: s.senses.reach }; };
    return {
      shake: this.shakeMode, shakeNow: r2(this.shakeAmp), slow: this.slowBy < 1, replaying: !!this.replaying, teams: Object.fromEntries(this.teams),
      fighters: [...(this.world ? [{ id: "main", hp: this.status.hp, maxHp: this.status.maxHp, dead: this.status.dead, mass: r2(massOf(this.mainR * this.sized)), phase: this.mainTask?.kind === "fight" ? (this.mainTask.winding ? "windup" : "fight") : "", foe: this.mainTask?.foe.id ?? null, at: this.world.base.toArray().map(r2), r: r2(this.mainR * this.sized), rings: ring("main") }] : []),
        ...this.guests.map((g) => ({ id: g.id, hp: g.status.hp, maxHp: g.status.maxHp, dead: g.status.dead, mass: r2(g.mass), phase: g.fighter?.phase ?? "", foe: g.foe?.id ?? null, at: g.base.toArray().map(r2), r: r2(g.radius), rings: ring(g.id) }))],
      waves: this.waves.length, events: this.fightLog.slice(-60),
      lastHit: this.lastHit, marks: this.hitMarks ? { spark: this.hitMarks.position.toArray().map(r2), arrow: !!this.hitMarks.getObjectByName("sim_knock_arrow") } : null,
      contact: this.contactNow(),
    };
  }

  /** One guest, for its pane. */
  guest(id: string): Guest | null { return this.guests.find((g) => g.id === id) ?? null; }
  guestsState(): GuestState[] { return this.guests.map((g) => g.stateNow()); }
  /** The first model's radius on the ground now. */
  mainRadius(): number { return this.mainR * this.sized; }

  /** What is under the pointer: a model of the sandbox ("main" or a guest's id), else the spot on the ground. */
  who(clientX: number, clientY: number): { id: string } | { ground: [number, number] } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    let best: { id: string; d: number } | null = null;
    const all: { id: string; o: THREE.Object3D }[] = [...(this.root ? [{ id: "main", o: this.root }] : []), ...this.guests.map((g) => ({ id: g.id, o: g.root }))];
    for (const c of all) {
      const h = this.ray.intersectObject(c.o, true).find((x) => (x.object as THREE.Mesh).isMesh && x.object.visible);
      if (h && (!best || h.distance < best.d)) best = { id: c.id, d: h.distance };
    }
    if (best) return { id: best.id };
    const g = this.gen ? this.ray.intersectObject(this.gen.group, true)[0] : null;
    return g ? { ground: [g.point.x, g.point.z] } : null;
  }

  /** J (0g: "click on the sandbox on the floor and it will travel to it"): the model walks there with its own move. */
  walkTo(id: string, x: number, z: number): boolean {
    if (id !== "main") { const g = this.guest(id); if (!g) return false; const ok = g.walkTo(x, z); if (ok) { g.mind.held = true; g.why = "you sent it there"; } return ok; }
    this.mainHold = 30;
    this.mainWhy = "you sent it there";
    const L = this.life;
    if (!L || !L.sort.moves.length) return false;
    this.lifeMove();
    if (L.state !== "move") return false;
    L.target = [x, z];
    this.dirty = true;
    return true;
  }

  /**
   * 🦅 PLAYIN (J, 2 Dec 03:03: "I want to see where on the ground im pinging for the mob to travel to, other mobs should
   * try to get there too"): a marker on the ground where you sent it (a ring and a beam that fade), and every other
   * creature not fighting heads for a spot round it. Hands back how many set off.
   */
  private pingMark: { group: THREE.Group; left: number } | null = null;
  ping(id: string, x: number, z: number): number {
    let n = this.walkTo(id, x, z) ? 1 : 0;
    const y = this.groundAt(x, z) ?? this.world?.base.y ?? 0;
    const sender = id === "main" ? this.mainR * this.sized : this.guest(id)?.radius ?? 2;
    const r = Math.max(1.2, sender * 0.35);
    if (this.pingMark) { this.scene.remove(this.pingMark.group); this.pingMark.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
    const group = new THREE.Group();
    group.name = "sim_ping";
    const mat = () => new THREE.MeshBasicMaterial({ color: 0x8dffc4, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.8, r, 48), mat());
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(r * 0.18, 24), mat());
    dot.rotation.x = -Math.PI / 2;
    dot.position.y = 0.09;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.05, r * 0.05, r * 6, 8, 1, true), mat());
    beam.position.y = r * 3;
    group.add(ring, dot, beam);
    group.position.set(x, y, z);
    this.scene.add(group);
    this.pingMark = { group, left: 15 };
    /* The others: each to its own place on a circle round the spot (so they gather, not pile up). */
    const others = [...(id === "main" ? [] : ["main"]), ...this.guests.filter((g) => g.id !== id && !g.status.dead && !g.task).map((g) => g.id)];
    others.forEach((o, i) => {
      const or = o === "main" ? this.mainR * this.sized : this.guest(o)?.radius ?? 2;
      const a = (i / Math.max(1, others.length)) * Math.PI * 2, d = r + sender + or;
      if (this.walkTo(o, x + Math.cos(a) * d, z + Math.sin(a) * d)) n++;
    });
    this.isDirty = true;
    if (!this.raf) this.wakeLoop();
    return n;
  }
  pingState(): { at: number[]; left: number } | null { const p = this.pingMark; return p ? { at: p.group.position.toArray(), left: Math.round(p.left * 10) / 10 } : null; }
  private stepPing(dt: number) {
    const p = this.pingMark;
    if (!p) return;
    p.left -= dt;
    const fade = Math.max(0, Math.min(1, p.left / 3));
    p.group.children.forEach((c, i) => { ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.85 * fade; if (i === 0) c.scale.setScalar(1 + 0.08 * Math.sin(p.left * 6)); });
    this.isDirty = true;
    if (p.left <= 0) { this.scene.remove(p.group); p.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.pingMark = null; }
  }
  /**
   * 🦅 PLAYIN (J, 2 Dec 19:54: "dont force far away mobs to render, also the world should always be moving"): a creature
   * far from the camera is not drawn, but it goes on living (its mind, moves and fights still step).
   */
  static FAR_DRAW = 256;
  private farHidden = new Set<Guest>();
  private cullFar() {
    const c = this.camera.position;
    for (const g of this.guests) {
      const far = Math.hypot(g.base.x - c.x, g.base.z - c.z) > ModelStage.FAR_DRAW + g.radius * 3;
      if (far && g.root.visible) { g.root.visible = false; this.farHidden.add(g); }
      else if (!far && this.farHidden.has(g)) { g.root.visible = true; this.farHidden.delete(g); }
    }
  }
  farState(): { hidden: string[]; drawn: string[] } { return { hidden: [...this.farHidden].map((g) => g.id), drawn: this.guests.filter((g) => g.root.visible).map((g) => g.id) }; }

  /** Where a model of the sandbox stands now (the first one's ground point, a guest's base). */
  whereIs(id: string): [number, number, number] | null {
    if (id === "main") return this.world ? (this.world.base.toArray() as [number, number, number]) : null;
    const g = this.guest(id);
    return g ? (g.base.toArray() as [number, number, number]) : null;
  }

  /** The camera turns to look at one model of the sandbox (selecting it in the pane), keeping its angle and distance. */
  lookAtMember(id: string) {
    const at = this.whereIs(id);
    if (!at) return;
    this.followId = id;
    const lift = id === "main" ? 0 : Math.min(3, (this.guest(id)?.radius ?? 1) * 0.6);
    const d = new THREE.Vector3(at[0], at[1] + lift, at[2]).sub(this.controls.target);
    this.camera.position.add(d);
    this.controls.target.add(d);
    this.dirty = true;
  }

  /* ------------------------------------------------------------------ 🌊 SIMVIEW2: the Creatures room's statuses */

  private status: Status = freshStatus();
  statusNow(): Status { return { ...this.status }; }
  setMood(m: Mood) {
    this.status.mood = m;
    const L = this.life;
    if (L) { if (L.state === "rest") L.restLeft = Math.min(L.restLeft, restBy(m, 3)); L.actLeft = Math.min(L.actLeft, actBy(m, 4)); }
    this.dirty = true;
  }
  /** Its death clip once (it stays on the last frame), its life stopped; nothing more moves it. */
  private dieNow() {
    const L = this.life, w = this.world;
    if (!L || !w || !this.mixer) return;
    for (const a of L.layers.values()) a.stop();
    L.layers.clear();
    this.mixer.stopAllAction();
    L.base = null; L.target = null;
    const d = deathClip(w.clips.map((c) => c.name));
    const clip = d ? this.inPlaceOf(d) : null;
    if (clip) { const a = this.mixer.clipAction(clip).reset().setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); this.clips = [clip]; L.baseName = d!; }
    else L.baseName = "";
  }
  revive() {
    revive(this.status);
    const L = this.life;
    if (L) { this.mixer?.stopAllAction(); L.base = null; this.lifeRest(2); }
    this.dirty = true;
  }
  /**
   * 🌳 BIOMES (J, 2 Dec: "map the best parts of it and load in certain parts based on what i need"): the world becomes a
   * real place cut from the one Minecraft seed (null: back to the generated world). Every creature is set down again in
   * it: swimmers in its water, the rest on dry ground near the middle.
   */
  loadPlace(file: PlaceFile | null, kinds?: string[]): boolean {
    const w = this.world, root = this.root;
    if (!w || !root) return false;
    this.gen?.dispose();
    const gen = file ? new PlaceWorld(file, kinds) : new GenWorld(w.water ? "sea" : "land");
    this.gen = gen;
    this.scene.add(gen.group);
    w.env = gen.group;
    w.grounds.clear();
    gen.follow(0, 0);
    const spot = (water: boolean, x: number, z: number, deep = 2): [number, number] => (water ? gen.nearestWater(x, z, deep) : null) ?? gen.nearestDry(x, z);
    const [mx, mz] = spot(w.water, 0, 0, Math.min(4, Math.max(2, this.mainR * this.sized * 0.5)));
    const dx = mx - w.base.x, dz = mz - w.base.z;
    root.position.x += dx; root.position.z += dz;
    root.position.y = w.water ? root.position.y : gen.groundAt(mx, mz);
    w.base.set(mx, root.position.y, mz);
    w.last.add(new THREE.Vector3(dx, 0, dz));
    root.updateMatrixWorld(true);
    w.person.position.set(mx + 4, gen.groundAt(mx + 4, mz + 4), mz + 4);
    const ground = (x: number, z: number) => this.groundAt(x, z);
    this.guests.forEach((g, i) => {
      g.wet = { water: (x, z) => gen.waterAt(x, z), nearest: (x, z, deep) => gen.nearestWater(x, z, deep) };
      const a = (i + 1) * 2.4, r = 4 + i * 1.5;
      const [x, z] = spot(!!g.water, mx + Math.cos(a) * r, mz + Math.sin(a) * r, Math.min(4, Math.max(2, g.radius * 0.5)));
      g.place(x, z, ground);
    });
    if (this.life) this.life.home.copy(w.base);
    this.controls.target.set(mx, w.base.y + 1, mz);
    /* a view from above and aside, so the place shows round the creature (not a tree trunk in the face) */
    let over = w.base.y + 22;
    if (gen instanceof PlaceWorld) for (let t = 0; t <= 1; t += 0.1) over = Math.max(over, gen.place.topAt(mx + 24 * t, mz + 34 * t) + 8 + 6 * t);
    this.camera.position.set(mx + 24, over, mz + 34);
    w.follow = w.look.getWorldPosition(new THREE.Vector3()).toArray() as V3;
    this.whole.center.copy(this.controls.target);
    if (file) { this.whole.radius = Math.max(140, (gen as PlaceWorld).place.half * 1.6); this.controls.maxDistance = Math.max(this.controls.maxDistance, this.whole.radius * 2); }
    if (this.fish) this.spawnFish(mx, mz);
    this.sun.stale = true;
    this.dirty = true;
    return true;
  }
  /** 🌳 BIOMES: which real place is loaded (its id), or null for the generated world. */
  placeNow(): string | null { return this.gen instanceof PlaceWorld ? this.gen.id : null; }
  /** Tests: the loaded place's block census and the ground/water/depth at a spot. */
  placeState(x = 0, z = 0): { id: string; census: Record<string, number>; ground: number; water: number | null; depth: number; calls: number; mobs: ReturnType<PlaceWorld["mobs"]["state"]> } | null {
    const g = this.gen;
    if (!(g instanceof PlaceWorld)) return null;
    return { id: g.id, census: g.census(), ground: g.groundAt(x, z), water: g.waterAt(x, z), depth: g.place.depthAt(x, z), calls: g.stats().calls, mobs: g.mobs.state() };
  }

  /** J (2 Dec: "generate as big of an area as i need"): chunks out from the middle (1 = 96 blocks across … 12 = 800). */
  worldSize(): number | null { return this.gen?.radius ?? null; }
  setWorldSize(r: number) {
    const t = this.controls.target;
    if (this.gen?.setRadius(r, t.x, t.z)) { this.whole.radius = Math.max(140, (this.gen.radius * 2 + 1) * 32 * 0.75); this.controls.maxDistance = Math.max(this.controls.maxDistance, this.whole.radius * 2); this.sun.stale = true; this.dirty = true; }
  }

  /** 🌊 SIMVIEW: what the creature's life is doing now (tests, the pane). */
  lifeState(): { state: string; doing: string; layers: string[]; at: number[]; heading: number; travelled: number; moves: string[]; rests: string[]; acts: string[] } | null {
    const L = this.life, w = this.world;
    if (!L || !w) return null;
    return { state: L.state, doing: L.baseName, layers: [...L.layers.keys()], at: w.base.toArray().map((x) => Math.round(x * 100) / 100), heading: Math.round(L.heading * 100) / 100, travelled: Math.round(L.travelled * 100) / 100, moves: L.sort.moves, rests: L.sort.rests, acts: L.sort.acts };
  }

  /** 🌊 SIMVIEW (J: "this button is supposed to toggle shaders, it's making me look at the sun still"): shaded (sun, shadows, reflections) or plain light; the camera stays. */
  setShaders(on: boolean) {
    this.shaded = on;
    this.sun.light.castShadow = on;
    this.sun.light.intensity = on ? (this.floating ? 1.5 : 1.1) : 0.35;
    this.sun.disc.visible = on;
    this.scene.environmentIntensity = on ? (this.floating ? 0.45 : 0.35) : 0;
    if (!this.plainLight) { this.plainLight = new THREE.AmbientLight(0xffffff, 0); this.scene.add(this.plainLight); }
    this.plainLight.intensity = on ? 0 : 1.6;
    this.sun.stale = true;
    this.dirty = true;
  }
  shadersNow(): boolean { return this.shaded; }
  /** 🌊 SIMVIEW part 2: the generated world now (tests; the per-frame cost note). */
  genState(): { ground: string; chunks: number; built: number; calls: number; groundHere: number | null } | null {
    const g = this.gen, w = this.world;
    return g && w ? { ground: g.ground, ...g.stats(), groundHere: g.groundAt(w.base.x, w.base.z) } : null;
  }

  /** Each frame while a world is on: the camera moves with the body, the water's fog when under it, props only in use. */
  private rideWorld(dt = 0) {
    const w = this.world;
    if (!w) return;
    /* 🌊 SIMVIEW part 2: the generated world grows round what the camera looks at; light and far plane go with it. */
    if (this.gen) { const t = this.controls.target; if (this.gen.follow(t.x, t.z)) { this.sun.stale = true; this.dirty = true; } this.whole.center.copy(t); }
    /* 🌳 BIOMES: the place's stand-in mobs live (creeper at the person, villagers away from creepers and creatures) */
    if (this.gen instanceof PlaceWorld && dt > 0) { const t = this.controls.target; this.gen.step(Math.min(dt, 0.1), { x: w.person.position.x, z: w.person.position.z }, [{ x: w.base.x, z: w.base.z }, ...this.guests.map((g) => ({ x: g.base.x, z: g.base.z }))], { x: t.x, z: t.z }); }
    /* 🎬 SIMSTUDIO part 2 (J: "every model is bound by its display box (sea floor, walls)"): the clip moves the body, the
       box pulls it back in: the root is shifted by however far the body went out, so it slides along a wall or the floor. */
    const root = this.root;
    if (root) {
      root.position.copy(w.base);
      root.position.y += this.footLift * this.sized;
      root.updateMatrixWorld(true);
      const raw = w.look.getWorldPosition(new THREE.Vector3());
      const kept = keepInBox(raw.toArray() as V3, w.bounds, w.margin, this.groundAt(raw.x, raw.z), w.low);
      if (kept[0] !== raw.x || kept[1] !== raw.y || kept[2] !== raw.z) { root.position.add(new THREE.Vector3(...kept).sub(raw)); root.updateMatrixWorld(true); }
      this.standMain();
    }
    const here = w.look.getWorldPosition(new THREE.Vector3());
    /* J: "the screen shouldn't move with the animation": the camera stays put while the body sways near its spot and is
       dragged only by the part of a move that goes somewhere. */
    const was = w.follow;
    w.follow = deadZone(was, here.toArray() as V3, w.sway);
    const d = new THREE.Vector3(w.follow[0] - was[0], w.follow[1] - was[1], w.follow[2] - was[2]);
    if (d.lengthSq() > 1e-8 && this.followId === "main" && !this.flyer?.on) { this.camera.position.add(d); this.controls.target.add(d); this.dirty = true; }
    /* J (same picture): the camera never goes inside a creature: out of its box, along the way it looks from. */
    /* 🦅 PLAYIN: while you fly or walk the camera is yours (no follow, no push out of a body). */
    if (root && !this.flyer?.on) {
      const own = new THREE.Box3();
      root.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh && !w.props.some((p) => p === o || p.getObjectById(o.id))) own.union(new THREE.Box3().setFromObject(o, false)); });
      const out = own.isEmpty() ? null : outOfBox(this.camera.position.toArray() as V3, { min: own.min.toArray() as V3, max: own.max.toArray() as V3 }, 0.4);
      if (out) { this.camera.position.set(...out); this.dirty = true; }
    }
    if (here.distanceToSquared(w.last) > 1e-8) this.dirty = true;
    const step = here.clone().sub(w.last);
    w.last.copy(here);
    this.flashHurt();
    if (dt > 0 && this.mixer && step.length() < 20) for (const a of (this.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions) {
      if (!a.isRunning()) continue;
      const m = (w.moves[a.getClip().name] ??= { distance: 0, time: 0 });
      m.distance += step.length(); m.time += dt;
    }
    const under = w.water && this.camera.position.y < 0;
    const bg = under ? w.deep : w.sky;
    if (!(this.scene.background instanceof THREE.Color) || !this.scene.background.equals(bg)) { this.scene.background = bg.clone(); this.dirty = true; }
    const fog = under ? w.under : w.water ? null : w.far;
    if (this.scene.fog !== fog) { this.scene.fog = fog; this.dirty = true; }
    if (w.props.length && this.mixer) {
      const acts = (m: THREE.AnimationMixer) => (m as unknown as { _actions: THREE.AnimationAction[] })._actions;
      const on = [...acts(this.mixer), ...(this.life ? acts(this.life.layer) : [])].filter((a) => a.isRunning() || (a.paused && a.enabled)).map((a) => a.getClip());
      for (const o of w.props) { const n = THREE.PropertyBinding.sanitizeNodeName(o.name); o.visible = on.some((c) => c.tracks.some((t) => t.name.startsWith(`${n}.`))); }
    }
  }

  /** 🦶 GROUNDUP (J: "spawn in a model starting with the animation i clicked on"): a guest that is still loading starts on this clip. */
  private startClips = new Map<string, string>();
  /** 🦶 GROUNDUP: a model of the sandbox does a clip now ("main" or a guest's id); a guest still loading starts on it. */
  startWith(id: string, clip: string) {
    if (id === "main") { this.doClip(clip); return; }
    const g = this.guest(id);
    if (g) g.play(clip); else this.startClips.set(id, clip);
    this.dirty = true;
  }
  /** 🦶 GROUNDUP: the dock's rewind moves every model of the sandbox (All) or only the one whose pane is open. */
  rewindAll = false;
  /** 🦶 GROUNDUP: the sandbox has more than one model (the dock then shows This one / All). */
  hasGuests() { return this.guests.length > 0; }
  /** 🦶 GROUNDUP: the first model's long body bends over the hills (made with its world). */
  private mainBend: Bend | null = null;
  /** 🦶 GROUNDUP: its lowest contact's height above the ground under that part, after it was stood (tests). */
  mainGap: number | null = null;
  /**
   * 🦶 GROUNDUP (J, 2 Dec: "these snakes ( they are floating at some point in their animations"): in a generated world the
   * first model stands on the ground under its contact parts every frame (its long body bent over the hills), its lowest
   * contact touching; one that swims is only kept out of the bed. Falling, it is left to fall.
   */
  private standMain() {
    const w = this.world, root = this.root, L = this.life;
    if (!w || !root || !this.gen || this.fallMain) return;
    const ground = (x: number, z: number) => this.groundAt(x, z), floor = !!L?.floor;
    if (floor) { this.mainBend ??= new Bend(w.look); this.mainBend.apply(root, ground, w.base); }
    const gap = contactGap(root, w.look, w.props, ground);
    if (gap === null) { this.mainGap = null; return; }
    const d = floor ? -gap : Math.max(0, -gap);
    root.position.y += d; root.updateMatrixWorld(true);
    this.mainGap = Math.round((gap + d) * 100) / 100;
  }

  /** 🎬 SIMSTUDIO part 2: the scene's ground (not water) under a spot, asked once per 2-block cell. */
  private groundAt(x: number, z: number): number | null {
    const w = this.world;
    if (!w) return null;
    if (this.gen) return this.gen.groundAt(x, z);
    const key = `${Math.round(x / 2)},${Math.round(z / 2)}`;
    if (!w.grounds.has(key)) {
      const hit = new THREE.Raycaster(new THREE.Vector3(Math.round(x / 2) * 2, w.bounds.max[1] + 50, Math.round(z / 2) * 2), new THREE.Vector3(0, -1, 0)).intersectObject(w.env, true).find((h) => !/water/i.test(h.object.name));
      w.grounds.set(key, hit?.point.y ?? null);
    }
    return w.grounds.get(key) ?? null;
  }

  /**
   * 🎬 SIMSTUDIO part 2 (J: "hurt = instant damage and its hurt reaction with the red damage flash like in game, not a
   * video"): at once, the model goes red for half a second as in Minecraft and plays its hurt clip once (when the file
   * has one), then goes back to what it was doing.
   */
  /** 🎬 SIMONE (J: "my sliders all should always be present"): the model's size (1 = as made) and every clip's pace, live. */
  setSize(f: number) {
    if (!this.root) return;
    const k = Math.max(0.05, f);
    this.root.scale.multiplyScalar(k / this.sized);
    this.sized = k;
    this.root.updateMatrixWorld(true);
    this.dirty = true;
  }
  sizeNow(): number { return this.sized; }
  setPace(f: number) { if (this.mixer) this.mixer.timeScale = Math.max(0, f); this.dirty = true; }
  paceNow(): number { return this.mixer?.timeScale ?? 1; }

  /**
   * 🎬 SIMONE part 4 (J, crab wall mark 20:30: "the wall shatter should be instant on collision with the crab, blowing and
   * knocking the blocks away"): the blocks named `…_chunk_…` (not a prey's pieces) stand as the file has them until any
   * other part of the model, or a block already flying, touches one; that block is thrown at once, away from the touch,
   * spins, falls and settles on the floor, and knocks the ones it hits. When the clip starts over, the wall stands again.
   */
  private findLoose(obj: THREE.Object3D) {
    this.loose = []; this.hitters = []; this.looseBones = []; this.looseTime = 0; this.looseRand = seeded(7);
    const inLoose = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (isLooseBlock(p.name)) return true; return false; };
    obj.traverse((o) => {
      if (isLooseBlock(o.name) && !(o.parent && inLoose(o.parent))) this.loose.push({ node: o, rest: [o.position.clone(), o.quaternion.clone(), o.scale.clone()], free: false, moving: false, p: [0, 0, 0], v: [0, 0, 0], spin: [0, 0, 0], q: new THREE.Quaternion(), s: new THREE.Vector3(1, 1, 1), half: 0 });
      else if ((o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh && !inLoose(o)) this.hitters.push(o);
    });
    /* A skinned body's mesh box stays where it was bound: its bones are where it really is, so each bone touches. */
    const bones = new Set<THREE.Object3D>();
    obj.traverse((o) => { const sk = (o as THREE.SkinnedMesh).isSkinnedMesh ? (o as THREE.SkinnedMesh).skeleton : null; if (sk && !inLoose(o)) for (const b of sk.bones) if (!inLoose(b)) bones.add(b); });
    this.looseBones = [...bones];
    if (this.loose.length) this.looseFloor = new THREE.Box3().setFromObject(obj).min.y;
  }

  private standLoose() {
    for (const b of this.loose) {
      if (!b.free) continue;
      b.free = false; b.moving = false;
      b.node.position.copy(b.rest[0]); b.node.quaternion.copy(b.rest[1]); b.node.scale.copy(b.rest[2]);
    }
    this.looseRand = seeded(7);
  }

  private boxOf(o: THREE.Object3D): [Vec, Vec] | null {
    const b = new THREE.Box3().expandByObject(o, false);
    return b.isEmpty() ? null : [b.min.toArray() as Vec, b.max.toArray() as Vec];
  }

  private stepLoose(dt: number) {
    const root = this.root;
    if (!root) return;
    const on = this.clips[0] && this.mixer ? this.mixer.existingAction(this.clips[0])?.time ?? 0 : 0;
    if (wentBack(this.looseTime, on)) this.standLoose();
    this.looseTime = on;
    if (!this.shatterOn) return;
    root.updateMatrixWorld(true);
    const standing = this.loose.filter((b) => !b.free && b.node.visible && b.node.getWorldScale(new THREE.Vector3()).x > 0.01);
    if (standing.length) {
      const hits: { box: [Vec, Vec]; power: number; name: string }[] = [];
      for (const h of this.hitters) if (h.visible) { const box = this.boxOf(h); if (box) hits.push({ box, power: 1, name: h.name }); }
      const bp = new THREE.Vector3(), r = this.looseReach();
      for (const b of this.looseBones) { b.getWorldPosition(bp); hits.push({ box: [[bp.x - r, bp.y - r, bp.z - r], [bp.x + r, bp.y + r, bp.z + r]], power: 1, name: b.name }); }
      this.looseGap = Infinity;
      for (const b of this.loose) if (b.moving) { const box = this.boxOf(b.node); if (box) hits.push({ box, power: 0.6, name: b.node.name }); }
      for (const b of standing) {
        const box = this.boxOf(b.node);
        if (!box) continue;
        const hit = hits.find((h) => touches(box, h.box));
        for (const h of hits) { let g = 0; for (let i = 0; i < 3; i++) g = Math.max(g, h.box[0][i]! - box[1][i]!, box[0][i]! - h.box[1][i]!); if (g < this.looseGap) { this.looseGap = g; this.looseNear = `${h.name} → ${b.node.name} ${h.box[0].map((x) => x.toFixed(1))}..${h.box[1].map((x) => x.toFixed(1))} | ${box[0].map((x) => x.toFixed(1))}`; } }
        if (!hit) continue;
        const touch: Vec = [(hit.box[0][0] + hit.box[1][0]) / 2, (hit.box[0][1] + hit.box[1][1]) / 2, (hit.box[0][2] + hit.box[1][2]) / 2];
        const at = b.node.getWorldPosition(new THREE.Vector3());
        const thrown = throwFrom([(box[0][0] + box[1][0]) / 2, (box[0][1] + box[1][1]) / 2, (box[0][2] + box[1][2]) / 2], touch, hit.power, this.looseRand);
        b.free = true; b.moving = true;
        b.p = at.toArray() as Vec; b.v = thrown.v; b.spin = thrown.spin;
        b.q = b.node.getWorldQuaternion(new THREE.Quaternion()); b.s = b.node.getWorldScale(new THREE.Vector3());
        b.half = Math.max(0.01, at.y - box[0][1]);
      }
    }
    const turn = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4(), inv = new THREE.Matrix4();
    for (const b of this.loose) {
      if (!b.free) continue;
      if (b.moving && dt > 0) {
        const floor = this.world ? this.groundAt(b.p[0], b.p[2]) ?? this.looseFloor : this.looseFloor;
        b.moving = fly(b.p, b.v, b.spin, dt, floor, b.half);
        b.q.premultiply(turn.setFromEuler(e.set(b.spin[0] * dt, b.spin[1] * dt, b.spin[2] * dt)));
      }
      const parent = b.node.parent;
      if (!parent) continue;
      inv.copy(parent.matrixWorld).invert();
      m.compose(new THREE.Vector3(...b.p), b.q, b.s).premultiply(inv);
      m.decompose(b.node.position, b.node.quaternion, b.node.scale);
      b.node.updateMatrixWorld(true);
    }
    this.dirty = true;
  }

  /** A bone's reach: a tenth of a typical block's size in this model, at least a fifth of a block. */
  private looseReach(): number {
    const b = this.loose[0] ? this.boxOf(this.loose[0].node) : null;
    return Math.max(0.2, b ? Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]) * 0.5 : 0.3);
  }

  /**
   * 🎬 SIMONE part 3 (J's dark lantern mark, 20:27): the lantern's glow file put on the lantern itself, drawn as light
   * (additive, no depth write) with a point light at its middle so it lights what is round it; `setGlow` sets its strength.
   */
  async addGlow(url: string): Promise<boolean> {
    const root = this.root;
    if (!root) return false;
    const gltf = await new GLTFLoader().loadAsync(url);
    if (this.root !== root) return false;
    if (this.glowLayer) { this.glowLayer.obj.removeFromParent(); this.glowLayer.light.removeFromParent(); }
    const mats: THREE.MeshBasicMaterial[] = [];
    const col = new THREE.Color(0, 0, 0);
    let n = 0;
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const was = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
      const c = was?.emissive && was.emissive.getHex() ? was.emissive.clone() : was?.color?.clone() ?? new THREE.Color(0x9f6bff);
      col.add(c); n++;
      const m = new THREE.MeshBasicMaterial({ color: c, map: was?.emissiveMap ?? was?.map ?? null, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      mats.push(m);
      mesh.material = m;
      mesh.renderOrder = 2;
    });
    if (n) col.multiplyScalar(1 / n);
    gltf.scene.name = "polio_glow";
    root.add(gltf.scene);
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const light = new THREE.PointLight(col, 1, Math.max(4, box.getSize(new THREE.Vector3()).length() * 6), 2);
    box.getCenter(light.position);
    root.worldToLocal(light.position);
    root.add(light);
    this.glowLayer = { obj: gltf.scene, mats, light, f: 1 };
    this.setGlow(1);
    return true;
  }
  setGlow(f: number) {
    const g = this.glowLayer;
    if (!g) return;
    g.f = Math.max(0, f);
    const l = glowLevels(g.f);
    for (const m of g.mats) m.opacity = l.opacity;
    g.obj.visible = g.f > 0;
    g.light.intensity = l.light;
    this.dirty = true;
  }
  /** The glow's strength, or null when the model has no glow layer. */
  glowNow(): number | null { return this.glowLayer ? this.glowLayer.f : null; }

  /** 🎬 SIMONE part 4: blocks burst on touch (on by default), and how many there are, thrown and still flying (tests, the pane). */
  setShatter(on: boolean) { this.shatterOn = on; if (!on) this.standLoose(); this.dirty = true; }
  shatterState(): { on: boolean; blocks: number; free: number; moving: number; hitters: number; bones: number; gap: number | null; near: string } {
    return { on: this.shatterOn, blocks: this.loose.length, free: this.loose.filter((b) => b.free).length, moving: this.loose.filter((b) => b.moving).length, hitters: this.hitters.length, bones: this.looseBones.length, gap: Number.isFinite(this.looseGap) ? Math.round(this.looseGap * 100) / 100 : null, near: this.looseNear };
  }

  hurt(by = 4): boolean {
    const w = this.world;
    if (!w || !this.root || this.status.dead) return false;
    w.hurtAt = performance.now();
    /* 🌊 SIMVIEW2 (the Creatures room's health): each hit takes some; at none it dies. */
    if (this.life && hit(this.status, by)) { this.flashHurt(); this.dieNow(); this.dirty = true; return true; }
    const clip = hurtClip(w.clips);
    /* 🌊 SIMVIEW: in its life the hurt plays on top of what it does, and it carries on. */
    if (clip && this.life) this.layerClip(clip.name);
    else if (clip && this.mixer) {
      const was = this.clips[0];
      if (was && was !== clip) w.back = was.name;
      this.mixer.stopAllAction();
      this.clips = [clip];
      const a = this.mixer.clipAction(clip).reset().setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
      a.play();
      const done = (e: { action: THREE.AnimationAction }) => {
        if (e.action !== a) return;
        this.mixer?.removeEventListener("finished", done);
        const back = w.back; w.back = null;
        if (back && this.world === w) this.playOnly(back);
      };
      this.mixer.addEventListener("finished", done);
      this.paused = false;
    }
    this.flashHurt();
    this.dirty = true;
    return true;
  }

  /** The red of a hurt, on every material of the model (put back as it was once the half second is over). */
  private flashHurt() {
    const w = this.world;
    if (!w || !this.root || w.hurtAt < 0) return;
    const red = hurtRed((performance.now() - w.hurtAt) / 1000);
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
        if (!mat?.emissive) continue;
        if (!w.reds.has(mat)) w.reds.set(mat, { c: mat.emissive.clone(), i: mat.emissiveIntensity });
        const was = w.reds.get(mat)!;
        mat.emissive.copy(was.c).lerp(new THREE.Color("#ff1a1a"), red * 0.75);
        mat.emissiveIntensity = was.i + (1 - was.i) * red;
      }
    });
    if (red === 0) { w.hurtAt = -1; w.reds.clear(); }
    this.dirty = true;
  }

  /** 🎬 SIMSTUDIO part 2: how red the hurt is now (0 to 1), for tests. */
  hurtNow(): number { const w = this.world; return w && w.hurtAt >= 0 ? hurtRed((performance.now() - w.hurtAt) / 1000) : 0; }

  /** 🏠 HUB 5: each clip's speed and distance as measured while it played here (blocks/s, blocks per run of the clip). */
  clipMoves(): Record<string, { speed: number; distance: number }> {
    const out: Record<string, { speed: number; distance: number }> = {};
    for (const [name, m] of Object.entries(this.world?.moves ?? {})) {
      if (m.time < 0.3) continue;
      const len = this.world?.clips.find((c) => c.name === name)?.duration ?? 0;
      out[name] = { speed: m.distance / m.time, distance: (m.distance / m.time) * len };
    }
    return out;
  }

  /** 🏠 HUB 5: what the world shows now (tests, the Behaviour pane). */
  worldState(): { on: boolean; look: number[]; camera: number[]; inside: boolean; red: number; person: number[]; props: string[]; under: boolean; clips: { name: string; duration: number; running: boolean }[] } | null {
    const w = this.world;
    if (!w) return null;
    const r = (v: THREE.Vector3) => v.toArray().map((x) => Math.round(x * 100) / 100);
    const running = this.runningNames();
    const at = w.look.getWorldPosition(new THREE.Vector3());
    const inside = at.x >= w.bounds.min[0] && at.x <= w.bounds.max[0] && at.z >= w.bounds.min[2] && at.z <= w.bounds.max[2];
    return { on: true, look: r(at), camera: r(this.camera.position), inside, red: this.hurtNow(), person: r(w.person.position), props: w.props.filter((o) => o.visible).map((o) => o.name), under: w.water && this.camera.position.y < 0, clips: w.clips.map((c) => ({ name: c.name, duration: c.duration, running: running.has(c.name) })) };
  }

  /**
   * 🔮 FABLEVIEW (J, 2 Dec: "everything is taking a long time to load into the sandbox"; measured: of 11.4 s to open a
   * sandbox with two creatures, 6.6 s was the page frozen while the graphics card's programs were compiled one by one on
   * the first frame). When something new stands in the scene (a model, a world, a guest), its programs are compiled
   * by the browser beside the page (`compileAsync`, all at once), and the frame is drawn when they are ready: the
   * frame before stays up meanwhile, and every button keeps answering. True while it waits (8 s at most).
   */
  private warmKey = "";
  private warming = 0;
  private warmUp(): boolean {
    const now = performance.now();
    if (this.warming) { if (now - this.warming < 8000) return true; this.warming = 0; }
    const key = `${this.scene.children.length}|${this.root?.uuid ?? ""}|${this.guests.length}|${this.gen ? 1 : 0}`;
    if (key === this.warmKey) return false;
    this.warmKey = key;
    if (!this.renderer.extensions.get("KHR_parallel_shader_compile")) return false;
    this.warming = now;
    this.counts.warmed++;
    this.prepare();
    const done = () => { this.warming = 0; this.isDirty = true; };
    this.renderer.compileAsync(this.scene, this.camera).then(done, done);
    return true;
  }
  /** Test hook: how many times the scene's programs were compiled ahead of the frame, and whether one is under way. */
  warmState(): { warmed: number; warming: boolean; drawn: number } { return { warmed: this.counts.warmed, warming: !!this.warming, drawn: this.counts.drawn }; }

  /** Draws one frame: through the true light when floating. */
  draw() {
    this.prepare();
    this.counts.drawn++;
    /* ⚔ FIGHTS: the camera shake, a jolt that dies away (up and down more than sideways, like a heavy footfall). */
    const shaking = this.shakeAmp > 0.001;
    if (shaking) {
      const a = this.shakeAmp * 0.12 * Math.max(0.5, Math.min(4, this.camera.position.distanceTo(this.controls.target) / 10)), t = this.shakeT * 38;
      this.shakeOff.set(Math.sin(t * 1.3) * a * 0.6, Math.sin(t * 1.9 + 1) * a, Math.sin(t * 1.1 + 2) * a * 0.6);
      this.camera.position.add(this.shakeOff);
    }
    if (this.light) this.light.render(this.scene, this.camera);
    else this.renderer.render(this.scene, this.camera);
    if (shaking) this.camera.position.sub(this.shakeOff);
  }

  /**
   * 💡 LIGHTLOOP: what the file carries plays by itself, on a loop, with no button (J has approved none): every glTF
   * animation (LoopRepeat, so a clip whose last key is its first never jumps), and a baked light timeline when the
   * file has one (`extras.polioCharge`, the Dark Lantern's G3 charge; `float/charge.ts`).
   */
  private play(gltf: { animations: THREE.AnimationClip[]; scene: THREE.Object3D; parser?: { json?: unknown } }) {
    this.mixer?.stopAllAction();
    this.mixer = null;
    this.clips = gltf.animations ?? [];
    this.allClips = [...this.clips];
    if (this.clips.length) {
      this.mixer = new THREE.AnimationMixer(gltf.scene);
      for (const c of this.clips) this.mixer.clipAction(c).setLoop(THREE.LoopRepeat, Infinity).play();
    }
    const timeline = chargeOf(gltf.parser?.json);
    this.charge = timeline ? new ChargePlayer(timeline, gltf.scene) : null;
    this.dirty = true;
  }

  /** 🏮 MODELBOARD: the loop's length and where it is (seconds): the longest clip, else the charge. Null when nothing moves. */
  timeline(): { time: number; duration: number; paused: boolean } | null {
    /* 🦶 GROUNDUP (J: "the dock is disconnected when i rewind it while im on the titanaboa pane"): with another model's
       pane open the dock follows what that one plays. */
    const g = this.followId !== "main" ? this.guest(this.followId) : null;
    if (g) { const c = g.clipTime(); if (c) return { ...c, paused: this.paused }; }
    const longest = this.clips.reduce<THREE.AnimationClip | null>((a, c) => (!a || c.duration > a.duration ? c : a), null);
    if (longest && longest.duration > 0) return { time: this.mixer?.existingAction(longest)?.time ?? 0, duration: longest.duration, paused: this.paused };
    if (this.charge) return { time: (this.charge.state() as unknown as { time: number }).time, duration: this.charge.duration, paused: this.paused };
    return null;
  }

  /** 🎞 VIEWER: the frame rate the take was recorded at (its keys), 24 for a baked light timeline, null for a still. */
  fps(): number | null {
    const tracks = this.clips.flatMap((c) => c.tracks.map((t) => t.times));
    return fpsOfTimes(tracks) ?? (this.clips.length || this.charge ? 24 : null);
  }

  /**
   * 🎞 VIEWER (coordinator 37 for ✏️ MARKBOX: "J pauses a take with space, then draws marks, and wants the chats to know
   * the frame he paused on"): where the take is now. `frame` is 1-based at the take's own rate (as the play bar shows
   * it); null for a model that does not move. Mark up saves this on each mark.
   */
  takeTime(): TakeTime | null {
    const t = this.timeline();
    if (!t) return null;
    const fps = this.fps() ?? 24;
    const frames = Math.max(1, Math.round(t.duration * fps));
    return { time: Math.round(t.time * 1000) / 1000, frame: Math.min(frames, Math.floor(t.time * fps) + 1), frames, fps, duration: Math.round(t.duration * 1000) / 1000, paused: t.paused };
  }

  /** 🎞 VIEWER: which game cameras the file has of its own (the rest are made from the body). */
  ownCameras(): FollowCode[] { return [...this.fileCams.keys()]; }

  /** 🎞 VIEWER: ride a game camera with the body (null: back to the free orbit). */
  /**
   * 🦅 PLAYIN (J, 2 Dec 2026: "i want to pop out like im flying looking at the landscape from the same view im watching
   * now"): Fly (or Walk, Play in this sandbox) from exactly where the camera is. The creatures, fights and fish go on.
   */
  flyer: Flyer | null = null;
  private flyFollow: FollowCode | null = null;
  fly(mode: FlyMode = "fly"): boolean {
    if (this.flyer?.on) { this.flyer.setMode(mode); this.isDirty = true; return true; }
    const p = this.camera.position.clone(), q = this.camera.quaternion.clone(), fov = this.camera.fov;
    this.flyFollow = this.follow;
    /* A game camera hands over its place and look; the body's head shows again (you left it). */
    if (this.follow) { this.hideOwnHead(false); this.aimOverlay?.hide(); this.follow = null; }
    this.camera.position.copy(p); this.camera.quaternion.copy(q);
    this.camera.fov = fov; this.camera.near = Math.min(this.camera.near, 0.05); this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.turntable = false;
    this.controls.enabled = false;
    this.flyer ??= new Flyer(this.renderer.domElement, () => { this.isDirty = true; if (!this.raf) this.wakeLoop(); });
    this.flyer.begin(this.camera, this.controls.target.clone(), mode);
    this.rest(false);
    this.isDirty = true;
    this.onChange();
    return true;
  }
  /** Lands: back to the orbit view from where you are now (`back` = the view flight started from). */
  land(back = false): boolean {
    const f = this.flyer;
    if (!f?.on) return false;
    f.end();
    const start = f.start;
    this.controls.enabled = true;
    if (back && start) {
      if (this.flyFollow) { this.setFollow(this.flyFollow); return true; }
      this.camera.fov = start.fov; this.camera.updateProjectionMatrix();
      this.setViewAt(start.p, start.t);
    } else {
      /* The orbit turns round a point ahead at the distance you started from, so the view stays where it is. */
      const d = new THREE.Vector3();
      this.camera.getWorldDirection(d);
      const far = start ? Math.max(2, Math.hypot(start.p[0] - start.t[0], start.p[1] - start.t[1], start.p[2] - start.t[2])) : 10;
      this.controls.target.copy(this.camera.position).addScaledVector(d, far);
      this.camera.fov = 40; this.camera.updateProjectionMatrix();
      this.controls.update();
    }
    this.isDirty = true;
    this.onChange();
    return true;
  }
  flyState() { return this.flyer?.state() ?? null; }
  /** In a sandbox world (Play walks in it; without one Play opens its own block world). */
  get sandboxed() { return !!this.world; }
  /** The camera's place and where it looks (unit vector): a test compares it before and after Fly. */
  cameraPose(): { p: number[]; d: number[]; fov: number } {
    const d = new THREE.Vector3();
    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(d);
    return { p: this.camera.position.toArray(), d: d.toArray(), fov: this.camera.fov };
  }

  setFollow(code: FollowCode | null) {
    if (this.flyer?.on) { this.flyer.end(); this.controls.enabled = true; }
    if (!code) { this.leaveFollow(); this.dirty = true; this.onChange(); return; }
    this.follow = code;
    this.turntable = false;
    this.controls.enabled = false;
    this.ride();
  }

  /** The body the game cameras follow: its head (a bone or part named head), else the biggest skinned part, else the model. */
  private body(): { eye: THREE.Vector3; forward: THREE.Vector3 } | null {
    const root = this.root;
    if (!root) return null;
    root.updateMatrixWorld(true);
    const head = this.headNode();
    const q = new THREE.Quaternion();
    const eye = new THREE.Vector3();
    let from: THREE.Object3D = root;
    if (head) {
      from = head;
      (head as THREE.Object3D).getWorldPosition(eye);
      /* A Minecraft head turns on the neck: the eyes are about a quarter of the head up (0.12 of its 0.5), at any scale. */
      const hb = new THREE.Box3().setFromObject(head);
      if (!hb.isEmpty() && hb.max.y > eye.y) { const c = hb.getCenter(new THREE.Vector3()); eye.set(c.x, hb.min.y + 0.24 * (hb.max.y - hb.min.y), c.z); }
      else eye.y += 0.12;
    } else {
      /* No head: the body's box, feet at its bottom, eyes 1.62 up (or near its top when it is smaller than a player). */
      let body: THREE.Object3D = root;
      let most = -1;
      root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) { const n = m.geometry.attributes.position?.count ?? 0; if (n > most) { most = n; body = m; } } });
      const box = new THREE.Box3().setFromObject(body);
      if (box.isEmpty()) return null;
      box.getCenter(eye);
      const h = box.max.y - box.min.y;
      eye.y = box.min.y + (h >= EYE ? EYE : h * 0.9);
      from = body;
    }
    from.getWorldQuaternion(q);
    /* Blender's front is -Y, the exporter's +Z: a rig faces +Z here. */
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, 1);
    return { eye, forward: forward.normalize() };
  }

  /**
   * 🐢 STUTTER (J, 28 Nov 2026: "1st person is broken": the view was the inside of his own head): in first person the eye
   * sits inside the head, as in the game, so the player's head (and whatever else the eye is inside of, a hat, hair, a
   * helmet) is not drawn, the game's way. Put back on any other camera. Small parts only: a sky or a room round the eye stays.
   */
  private hidden: THREE.Object3D[] = [];
  private shrunk: { bone: THREE.Object3D; scale: THREE.Vector3 } | null = null;
  /** 🎥 FPARM: parts that hold the arms (a torso) draw none of their own triangles while in 1st person. */
  private emptied: { geo: THREE.BufferGeometry; start: number; count: number }[] = [];
  private hideOwnHead(on: boolean) {
    for (const o of this.hidden) o.visible = true;
    this.hidden = [];
    for (const e of this.emptied) e.geo.setDrawRange(e.start, e.count);
    this.emptied = [];
    /* Put the head bone back, unless the take's own clip has set its scale since (then the clip's value stands). */
    if (this.shrunk) { if (this.shrunk.bone.scale.x < 1e-3) this.shrunk.bone.scale.copy(this.shrunk.scale); this.shrunk = null; }
    const root = this.root;
    if (!on || !root) return;
    const eye = this.camera.position;
    const head = this.headNode();
    const hide = new Set<THREE.Object3D>();
    /*
     * 🎥 TAKEVIEW (J, 29 Nov 2026: "I should be able to see the hand in the 1st person views", "the flying boost and
     * EVERYTING"): with a head, only the head (and what hangs on it: hair, a hat) goes. The old "anything the eye is
     * near" rule also took the torso and the swinging arm (its padded box reached the eye) and the moon's sky layers.
     * A skinned body is one mesh: it is never hidden whole, its head bone is shrunk to nothing instead (the game's way).
     */
    if (head) {
      /* 🎥 TAKEVIEW part 2 (J: "i cant see my body in this question of the moon"): the moon takes' head node is a group
         that holds the whole body ("head group (hidden in 1st person)": legs, torso, skull); below a group only the
         parts that are the head (skull, hair, a hat, the eyes) go. A head mesh goes whole, with what hangs on it. */
      const headMesh: boolean = !!(head as THREE.Mesh).isMesh;
      head.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
        let headish: boolean = headMesh;
        for (let n: THREE.Object3D | null = m; n && n !== head && !headish; n = n.parent) headish = HEAD_PART.test(n.name);
        if (headish) hide.add(m);
      });
      if ((head as THREE.Bone).isBone) { this.shrunk = { bone: head, scale: head.scale.clone() }; head.scale.setScalar(1e-4); head.updateMatrixWorld(true); }
      /*
       * 🎥 FPARM (J, 30 Nov 2026, on webswing_r7_l4: "in 1st person here i would usually say i should only be able to see
       * my arm"): as in the game, the rest of the body goes too: legs, torso, head. Only the arms stay, with what they
       * hold (the hand, the ring). A part that holds an arm (the swing takes' torso) draws none of its own triangles
       * instead of going, so the arms under it still show.
       */
      const body = bodyOf(head, root);
      if (body) {
        const armish = (o: THREE.Object3D) => { for (let n: THREE.Object3D | null = o; n && n !== body.parent; n = n.parent) if (ARM_PART.test(n.name)) return true; return false; };
        body.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || isEffect(m) || armish(m)) return;
          let holds = false;
          m.traverse((c) => { if (c !== m && armish(c)) holds = true; });
          if (!holds) { hide.add(m); return; }
          const g = m.geometry;
          this.emptied.push({ geo: g, start: g.drawRange.start, count: g.drawRange.count });
          g.setDrawRange(0, 0);
        });
      }
    } else {
      /* No head anywhere: only a head-sized solid part the eye is inside (a helmet); never a body, an arm or an effect. */
      const box = new THREE.Box3(), size = new THREE.Vector3();
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || !m.visible || (m as THREE.SkinnedMesh).isSkinnedMesh || isEffect(m)) return;
        box.setFromObject(m);
        if (box.isEmpty() || box.getSize(size).length() > HEAD_SIZE) return;
        if (box.containsPoint(eye)) hide.add(m);
      });
    }
    for (const o of hide) if (o.visible) { o.visible = false; this.hidden.push(o); }
  }
  /**
   * 🎥 TAKEVIEW (J, 29 Nov 2026: "their all at different zoom and doing one thing to one does it on a different scale to
   * the other two"): each take framed only itself. Takes side by side share one frame (the box round all of them), so
   * the same camera numbers show the same zoom in every column.
   */
  /** 🎥 TAKEVIEW part 2: the address the model came from (Play opens the same take in the sandbox), null for dropped files. */
  src: string | null = null;
  /** 🎥 TAKEVIEW: a model is in (its frame is known). */
  ready(): boolean { return !!this.root; }
  /** The take's own frame (before any sharing). */
  private ownFrame: { center: [number, number, number]; radius: number } = { center: [0, 0, 0], radius: 1 };
  frameBox(): { center: [number, number, number]; radius: number } { return this.ownFrame; }
  /**
   * 🎥 KEEPZOOM (J, 30 Nov 2026: "every time i move to a new file i have to zoom again … im properly zoomed every time
   * before i switch"): the camera as J left it, measured from the take's middle, so the next file opens at the same
   * zoom, angle and aim. A game camera (1st, 3rd) is carried by its name.
   */
  carryView(): CarriedView {
    const c = this.center, t = this.controls.target, p = this.camera.position;
    return { offset: [p.x - t.x, p.y - t.y, p.z - t.z], aim: [t.x - c.x, t.y - c.y, t.z - c.z], follow: this.follow };
  }
  applyView(v: CarriedView) {
    if (v.follow) { this.setFollow(v.follow); return; }
    const c = this.center;
    const t = [c.x + v.aim[0], c.y + v.aim[1], c.z + v.aim[2]];
    this.setViewAt([t[0]! + v.offset[0], t[1]! + v.offset[1], t[2]! + v.offset[2]], t);
  }
  /** The frame it stands in now (its own, or the one shared with the takes beside it). */
  sharedFrame(): { center: [number, number, number]; radius: number } { return { center: this.center.toArray() as [number, number, number], radius: this.radius }; }
  shareFrame(center: readonly number[], radius: number) {
    if (center.length !== 3 || !(radius > 0)) return;
    if (this.center.distanceTo(new THREE.Vector3(center[0], center[1], center[2])) < 1e-4 && Math.abs(this.radius - radius) < 1e-4) return;
    this.center.set(center[0]!, center[1]!, center[2]!);
    this.radius = radius;
    this.camera.near = Math.min(0.05, radius / 500);
    this.camera.far = radius * 500;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = radius / 50;
    this.controls.maxDistance = radius * 50;
    if (!this.follow && !this.show) this.frameAll(false);
    this.dirty = true;
  }

  /**
   * 🎥 TAKEVIEW (J: "the other two just play a really good camera angle capturing the climax … the flip portion of the
   * swing"): the take's climax, the stretch where the body turns fastest (a flip, a spin), found by playing the take
   * through out of sight once. Null for a take that does not move or has no body.
   */
  private climaxCache: { from: number; to: number; at: [number, number, number]; across: [number, number, number]; size: number } | null | undefined;
  climax() {
    if (this.climaxCache !== undefined) return this.climaxCache;
    this.climaxCache = null;
    const t0 = this.timeline();
    if (!this.root || !t0 || !this.mixer || !(t0.duration > 0)) return null;
    const fps = Math.max(12, Math.min(60, this.fps() ?? 24));
    const n = Math.max(2, Math.round(t0.duration * fps));
    const head = this.headNode();
    const node = head ?? this.root;
    const q = new THREE.Quaternion(), prev = new THREE.Quaternion();
    const turn: number[] = [], where: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      this.seek((i / n) * t0.duration);
      this.root.updateMatrixWorld(true);
      node.getWorldQuaternion(q);
      const b = this.body();
      where.push(b ? b.eye.clone() : node.getWorldPosition(new THREE.Vector3()));
      turn.push(i ? prev.angleTo(q) : 0);
      prev.copy(q);
    }
    this.seek(t0.time);
    /* The fastest-turning half second (smoothed), held a little before and after. */
    const win = Math.max(1, Math.round(fps * 0.5));
    let best = 0, bestAt = 0;
    for (let i = 0; i + win <= turn.length; i++) {
      let s = 0;
      for (let k = i; k < i + win; k++) s += turn[k]!;
      if (s > best) { best = s; bestAt = i; }
    }
    /* No turn to speak of: the stretch where it moves fastest instead. */
    if (best < 0.35) {
      best = 0;
      for (let i = 0; i + win < where.length; i++) { const s = where[i]!.distanceTo(where[i + win]!); if (s > best) { best = s; bestAt = i; } }
      if (best < 1e-3) return null;
    }
    const pad = Math.round(fps * 0.4);
    const a = Math.max(0, bestAt - pad), z = Math.min(n, bestAt + win + pad);
    const box = new THREE.Box3();
    for (let i = a; i <= z; i++) box.expandByPoint(where[i]!);
    const at = box.getCenter(new THREE.Vector3());
    /* Seen from the side of the way it travels, so a flip reads as a flip. */
    const go = where[z]!.clone().sub(where[a]!);
    go.y = 0;
    if (go.lengthSq() < 1e-6) go.set(0, 0, 1);
    const across = new THREE.Vector3(-go.z, 0, go.x).normalize();
    this.climaxCache = { from: (a / n) * t0.duration, to: (z / n) * t0.duration, at: at.toArray() as [number, number, number], across: across.toArray() as [number, number, number], size: box.getSize(new THREE.Vector3()).length() };
    return this.climaxCache;
  }

  /**
   * 🎥 TAKEVIEW: a side take shows its climax on a loop, from a fixed camera J does not drive: `size` is the camera's
   * distance shared by the side takes (the same zoom on both). Null gives the take back.
   */
  show: { from: number; to: number; across: THREE.Vector3; distance: number } | null = null;
  setShowcase(on: { distance: number } | null) {
    if (!on) {
      if (!this.show) return;
      this.show = null;
      this.controls.enabled = true;
      this.dirty = true;
      this.onChange();
      return;
    }
    const c = this.climax();
    this.leaveFollow();
    this.turntable = false;
    this.controls.enabled = false;
    if (!c) { this.show = null; this.frameAll(true); return; }
    this.show = { from: c.from, to: c.to, across: new THREE.Vector3(...c.across), distance: on.distance };
    this.paused = false;
    this.seek(c.from);
    this.trackShow();
    this.dirty = true;
    this.onChange();
  }
  /** 🎥 TAKEVIEW: the side camera rides along with the body, level with it, from the side of the way it goes. */
  private trackShow() {
    const s = this.show;
    if (!s) return;
    const b = this.body();
    if (!b) return;
    /* The middle of the body, not the eyes: about 0.7 below them. */
    const at = b.eye.clone().add(new THREE.Vector3(0, -0.7, 0));
    this.controls.target.copy(at);
    this.camera.position.copy(at).addScaledVector(s.across, s.distance).add(new THREE.Vector3(0, s.distance * 0.18, 0));
    this.camera.lookAt(at);
    this.isDirty = true;
  }
  /** 🎥 TAKEVIEW: the distance that fits a player and the room for a flip (about 2.4 blocks round) in this column. */
  climaxDistance(): number | null {
    return this.climax() ? this.fitDistance(2.4) : null;
  }

  /** 🎥 TAKEVIEW (tests/takeview-firstperson.mjs): the parts hidden for first person now. */
  /** 🎥 FPARM (tests/fparm.mjs): the player's body parts and whether each is drawn now (shown and with triangles to draw). */
  bodyParts(): { name: string; drawn: boolean }[] {
    const head = this.headNode(), root = this.root;
    if (!head || !root) return [];
    const body = bodyOf(head, root) ?? head, out: { name: string; drawn: boolean }[] = [];
    body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      let shown = true;
      for (let n: THREE.Object3D | null = m; n; n = n.parent) if (!n.visible) shown = false;
      out.push({ name: m.name, drawn: shown && m.geometry.drawRange.count !== 0 });
    });
    return out;
  }
  hiddenInFirst(): string[] { return [...this.hidden.map((o) => o.name), ...this.emptied.map((e) => `${e.geo.name || "part"} (its own triangles)`)]; }
  /** The node the game cameras take as the head: the first named head. */
  private headNode(): THREE.Object3D | null {
    let head: THREE.Object3D | null = null;
    this.root?.traverse((o) => { if (!head && /head/i.test(o.name) && !/headset|header|headlight/i.test(o.name)) head = o; });
    return head;
  }

  /** Puts the camera where the game camera is this frame. */
  private ride() {
    this.hideOwnHead(false);
    const code = this.follow;
    if (!code) return;
    this.rideNow(code);
    if (code === "1P") this.hideOwnHead(true);
    if (code === "1P") {
      this.aimOverlay ??= new AimOverlay(this.host);
      const r = this.renderer.domElement.getBoundingClientRect();
      this.aimOverlay.update(this.camera, this.aimShots(), this.timeline()?.time ?? null, r.width, r.height);
    } else this.aimOverlay?.hide();
  }

  /**
   * 🎮 PLAYTEST: each web of this take measured against the 1st person crosshair (see playtest/aim.ts). Plays the take
   * through once out of sight (48 looks a second) the first time it is asked, then puts it back where it was.
   * A take with no web line (a node named …strand or …line) and anchor pad (…anchor…) has none.
   */
  aimShots(): AimShot[] {
    if (this.aimShotsCache) return this.aimShotsCache;
    this.aimShotsCache = [];
    const root = this.root, t0 = this.timeline();
    if (!root || !t0 || !this.mixer) return this.aimShotsCache;
    let line: THREE.Object3D | null = null, pad: THREE.Object3D | null = null;
    root.traverse((o) => {
      if (!line && /(strand|web_?line)$/i.test(o.name)) line = o;
      if (!pad && /anchor/i.test(o.name)) pad = o;
    });
    if (!line || !pad) return this.aimShotsCache;
    const L = line as THREE.Object3D, P = pad as THREE.Object3D;
    /* Shown: visible and not scaled to nothing (the takes hide the line and pad with scale 0; a zero matrix cannot be
       read back for its scale, so the scales are multiplied up the parents). */
    const shown = (o: THREE.Object3D) => {
      let k = 1;
      for (let n: THREE.Object3D | null = o; n; n = n.parent) {
        if (!n.visible) return false;
        k *= Math.min(Math.abs(n.scale.x), Math.abs(n.scale.y), Math.abs(n.scale.z));
      }
      return k > 0.05;
    };
    const samples: AimSample[] = [];
    for (let t = 0; t <= t0.duration + 1e-6; t += 1 / 48) {
      this.seek(t);
      const b = this.body();
      if (!b) break;
      const p = P.getWorldPosition(new THREE.Vector3());
      samples.push({ t, eye: b.eye.toArray() as [number, number, number], forward: b.forward.toArray() as [number, number, number], line: shown(L), pad: p.toArray() as [number, number, number], padOn: shown(P) });
    }
    this.seek(t0.time);
    this.aimShotsCache = findShots(samples);
    return this.aimShotsCache;
  }
  private rideNow(code: FollowCode) {
    const own = this.fileCams.get(code);
    if (own) {
      own.updateMatrixWorld(true);
      own.getWorldPosition(this.camera.position);
      own.getWorldQuaternion(this.camera.quaternion);
      const pc = own as THREE.PerspectiveCamera;
      /* 🎥 TAKEVIEW: 1st person is the game's view at Quake Pro's 110°; the other cameras keep the file's lens. */
      const lens = code === "1P" ? FIRST_FOV : pc.isPerspectiveCamera ? pc.fov : this.camera.fov;
      if (Math.abs(lens - this.camera.fov) > 0.01) { this.camera.fov = lens; this.camera.near = 0.05; this.camera.updateProjectionMatrix(); }
      this.controls.target.copy(new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).add(this.camera.position));
    } else {
      const b = this.body();
      if (!b) return;
      /* The game's view (Quake Pro's 110° in first person, 70° behind and in front), with a near plane small enough for the hand. */
      const lens = code === "1P" ? FIRST_FOV : 70;
      if (Math.abs(this.camera.fov - lens) > 0.01) { this.camera.fov = lens; this.camera.near = 0.05; this.camera.updateProjectionMatrix(); }
      const level = new THREE.Vector3(b.forward.x, 0, b.forward.z);
      if (level.lengthSq() < 1e-6) level.set(0, 0, 1);
      level.normalize();
      if (code === "1P") {
        this.camera.position.copy(b.eye);
        this.controls.target.copy(b.eye).add(b.forward);
      } else {
        const side = code === "3P-BACK" ? -1 : 1;
        this.camera.position.copy(b.eye).addScaledVector(level, side * THIRD);
        this.controls.target.copy(b.eye);
      }
      this.camera.lookAt(this.controls.target);
    }
    this.isDirty = true;
    this.onChange();
  }

  /** The free orbit again, with the viewer's own 40° lens. */
  private leaveFollow() {
    this.hideOwnHead(false);
    this.aimOverlay?.hide();
    if (!this.follow && this.camera.fov === 40) return;
    this.follow = null;
    this.controls.enabled = true;
    this.camera.fov = 40;
    this.camera.near = this.radius / 500;
    this.camera.updateProjectionMatrix();
  }

  /** 🏮 MODELBOARD: puts every clip (and the charge) at one time, playing or paused. */
  seek(seconds: number) {
    /* 🦶 GROUNDUP (J: "it is reversing only for hte crab which it should be associated or ALL of them i shoud be able to
       toggle"): "This one" moves only the model whose pane is open; "All" moves every model of the sandbox together. */
    const ground = (x: number, z: number) => this.groundAt(x, z);
    const one = this.followId !== "main" ? this.guest(this.followId) : null;
    if (this.rewindAll) for (const g of this.guests) g.seekTo(seconds, ground);
    else if (one) { one.seekTo(seconds, ground); this.dirty = true; return; }
    if (this.mixer) {
      for (const c of this.clips) {
        const a = this.mixer.existingAction(c);
        if (a) a.time = c.duration > 0 ? ((seconds % c.duration) + c.duration) % c.duration : 0;
      }
      this.mixer.update(0);
    }
    if (this.loose.length) this.stepLoose(0);
    this.charge?.seek(seconds);
    this.dirty = true;
  }

  /** 🏮 MODELBOARD: a faint floor grid under a floating model, or none. */
  setFloor(on: boolean) {
    if (!this.floating || this.floorOn === on) return;
    this.floorOn = on;
    if (on) {
      this.faint(this.grid, this.grid.children[0]);
      this.scene.add(this.grid);
    } else this.scene.remove(this.grid);
    this.dirty = true;
  }

  /** 🏮 MODELBOARD 2 (J: "remove the grid lines and keep only the red and green axis lines faintly"): no grid, faint axes. */
  private faint(g: THREE.Object3D, lines: THREE.Object3D | undefined) {
    if (lines) lines.visible = false;
    g.traverse((o) => {
      const mat = (o as THREE.Line).material as THREE.Material | undefined;
      if (mat && o !== lines) { mat.transparent = true; mat.opacity = 0.45; mat.depthWrite = false; }
    });
  }

  /** 🏮 MODELBOARD 2: is the floor's grid drawn (the checks): false with only the axes. */
  floorState(): { on: boolean; gridLines: boolean; axes: number } {
    return { on: this.floorOn && this.scene.children.includes(this.grid), gridLines: !!this.grid.children[0]?.visible, axes: this.grid.children.length - 1 };
  }

  /** What is playing, for the checks: the file's clips (name, seconds, where it is) and the charge's place. */
  playing(): { clips: { name: string; duration: number; time: number }[]; charge: ReturnType<ChargePlayer["state"]> | null } {
    return {
      clips: this.clips.map((c) => ({ name: c.name, duration: c.duration, time: this.mixer?.existingAction(c)?.time ?? 0 })),
      charge: this.charge?.state() ?? null,
    };
  }

  /**
   * The light as Blender should rebuild it (for the comparison render): the sky (World), each sun's direction (in
   * Blender's axes, the way the light travels) and strength, the view transform and the Bloom.
   */
  rig() {
    this.camera.updateMatrixWorld();
    const toB = (v: THREE.Vector3) => [v.x, -v.z, v.y].map((x) => Number(x.toFixed(5)));
    return {
      view: this.floating ? "Standard" : "Neutral",
      sky: { top: [...SKY.top], bottom: [...SKY.bottom] },
      suns: this.suns.map(({ light, name }) => {
        light.updateMatrixWorld();
        light.target.updateMatrixWorld();
        const from = new THREE.Vector3().setFromMatrixPosition(light.matrixWorld), to = new THREE.Vector3().setFromMatrixPosition(light.target.matrixWorld);
        return { name, strength: light.intensity, color: [light.color.r, light.color.g, light.color.b], travel: toB(to.sub(from).normalize()) };
      }),
      bloom: this.light ? { ...this.light.bloom } : null,
    };
  }

  meshes(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    this.root?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
    });
    return out;
  }

  /**
   * The model's groups, for Frame: Blender's collections (a pass's takes and
   * shelves) when the export kept them, else its top-level objects. Walks past
   * a lone wrapper so a pass in one collection still lists what is in it.
   */
  groups(): { name: string; meshes: number }[] {
    let level: THREE.Object3D[] = this.root ? [this.root] : [];
    for (let i = 0; i < 4 && level.length === 1 && level[0]!.children.length; i++) level = level[0]!.children;
    const count = (o: THREE.Object3D) => {
      let n = 0;
      o.traverse((x) => {
        if ((x as THREE.Mesh).isMesh) n++;
      });
      return n;
    };
    return level
      .map((o) => ({ name: o.name || "unnamed", meshes: count(o) }))
      .filter((g) => g.meshes > 0);
  }

  /** Frames one group by name (Frame in the bar), or the whole model for "". */
  frameGroup(name: string) {
    if (!name) return this.frameAll(false);
    let hit: THREE.Object3D | undefined;
    this.root?.traverse((o) => {
      if (!hit && o.name === name) hit = o;
    });
    if (hit) this.frame(hit);
  }

  parts(): string[] {
    return [...new Set(this.meshes().map((m) => partName(m)))];
  }

  /** 🎛 ROUNDDESK: each material's first colour, before J recoloured it. */
  private tinted = new Map<THREE.Material, THREE.Color>();
  private ownMaterials(m: THREE.Mesh): THREE.Material[] {
    return ([] as THREE.Material[]).concat(this.originals.get(m) ?? m.material);
  }
  /** The model's materials with their colours now (the palette, and what a part is made of). */
  materials(): { name: string; hex: string; was: string; parts: string[] }[] {
    const out = new Map<string, { name: string; hex: string; was: string; parts: Set<string> }>();
    for (const m of this.meshes()) for (const mat of this.ownMaterials(m)) {
      const c = (mat as THREE.MeshStandardMaterial).color;
      if (!c) continue;
      const name = mat.name || mat.uuid;
      const row = out.get(name) ?? { name, hex: `#${c.getHexString()}`, was: `#${(this.tinted.get(mat) ?? c).getHexString()}`, parts: new Set<string>() };
      row.parts.add(m.name || partName(m));
      out.set(name, row);
    }
    return [...out.values()].map((r) => ({ ...r, parts: [...r.parts] }));
  }
  /** The material of a mesh (its first, when it has several). */
  materialOf(mesh: THREE.Mesh): string {
    const mat = this.ownMaterials(mesh)[0];
    return mat ? mat.name || mat.uuid : "";
  }
  /** 🎛 ROUNDDESK (J: "a drop picker to select a color and recolor it"): every part made of this material takes the colour; null puts its own back. */
  recolour(material: string, hex: string | null): number {
    let n = 0;
    const seen = new Set<THREE.Material>();
    for (const m of this.meshes()) for (const mat of this.ownMaterials(m)) {
      if (seen.has(mat) || (mat.name || mat.uuid) !== material) continue;
      seen.add(mat);
      const c = (mat as THREE.MeshStandardMaterial).color;
      if (!c) continue;
      if (!this.tinted.has(mat)) this.tinted.set(mat, c.clone());
      if (hex) c.set(hex); else c.copy(this.tinted.get(mat)!);
      n++;
    }
    /* 🚀 RENDERFIX: a colour moves nothing, so the sun's shadows are not drawn again and the page is not told (the picker
       sends this on every move of a drag; each told the whole view to redraw). */
    this.isDirty = true;
    return n;
  }

  /** 🚀 RENDERFIX: each painted part's colours (its vertex paint as first loaded, in sRGB) and which vertex is which. */
  private paints = new WeakMap<object, { attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute; srgb: Float32Array; pal: PartPalette; idx: Uint32Array[] }>();
  private meshNamed(name: string): THREE.Mesh | null {
    return this.meshes().find((m) => (m.name || partName(m)) === name) ?? null;
  }
  private paintOf(mesh: THREE.Mesh) {
    const attr = mesh.geometry?.getAttribute("color") as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
    if (!attr?.count || !this.ownMaterials(mesh).some((m) => (m as THREE.MeshStandardMaterial).vertexColors)) return null;
    let p = this.paints.get(attr);
    if (!p) {
      const srgb = new Float32Array(attr.count * 3);
      const c = new THREE.Color(), t = { r: 0, g: 0, b: 0 };
      for (let i = 0; i < attr.count; i++) {
        c.setRGB(attr.getX(i), attr.getY(i), attr.getZ(i)).getRGB(t, THREE.SRGBColorSpace);
        srgb[i * 3] = t.r; srgb[i * 3 + 1] = t.g; srgb[i * 3 + 2] = t.b;
      }
      const pal = partPalette(srgb);
      const lists: number[][] = pal.centres.map(() => []);
      pal.assign.forEach((j, i) => lists[j]!.push(i));
      p = { attr, srgb, pal, idx: lists.map((l) => Uint32Array.from(l)) };
      this.paints.set(attr, p);
    }
    return p;
  }
  /** 🚀 RENDERFIX: the colours a part is painted with (a swatch each, biggest first): what it was and what it is now; null when the part is not vertex-painted. */
  partColours(mesh: string): { was: string; hex: string; share: number }[] | null {
    const m = this.meshNamed(mesh), p = m ? this.paintOf(m) : null;
    if (!p) return null;
    return p.pal.centres.map((c, j) => {
      const i = p.idx[j]![0]!;
      const now = new THREE.Color().setRGB(p.attr.getX(i), p.attr.getY(i), p.attr.getZ(i)).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
      const moved = p.srgb[i * 3]! - c[0], g = p.srgb[i * 3 + 1]! - c[1], b = p.srgb[i * 3 + 2]! - c[2];
      return { was: hexOf(c), hex: hexOf([now.r - moved, now.g - g, now.b - b]), share: p.pal.share[j]! };
    });
  }
  /**
   * 🚀 RENDERFIX: one of a part's colours becomes `hex` (null: its own back). The mottling stays (each vertex moves by
   * the same step); only that colour's vertices are written and only its buffer goes up again: no material is rebuilt,
   * no shader compiled, the shadows not drawn again, so a drag of the picker keeps the frame rate.
   */
  recolourPart(mesh: string, was: string, hex: string | null): boolean {
    const m = this.meshNamed(mesh), p = m ? this.paintOf(m) : null;
    const j = p ? p.pal.centres.findIndex((c) => hexOf(c) === was) : -1;
    if (!p || j < 0) return false;
    const c = p.pal.centres[j]!, to = hex ? rgbOf(hex) : c;
    const d = [to[0] - c[0], to[1] - c[1], to[2] - c[2]];
    const col = new THREE.Color(), cl = (v: number) => Math.min(1, Math.max(0, v));
    for (const i of p.idx[j]!) {
      col.setRGB(cl(p.srgb[i * 3]! + d[0]!), cl(p.srgb[i * 3 + 1]! + d[1]!), cl(p.srgb[i * 3 + 2]! + d[2]!), THREE.SRGBColorSpace);
      p.attr.setXYZ(i, col.r, col.g, col.b);
    }
    p.attr.needsUpdate = true;
    this.isDirty = true;
    return true;
  }

  /** Material: the model's own colours. Solid: Blender Workbench's flat studio grey, to judge the form. */
  setLook(look: Look) {
    this.look = look;
    for (const m of this.meshes()) {
      if (!this.originals.has(m)) this.originals.set(m, m.material);
      m.material = look === "solid" ? SOLID : this.originals.get(m)!;
    }
    this.dirty = true;
    this.onChange();
  }

  private place(azimuth: number, polar: number, distance: number, target: THREE.Vector3, smooth = false) {
    void smooth;
    const a = THREE.MathUtils.degToRad(azimuth);
    const p = THREE.MathUtils.degToRad(polar);
    this.controls.target.copy(target);
    this.camera.position.set(
      target.x + distance * Math.sin(p) * Math.sin(a),
      target.y + distance * Math.cos(p),
      target.z + distance * Math.sin(p) * Math.cos(a),
    );
    this.camera.lookAt(target);
    this.controls.update();
    this.onChange();
  }

  private fitDistance(radius: number) {
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const fovH = 2 * Math.atan(Math.tan(fov / 2) * this.camera.aspect);
    return (radius * 1.15) / Math.sin(Math.min(fov, fovH) / 2);
  }

  /** 🐙 KRAKENVIEW: the file's own scene cameras (Blender's shots), by name; the follow cameras (1P/3P) are not here. */
  sceneCameras(): string[] { return this.sceneCams.map((c) => c.name); }
  /** How nearly the view faces the way that file camera does (1 = the same way; null when there is no such camera). */
  facing(name: string): number | null {
    const c = this.sceneCams.find((x) => x.name === name);
    if (!c) return null;
    c.updateWorldMatrix(true, false);
    return c.getWorldDirection(new THREE.Vector3()).dot(this.camera.getWorldDirection(new THREE.Vector3()));
  }
  private sceneCams: THREE.Camera[] = [];

  /**
   * 🐙 KRAKENVIEW: look through one of the file's cameras: from where it stands, the way it faces, and as wide (the
   * view keeps its own 40° lens and stands back or in to match the shot's). Orbiting goes round the point it aims at.
   * False when the file has no camera of that name.
   */
  fromCamera(name: string): boolean {
    const c = this.sceneCams.find((x) => x.name === name);
    if (!c) return false;
    this.turntable = false;
    this.leaveFollow();
    c.updateWorldMatrix(true, false);
    const pos = c.getWorldPosition(new THREE.Vector3());
    const dir = c.getWorldDirection(new THREE.Vector3());
    const ahead = Math.max(this.center.clone().sub(pos).dot(dir), this.radius * 0.25, 0.01);
    const target = pos.clone().addScaledVector(dir, ahead);
    const fov = (c as THREE.PerspectiveCamera).isPerspectiveCamera ? (c as THREE.PerspectiveCamera).fov : this.camera.fov;
    const k = Math.tan(THREE.MathUtils.degToRad(fov) / 2) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    this.camera.position.copy(target).addScaledVector(dir, -ahead * k);
    this.controls.target.copy(target);
    this.camera.lookAt(target);
    this.controls.update();
    this.dirty = true;
    this.onChange();
    return true;
  }

  /** Reset view: the whole model, from the review site's angle. Home in Blender. */
  reset() {
    this.turntable = false;
    this.leaveFollow();
    this.frameAll(true);
  }

  private frameAll(home: boolean) {
    const info = this.cameraInfo();
    const az = home ? HOME.azimuth : info.azimuth;
    const po = home ? HOME.polar : info.polar;
    this.place(az, po, this.fitDistance(this.radius), this.center);
  }

  /** 🎬 CLIPS: the whole model from `azimuth`° round and `polar`° down from straight above (a round's camera angle). */
  aim(azimuth: number, polar: number) {
    this.turntable = false;
    this.leaveFollow();
    this.place(azimuth, Math.min(179, Math.max(1, polar)), this.fitDistance(this.radius), this.center);
    this.dirty = true;
  }
  /** Blender's numpad views: 1 front, 3 right, 7 top; with Ctrl the opposite side. */
  view(name: ViewName) {
    this.leaveFollow();
    const d = DIRS[name];
    const dist = this.camera.position.distanceTo(this.controls.target) || this.fitDistance(this.radius);
    const pos = this.controls.target.clone().addScaledVector(d.clone().normalize(), dist);
    this.camera.position.copy(pos);
    this.camera.lookAt(this.controls.target);
    this.controls.update();
    this.onChange();
  }

  /** Turns the model's stand by some degrees (the camera goes round the other way). */
  spin(degrees: number) {
    const info = this.cameraInfo();
    const t = this.controls.target.clone();
    this.place(info.azimuth - degrees, info.polar, info.distance, t);
  }

  /** Moves the frame by a drag of (dx, dy) screen pixels, as a middle drag would: the model slides with the pointer. */
  pan(dx: number, dy: number) {
    const h = this.renderer.domElement.clientHeight || 1;
    const dist = this.camera.position.distanceTo(this.controls.target);
    const per = (2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)) / h;
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0).multiplyScalar(-dx * per);
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1).multiplyScalar(dy * per);
    const move = right.add(up);
    this.camera.position.add(move);
    this.controls.target.add(move);
    this.camera.lookAt(this.controls.target);
    this.dirty = true;
    this.onChange();
  }

  zoom(factor: number) {
    const info = this.cameraInfo();
    const d = THREE.MathUtils.clamp(info.distance * factor, this.controls.minDistance, this.controls.maxDistance);
    this.place(info.azimuth, info.polar, d, this.controls.target.clone());
  }

  cameraInfo(): CameraInfo {
    const off = this.camera.position.clone().sub(this.controls.target);
    const s = new THREE.Spherical().setFromVector3(off);
    let az = THREE.MathUtils.radToDeg(s.theta);
    az = ((az % 360) + 360) % 360;
    const t = this.controls.target;
    return { azimuth: round(az) % 360, polar: round(THREE.MathUtils.radToDeg(s.phi)), distance: round(s.radius, 3), target: [round(t.x, 3), round(t.y, 3), round(t.z, 3)], fov: this.camera.fov };
  }

  /** The ray from the camera through a point of the canvas (client coordinates). */
  rayAt(clientX: number, clientY: number): THREE.Ray {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    return this.ray.ray.clone();
  }

  /** A point in model space on the canvas (client coordinates), and whether it is in front of the camera. */
  toScreen(p: THREE.Vector3): { x: number; y: number; front: boolean } {
    const r = this.renderer.domElement.getBoundingClientRect();
    const v = p.clone().project(this.camera);
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height, front: v.z < 1 && v.z > -1 };
  }

  /** Puts the camera exactly here, looking there (a stroke's own view, for its picture). */
  /** 🏮 MODELBOARD part 7: a kept camera (position and look-at, as numbers) put back after a reload. */
  setViewAt(p: readonly number[], t: readonly number[]) {
    if (p.length !== 3 || t.length !== 3 || ![...p, ...t].every(Number.isFinite)) return;
    this.setView(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Vector3(t[0], t[1], t[2]));
  }

  setView(position: THREE.Vector3, target: THREE.Vector3) {
    this.turntable = false;
    this.leaveFollow();
    this.controls.target.copy(target);
    this.camera.position.copy(position);
    this.camera.lookAt(target);
    this.controls.update();
    this.dirty = true;
    this.onChange();
  }

  /** The part under a point of the canvas (client coordinates), or null. */
  pick(clientX: number, clientY: number): { name: string; mesh: THREE.Mesh; point: THREE.Vector3; swatch?: string } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const hit = this.ray.intersectObjects(this.meshes(), false).find((h) => (h.object as THREE.Mesh).visible);
    if (!hit) return null;
    const mesh = hit.object as THREE.Mesh;
    /* 🚀 RENDERFIX: which of the part's own colours is under the pointer (a press on the green of a mottled leg picks the green). */
    const paint = hit.face ? this.paintOf(mesh) : null;
    const swatch = paint && hit.face ? hexOf(paint.pal.centres[paint.pal.assign[hit.face.a]!]!) : undefined;
    return { name: partName(mesh), mesh, point: hit.point, ...(swatch ? { swatch } : {}) };
  }

  mark(mesh: THREE.Mesh | null) {
    this.clearMark();
    if (!mesh) return;
    this.marker = new THREE.BoxHelper(mesh, 0xffa23a);
    this.scene.add(this.marker);
    this.dirty = true;
  }

  private clearMark() {
    if (this.marker) {
      this.scene.remove(this.marker);
      this.marker.geometry.dispose();
      this.marker = null;
      this.dirty = true;
    }
  }

  /** Double-click (or numpad .): the part under the pointer fills the view. */
  frame(mesh: THREE.Object3D) {
    const box = new THREE.Box3().setFromObject(mesh);
    const c = box.getCenter(new THREE.Vector3());
    const r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, this.radius / 200);
    const info = this.cameraInfo();
    this.place(info.azimuth, info.polar, this.fitDistance(r), c);
  }

  private onWheel = (e: WheelEvent) => {
    if (!e.shiftKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    /* Shift often turns a vertical wheel into a sideways one: take whichever moved. */
    const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    this.spin(Math.sign(d) * Math.min(30, Math.abs(d) / 4 + 2));
  };

  /**
   * 🔭 MODELFOCUS: OrbitControls hears a drag end on the document, but a floating model stops its pointerup there (so
   * the board under it never sees the press). It kept the first pointer for ever and ignored every later drag: one
   * turn, then stuck. The end is handed to it here, on the canvas, before anything can stop it.
   */
  private onUp = (e: PointerEvent) => {
    const c = this.controls as unknown as { _pointers?: number[]; _onPointerUp?: (e: PointerEvent) => void };
    if (c._pointers?.includes(e.pointerId)) c._onPointerUp?.(e);
  };

  private onDouble = (e: MouseEvent) => {
    const hit = this.pick(e.clientX, e.clientY);
    if (hit) this.frame(hit.mesh);
  };

  private resize() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  /** The view as a PNG data URL, with an overlay canvas (the markup) drawn over it. */
  snapshot(overlay?: HTMLCanvasElement | null): string {
    this.draw();
    const src = this.renderer.domElement;
    const out = document.createElement("canvas");
    out.width = src.width;
    out.height = src.height;
    const g = out.getContext("2d")!;
    g.drawImage(src, 0, 0);
    if (overlay && overlay.width) g.drawImage(overlay, 0, 0, out.width, out.height);
    return out.toDataURL("image/png");
  }

  dispose() {
    this.flyer?.end();
    for (const d of this.labels.values()) d.remove();
    this.labels.clear();
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.unwatch();
    /* The sun goes on with the renderer to the next view: out of this scene before the scene is freed. */
    this.sun.light.removeFromParent(); this.sun.light.target.removeFromParent(); this.sun.disc.removeFromParent();
    /* 🌊 SIMVIEW: shaders back on for the next view that borrows this sun. */
    this.sun.light.castShadow = true; this.sun.disc.visible = true;
    this.life?.layer.stopAllAction();
    for (const g of this.guests) g.dispose();
    this.guests = [];
    this.gen?.dispose(); this.gen = null;
    this.aimOverlay?.dispose();
    this.mixer?.stopAllAction();
    if (this.root) this.mixer?.uncacheRoot(this.root);
    this.ro.disconnect();
    this.renderer.domElement.removeEventListener("wheel", this.onWheel, { capture: true });
    this.renderer.domElement.removeEventListener("dblclick", this.onDouble);
    this.renderer.domElement.removeEventListener("pointerup", this.onUp);
    this.controls.dispose();
    this.restoreLooks();
    freeScene(this.scene, this.kit.env);
    this.scene.environment = null;
    this.scene.clear();
    giveKit(this.kit);
  }

  /** The materials a look swapped out, back on their meshes, so they are freed with the model. */
  private restoreLooks() {
    for (const [m, mat] of this.originals) m.material = mat;
    this.originals.clear();
  }
}

/** A part's name as Blender shows it: the object's name (a multi-material mesh splits into children named after it). */
export function partName(m: THREE.Object3D): string {
  let o: THREE.Object3D | null = m;
  while (o && (!o.name || /^(Mesh|Object|node)?_?\d*$/.test(o.name))) o = o.parent;
  return o?.name || "unnamed part";
}

/**
 * 🏮 MODELBOARD (J's super_jump_r2, 28 Nov 2026: the takes stood as specks on a 669-wide ground): the box the view is
 * fitted to leaves out flat ground and floor planes (a mesh far thinner than it is wide), so the takes on them fill the
 * view. A model made only of flat parts keeps its whole box.
 */
export function fitBox(obj: THREE.Object3D): THREE.Box3 {
  obj.updateMatrixWorld(true);
  const all = new THREE.Box3().setFromObject(obj);
  const kept = new THREE.Box3();
  const b = new THREE.Box3(), s = new THREE.Vector3();
  /*
   * 🐙 KRAKENVIEW (J, 1 Dec: "I can't see anything in the kraken one"): a part shrunk away (a prop a take hides by
   * scale 0.001 until its clip, parked wherever it waits) or hidden is not what shows, so it does not stretch the
   * frame: the kraken's boats and spray sat 50 blocks round it and the creature came out a speck. "Shrunk" is beside
   * the model's own biggest part scale, so a model built in millimetres (every part at 0.001) still frames on all.
   */
  let top = 0;
  obj.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) top = Math.max(top, o.matrixWorld.getMaxScaleOnAxis()); });
  const shown = new Set<THREE.Object3D>();
  obj.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh && o.matrixWorld.getMaxScaleOnAxis() >= top * 0.01) shown.add(o); });
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry || !shown.has(m)) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    b.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
    b.getSize(s);
    const flat = s.y <= 0.02 * Math.max(s.x, s.z) && Math.max(s.x, s.z) > 0;
    if (!flat) kept.union(b);
  });
  return kept.isEmpty() ? all : kept;
}
