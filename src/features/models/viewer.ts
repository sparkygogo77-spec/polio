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
import { hurtRed, type V3 } from "@/features/hub/simRules";
import { rng, sortClips } from "@/features/creatures/life";
import { MOVE_TUNE } from "@/features/creatures/moveTune";
import { seeded, type Vec } from "@/features/hub/shatter";
import * as THREE from "three";
import { type PartPalette } from "./partPalette";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TrueLight } from "./float/light";
import { ChargePlayer } from "./float/charge";
import { AimOverlay } from "./aimOverlay";
import { type AimShot } from "@/features/playtest/aim";
import { Pace, Sun, watchInFrame } from "./engine/sun";
import { GenWorld } from "./genWorld";
import { PlaceWorld } from "./placeWorld";
import { GameLook, LOOK, fogState, type LookState } from "./gameLook";
import { Bend, Guest, HeadLook, contactGap, type Foe, type GuestState, type Other } from "@/features/creatures/guest";
import type { LegStand } from "@/features/creatures/legReach";
import { Stitch } from "@/features/creatures/stitch";
import { SHAKE_MODES, ringsOf, type FightEvent, type Fighter, type ShakeMode } from "@/features/creatures/fight";
import { TUNE, setTune, type SenseOverride, type Senses, type Tune } from "@/features/creatures/senses";
import { type Shape } from "@/features/creatures/sensesBody";
import { type V3c } from "@/features/creatures/sensesContact";
import { SenseView } from "@/features/creatures/sensesView";
import { Mind } from "@/features/creatures/mind";
import { type Fish, type School } from "@/features/creatures/fish";
import { freshStatus, hit, type Status } from "@/features/creatures/status";
import { mcStatsFor } from "@/features/creatures/mc";
import { Flyer } from "./fly";
import type { GameArm } from "@/features/playtest/arm";
import { type Look, type FollowCode, type ReplayFrame } from "./stage/common";
import { type Kit, takeKit, giveKit, freeScene } from "./stage/kit";
import * as camera from "./stage/camera";
import * as places from "./stage/places";
import * as look from "./stage/look";
import * as life from "./stage/life";
import * as thoughts from "./stage/thoughts";
import * as flycam from "./stage/flycam";
import * as labride from "./stage/labride";
import * as guests from "./stage/guests";
import * as fights from "./stage/fights";
import * as senses from "./stage/senses";
import * as gaze from "./stage/gaze";
import * as camclear from "./stage/camclear";
import * as anvil from "./stage/anvil";
import * as smart from "./stage/smart";
import { RoundStand } from "@/features/sandrounds/stand";
import { Companion } from "@/features/creatures/companion/companion";
import type { HeldItem } from "@/features/play/hotbar";
import { comfortAmount } from "@/features/playtest/feel/comfort";
export { type ViewName, type Look, type CameraInfo, type FollowCode, FOLLOWS, type TakeTime, takeTimeOf, EYE, type CarriedView, FIRST_FOV, THIRD, followOfName, fpsOfTimes, partName, fitBox } from "./stage/common";


export class ModelStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  host: HTMLElement;
  /** 🎮 PLAYTEST: the crosshair over 1st, and each web shot of this take measured against it (null: not measured yet). */
  aimOverlay: AimOverlay | null = null;
  aimShotsCache: AimShot[] | null = null;
  root: THREE.Object3D | null = null;
  /** 🎬 SIMONE: the size the pane set (1 = as loaded); back to 1 with each new file. */
  sized = 1;
  /** 🎬 SIMONE part 4: the model's loose blocks (`…_chunk_…`), the parts that knock them, the floor they land on. */
  loose: { node: THREE.Object3D; rest: [THREE.Vector3, THREE.Quaternion, THREE.Vector3]; free: boolean; moving: boolean; p: Vec; v: Vec; spin: Vec; q: THREE.Quaternion; s: THREE.Vector3; half: number }[] = [];
  hitters: THREE.Object3D[] = [];
  looseFloor = 0;
  looseTime = 0;
  looseRand = seeded(7);
  shatterOn = true;
  /** 🎬 SIMONE part 3: a lantern's glow layer (its own file), its light and its strength. */
  glowLayer: { obj: THREE.Object3D; mats: THREE.MeshBasicMaterial[]; light: THREE.PointLight; f: number } | null = null;
  /** 🧹 SANDFIX (J, 6 Dec: "i still cant watch the glow animation here"): the lantern's charge, playing on its glow layer on a loop (stage/look.ts). */
  glowLoop: { t: number; dur: number; fps: number; charge: number[]; peak: number } | null = null;
  glowMul = 1;
  looseBones: THREE.Object3D[] = [];
  looseGap = Infinity;
  looseNear = "";
  grid: THREE.Group;
  marker: THREE.BoxHelper | null = null;
  originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  radius = 1;
  center = new THREE.Vector3();
  raf = 0;
  private ro: ResizeObserver;
  ray = new THREE.Raycaster();
  disposed = false;
  /** What is drawn on the model (🎯 MARK3D): kept across a model change; the mark-up clears it. */
  readonly overlay = new THREE.Group();
  /**
   * Something changed that the camera does not know about (a look, a mark, a size): draw the next frame.
   * ⚙ ENGINE: it may have moved a part, so the sun's shadows are drawn again too (a camera turn alone never does).
   */
  isDirty = true;
  get dirty() { return this.isDirty; }
  /** Draw again without saying a body moved (the caller says when shadows are stale). */
  isDirtyNow() { this.isDirty = true; }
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
  restLeft = -1;
  wakeLoop: () => void = () => {};
  rest(...a: Parameters<typeof life.rest>) { return life.rest.call(this, ...a); }
  get resting() { return this.restLeft >= 0; }
  private unwatch: () => void = () => {};
  pace: Pace;
  private lastDrawn = 0;
  counts = { ticks: 0, drawn: 0, woke: 0, warmed: 0 };
  /** Everything in the model (flat ground too): how far the sun's shadows and the far plane must reach. */
  whole = { center: new THREE.Vector3(), radius: 1 };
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
  mixer: THREE.AnimationMixer | null = null;
  /** 🏠 HUB 5: the creature's own scene round it (`setWorld`), or null. */
  world: { env: THREE.Object3D; person: THREE.Object3D; look: THREE.Object3D; last: THREE.Vector3; base: THREE.Vector3; bounds: { min: V3; max: V3 }; margin: number; low: number; grounds: Map<string, number | null>; follow: V3; sway: number; hurtAt: number; back: string | null; reds: Map<THREE.Material, { c: THREE.Color; i: number }>; water: boolean; props: THREE.Object3D[]; clips: THREE.AnimationClip[]; moves: Record<string, { distance: number; time: number }>; sky: THREE.Color; deep: THREE.Color; under: THREE.FogExp2; far: THREE.Fog } | null = null;
  /**
   * 🌊 SIMVIEW (J, 1 Dec: "I need my simulated environment for everything with the behaviours and animations within it,
   * that will be the standard view"): the creature's life in its world (`creatures/life.ts` decides): a move or a rest
   * as its base (in place; the brain walks it along a wander route), acts layered on top in a second mixer.
   */
  life: {
    r: () => number; sort: ReturnType<typeof sortClips>; motion: string; floor: boolean; home: THREE.Vector3; reach: number;
    forward: number; face: number; heading: number; speed: number; state: "move" | "rest"; target: [number, number] | null; restLeft: number; actLeft: number;
    base: THREE.AnimationAction | null; baseName: string; inPlace: Map<string, THREE.AnimationClip>; layer: THREE.AnimationMixer;
    layers: Map<string, THREE.AnimationAction>; auto: boolean; travelled: number;
    /** 🌫 SANDREAL: how fast it goes now (blocks/s): gained and lost by its weight, never all at once. */
    cur?: number;
    /** 🧰 SANDPANELS: the clip J is playing on a loop where it stands (its own life is off meanwhile), or "". */
    holding?: string;
    /** 🕷 SPIDERACT: eating while it walks on (J: "it should MOVE independently of EATING"): the eat clip, seconds left. */
    eat?: { clip: string; left: number } | null;
  } | null = null;
  /** 🌊 SIMVIEW (J: "this button is supposed to toggle shaders"): sun, shadows and reflections on, or plain light. */
  shaded = true;
  plainLight: THREE.AmbientLight | null = null;
  /** 🌊 SIMVIEW part 2: the endless generated world round the creature (sea or land). */
  gen: GenWorld | PlaceWorld | null = null;
  /** 🌿 SHADELOOK: the game look of the sandbox world (sky, haze, wind, motes, frame time); made with the first world. */
  shade: GameLook | null = null;
  /** 🌿 SHADELOOK: the game sky is up this frame (rideWorld decides: not under water, and the switch says so). */
  skyUp = false;
  clips: THREE.AnimationClip[] = [];
  /** 🎬 SIMONE: every clip the file carries (`clips` is what plays now). */
  allClips: THREE.AnimationClip[] = [];
  private lastPlay = 0;
  /**
   * 🏮 MODELBOARD (J, 28 Nov 2026: "I should be able to press play to play the animation sequences and pause"): held
   * still on its frame while true; `seek` moves it by hand. Plays on a loop by itself until J pauses it.
   */
  paused = false;
  /** 🎞 VIEWER: the game camera riding with the body, or null for the free orbit. */
  follow: FollowCode | null = null;
  /** The file's own cameras, by code (glTF cameras named 1P / 3P-BACK / 3P-FRONT). */
  fileCams = new Map<FollowCode, THREE.Camera>();
  /** 🏮 MODELBOARD: a faint floor grid under a floating model (the background J picks; `float/store.ts` `bg`). */
  floorOn = false;
  /** A baked light timeline in the file (the Dark Lantern's G3 charge), playing on a loop by itself (`float/charge.ts`). */
  charge: ChargePlayer | null = null;
  /** The viewer's suns, kept to describe them to Blender (`rig`). */
  suns: { light: THREE.DirectionalLight; name: string }[] = [];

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

    if (this.floating) this.light = this.kit.light;
    this.lightUp(this.kit.env);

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
    this.renderer.domElement.addEventListener("pointermove", this.onMove);
    this.renderer.domElement.addEventListener("pointerleave", this.onLeave);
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
      if (this.mixer && !held) { this.mainBend?.undo(); this.mainStitch?.undo(); this.mixer.update(real); this.knitMain(); this.dirty = true; }
      /* 🧠 SMARTMOBS: everyone here senses and thinks before anyone moves. */
      if (this.world && !held) smart.stepSmart.call(this, real);
      if (this.life && !held) { this.stepLife(real); this.stepMainTask(real); this.stepMainFall(real); }
      if (this.guests.length && !held) this.stepGuests(real);
      /* 🧟 ZOMBIESAND: the Zombies mode (rounds, zombies, the 1911), when it is on. */
      if (this.zombieMode?.on && !held) { this.zombieMode.step(real); this.isDirty = true; }
      if (this.world && (this.ringIds.size || this.waves.length || this.shakeAmp > 0.001)) this.drawFightRings(held ? 0 : real);
      if (this.loose.length) this.stepLoose(this.paused ? 0 : real * (this.mixer?.timeScale ?? 1));
      if (this.charge && !this.paused) { this.charge.tick(real); this.dirty = true; }
      if (this.glowLoop && this.glowLayer && !this.paused) this.stepGlowLoop(real);
      /* 🎥 TAKEVIEW: a side take plays its climax round and round. */
      if (this.show) { const tl = this.timeline(); if (tl && (tl.time > this.show.to || tl.time < this.show.from - 0.05)) this.seek(this.show.from); this.trackShow(); }
      if (this.follow) this.ride();
      /* 🦅 PLAYIN: flying or walking in the sandbox moves the camera; everything else keeps living. */
      if (this.flyer?.on) { this.flyer.step(dt, this.camera, this.controls.target, this.oneWorld()); if (this.flyer.busy()) this.isDirty = true; }
      if (this.world) { this.weighMain(); this.stepAnvil(real); this.rideWorld(this.paused ? 0 : real); }
      if (this.pingMark) this.stepPing(real);
      if (this.guests.length) this.cullFar();
      /* 🌊 SIMVIEW3: its head turns to face you (or what it fights); the fish school round it. */
      /* 🌫 SANDREAL (J, 10 Dec: "when i pause in between animations it teleports the mob? shouldnt be possible"): paused,
         the head keeps the turn it had (no time passes for it). Its turn was taken off every frame and only put back
         while playing, so on pause the head, and with it the jaw and the beam, swung back to the clip's own pose. */
      if (this.world && this.mainHead && this.life) { this.root?.updateMatrixWorld(true); const foe = this.mainTask?.foe.at(); this.mainHead.apply(this.life.heading, foe ?? this.gazeOf("main") ?? this.mainLook, this.paused ? 0 : real * MOVE_TUNE.animSpeed); if (this.mainHead.yaw) this.mainStitch?.rejoin(this.mainHead.head); }
      if (this.thoughts) this.drawThoughts();
      if (this.world) smart.drawSmart.call(this, held ? 0 : real);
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
    return { ...this.counts, inFrame: this.inFrame, ratio: this.pace.ratio, sun: this.sun.stats(), sunDir: this.sun.dir.toArray(), near: this.camera.near, far: this.camera.far, calls: this.renderer.info.render.calls };
  }
  pixelAt(...a: Parameters<typeof camera.pixelAt>) { return camera.pixelAt.call(this, ...a); }
  /**
   * ⚙ ENGINE: turns the free camera to where the sun shows (J: "at one point i can look at"): back a little, the model
   * in the lower part of the view and the sun over it, 15° above the middle.
   */
  static readonly SUN_ABOVE = 15;
  lookAtSun(...a: Parameters<typeof camera.lookAtSun>) { return camera.lookAtSun.call(this, ...a); }
  makeGrid(...a: Parameters<typeof places.makeGrid>) { return places.makeGrid.call(this, ...a); }
  load(...a: Parameters<typeof look.load>) { return look.load.call(this, ...a); }
  setModel(...a: Parameters<typeof look.setModel>) { return look.setModel.call(this, ...a); }
  prepare(...a: Parameters<typeof look.prepare>) { return look.prepare.call(this, ...a); }
  setWorld(...a: Parameters<typeof places.setWorld>) { return places.setWorld.call(this, ...a); }

  /* ------------------------------------------------------------------ 🌊 SIMVIEW3: fish, foes, scenarios */

  mainHead: HeadLook | null = null;
  r01 = rng(29);
  fish: { list: Fish[]; schools: School[]; mesh: THREE.InstancedMesh; r: () => number; at: THREE.Vector3; fleeing: number } | null = null;
  spawnFish(...a: Parameters<typeof life.spawnFish>) { return life.spawnFish.call(this, ...a); }
  placeFish(...a: Parameters<typeof life.placeFish>) { return life.placeFish.call(this, ...a); }
  private stepFishNow(...a: Parameters<typeof life.stepFishNow>) { return life.stepFishNow.call(this, ...a); }
  fishState(...a: Parameters<typeof life.fishState>) { return life.fishState.call(this, ...a); }
  foe(...a: Parameters<typeof life.foeStage>) { return life.foeStage.call(this, ...a); }
  nearest(...a: Parameters<typeof life.nearest>) { return life.nearest.call(this, ...a); }

  mainTask: { kind: "fight" | "chase" | "flee"; foe: Foe; left: number; strike: number; winding?: boolean; /** 🐺 PACKHUNT: time left of the swing its blow is in (s): its tusks sweep (`pack.ts`). */ swing?: number; /** 🧠 SMARTMOBS: it chose this itself (its brain may change its mind). */ own?: boolean } | null = null;
  attack(...a: Parameters<typeof life.attack>) { return life.attack.call(this, ...a); }
  private stepMainTask(...a: Parameters<typeof life.stepMainTask>) { return life.stepMainTask.call(this, ...a); }
  mainWhy = "";
  /** The first model's mind (in a generated world); held while a scenario, a task or a click drives it. */
  mainMind: Mind | null = null;
  mainHold = 0;
  mainWas = "rest";
  mainLook: THREE.Vector3 | null = null;
  /** 👀 LOOKCURSOR: the pointer over the view (its ground spot found when asked), and who you sent somewhere (looks free until). */
  cursor: { x: number; y: number; at: number; spot: THREE.Vector3 | null; cam: string } | null = null;
  freeUntil = new Map<string, number>();
  /* 🌫 SANDREAL (J, 10 Dec: "the heads of the models are affected by my camera position find if thats a flaw"): it was:
     dragging to turn the camera moves the pointer too, so every head followed the drag. A drag is not a look. */
  private onMove = (e: PointerEvent) => { if (e.buttons) return; this.setCursor(e.clientX, e.clientY); };
  private onLeave = () => { this.setCursor(null); };
  stepMainMind(...a: Parameters<typeof life.stepMainMind>) { return life.stepMainMind.call(this, ...a); }
  mainNeed() { return life.mainNeed.call(this); }
  waterGaps() { return life.waterGaps.call(this); }
  mainSense(...a: Parameters<typeof life.mainSense>) { return life.mainSense.call(this, ...a); }
  mainEnact(...a: Parameters<typeof life.mainEnact>) { return life.mainEnact.call(this, ...a); }
  mainScene = "";
  fallMain: { from: number; vy: number } | null = null;
  doScene(...a: Parameters<typeof life.doScene>) { return life.doScene.call(this, ...a); }
  private stepMainFall(...a: Parameters<typeof life.stepMainFall>) { return life.stepMainFall.call(this, ...a); }
  mainNow(...a: Parameters<typeof life.mainNow>) { return life.mainNow.call(this, ...a); }

  /**
   * 🌊 SIMVIEW3 (J, 03:32: "i want to see the status of what its thinking"): a small label over each creature with what
   * it is thinking now ("hungry 0.80 → hunt"); the pane's "Thoughts over them" turns them off.
   */
  private thoughts = true;
  labels = new Map<string, HTMLDivElement>();
  /** 🧹 SANDFIX: where each name tag floats (world spot), measured at most every 60 ms: boxing every body part per frame was a top cost. */
  tagSpots = new Map<string, { at: THREE.Vector3; t: number }>();
  setThoughts(on: boolean) { this.thoughts = on; if (!on) { for (const d of this.labels.values()) d.remove(); this.labels.clear(); } this.dirty = true; }
  thoughtsOn(): boolean { return this.thoughts; }
  /**
   * 🔮 FABLEVIEW (measured 2 Dec: 450 ms of every 10 s went on asking the page where the canvas is, every frame, which
   * forces a layout each time): where the canvas sits in its host, read at most twice a second and after a resize.
   */
  canvasAt: { t: number; left: number; top: number; width: number; height: number } | null = null;
  canvasBox(...a: Parameters<typeof life.canvasBox>) { return life.canvasBox.call(this, ...a); }
  private drawThoughts(...a: Parameters<typeof thoughts.drawThoughts>) { return thoughts.drawThoughts.call(this, ...a); }
  /** 💬 SANDWORDS: what one creature ("main" or a guest's id) thinks, in words (its pane and the tag over it say the same). */
  thoughtOf(...a: Parameters<typeof thoughts.thoughtOf>) { return thoughts.thoughtOf.call(this, ...a); }
  showcaseState(...a: Parameters<typeof flycam.showcaseState>) { return flycam.showcaseState.call(this, ...a); }
  playOnly(...a: Parameters<typeof life.playOnly>) { return life.playOnly.call(this, ...a); }
  holdClip(...a: Parameters<typeof life.holdClip>) { return life.holdClip.call(this, ...a); }
  letLive(...a: Parameters<typeof life.letLive>) { return life.letLive.call(this, ...a); }
  holdingNow(...a: Parameters<typeof life.holdingNow>) { return life.holdingNow.call(this, ...a); }
  playGroup(...a: Parameters<typeof life.playGroup>) { return life.playGroup.call(this, ...a); }
  playAll(...a: Parameters<typeof life.playAll>) { return life.playAll.call(this, ...a); }
  clipList(...a: Parameters<typeof life.clipList>) { return life.clipList.call(this, ...a); }
  runningNames(...a: Parameters<typeof life.runningNames>) { return life.runningNames.call(this, ...a); }
  startLife(...a: Parameters<typeof life.startLife>) { return life.startLife.call(this, ...a); }
  inPlaceOf(...a: Parameters<typeof life.inPlaceOf>) { return life.inPlaceOf.call(this, ...a); }
  setBase(...a: Parameters<typeof life.setBase>) { return life.setBase.call(this, ...a); }
  lifeMove(...a: Parameters<typeof life.lifeMove>) { return life.lifeMove.call(this, ...a); }
  lifeRest(...a: Parameters<typeof life.lifeRest>) { return life.lifeRest.call(this, ...a); }
  layerClip(...a: Parameters<typeof life.layerClip>) { return life.layerClip.call(this, ...a); }
  doClip(...a: Parameters<typeof life.doClip>) { return life.doClip.call(this, ...a); }
  private stepLife(...a: Parameters<typeof life.stepLife>) { return life.stepLife.call(this, ...a); }

  /* ------------------------------------------------------------------ 🌊 SIMVIEW2 step 0: the sandbox's other models */

  guests: Guest[] = [];
  /** 🧟 ZOMBIESAND: the sandbox's Zombies mode (stage/zombies.ts), null while it is off. */
  zombieMode: import("./stage/zombies").ZombieMode | null = null;
  guestChain: Promise<unknown> = Promise.resolve();
  /** The first model's radius on the ground at size 1 (set with its world). */
  mainR = 1;
  /** How far the first model's origin is lifted so its lowest foot stands on the ground (at size 1). */
  footLift = 0;
  feetNow(...a: Parameters<typeof life.feetNow>) { return life.feetNow.call(this, ...a); }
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
  followId = "main";
  setGuests(...a: Parameters<typeof guests.setGuests>) { return guests.setGuests.call(this, ...a); }
  applyGuests(...a: Parameters<typeof guests.applyGuests>) { return guests.applyGuests.call(this, ...a); }

  /** Each frame: every guest lives a step, then no two models stand inside each other (J: "they never overlap"). */
  /** Every model of the sandbox as a mind sees it (worked out once a frame). */
  othersNow: Other[] = [];
  hunterOf = new Map<string, number>();
  sandboxOthers(...a: Parameters<typeof guests.sandboxOthers>) { return guests.sandboxOthers.call(this, ...a); }
  private stepGuests(...a: Parameters<typeof guests.stepGuests>) { return guests.stepGuests.call(this, ...a); }

  /* ⚔ FIGHTS ─────────────────────────────────────────────────────────────────────────────────────────────────────────
     J (2 Dec): "give me good fights". J (1 Dec): "I need a camera shake setting and a radius around each mob that shows
     not only how far it can see, hear, but also how far it can be heard and the strength of the waves of the camera
     shake based on its movements". The engine is `creatures/fight.ts`; here: the shake, the rings and waves, who fights
     whom (a matchup, a brawl), slow motion and a replay of the last hit. */
  mainKnock: [number, number] = [0, 0];
  /** 🧠 SMARTMOBS: the brains of this sandbox (`stage/smart.ts`): their switches, why one does what it does, what thinking costs. */
  smartSwitch(...a: Parameters<typeof smart.smartSwitch>) { return smart.smartSwitch.call(this, ...a); }
  smartReport(...a: Parameters<typeof smart.smartReport>) { return smart.smartReport.call(this, ...a); }
  smartState() { return smart.smartState.call(this); }
  shakeMode: ShakeMode = (() => { try { const v = localStorage.getItem("polio.sandbox.shake.v1"); return (SHAKE_MODES as string[]).includes(v ?? "") ? (v as ShakeMode) : "full"; } catch { return "full"; } })();
  shakeAmp = 0;
  shakeT = 0;
  private shakeOff = new THREE.Vector3();
  fightLog: (FightEvent & { t: number; shake: number; dist: number })[] = [];
  fightClock = 0;
  slowBy = 1;
  ringIds = new Set<string>();
  ringGroup: THREE.Group | null = null;
  ringMeshes = new Map<string, THREE.LineLoop[]>();
  waves: { mesh: THREE.Mesh; age: number; life: number; reach: number }[] = [];
  teams = new Map<string, string>();
  teamLeft = 0;
  frames: ReplayFrame[] = [];
  lastHitAt: number | null = null;
  replaying: { from: number; to: number; at: number; end: ReplayFrame; pause: number; freeze: boolean; marked: boolean } | null = null;
  /** 🥊 CONTACT: the last hit as it landed: where the part met the flesh, which way it knocked and how far the body really slid. */
  lastHit: { t: number; from: string; to: string; at3: V3c; dir: [number, number]; knock: number; gap: number; slid: number | null } | null = null;
  hitMarks: THREE.Group | null = null;

  /** Starts the loop if it had stopped (a still view), without losing the clock of a running one. */
  wakeFights() { if (!this.raf) this.wakeLoop(); this.isDirty = true; }
  setShake(...a: Parameters<typeof fights.setShake>) { return fights.setShake.call(this, ...a); }
  shake(): ShakeMode { return this.shakeMode; }
  setSlow(...a: Parameters<typeof fights.setSlow>) { return fights.setSlow.call(this, ...a); }
  slow(): boolean { return this.slowBy < 1; }
  setRings(...a: Parameters<typeof fights.setRings>) { return fights.setRings.call(this, ...a); }
  ringsOn(): string[] { return [...this.ringIds]; }

  /* 👁 SENSES ─────────────────────────────────────────────────────────────────────────────────────────────────────────
     J (2 Dec): sight cones from each eye, a hearing sphere from the ear, all 3D and draggable; strikes only when the
     striking part touches the other's body; every ring and range in one Settings. The maths: creatures/senses.ts; the
     model reading: sensesBody.ts; the volumes and handles: sensesView.ts. */
  senseOver: Record<string, SenseOverride> = (() => { try { setTune(JSON.parse(localStorage.getItem("polio.sandbox.tune.v1") ?? "{}") as Partial<Tune>); return JSON.parse(localStorage.getItem("polio.sandbox.senses.v1") ?? "{}") as Record<string, SenseOverride>; } catch { return {}; } })();
  senseView: SenseView | null = null;
  shapes = new Map<string, { at: number; shape: Shape; senses: Senses }>();
  senseClock = 0;
  creatureOf(...a: Parameters<typeof senses.creatureOf>) { return senses.creatureOf.call(this, ...a); }
  shapeNow(...a: Parameters<typeof senses.shapeNow>) { return senses.shapeNow.call(this, ...a); }
  /** A fighter with its striking part, reach and body from the model (fight.ts strikes part to body). */
  shaped<F extends Fighter>(id: string, f: F): F {
    const s = this.shapeNow(id, true);
    if (s) {
      f.tip = s.shape.tip; f.reach = s.senses.reach; f.body = s.shape.body;
      /* 🥊 CONTACT: its striking part's height and its body as capsules off the bones now; the ground under it. */
      const c = this.creatureOf(id);
      f.tipY = s.shape.tipY; f.caps = s.shape.caps.length ? s.shape.caps : undefined; f.grips = s.shape.grips || /snake|boa|crocodil|crab|shark|spider|cat/i.test(s.senses.species); f.gy = (c?.at.y ?? 0) - (f.y ?? 0);
    }
    return f;
  }
  perceivedBy(...a: Parameters<typeof senses.perceivedBy>) { return senses.perceivedBy.call(this, ...a); }
  sightBlock(...a: Parameters<typeof senses.sightBlock>) { return senses.sightBlock.call(this, ...a); }
  bodyNow(...a: Parameters<typeof senses.bodyNow>) { return senses.bodyNow.call(this, ...a); }
  bodyState(...a: Parameters<typeof senses.bodyState>) { return senses.bodyState.call(this, ...a); }
  senseFields(...a: Parameters<typeof senses.senseFields>) { return senses.senseFields.call(this, ...a); }
  senseFieldsAt(...a: Parameters<typeof senses.senseFieldsAt>) { return senses.senseFieldsAt.call(this, ...a); }
  sightCut(...a: Parameters<typeof senses.sightCut>) { return senses.sightCut.call(this, ...a); }
  feedShapes(...a: Parameters<typeof senses.feedShapes>) { return senses.feedShapes.call(this, ...a); }
  apartR(...a: Parameters<typeof senses.apartR>) { return senses.apartR.call(this, ...a); }
  touchApart(...a: Parameters<typeof senses.touchApart>) { return senses.touchApart.call(this, ...a); }
  senseState(...a: Parameters<typeof senses.senseState>) { return senses.senseState.call(this, ...a); }
  setSense(...a: Parameters<typeof senses.setSense>) { return senses.setSense.call(this, ...a); }
  setTuning(...a: Parameters<typeof senses.setTuning>) { return senses.setTuning.call(this, ...a); }
  /** 💾 SCENEFILE: a scene's picks put on the stage, and J's changes handed back to the scene that holds it. */
  setPicks(...a: Parameters<typeof senses.setPicks>) { return senses.setPicks.call(this, ...a); }
  onPicks?: (p: { senses?: Record<string, Record<string, number>>; tune?: Record<string, number>; shake?: string }) => void;
  tuning(): Tune { return { ...TUNE }; }
  senseDragged(...a: Parameters<typeof senses.senseDragged>) { return senses.senseDragged.call(this, ...a); }
  lookAtSense(...a: Parameters<typeof senses.lookAtSense>) { return senses.lookAtSense.call(this, ...a); }
  dragSense(...a: Parameters<typeof senses.dragSense>) { return senses.dragSense.call(this, ...a); }
  drawSenses(...a: Parameters<typeof senses.drawSenses>) { return senses.drawSenses.call(this, ...a); }
  senseRadii(...a: Parameters<typeof senses.senseRadii>) { return senses.senseRadii.call(this, ...a); }
  /** 🐊 BITEFIGHT (tests): the tears each guest's jaw made (a croc's squeeze and roll, a shark's shake). */
  biteLog(): Record<string, { kind: string; damage: number; to: string }[]> { return Object.fromEntries(this.guests.map((g) => [g.id, g.bites])); }
  mainFighter(...a: Parameters<typeof fights.mainFighter>) { return fights.mainFighter.call(this, ...a); }
  hurtMain(...a: Parameters<typeof fights.hurtMain>) { return fights.hurtMain.call(this, ...a); }
  fightEvent(...a: Parameters<typeof fights.fightEvent>) { return fights.fightEvent.call(this, ...a); }
  damageLabel(...a: Parameters<typeof fights.damageLabel>) { return fights.damageLabel.call(this, ...a); }
  radiusOf(id: string): number { return id === "main" ? this.mainR * this.sized : this.guest(id)?.radius ?? 1; }
  wave(...a: Parameters<typeof fights.wave>) { return fights.wave.call(this, ...a); }
  ringLayer(...a: Parameters<typeof fights.ringLayer>) { return fights.ringLayer.call(this, ...a); }
  static RING_LOOK: [keyof ReturnType<typeof ringsOf>, number][] = [["sees", 0x7fd4ff], ["hears", 0x5dffa8], ["heard", 0xffd479], ["wave", 0xff7a2a]];
  private drawFightRings(...a: Parameters<typeof fights.drawFightRings>) { return fights.drawFightRings.call(this, ...a); }
  matchup(...a: Parameters<typeof fights.matchup>) { return fights.matchup.call(this, ...a); }
  brawl(...a: Parameters<typeof fights.brawl>) { return fights.brawl.call(this, ...a); }
  /** Stops the matchup (they go back to their own minds when their fight ends). */
  stopFights() { this.teams.clear(); }
  stepTeams(...a: Parameters<typeof fights.stepTeams>) { return fights.stepTeams.call(this, ...a); }
  record(...a: Parameters<typeof fights.record>) { return fights.record.call(this, ...a); }
  replayLastHit(...a: Parameters<typeof fights.replayLastHit>) { return fights.replayLastHit.call(this, ...a); }
  replayingNow(): boolean { return !!this.replaying; }
  /** Ends a replay now (a frozen one too) and puts the sandbox back as it is. */
  endReplay() { if (!this.replaying) return; this.pose(this.replaying.end); this.replaying = null; this.markHit(false); this.dirty = true; }
  pose(...a: Parameters<typeof fights.pose>) { return fights.pose.call(this, ...a); }
  markHit(...a: Parameters<typeof fights.markHit>) { return fights.markHit.call(this, ...a); }
  hitView: { p: THREE.Vector3; t: THREE.Vector3 } | null = null;
  private stepReplay(...a: Parameters<typeof fights.stepReplay>) { return fights.stepReplay.call(this, ...a); }
  contactNow(...a: Parameters<typeof fights.contactNow>) { return fights.contactNow.call(this, ...a); }
  fightState(...a: Parameters<typeof fights.fightState>) { return fights.fightState.call(this, ...a); }
  guest(...a: Parameters<typeof guests.guest>) { return guests.guest.call(this, ...a); }
  guestsState(): GuestState[] { return this.guests.map((g) => g.stateNow()); }
  /** The first model's radius on the ground now. */
  mainRadius(): number { return this.mainR * this.sized; }
  who(...a: Parameters<typeof guests.who>) { return guests.who.call(this, ...a); }
  walkTo(...a: Parameters<typeof guests.walkTo>) { return guests.walkTo.call(this, ...a); }

  /**
   * 🦅 PLAYIN (J, 2 Dec 03:03: "I want to see where on the ground im pinging for the mob to travel to, other mobs should
   * try to get there too"): a marker on the ground where you sent it (a ring and a beam that fade), and every other
   * creature not fighting heads for a spot round it. Hands back how many set off.
   */
  pingMark: { group: THREE.Group; left: number } | null = null;
  ping(...a: Parameters<typeof guests.ping>) { return guests.ping.call(this, ...a); }
  pingState(): { at: number[]; left: number } | null { const p = this.pingMark; return p ? { at: p.group.position.toArray(), left: Math.round(p.left * 10) / 10 } : null; }
  private stepPing(...a: Parameters<typeof guests.stepPing>) { return guests.stepPing.call(this, ...a); }
  /**
   * 🦅 PLAYIN (J, 2 Dec 19:54: "dont force far away mobs to render, also the world should always be moving"): a creature
   * far from the camera is not drawn, but it goes on living (its mind, moves and fights still step).
   */
  static FAR_DRAW = 256;
  farHidden = new Set<Guest>();
  private cullFar(...a: Parameters<typeof guests.cullFar>) { return guests.cullFar.call(this, ...a); }
  farState(): { hidden: string[]; drawn: string[] } { return { hidden: [...this.farHidden].map((g) => g.id), drawn: this.guests.filter((g) => g.root.visible).map((g) => g.id) }; }
  whereIs(...a: Parameters<typeof guests.whereIs>) { return guests.whereIs.call(this, ...a); }
  lookAtMember(...a: Parameters<typeof guests.lookAtMember>) { return guests.lookAtMember.call(this, ...a); }

  /* ------------------------------------------------------------------ 🌊 SIMVIEW2: the Creatures room's statuses */

  status: Status = freshStatus();
  statusNow(): Status { this.weighMain(); return { ...this.status }; }
  /**
   * 💬 SANDWORDS (🧫 SIMTEST, 10 Dec: the sandbox's own croc had 20/20 health, the same croc added as a guest 100/100):
   * the first creature goes by its file's name like a guest ("Scene" and "croc root" are only nodes in the file).
   */
  mainName(): string { return this.name || this.world?.look.name || "creature"; }
  private weighed = "";
  /** Its health from its Minecraft mob and its size, as a guest's (`guest.ts` weigh); a hurt one keeps its share. */
  weighMain() {
    if (!this.world) return;
    const r = this.mainR * this.sized, key = `${this.mainName()} ${this.src ?? ""}|${r.toFixed(3)}`;
    if (key === this.weighed) return;
    this.weighed = key;
    const max = mcStatsFor(`${this.mainName()} ${this.src ?? ""}`, r).health, s = this.status, share = s.maxHp ? s.hp / s.maxHp : 1;
    s.maxHp = max; s.hp = s.dead ? 0 : Math.max(1, Math.round(max * share));
  }
  setMood(...a: Parameters<typeof life.setMood>) { return life.setMood.call(this, ...a); }
  dieNow(...a: Parameters<typeof life.dieNow>) { return life.dieNow.call(this, ...a); }
  revive(...a: Parameters<typeof life.reviveStage>) { return life.reviveStage.call(this, ...a); }
  loadPlace(...a: Parameters<typeof places.loadPlace>) { return places.loadPlace.call(this, ...a); }
  /** 🌳 BIOMES: which real place is loaded (its id), or null for the generated world. */
  placeNow(): string | null { return this.gen instanceof PlaceWorld ? this.gen.id : null; }
  /** 🕸 SPIDERBIOME: the spiders' look in this place (the biome's slot or a random existing look), a test's own table, and the files' own colours. */
  spiderPick: import("@/features/creatures/spiderBiome").Pick | null = null;
  spiderTable: import("@/features/creatures/spiderBiome").SpiderTable | null = null;
  spiderOwn = new Map<object, string>();
  dressSpiders(...a: Parameters<typeof places.dressSpiders>) { return places.dressSpiders.call(this, ...a); }
  placeState(...a: Parameters<typeof places.placeState>) { return places.placeState.call(this, ...a); }
  setClearWater(...a: Parameters<typeof places.setClearWater>) { return places.setClearWater.call(this, ...a); }
  stepPrey(...a: Parameters<typeof guests.stepPrey>) { return guests.stepPrey.call(this, ...a); }

  /** J (2 Dec: "generate as big of an area as i need"): chunks out from the middle (1 = 96 blocks across … 12 = 800). */
  worldSize(): number | null { return this.gen?.radius ?? null; }
  setWorldSize(...a: Parameters<typeof places.setWorldSize>) { return places.setWorldSize.call(this, ...a); }
  lifeState(...a: Parameters<typeof life.lifeState>) { return life.lifeState.call(this, ...a); }
  setShaders(...a: Parameters<typeof places.setShaders>) { return places.setShaders.call(this, ...a); }
  shadersNow(...a: Parameters<typeof places.shadersNow>) { return places.shadersNow.call(this, ...a); }
  genState(...a: Parameters<typeof places.genState>) { return places.genState.call(this, ...a); }
  rideWorld(...a: Parameters<typeof places.rideWorld>) { return places.rideWorld.call(this, ...a); }

  /** 🦶 GROUNDUP (J: "spawn in a model starting with the animation i clicked on"): a guest that is still loading starts on this clip. */
  startClips = new Map<string, string>();
  startWith(...a: Parameters<typeof life.startWith>) { return life.startWith.call(this, ...a); }
  /** 🦶 GROUNDUP: the dock's rewind moves every model of the sandbox (All) or only the one whose pane is open. */
  rewindAll = false;
  /** 🦶 GROUNDUP: the sandbox has more than one model (the dock then shows This one / All). */
  hasGuests() { return this.guests.length > 0; }
  /** 🦶 GROUNDUP: the first model's long body bends over the hills (made with its world). */
  mainBend: Bend | null = null;
  /** 🦵 LEGFIX: its legs, stood on the ground under each foot (null until it first stands; none: no legs found). */
  mainLegs: LegStand | null = null;
  /** 🐊 BITEFIGHT: the first model's loose body (the croc's segments) joined again after every pose (`stitch.ts`). */
  mainStitch: Stitch | null = null;
  knitMain(...a: Parameters<typeof life.knitMain>) { return life.knitMain.call(this, ...a); }
  /** 🐊 BITEFIGHT (tests): the widest opening between the loose body parts of the first model and of each guest (blocks). */
  bodyGaps(...a: Parameters<typeof fights.bodyGaps>) { return fights.bodyGaps.call(this, ...a); }
  /** 🦶 GROUNDUP: its lowest contact's height above the ground under that part, after it was stood (tests). */
  mainGap: number | null = null;
  standMain(...a: Parameters<typeof life.standMain>) { return life.standMain.call(this, ...a); }
  groundAt(...a: Parameters<typeof places.groundAt>) { return places.groundAt.call(this, ...a); }
  oneWorld(...a: Parameters<typeof places.oneWorld>) { return places.oneWorld.call(this, ...a); }
  setCursor(...a: Parameters<typeof gaze.setCursor>) { return gaze.setCursor.call(this, ...a); }
  cursorSpot(...a: Parameters<typeof gaze.cursorSpot>) { return gaze.cursorSpot.call(this, ...a); }
  freeLook(...a: Parameters<typeof gaze.freeLook>) { return gaze.freeLook.call(this, ...a); }
  lookingFree(...a: Parameters<typeof gaze.lookingFree>) { return gaze.lookingFree.call(this, ...a); }
  gazeOf(...a: Parameters<typeof gaze.gazeOf>) { return gaze.gazeOf.call(this, ...a); }
  gazeState(...a: Parameters<typeof gaze.gazeState>) { return gaze.gazeState.call(this, ...a); }
  setSize(...a: Parameters<typeof places.setSize>) { return places.setSize.call(this, ...a); }
  sizeNow(...a: Parameters<typeof places.sizeNow>) { return places.sizeNow.call(this, ...a); }
  setPace(f: number) { if (this.mixer) this.mixer.timeScale = Math.max(0, f); this.dirty = true; }
  paceNow(): number { return this.mixer?.timeScale ?? 1; }
  findLoose(...a: Parameters<typeof places.findLoose>) { return places.findLoose.call(this, ...a); }
  standLoose(...a: Parameters<typeof places.standLoose>) { return places.standLoose.call(this, ...a); }
  boxOf(...a: Parameters<typeof places.boxOf>) { return places.boxOf.call(this, ...a); }
  stepLoose(...a: Parameters<typeof places.stepLoose>) { return places.stepLoose.call(this, ...a); }
  looseReach(...a: Parameters<typeof places.looseReach>) { return places.looseReach.call(this, ...a); }
  addGlow(...a: Parameters<typeof look.addGlow>) { return look.addGlow.call(this, ...a); }
  glowShown(...a: Parameters<typeof look.glowShown>) { return look.glowShown.call(this, ...a); }
  stepGlowLoop(...a: Parameters<typeof look.stepGlowLoop>) { return look.stepGlowLoop.call(this, ...a); }
  setGlow(...a: Parameters<typeof look.setGlow>) { return look.setGlow.call(this, ...a); }
  glowNow(...a: Parameters<typeof look.glowNow>) { return look.glowNow.call(this, ...a); }

  /** 🎬 SIMONE part 4: blocks burst on touch (on by default), and how many there are, thrown and still flying (tests, the pane). */
  setShatter(on: boolean) { this.shatterOn = on; if (!on) this.standLoose(); this.dirty = true; }
  shatterState(...a: Parameters<typeof places.shatterState>) { return places.shatterState.call(this, ...a); }
  hurt(...a: Parameters<typeof fights.hurt>) { return fights.hurt.call(this, ...a); }
  flashHurt(...a: Parameters<typeof fights.flashHurt>) { return fights.flashHurt.call(this, ...a); }

  /** 🎬 SIMSTUDIO part 2: how red the hurt is now (0 to 1), for tests. */
  hurtNow(): number { const w = this.world; return w && w.hurtAt >= 0 ? hurtRed((performance.now() - w.hurtAt) / 1000) : 0; }
  clipMoves(...a: Parameters<typeof life.clipMoves>) { return life.clipMoves.call(this, ...a); }
  worldState(...a: Parameters<typeof places.worldState>) { return places.worldState.call(this, ...a); }

  /**
   * 🔮 FABLEVIEW (J, 2 Dec: "everything is taking a long time to load into the sandbox"; measured: of 11.4 s to open a
   * sandbox with two creatures, 6.6 s was the page frozen while the graphics card's programs were compiled one by one on
   * the first frame). When something new stands in the scene (a model, a world, a guest), its programs are compiled
   * by the browser beside the page (`compileAsync`, all at once), and the frame is drawn when they are ready: the
   * frame before stays up meanwhile, and every button keeps answering. True while it waits (8 s at most).
   */
  warmKey = "";
  warming = 0;
  private warmUp(...a: Parameters<typeof look.warmUp>) { return look.warmUp.call(this, ...a); }
  /** Test hook: how many times the scene's programs were compiled ahead of the frame, and whether one is under way. */
  warmState(): { warmed: number; warming: boolean; drawn: number } { return { warmed: this.counts.warmed, warming: !!this.warming, drawn: this.counts.drawn }; }

  /** Draws one frame: through the true light when floating. */
  draw() {
    this.prepare();
    this.playDress();
    this.counts.drawn++;
    /* ⚔ FIGHTS: the camera shake, a jolt that dies away (up and down more than sideways, like a heavy footfall). */
    /* 🌪 PLAYFEEL2: motion comfort (Feel Calm halves it, Off stops it). */
    const shaking = this.shakeAmp > 0.001 && comfortAmount() > 0;
    if (shaking) {
      const a = comfortAmount() * this.shakeAmp * 0.12 * Math.max(0.5, Math.min(4, this.camera.position.distanceTo(this.controls.target) / 10)), t = this.shakeT * 38;
      this.shakeOff.set(Math.sin(t * 1.3) * a * 0.6, Math.sin(t * 1.9 + 1) * a, Math.sin(t * 1.1 + 2) * a * 0.6);
      this.camera.position.add(this.shakeOff);
    }
    this.shadeFrame();
    this.chargeFrame();
    /* 🌫 SANDREAL3: the first-person lab riding on this sandbox's Play poses its item, arm and camera, then draws its hand pass. */
    const rider = this.flyer?.on ? this.labRider() : null;
    if (rider) { rider.view3(this.camera); this.camera.updateMatrixWorld(); this.isDirty = true; }
    if (this.light) this.light.render(this.scene, this.camera);
    else this.renderer.render(this.scene, this.camera);
    this.chargeOverlay();
    rider?.overlay(this.renderer);
    if (shaking) this.camera.position.sub(this.shakeOff);
  }
  /** 🌿 SHADELOOK: before each frame of a sandbox world: the sky, wind and motes; the grade on; a step down when slow. */
  private shadeFrame(...a: Parameters<typeof look.shadeFrame>) { return look.shadeFrame.call(this, ...a); }
  /** 🌿 SHADELOOK (the pane and tests): the look's switches, frame time and what is on screen. */
  gameLookState(): LookState | null { return this.shade?.state() ?? (this.world ? { on: LOOK.on, sky: LOOK.sky, skyShown: false, sway: LOOK.sway, glow: LOOK.glow, leafShadows: LOOK.leafShadows, quality: "full", ms: 0, fps: 0, haze: null, beamDark: LOOK.beamDark, fog: fogState() } : null); }
  /** 🌿 SHADELOOK (tests): the look's state, plus what the world's leaves, plants, blocks and sky are drawn with now. */
  shadeFacts(...a: Parameters<typeof look.shadeFacts>) { return look.shadeFacts.call(this, ...a); }
  /** 🌿 SHADELOOK: change a switch (kept for every sandbox). */
  setGameLook(...a: Parameters<typeof look.setGameLook>) { return look.setGameLook.call(this, ...a); }
  play(...a: Parameters<typeof life.play>) { return life.play.call(this, ...a); }
  timeline(...a: Parameters<typeof life.timelineStage>) { return life.timelineStage.call(this, ...a); }
  fps(...a: Parameters<typeof life.fpsStage>) { return life.fpsStage.call(this, ...a); }
  takeTime(...a: Parameters<typeof life.takeTime>) { return life.takeTime.call(this, ...a); }

  /** 🎞 VIEWER: which game cameras the file has of its own (the rest are made from the body). */
  ownCameras(): FollowCode[] { return [...this.fileCams.keys()]; }

  /** 🎞 VIEWER: ride a game camera with the body (null: back to the free orbit). */
  /**
   * 🦅 PLAYIN (J, 2 Dec 2026: "i want to pop out like im flying looking at the landscape from the same view im watching
   * now"): Fly (or Walk, Play in this sandbox) from exactly where the camera is. The creatures, fights and fish go on.
   */
  flyer: Flyer | null = null;
  flyFollow: FollowCode | null = null;
  fly(...a: Parameters<typeof flycam.fly>) { return flycam.fly.call(this, ...a); }
  land(...a: Parameters<typeof flycam.land>) { return flycam.land.call(this, ...a); }
  flyState() { return this.flyer?.state() ?? null; }
  /** 🔨 ANVIL: the anvil every sandbox has (the item on it, stage/anvil.ts), and the item you hold in 1st person. */
  anvil: anvil.Anvil | null = null;
  holding: HeldItem | null = null;
  mainIsItem() { return anvil.mainIsItem.call(this); }
  anvilOf() { return anvil.anvilOf.call(this); }
  anvilSpot() { anvil.anvilSpot.call(this); }
  anvilMain() { anvil.anvilMain.call(this); }
  /** 🔨 ANVILFORGE: the next item taken in hand comes up aimed. */
  aimNext = false;
  holdItem(aim = false) { return anvil.holdItem.call(this, aim); }
  /** 🧱 SANDROUNDS: the round out in the sandbox (its grid and the one on the anvil), and the person who lives here. */
  rounds: RoundStand | null = null;
  person: Companion | null = null;
  roundStand() { return (this.rounds ??= new RoundStand(this)); }
  stepAnvil(dt: number) {
    anvil.stepAnvil.call(this, dt);
    this.rounds?.step(Math.min(dt, 0.1));
    const p = this.world?.person;
    if (p && p.userData.body && this.person?.person !== p) { this.person?.dispose(); this.person = new Companion(this, p as THREE.Group); }
    if (!this.paused) this.person?.step(dt);
  }
  anvilHere() { return anvil.anvilHere.call(this); }
  anvilState() { return anvil.anvilState.call(this); }
  /** In a sandbox world (Play walks in it; without one Play opens its own block world). */
  get sandboxed() { return !!this.world; }
  cameraPose(...a: Parameters<typeof flycam.cameraPose>) { return flycam.cameraPose.call(this, ...a); }
  /** 🎬 ANIMPLAY: Play in the sandbox: your arm, the rings asked for or not, and what was hidden last frame. */
  playArm: GameArm | null = null;
  playRings = false;
  playHid: boolean | null = null;
  chargeFrame(...a: Parameters<typeof flycam.chargeFrame>) { return flycam.chargeFrame.call(this, ...a); }
  chargeOverlay(...a: Parameters<typeof flycam.chargeOverlay>) { return flycam.chargeOverlay.call(this, ...a); }
  labHost(...a: Parameters<typeof labride.labHost>) { return labride.labHost.call(this, ...a); }
  labRider(...a: Parameters<typeof labride.labRider>) { return labride.labRider.call(this, ...a); }
  chargeRig(...a: Parameters<typeof flycam.chargeRig>) { return flycam.chargeRig.call(this, ...a); }
  playDress(...a: Parameters<typeof flycam.playDress>) { return flycam.playDress.call(this, ...a); }
  setPlayFov(...a: Parameters<typeof flycam.setPlayFov>) { return flycam.setPlayFov.call(this, ...a); }
  setPlayRings(...a: Parameters<typeof flycam.setPlayRings>) { return flycam.setPlayRings.call(this, ...a); }
  playState(...a: Parameters<typeof flycam.playState>) { return flycam.playState.call(this, ...a); }
  playKit(...a: Parameters<typeof flycam.playKit>) { return flycam.playKit.call(this, ...a); }
  onPlayControl(...a: Parameters<typeof flycam.onPlayControl>) { return flycam.onPlayControl.call(this, ...a); }
  playHand(...a: Parameters<typeof flycam.playHand>) { return flycam.playHand.call(this, ...a); }
  setFollow(...a: Parameters<typeof flycam.setFollow>) { return flycam.setFollow.call(this, ...a); }
  body(...a: Parameters<typeof flycam.bodyStage>) { return flycam.bodyStage.call(this, ...a); }

  /**
   * 🐢 STUTTER (J, 28 Nov 2026: "1st person is broken": the view was the inside of his own head): in first person the eye
   * sits inside the head, as in the game, so the player's head (and whatever else the eye is inside of, a hat, hair, a
   * helmet) is not drawn, the game's way. Put back on any other camera. Small parts only: a sky or a room round the eye stays.
   */
  hidden: THREE.Object3D[] = [];
  shrunk: { bone: THREE.Object3D; scale: THREE.Vector3 } | null = null;
  /** 🎥 FPARM: parts that hold the arms (a torso) draw none of their own triangles while in 1st person. */
  emptied: { geo: THREE.BufferGeometry; start: number; count: number }[] = [];
  hideOwnHead(...a: Parameters<typeof flycam.hideOwnHead>) { return flycam.hideOwnHead.call(this, ...a); }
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
  ownFrame: { center: [number, number, number]; radius: number } = { center: [0, 0, 0], radius: 1 };
  frameBox(): { center: [number, number, number]; radius: number } { return this.ownFrame; }
  carryView(...a: Parameters<typeof flycam.carryView>) { return flycam.carryView.call(this, ...a); }
  applyView(...a: Parameters<typeof flycam.applyView>) { return flycam.applyView.call(this, ...a); }
  /** The frame it stands in now (its own, or the one shared with the takes beside it). */
  sharedFrame(): { center: [number, number, number]; radius: number } { return { center: this.center.toArray() as [number, number, number], radius: this.radius }; }
  shareFrame(...a: Parameters<typeof flycam.shareFrame>) { return flycam.shareFrame.call(this, ...a); }

  /**
   * 🎥 TAKEVIEW (J: "the other two just play a really good camera angle capturing the climax … the flip portion of the
   * swing"): the take's climax, the stretch where the body turns fastest (a flip, a spin), found by playing the take
   * through out of sight once. Null for a take that does not move or has no body.
   */
  climaxCache: { from: number; to: number; at: [number, number, number]; across: [number, number, number]; size: number } | null | undefined;
  climax(...a: Parameters<typeof flycam.climax>) { return flycam.climax.call(this, ...a); }

  /**
   * 🎥 TAKEVIEW: a side take shows its climax on a loop, from a fixed camera J does not drive: `size` is the camera's
   * distance shared by the side takes (the same zoom on both). Null gives the take back.
   */
  show: { from: number; to: number; across: THREE.Vector3; distance: number } | null = null;
  setShowcase(...a: Parameters<typeof flycam.setShowcase>) { return flycam.setShowcase.call(this, ...a); }
  trackShow(...a: Parameters<typeof flycam.trackShow>) { return flycam.trackShow.call(this, ...a); }
  climaxDistance(...a: Parameters<typeof flycam.climaxDistance>) { return flycam.climaxDistance.call(this, ...a); }
  bodyParts(...a: Parameters<typeof look.bodyParts>) { return look.bodyParts.call(this, ...a); }
  hiddenInFirst(): string[] { return [...this.hidden.map((o) => o.name), ...this.emptied.map((e) => `${e.geo.name || "part"} (its own triangles)`)]; }
  headNode(...a: Parameters<typeof flycam.headNode>) { return flycam.headNode.call(this, ...a); }
  ride(...a: Parameters<typeof flycam.ride>) { return flycam.ride.call(this, ...a); }
  aimShots(...a: Parameters<typeof flycam.aimShots>) { return flycam.aimShots.call(this, ...a); }
  rideNow(...a: Parameters<typeof flycam.rideNow>) { return flycam.rideNow.call(this, ...a); }
  /* 🎥 SANDCAM: the sandbox camera out of bodies and blocks, the game cameras on the creature followed. */
  clearCamera(...a: Parameters<typeof camclear.clearCamera>) { return camclear.clearCamera.call(this, ...a); }
  solidAt(...a: Parameters<typeof camclear.solidAt>) { return camclear.solidAt.call(this, ...a); }
  inBody(...a: Parameters<typeof camclear.inBody>) { return camclear.inBody.call(this, ...a); }
  cameraCheck(...a: Parameters<typeof camclear.cameraCheck>) { return camclear.cameraCheck.call(this, ...a); }
  rideCreature(...a: Parameters<typeof camclear.rideCreature>) { return camclear.rideCreature.call(this, ...a); }
  followRoot(...a: Parameters<typeof camclear.followRoot>) { return camclear.followRoot.call(this, ...a); }
  leaveFollow(...a: Parameters<typeof flycam.leaveFollow>) { return flycam.leaveFollow.call(this, ...a); }
  seek(...a: Parameters<typeof life.seek>) { return life.seek.call(this, ...a); }

  /** 🏮 MODELBOARD: a faint floor grid under a floating model, or none. */
  setFloor(...a: Parameters<typeof look.setFloor>) { return look.setFloor.call(this, ...a); }

  /** 🏮 MODELBOARD 2 (J: "remove the grid lines and keep only the red and green axis lines faintly"): no grid, faint axes. */
  faint(...a: Parameters<typeof look.faint>) { return look.faint.call(this, ...a); }

  /** 🏮 MODELBOARD 2: is the floor's grid drawn (the checks): false with only the axes. */
  floorState(...a: Parameters<typeof look.floorState>) { return look.floorState.call(this, ...a); }
  playing(...a: Parameters<typeof life.playing>) { return life.playing.call(this, ...a); }
  rig(...a: Parameters<typeof look.rig>) { return look.rig.call(this, ...a); }
  meshes(...a: Parameters<typeof look.meshes>) { return look.meshes.call(this, ...a); }
  groups(...a: Parameters<typeof look.groups>) { return look.groups.call(this, ...a); }
  frameGroup(...a: Parameters<typeof look.frameGroup>) { return look.frameGroup.call(this, ...a); }
  parts(...a: Parameters<typeof look.parts>) { return look.parts.call(this, ...a); }

  /** 🎛 ROUNDDESK: each material's first colour, before J recoloured it. */
  tinted = new Map<THREE.Material, THREE.Color>();
  ownMaterials(...a: Parameters<typeof look.ownMaterials>) { return look.ownMaterials.call(this, ...a); }
  materials(...a: Parameters<typeof look.materials>) { return look.materials.call(this, ...a); }
  materialOf(...a: Parameters<typeof look.materialOf>) { return look.materialOf.call(this, ...a); }
  recolour(...a: Parameters<typeof look.recolour>) { return look.recolour.call(this, ...a); }

  /** 🚀 RENDERFIX: each painted part's colours (its vertex paint as first loaded, in sRGB) and which vertex is which. */
  paints = new WeakMap<object, { attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute; srgb: Float32Array; pal: PartPalette; idx: Uint32Array[] }>();
  meshNamed(...a: Parameters<typeof look.meshNamed>) { return look.meshNamed.call(this, ...a); }
  paintOf(...a: Parameters<typeof look.paintOf>) { return look.paintOf.call(this, ...a); }
  partColours(...a: Parameters<typeof look.partColours>) { return look.partColours.call(this, ...a); }
  recolourPart(...a: Parameters<typeof look.recolourPart>) { return look.recolourPart.call(this, ...a); }
  setLook(...a: Parameters<typeof look.setLook>) { return look.setLook.call(this, ...a); }
  place(...a: Parameters<typeof camera.place>) { return camera.place.call(this, ...a); }
  fitDistance(...a: Parameters<typeof camera.fitDistance>) { return camera.fitDistance.call(this, ...a); }

  /** 🐙 KRAKENVIEW: the file's own scene cameras (Blender's shots), by name; the follow cameras (1P/3P) are not here. */
  sceneCameras(): string[] { return this.sceneCams.map((c) => c.name); }
  facing(...a: Parameters<typeof camera.facing>) { return camera.facing.call(this, ...a); }
  sceneCams: THREE.Camera[] = [];
  fromCamera(...a: Parameters<typeof camera.fromCamera>) { return camera.fromCamera.call(this, ...a); }
  reset(...a: Parameters<typeof camera.reset>) { return camera.reset.call(this, ...a); }
  frameAll(...a: Parameters<typeof camera.frameAll>) { return camera.frameAll.call(this, ...a); }
  aim(...a: Parameters<typeof camera.aim>) { return camera.aim.call(this, ...a); }
  view(...a: Parameters<typeof camera.view>) { return camera.view.call(this, ...a); }
  spin(...a: Parameters<typeof camera.spin>) { return camera.spin.call(this, ...a); }
  pan(...a: Parameters<typeof camera.pan>) { return camera.pan.call(this, ...a); }
  zoom(...a: Parameters<typeof camera.zoom>) { return camera.zoom.call(this, ...a); }
  cameraInfo(...a: Parameters<typeof camera.cameraInfo>) { return camera.cameraInfo.call(this, ...a); }
  rayAt(...a: Parameters<typeof camera.rayAt>) { return camera.rayAt.call(this, ...a); }
  toScreen(...a: Parameters<typeof camera.toScreen>) { return camera.toScreen.call(this, ...a); }
  setViewAt(...a: Parameters<typeof camera.setViewAt>) { return camera.setViewAt.call(this, ...a); }
  setView(...a: Parameters<typeof camera.setView>) { return camera.setView.call(this, ...a); }
  pick(...a: Parameters<typeof camera.pick>) { return camera.pick.call(this, ...a); }
  mark(...a: Parameters<typeof camera.mark>) { return camera.mark.call(this, ...a); }
  clearMark(...a: Parameters<typeof camera.clearMark>) { return camera.clearMark.call(this, ...a); }
  frame(...a: Parameters<typeof camera.frame>) { return camera.frame.call(this, ...a); }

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

  private resize(...a: Parameters<typeof camera.resize>) { return camera.resize.call(this, ...a); }
  private lightUp(...a: Parameters<typeof look.lightUp>) { return look.lightUp.call(this, ...a); }
  snapshot(...a: Parameters<typeof camera.snapshot>) { return camera.snapshot.call(this, ...a); }

  dispose() {
    this.anvil?.forge.dispose(); this.rounds?.dispose(); this.person?.dispose(); smart.freeSmart(this);
    this.flyer?.end();
    this.playArm?.dispose();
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
    /* 🌿 SHADELOOK: the sun and the glow passes go on to the next view: their own colour and Standard grade back */
    this.shade?.dispose(this.sun.light); this.shade = null;
    if (this.light) this.light.game = false;
    this.aimOverlay?.dispose();
    this.mixer?.stopAllAction();
    if (this.root) this.mixer?.uncacheRoot(this.root);
    this.ro.disconnect();
    this.renderer.domElement.removeEventListener("wheel", this.onWheel, { capture: true });
    this.renderer.domElement.removeEventListener("dblclick", this.onDouble);
    this.renderer.domElement.removeEventListener("pointerup", this.onUp);
    this.renderer.domElement.removeEventListener("pointermove", this.onMove);
    this.renderer.domElement.removeEventListener("pointerleave", this.onLeave);
    this.controls.dispose();
    this.restoreLooks();
    freeScene(this.scene, this.kit.env);
    this.scene.environment = null;
    this.scene.clear();
    giveKit(this.kit);
  }
  restoreLooks(...a: Parameters<typeof look.restoreLooks>) { return look.restoreLooks.call(this, ...a); }
}
