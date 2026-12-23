/**
 * 🎮 PLAYTEST: the sandbox, drawn. All the physics is in `physics.ts`; this file draws blocks, the lines, the moon,
 * and turns the mouse and keys into an Input.
 *
 * Round 2 (J, 28 Nov 2026): it sits in the model workspace over the Builder's own background (the canvas is clear:
 * the nebula, or the background J chose, shows through; the sky only goes black with stars on the way to the moon).
 * Keys: click takes the mouse · WASD · double-tap W sprint (Ctrl too) · Shift crouch (hold to charge a super jump) ·
 * Space jump · double-tap Space flight · left hold web swing · right hold web zip · E reel · Q flip · R again.
 */
import * as THREE from "three";
import { watchDpr } from "@/core/lib/lateSize";
import { letGo, watchContext, type ContextCare } from "@/features/hub/floor/contextCare";
import { blockMaterial } from "./blocks";
import { WorldSky, keepLook, keptLook, WORLD_LOOKS, type WorldLookId } from "./world";
import {
  type Input, type Player, type Scene, type SceneName, type Vec3,
  MOON, TUNE, bobView, catchUp, eyeOf, shakeView, lookDir, lookOf, raycast, readout, scene, startPlayer, step, upOf, worldOf,
} from "./physics";
import { blocksOf, filledBlocks, takeClipsToPlay, type SetBox } from "./takes";
import { SHADE, ShaderChain, loadShade } from "./shaders";
import { Bench } from "./bench";
import { craterCells, craterWalls } from "./crater";
import { Pace } from "@/features/models/engine/sun";
import { GameArm } from "./arm";
import { fovNow, keepFov, keptFov } from "./fov";
import { applyFeel, comfortAmount, makeFeel, viewAxes, WindStreaks } from "./feel";
import { fovModifier } from "./feel/feel";

/** Mouse turn, radians per pixel. */
const TURN = 0.0024;
/** Two taps this close together are a double-tap, seconds (Minecraft: 7 ticks). */
const DOUBLE_TAP = 0.3;
const LINE_GREEN = 0x5dffa8;
/** The sky is clear (the Builder shows) up to here, then fades to black with stars by the second height (moon.md). */
const SKY_FADE = [320, 600] as const;
/** ⚙ ENGINE: how far under the grass a crater's top dirt blocks stop, in blocks (so the two never share a plane). */
export const CRATER_DIP = 0.004;

/** 🧪 SANDBOX: grass block tops on the ground, as in the game (J: "grass blocks on the ground instead of this grid"). */
function grassTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 16;
  const g = c.getContext("2d")!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) { const v = 0.78 + rnd() * 0.3; g.fillStyle = `rgb(${Math.round(94 * v)},${Math.round(157 * v)},${Math.round(52 * v)})`; g.fillRect(x, y, 1, 1); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  return t;
}

/** 🎮 PLAYTAKE: a body is a player when it has a head and arms or legs (a spider has legs but no head part named so). */
function isPlayerRig(body: THREE.Object3D): boolean {
  let head = false, limbs = false;
  body.traverse((o) => { if (/head|skull/i.test(o.name)) head = true; if (/arm|leg/i.test(o.name)) limbs = true; });
  return head && limbs && !/spider|creature|mob/i.test(body.name);
}

export class PlayStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene3 = new THREE.Scene();
  /** 🎬 ANIMPLAY (J, 3 Dec 2026: "Fov is wrong"): the game's field of view, 70 unless J chose another (30 to 110). */
  fov = keptFov();
  readonly camera = new THREE.PerspectiveCamera(this.fov, 1, 0.05, 6000);
  scene: Scene;
  player: Player;
  /** Where the mouse looks. */
  input: Input;
  /** Tests may set this to drive the player instead of the mouse and keys. */
  script: Input | null = null;
  /** Latched by double-taps. */
  sprintOn = false;
  flyOn = false;
  /** 🌪 PLAYFEEL2: the game's feel (feel.json): events, their sums, the watch on the player; the wind streaks over the view. */
  readonly feel = makeFeel(TUNE.superFull);
  private wind!: WindStreaks;
  /** The view eased toward the kept one (sprint, fly), before the feel's widening. */
  private viewFov = 0;
  private keys = new Set<string>();
  private buttons = 0;
  private lastTap: Record<string, number> = {};
  private world = new THREE.Group();
  private far = new THREE.Group();
  private stars: THREE.Points;
  private line: THREE.Mesh;
  private zipLine: THREE.Mesh;
  private pad: THREE.Mesh;
  private raf = 0;
  private ro: ResizeObserver;
  private acc = 0;
  private last = 0;
  private disposed = false;
  private textures: THREE.Texture[] = [];
  /** 🌈 SHADERS: J's pack's effects, rebuilt (shaders.ts). */
  readonly shaders: ShaderChain;
  private solid: THREE.Object3D[] = [];
  private lastFrame = 0;
  /** 🧪 SANDBOX: F freezes time (the look still turns); B breaks the block you look at, as in the game. */
  frozen = false;
  private broken = new Set<string>();
  private base: Scene | null = null;
  /** The take loaded in (its still parts are blocks in `scene.boxes`; its moving parts play as a ghost). */
  take: { name: string; group: THREE.Object3D; mixer: THREE.AnimationMixer | null } | null = null;
  /**
   * 🎮 INSTAPLAY (J, 29 Nov 2026: "IM TRYING TO PLAY TEST THE NEW SWINGS AND ITS TAKING ME BACK TO THIS MENU I DONT WANT
   * THIS MENU TO NAVIGATE JUST LET ME INSTA PLAY EACH FILE"): the take keys while playing, handled by the page (it holds
   * the list): N the next untested take, ] the next, [ the one before, R this take from its start.
   */
  onTakeKey: ((k: "untested" | "next" | "prev") => void) | null = null;
  private takeClips: THREE.AnimationClip[] = [];
  private bits: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }[] = [];
  /** 🔧 WORKBENCH: the landing a crater was last dug for (one crater per landing), and how many were dug. */
  private dugFor: Player["landing"] = null;
  craters = 0;
  /** Frames slower than 50 ms, with when they came (finding the drop J sees about every 10 s). */
  readonly hitches: number[] = [];
  /** 🛠 ARMORY: the workshop bench (bench.ts). */
  readonly bench = new Bench();
  private ndc = new THREE.Vector2();
  /* Kept between frames: a new vector every frame is garbage the browser stops to sweep (the drop every ~10 s). */
  private hand = new THREE.Vector3();
  /** 🎮 PLAYTAKE: your arm in first person (tests/playtake.mjs reads it). */
  readonly arm: THREE.Group;
  private gameArm: GameArm;
  /**
   * 🔦 FPLAB3 (J, 2 Dec 2026: "FIRST PERSON LAB SHOULDNT BE ANY DIFFERENT VIEW FROM THE MODEL SANDBOX VIEW, IN PLAY MODE"):
   * the first-person lab rides on Play. Once the eye is placed it may move it (3rd person) and stand its body; after the
   * world is drawn it draws the hand on top. While it rides, Play's own arm steps aside for the lab's.
   */
  rider: { view3(cam: THREE.PerspectiveCamera): void; overlay(renderer: THREE.WebGLRenderer): void } | null = null;
  private tmpA = new THREE.Vector3();
  private tmpB = new THREE.Vector3();
  private ground = new THREE.Vector3();
  /**
   * ⚙ ENGINE: the block pictures, their materials and the one cube shape are made once and used again by every
   * rebuild (a crater or a broken block made them all anew, and the GPU took them all again: a dropped frame).
   */
  private looks: { ground: THREE.Texture; stoneA: THREE.MeshLambertMaterial; stoneB: THREE.MeshLambertMaterial; dirt: THREE.MeshLambertMaterial; cube: THREE.BoxGeometry; plane: THREE.PlaneGeometry; bit: THREE.BoxGeometry; dirtBit: THREE.MeshLambertMaterial; stoneBit: THREE.MeshLambertMaterial } | null = null;
  /*
   * 🎮 PLAYFEEL (J, 30 Nov 2026: "gridded blocks have a visual glitch"): under ~46 frames a second Pace drew the world as
   * small as 60% and stretched it, so every block line came out soft and stepped. Like the game, Play is never drawn
   * under the screen's own pixels; on a sharper screen it may still step down to them.
   */
  /** 🎮 PLAYFEEL: the view bob's walked distance, its size, and where and when the last frame was. */
  private bob = { walk: 0, size: 0, at: 0, x: 0, z: 0 };
  /** 🎮 PLAYFEEL: the sky, its clouds and the fog's colour (world.ts). */
  readonly sky = new WorldSky(keptLook());
  private skyTint = new THREE.Color();
  private pace = ((max) => new Pace(max, Math.min(1, max)))(Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1));

  constructor(private host: HTMLElement, name: SceneName) {
    /* A clear canvas: the Builder's background is the sky. */
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    const el = this.renderer.domElement;
    el.style.cssText = "display:block;width:100%;height:100%;cursor:crosshair";
    el.setAttribute("data-playtest-canvas", "");
    host.appendChild(el);
    this.wind = new WindStreaks(host);
    const hemi = new THREE.HemisphereLight(0xcfd8ff, 0x3a2f55, 1.7);
    this.scene3.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(30, 60, 20);
    this.scene3.add(sun, sun.target, this.world, this.far, this.camera);
    /* 🎮 PLAYTAKE (J, 29 Nov 2026: "still cant see my hand"): your right arm in first person, the game's way: a sleeve and
       a hand at the bottom right of the view, raised toward the web while you hold one. */
    /* 🎬 ANIMPLAY (J, 3 Dec 2026: "my hand is gone"): the game's own arm, as the Held view has it (arm.ts). */
    this.gameArm = new GameArm();
    const arm = this.gameArm.group;
    this.arm = arm;
    this.camera.add(arm);
    loadShade();
    this.shaders = new ShaderChain(this.renderer, this.scene3, this.camera, sun, hemi);
    const thin = () => new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 1), new THREE.MeshBasicMaterial({ color: LINE_GREEN }));
    this.line = thin(); this.zipLine = thin();
    this.pad = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: LINE_GREEN }));
    /* Stars at infinity: they ride with the eyes (MOON round 2) and show as the sky goes black. */
    const sp = new Float32Array(2200 * 3);
    for (let i = 0; i < 2200; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      sp.set([r * Math.cos(a) * 4000, u * 4000, r * Math.sin(a) * 4000], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.scene3.add(this.line, this.zipLine, this.pad, this.stars, this.bench.group, this.sky.group);
    this.scene = scene(name);
    this.player = startPlayer(this.scene);
    this.input = { yaw: this.player.yaw, pitch: this.player.pitch };
    this.build();

    el.addEventListener("mousedown", this.onDown);
    el.addEventListener("contextmenu", this.onMenu);
    window.addEventListener("mouseup", this.onUp);
    window.addEventListener("mousemove", this.onMove);
    window.addEventListener("keydown", this.onKey, true);
    window.addEventListener("keyup", this.onKeyUp, true);
    window.addEventListener("blur", this.onBlur);
    this.ro = new ResizeObserver(() => { this.sizeDue = true; }); // taken by the next frame, just before it draws
    /* The picture given back by the browser: its shadows are drawn anew (three itself remakes the rest). */
    this.care = watchContext(this.renderer.domElement, { onRestored: () => { this.shaders.stale = true; this.sizeDue = true; } });
    this.unpixel = watchDpr((d) => { if (this.pace.limit(Math.min(2, d))) this.sizeDue = true; });
    this.ro.observe(host);
    this.resize();
    this.last = performance.now();
    const tick = (now: number) => {
      if (this.disposed) return;
      /* 🏃 ONESTEP: the frame's time, capped at FRAME_CAP (0.25 s), never at 0.1: the lab ran slow below 10 fps. */
      const span = (now - this.last) / 1000;
      if (this.frozen || this.bench.on) this.acc = 0;
      const frame = now - this.last;
      if (this.lastFrame && frame > 50) { this.hitches.push(Math.round(now)); if (this.hitches.length > 40) this.hitches.shift(); }
      this.take?.mixer?.update(this.frozen ? 0 : Math.min(0.1, frame / 1000));
      /* A take that moves casts moving shadows; with none (or frozen) the shadow map stands until you walk on. */
      if (this.take?.mixer && !this.frozen) this.shaders.stale = true;
      if (!this.bench.on && this.pace.tick(this.lastFrame ? frame : 0)) { this.renderer.setPixelRatio(this.pace.ratio); this.resize(); }
      this.flyBits(Math.min(0.1, frame / 1000));
      if (!this.frozen && !this.bench.on) this.acc = catchUp(this.acc, span, (dt) => { step(this.scene.world, this.player, this.script ?? this.heldInput(), dt); this.craterCheck(); });
      /* 🌪 PLAYFEEL2: the game's feel, a game tick at a time: its sums, then what the player did posts the next events. */
      if (!this.frozen && !this.bench.on) this.feel.feel.advance(span, () => this.feel.watch.tick(this.player));
      /* Minecraft's sprint ends when W is let go or a wall is hit. */
      if (this.player.flightEnded && this.flyOn) this.flyOn = false;
      if (this.sprintOn && !this.script && (!this.keys.has("KeyW") || /wall/.test(this.player.note))) this.sprintOn = false;
      this.last = now;
      if (this.sizeDue) this.resize();
      this.draw();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  load(name: SceneName) { this.scene = scene(name); this.base = null; this.broken.clear(); this.dropTake(); this.reset(); this.build(); }
  /** The physics world with the broken blocks taken out. */
  private rewire() {
    const boxes = this.scene.boxes, broken = this.broken, inner = worldOf(boxes, this.scene.world.moon);
    this.scene = { ...this.scene, world: { moon: inner.moon, solid: (x, y, z) => !broken.has(`${x},${y},${z}`) && inner.solid(x, y, z) } };
  }
  /**
   * 🧪 SANDBOX: a take (a .glb) put into the sandbox: still parts as blocks, moving parts as a ghost playing its move.
   * 🎥 TAKEVIEW part 2 (J, 29 Nov 2026: webswing_r7_l3 loaded, "nothing plays"): a round's takes stand 90 blocks apart in
   * Blender (L1 at x 0, L2 at 90, L3 at 180, L4 at 270), so the ghost played far off while J stood at the tower. Loaded,
   * J now stands where the take starts, beside its ghost. With `takeOver` (Play pressed on a take in the model view: "pressing
   * play should put me in the scenario of the video loop taken over by me and i can control it") he takes the body's place
   * at that moment instead: its place, speed, facing and web; the ghost's body goes.
   */
  async loadTake(url: string, name: string, takeOver?: number) {
    const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
    const gltf = await new GLTFLoader().loadAsync(url);
    if (this.disposed) return;
    this.dropTake();
    this.base ??= this.scene;
    const group = gltf.scene;
    group.updateMatrixWorld(true);
    const boxes: SetBox[] = [], filled: SetBox[] = [];
    /* 🎮 PLAYTAKE: a part moves when it or anything above it is keyed (the spider's legs hang under keyed pivots): those
       play as the ghost and are never blocks. */
    const keyed = new Set(gltf.animations.flatMap((a) => a.tracks.map((t) => t.name.slice(0, t.name.lastIndexOf(".")))));
    const moves = (o: THREE.Object3D | null): boolean => !!o && (keyed.has(o.name) || moves(o.parent));
    const v = new THREE.Vector3();
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh || moves(o)) return;
      const b = new THREE.Box3().setFromObject(m);
      const pos = m.geometry.attributes.position;
      /* A plain box (or a flat slab) is its box; anything more (a cave: walls, floor and roof in one) the blocks it fills. */
      if (!pos || pos.count <= 24 || b.max.y - b.min.y < 1) { boxes.push({ min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z] }); return; }
      const idx = m.geometry.index, n = idx ? idx.count : pos.count, tris = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m.matrixWorld); tris.set([v.x, v.y, v.z], i * 3); }
      const fill = filledBlocks(tris);
      if (fill) filled.push(...fill);
    });
    /* Tone 2: solid to walk on, not drawn again (the take's own meshes show them). */
    const solid = [...blocksOf(boxes), ...filled].map((b) => ({ ...b, tone: 2 }));
    this.scene = { ...this.base, boxes: [...this.base.boxes, ...solid] };
    this.rewire();
    const mixer = gltf.animations.length ? new THREE.AnimationMixer(group) : null;
    for (const clip of this.takePlays(gltf.animations)) mixer!.clipAction(clip).play();
    group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
    this.scene3.add(group);
    this.shaders.stale = true;
    this.take = { name, group, mixer };
    this.takeClips = gltf.animations;
    this.build();
    this.enterTake(gltf.animations, takeOver);
  }

  /**
   * 🎮 PLAYTAKE (J, 29 Nov 2026: spider_grid_g1 "i started this model stuck in the wall"): J stands where he can watch a
   * take with no player in it: on a free spot (two blocks of air over something to stand on) 3 to 9 blocks from the
   * creature (or below it, on the floor under a spider high on a wall), as near its height as can be with nothing in
   * the way, facing it; the take plays on from `at`.
   */
  private watchTake(subject: THREE.Object3D, at: number) {
    const take = this.take!;
    take.mixer?.setTime(at);
    take.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(subject);
    if (box.isEmpty()) box.setFromObject(take.group);
    const c = box.getCenter(new THREE.Vector3());
    const solid = this.scene.world.solid;
    const free = (x: number, y: number, z: number) => !solid(x, y, z) && !solid(x, y + 1, z) && solid(x, y - 1, z);
    let best: { x: number; y: number; z: number; score: number } | null = null;
    const cx = Math.floor(c.x), cy = Math.floor(box.min.y), cz = Math.floor(c.z);
    /* Up to 48 blocks below it (a spider high on a cave wall: J stands on the cave floor and looks up). */
    for (let dx = -9; dx <= 9; dx++) for (let dz = -9; dz <= 9; dz++) {
      const r = Math.hypot(dx, dz);
      if (r < 3 || r > 9) continue;
      for (let dy = -48; dy <= 6; dy++) {
        const x = cx + dx, y = Math.max(0, cy + dy), z = cz + dz;
        if (!free(x, y, z)) continue;
        /* Near the creature's height, about 5 blocks off, and with nothing solid on the line to it. */
        let blocked = 0;
        for (let k = 1; k < 12; k++) { const f = k / 12; if (solid(Math.floor(x + 0.5 + (c.x - x - 0.5) * f), Math.floor(y + 1.6 + (c.y - y - 1.6) * f), Math.floor(z + 0.5 + (c.z - z - 0.5) * f))) blocked++; }
        const score = Math.abs(dy) * 0.5 + Math.abs(r - 5) + blocked * 6;
        if (!best || score < best.score) best = { x, y, z, score };
      }
    }
    const p = this.player;
    const spot: Vec3 = best ? [best.x + 0.5, best.y, best.z + 0.5] : [c.x, Math.max(0, box.max.y + 0.01), c.z + 5];
    p.pos = spot;
    p.vel = [0, 0, 0];
    const to = new THREE.Vector3(c.x - spot[0], c.y - (spot[1] + 1.62), c.z - spot[2]);
    p.yaw = Math.atan2(-to.x, -to.z);
    p.pitch = Math.atan2(to.y, Math.hypot(to.x, to.z));
    p.onGround = true;
    p.line = null; p.zip = null; p.flip = null;
    this.input = { yaw: p.yaw, pitch: p.pitch };
    this.watching = { at: spot, subject: [c.x, c.y, c.z], clear: !!best };
  }
  /** 🎮 PLAYTAKE (tests/playtake.mjs): where J stood to watch a take with no player, the creature's middle, and whether the spot was free. */
  watching: { at: Vec3; subject: Vec3; clear: boolean } | null = null;

  /**
   * 🎞 ANIMAUDIT (3 Dec 2026): which of a file's clips play in the sandbox. A take is one scene cut into a clip per
   * part (each keys its own nodes): all of them together are the scene. A creature file is many clips over the SAME
   * nodes (walk, bite, death …): played together they were one mush of every pose at once, so only the first one that
   * a creature rests or stands in plays (its idle), or its first clip.
   */
  takePlays(clips: THREE.AnimationClip[]): THREE.AnimationClip[] {
    const pick = takeClipsToPlay(clips.map((c) => ({ name: c.name, nodes: c.tracks.map((t) => t.name.slice(0, t.name.lastIndexOf("."))) })));
    return clips.filter((c) => pick.includes(c.name));
  }

  /** 🎮 INSTAPLAY: this take from its start, J beside its ghost again. */
  restartTake() {
    if (!this.take) return;
    this.take.group.traverse((o) => { if (!o.visible && o.userData.takeHidden) o.visible = true; });
    this.take.mixer?.stopAllAction();
    for (const c of this.takePlays(this.takeClips)) this.take.mixer?.clipAction(c).reset().play();
    this.takenOver = null;
    this.enterTake(this.takeClips);
  }

  /** 🎥 TAKEVIEW part 2: the take's body (the animated node holding the most parts: `…_player`), or null. */
  private takeBody(clips: THREE.AnimationClip[]): THREE.Object3D | null {
    const group = this.take?.group;
    if (!group) return null;
    const moved = new Set(clips.flatMap((c) => c.tracks.map((t) => t.name.slice(0, t.name.lastIndexOf(".")))));
    let best: THREE.Object3D | null = null, most = 0;
    group.traverse((o) => {
      if (!moved.has(o.name)) return;
      let n = 0;
      o.traverse((c) => { if ((c as THREE.Mesh).isMesh) n++; });
      if (n > most || (n === most && /player|body|rig/i.test(o.name))) { most = n; best = o; }
    });
    return most >= 3 ? best : null;
  }

  /** Where the body is at `t`: its feet (the bottom middle of its box) and the way its front faces. */
  private bodyAt(body: THREE.Object3D, t: number): { feet: Vec3; forward: THREE.Vector3 } {
    this.take!.mixer!.setTime(t);
    this.take!.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(body);
    const c = box.getCenter(new THREE.Vector3());
    /* Blender's front is -Y, the exporter's +Z: a rig faces +Z. */
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(body.getWorldQuaternion(new THREE.Quaternion()));
    return { feet: [c.x, box.min.y, c.z], forward };
  }

  /** Stands J where the take starts (beside its ghost), or in the body's place at `takeOver` seconds. */
  private enterTake(clips: THREE.AnimationClip[], takeOver?: number) {
    const take = this.take, body = take?.mixer ? this.takeBody(clips) : null;
    if (!take) return;
    /* 🎮 PLAYTAKE: on his feet, never flying, whatever the last take left. */
    this.flyOn = this.sprintOn = false;
    this.player.flying = false;
    this.player.sprinting = false;
    /* A take with no player in it (a spider): J watches it, from a clear spot, not in its place. */
    if (!body || !isPlayerRig(body)) { this.watchTake(body ?? take.group, takeOver ?? 0); return; }
    const duration = Math.max(0, ...clips.map((c) => c.duration));
    const t = takeOver === undefined ? 0 : Math.min(Math.max(0, takeOver), duration);
    const dt = 1 / 24;
    const here = this.bodyAt(body, t);
    const next = this.bodyAt(body, Math.min(duration, t + dt));
    const before = t + dt > duration ? this.bodyAt(body, Math.max(0, t - dt)) : here;
    const span = t + dt > duration ? dt : Math.min(duration, t + dt) - t || dt;
    const from = t + dt > duration ? before.feet : here.feet, to = t + dt > duration ? here.feet : next.feet;
    const p = this.player;
    p.pos = [...here.feet] as Vec3;
    p.vel = takeOver === undefined ? [0, 0, 0] : [(to[0] - from[0]) / span, (to[1] - from[1]) / span, (to[2] - from[2]) / span];
    const f = here.forward;
    p.yaw = Math.atan2(-f.x, -f.z);
    p.pitch = 0;
    p.onGround = false;
    p.line = null;
    p.zip = null;
    p.flip = null;
    this.input = { yaw: p.yaw, pitch: p.pitch };
    if (takeOver === undefined) { take.mixer!.setTime(0); return; }
    /* The web, if the take holds one at that moment: the strand shown and its pad stuck. */
    let strand: THREE.Object3D | null = null, pad: THREE.Object3D | null = null;
    take.group.traverse((o) => { if (!strand && /strand|web_?line/i.test(o.name)) strand = o; if (!pad && /anchor/i.test(o.name)) pad = o; });
    this.bodyAt(body, t);
    const shown = (o: THREE.Object3D | null) => !!o && o.visible && o.getWorldScale(new THREE.Vector3()).length() > 0.01;
    if (shown(strand) && shown(pad)) {
      const a = (pad as unknown as THREE.Object3D).getWorldPosition(new THREE.Vector3());
      const anchor: Vec3 = [a.x, a.y, a.z];
      const hand: Vec3 = [p.pos[0], p.pos[1] + 1.9, p.pos[2]];
      p.line = { kind: "held", anchor, length: Math.hypot(anchor[0] - hand[0], anchor[1] - hand[1], anchor[2] - hand[2]) };
    }
    /* J is the body now: the ghost's moving parts stop where they are and its body goes. */
    take.mixer!.stopAllAction();
    body.visible = false;
    body.userData.takeHidden = true;
    if (strand) { (strand as THREE.Object3D).visible = false; (strand as THREE.Object3D).userData.takeHidden = true; }
    this.takenOver = { at: t, vel: [...p.vel] as Vec3, line: !!p.line };
  }
  /** 🎥 TAKEVIEW part 2 (tests/takeview-play.mjs): the moment J took the take over, its speed and whether it held a web. */
  takenOver: { at: number; vel: Vec3; line: boolean } | null = null;
  dropTake() {
    if (!this.take) return;
    this.scene3.remove(this.take.group);
    this.shaders.stale = true;
    this.take.mixer?.stopAllAction();
    this.take.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); });
    this.take = null;
    this.takenOver = null;
    this.watching = null;
    if (this.base) { this.scene = this.base; this.base = null; this.rewire(); this.build(); }
  }
  /** 🔧 WORKBENCH: a hard landing (E1, or the H6 slam) digs its crater out of the ground or the blocks under it. */
  private craterCheck() {
    const l = this.player.landing;
    if (!l || l === this.dugFor) return;
    this.dugFor = l;
    /* 🏃 ONESTEP: a landing at a run digs too (its `dig`), where it touched down. */
    const r = l.kind === "slide" ? l.dig ?? 0 : l.kind === "crater" || l.kind === "slam" ? l.crater : 0;
    if (r > 0) this.dig(l.at, r);
  }
  /** Digs a bowl of `radius` at `at`: the blocks go, dirt bits fly. Returns how many blocks it took. */
  dig(at: readonly [number, number, number], radius: number) {
    const cells = craterCells(this.scene.world, at, radius);
    if (!cells.length) return 0;
    for (const c of cells) this.broken.add(c);
    this.rewire();
    this.build();
    this.craters++;
    const L = this.looksOf();
    for (let i = 0; i < Math.min(40, cells.length * 2); i++) {
      const mesh = new THREE.Mesh(L.bit, L.dirtBit);
      const a = Math.random() * Math.PI * 2, r = Math.random() * radius;
      mesh.position.set(at[0] + Math.cos(a) * r, at[1] + 0.2, at[2] + Math.sin(a) * r);
      this.scene3.add(mesh);
      this.bits.push({ mesh, vel: new THREE.Vector3(Math.cos(a) * 3, 5 + Math.random() * 4, Math.sin(a) * 3), life: 1.1 });
    }
    return cells.length;
  }
  /** Breaks the block under the crosshair (5 blocks reach) and throws its bits. */
  breakBlock() {
    const p = this.player, eye = eyeOf(p);
    const hit = raycast(this.scene.world, eye, lookDir(this.input.yaw, this.input.pitch), 5);
    if (!hit || hit.block[1] < 0) return false;
    this.broken.add(hit.block.join(","));
    this.rewire();
    this.build();
    const L = this.looksOf();
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(L.bit, L.stoneBit);
      mesh.scale.setScalar(0.75);
      mesh.position.set(hit.block[0] + 0.5, hit.block[1] + 0.5, hit.block[2] + 0.5);
      this.scene3.add(mesh);
      this.bits.push({ mesh, vel: new THREE.Vector3(Math.random() - 0.5, Math.random() + 0.5, Math.random() - 0.5).multiplyScalar(4), life: 0.8 });
    }
    return true;
  }
  private flyBits(dt: number) {
    if (this.frozen) return;
    for (const b of this.bits) { b.life -= dt; b.vel.y -= 20 * dt; b.mesh.position.addScaledVector(b.vel, dt); if (b.life <= 0) this.scene3.remove(b.mesh); }
    this.bits = this.bits.filter((b) => b.life > 0);
  }
  reset() {
    this.player = startPlayer(this.scene);
    this.input = { yaw: this.player.yaw, pitch: this.player.pitch };
    this.sprintOn = this.flyOn = false;
  }
  readout() {
    const p = this.player;
    const b = this.bench;
    return { ...readout(p), bench: { on: b.on, near: b.near(p.pos), model: b.current()?.name ?? null, index: b.index, count: b.models.length, marks: b.marks.length, marking: b.marking, playing: b.clips.length ? !b.paused : null, seeThrough: b.seeThrough, turned: Math.round((b.angle * 180) / Math.PI), status: b.status }, frozen: this.frozen, craters: this.craters, take: this.take?.name ?? null, hitches: this.hitches.length, note: p.note, held: p.line?.kind ?? null, sprinting: p.sprinting, crouching: p.crouching, flying: p.flying, onMoon: p.onMoon, charge: p.charge, flip: p.flip?.turned ?? null, zip: !!p.zip, superSpeed: p.sprinting && p.sprintTime >= TUNE.superSprintBuild, landing: p.landing?.kind ?? null, feel: this.feelReadout() };
  }

  /** 🌪 PLAYFEEL2 (tests/playfeel2-live.mjs): the live feel events and what they do to the view now. */
  feelReadout() {
    const F = this.feel.feel, s = F.sample(), r = (v: number) => Math.round(v * 1000) / 1000;
    return { live: F.liveKinds(), clock: F.clock, fov: r(s.fov), pitch: r(s.pitch), roll: r(s.roll + s.slideRoll), streak: r(s.streak), bps: r(F.bps), streaksDrawn: this.wind?.count ?? 0, viewFov: r(this.camera.fov), missing: [...F.missing] };
  }
  locked() { return document.pointerLockElement === this.renderer.domElement; }
  /** ⚙ ENGINE (tests/engine.mjs): how the stage is working. */
  engineStats() { return { ...this.shaders.stats(), ratio: this.pace.ratio, textures: this.renderer.info.memory.textures, geometries: this.renderer.info.memory.geometries, calls: this.renderer.info.render.calls }; }
  /** Takes the mouse (from the settings menu's Resume). */
  lock() { this.renderer.domElement.requestPointerLock?.(); }

  private heldInput(): Input {
    const k = this.keys, on = this.locked();
    return {
      yaw: this.input.yaw, pitch: this.input.pitch,
      forward: k.has("KeyW"), back: k.has("KeyS"), left: k.has("KeyA"), right: k.has("KeyD"),
      jump: k.has("Space"), sprint: this.sprintOn || k.has("ControlLeft") || k.has("ControlRight"),
      crouch: k.has("ShiftLeft") || k.has("ShiftRight"),
      fire: on && (this.buttons & 1) === 1, zip: on && (this.buttons & 2) === 2,
      reel: k.has("KeyE"), flip: k.has("KeyQ"), fly: this.flyOn,
    };
  }

  private looksOf() {
    if (this.looks) return this.looks;
    const ground = grassTexture();
    ground.repeat.set(240, 240);
    /* The Builder's own colours: pale stone with thin lines, dirt for a crater's bowl. */
    /* 🎮 PLAYFEEL: the border lines are drawn per pixel (blocks.ts), so they cannot break up or shimmer. */
    const stoneA = blockMaterial("#8a8d98", "#4c4f5c", 11), stoneB = blockMaterial("#a9acb8", "#676a78", 23), dirt = blockMaterial("#6b4a2e", "#4a3220", 37);
    this.textures = [ground, stoneA.map!, stoneB.map!, dirt.map!];
    this.looks = {
      ground, stoneA, stoneB, dirt,
      cube: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(240, 240), bit: new THREE.BoxGeometry(0.2, 0.2, 0.2),
      dirtBit: new THREE.MeshLambertMaterial({ color: 0x6b4a2e }), stoneBit: new THREE.MeshLambertMaterial({ color: 0x8a8d98 }),
    };
    return this.looks;
  }

  private build() {
    const L = this.looksOf();
    const shared = new Set<unknown>([L.cube, L.plane, L.bit, L.stoneA, L.stoneB, L.dirt, L.dirtBit, L.stoneBit]);
    for (const g of [this.world, this.far]) for (const c of [...g.children]) {
      g.remove(c);
      const m = c as THREE.Mesh, mat = m.material as THREE.MeshLambertMaterial | undefined;
      if (m.geometry && !shared.has(m.geometry)) m.geometry.dispose();
      if (mat && !shared.has(mat)) { mat.alphaMap?.dispose(); mat.dispose(); }
      if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).dispose();
    }
    this.shaders.stale = true;
    /* 🔧 WORKBENCH: the ground has holes where a crater dug its top layer (one pixel a block, cut by alphaTest). */
    const holes = [...this.broken].filter((k) => k.split(",")[1] === "-1");
    let alphaMap: THREE.CanvasTexture | null = null;
    if (holes.length) {
      const c = document.createElement("canvas");
      c.width = c.height = 240;
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff"; g.fillRect(0, 0, 240, 240); g.fillStyle = "#000";
      for (const k of holes) { const [x = 0, , z = 0] = k.split(",").map(Number); g.fillRect(x + 120, z + 120, 1, 1); }
      alphaMap = new THREE.CanvasTexture(c);
      alphaMap.magFilter = alphaMap.minFilter = THREE.NearestFilter;
      alphaMap.generateMipmaps = false;
    }
    const floor = new THREE.Mesh(L.plane, new THREE.MeshLambertMaterial({ map: L.ground, alphaMap, alphaTest: alphaMap ? 0.5 : 0 }));
    floor.rotation.x = -Math.PI / 2;
    this.world.add(floor);
    this.solid = [floor];
    const cells: { p: Vec3; tone: number }[] = [];
    const seen = new Set<string>();
    for (const b of this.scene.boxes)
      for (let x = b.min[0]; x < b.max[0]; x++) for (let y = b.min[1]; y < b.max[1]; y++) for (let z = b.min[2]; z < b.max[2]; z++) {
        const key = `${x},${y},${z}`;
        if (seen.has(key) || this.broken.has(key)) continue;
        seen.add(key);
        if ((b.tone ?? 0) === 2) continue;
        cells.push({ p: [x, y, z], tone: b.tone ?? 0 });
      }
    for (const tone of [0, 1]) {
      const mine = cells.filter((c) => c.tone === tone);
      if (!mine.length) continue;
      const mesh = new THREE.InstancedMesh(L.cube, tone ? L.stoneB : L.stoneA, mine.length);
      const m = new THREE.Matrix4();
      mine.forEach((c, i) => mesh.setMatrixAt(i, m.makeTranslation(c.p[0] + 0.5, c.p[1] + 0.5, c.p[2] + 0.5)));
      this.world.add(mesh);
      this.solid.push(mesh);
    }
    /* The crater's bowl: dirt where the dug holes meet the ground still there. */
    const dug = new Set([...this.broken].filter((k) => Number(k.split(",")[1]) < 0));
    if (dug.size) {
      const walls = craterWalls(dug, this.scene.world.solid);
      const mesh = new THREE.InstancedMesh(L.cube, L.dirt, Math.max(1, walls.length));
      const m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), at = new THREE.Vector3();
      /*
       * ⚙ ENGINE (J, 29 Nov 2026: "the dirt blocks still have some green image glitching"): a rim block's top lay in
       * the very plane of the grass, so the two fought for each pixel and the dirt flickered green. The top layer's
       * dirt now stops a hair under the grass: the grass is the top of those blocks, the dirt their sides.
       */
      walls.forEach((c, i) => {
        const top = c[1] === -1;
        mesh.setMatrixAt(i, m.compose(at.set(c[0] + 0.5, c[1] + 0.5 - (top ? CRATER_DIP / 2 : 0), c[2] + 0.5), q, one.set(1, top ? 1 - CRATER_DIP : 1, 1)));
      });
      mesh.count = walls.length;
      mesh.name = "crater";
      this.world.add(mesh);
      this.solid.push(mesh);
    }
    if (this.scene.world.moon) {
      /* MOON round 2: the moon overhead (300 across the half) and the planet under you once you are high. */
      const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(MOON.radius, 5), new THREE.MeshLambertMaterial({ color: 0xc9cbd6, flatShading: true }));
      moon.position.set(...MOON.centre);
      const land = new THREE.Mesh(new THREE.CircleGeometry(2400, 64), new THREE.MeshBasicMaterial({ color: 0x2f6b4f }));
      land.rotation.x = -Math.PI / 2; land.position.y = -0.5;
      const sea = new THREE.Mesh(new THREE.RingGeometry(900, 2400, 64), new THREE.MeshBasicMaterial({ color: 0x1f4f8a }));
      sea.rotation.x = -Math.PI / 2; sea.position.y = -0.4;
      for (const m of [moon, land, sea]) (m.material as THREE.MeshBasicMaterial).fog = false;
      this.far.add(moon, land, sea);
    }
  }

  /** 🛠 ARMORY: at the bench the mouse is free (no lock) and the walk waits. */
  async enterBench() {
    if (this.locked()) document.exitPointerLock();
    this.keys.clear(); this.buttons = 0; this.sprintOn = false;
    await this.bench.enter();
  }
  leaveBench() { this.bench.leave(); this.lock(); }
  /** WORKBENCH: T at the bench: the take full size in the play area (its still parts as blocks), and back to the walk. */
  async tryFullSize() {
    const m = this.bench.current();
    if (!m) return false;
    this.bench.leave();
    await this.loadTake(m.url, m.name);
    this.lock();
    return true;
  }
  /** 🎬 ANIMPLAY: the field of view (30 to 110), kept for every Play. */
  setFov(v: number) { this.fov = keepFov(v); return this.fov; }
  /** 🎮 PLAYFEEL: a world look (sky, fog, light's time, clouds), kept for next time. */
  setLook(id: WorldLookId) {
    const look = WORLD_LOOKS.find((l) => l.id === id);
    if (!look) return;
    this.sky.set(id);
    keepLook(id);
    SHADE.val.TIME = look.time;
  }
  private ndcOf(e: MouseEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    return this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private draw() {
    const p = this.player;
    if (this.bench.on) {
      /* WORKBENCH: the bench view is its own scene and camera; the play area waits behind it. */
      const now = performance.now();
      this.bench.tick(this.lastFrame ? Math.min(0.1, (now - this.lastFrame) / 1000) : 0, this.camera.aspect);
      this.renderer.setClearColor(0x000000, 1);
      this.renderer.render(this.bench.view, this.bench.camera);
      this.lastFrame = now;
      return;
    }
    const eye = eyeOf(p), f = lookOf(p), up = upOf(p);
    this.camera.position.set(eye[0], eye[1], eye[2]);
    this.camera.up.set(up[0], up[1], up[2]);
    this.camera.lookAt(eye[0] + f[0], eye[1] + f[1], eye[2] + f[2]);
    /* A flip tips the view forward (or back) by a part of the turn (flipView); 0 keeps the eyes level. */
    if (p.flip) this.camera.rotateX((-p.flip.dir * p.flip.turned * TUNE.flipView * Math.PI) / 180);
    /* 🎥 FPARM, 🎬 ANIMPLAY: the kept field of view (70, the game's Normal; 110 is its Quake Pro); sprinting widens it
       by 15% and flying by 10%, as the game does. */
    const fov = fovNow(this.fov, p);
    /*
     * 🎮 PLAYFEEL: the game eases the field of view half way each tick (×0.5 a tick: 90% there in 0.17 s), at any frame
     * rate; it eased a fifth a frame, slower on a slow PC and quicker on a fast one. And its view bobbing (the game's
     * bobView): the walked distance (0.6 of the ground covered) swings the eye sideways and down and rolls it 3° and
     * tips it 5° at most, sized by the speed (0.1 a tick at most, eased 0.4 a tick); in the air it settles.
     */
    const tNow = performance.now(), dtv = this.bob.at ? Math.min(0.1, (tNow - this.bob.at) / 1000) : 0;
    this.bob.at = tNow;
    /* 🌪 PLAYFEEL2: the eased view, then the feel's widening (the slide's, every event's) multiplied on, as the game does. */
    if (!this.viewFov) this.viewFov = fov;
    if (Math.abs(this.viewFov - fov) > 0.05) this.viewFov = fov + (this.viewFov - fov) * Math.exp(-13.86 * dtv);
    const fs = this.feel.feel.sample();
    const mod = fovNow(1, p), fovFelt = (this.viewFov / mod) * fovModifier(mod, fs);
    if (Math.abs(this.camera.fov - fovFelt) > 0.01) { this.camera.fov = fovFelt; this.camera.updateProjectionMatrix(); }
    const moved = Math.hypot(p.pos[0] - this.bob.x, p.pos[2] - this.bob.z);
    this.bob.x = p.pos[0]; this.bob.z = p.pos[2];
    const ground = p.onGround && !p.flying && moved < 2;
    if (ground) this.bob.walk += moved * 0.6;
    const per = dtv > 0 && ground ? Math.min(0.1, moved / (dtv * 20)) : 0;
    this.bob.size = per + (this.bob.size - per) * Math.exp(-10.22 * dtv);
    if (TUNE.viewBob >= 0.5 && this.bob.size > 1e-4 && !p.flip) {
      /* 🏃 ONESTEP: the one bob (physics.ts `bobView`), the sandbox's too. */
      const b = bobView(this.bob.walk, this.bob.size);
      this.camera.translateX(b.x);
      this.camera.translateY(b.y);
      this.camera.rotateZ(b.rz);
      this.camera.rotateX(b.rx);
    }
    /* 🏃 ONESTEP: the landing shake (`shakeNow`, worked out since PLAYTEST3 but never shown). */
    if (p.shakeNow > 0 && comfortAmount() > 0) { const s = shakeView(p.time, p.shakeNow * comfortAmount()); this.camera.rotateX(s.rx); this.camera.rotateZ(s.rz); }
    /* 🌪 PLAYFEEL2: the feel's nod, turn and roll (and the slide's steady tilt into the turn). */
    applyFeel(this.camera, fs);
    this.camera.updateMatrixWorld();
    const ax = viewAxes(this.camera);
    this.wind.draw(this.feel.feel, fs.streak, p.vel, ax.fwd, ax.up, ax.left, this.feel.feel.clock + this.feel.feel.partial);
    if (this.rider) { this.rider.view3(this.camera); this.camera.updateMatrixWorld(); }
    /* 🎮 PLAYTAKE: the arm reaches up while a web is held or flying out, and hangs at rest otherwise. */
    const reach = p.line ? 0.75 : 0;
    this.arm.rotation.x += (reach - this.arm.rotation.x) * 0.25;
    this.arm.visible = !this.bench.on && !this.rider;
    this.gameArm.fit(this.camera.fov);
    const hand = this.gameArm.fist(this.hand, this.camera);
    const ln = p.line;
    const anchor = ln ? this.tmpA.set(...ln.anchor) : null;
    const zip = p.zip ? this.tmpB.set(...p.zip) : null;
    this.lay(hand, this.line, ln && anchor ? (ln.kind === "flying" ? this.ground.copy(hand).lerp(anchor, Math.min(1, ln.flown / ln.distance)) : anchor) : null);
    this.lay(hand, this.zipLine, zip);
    const stuck = ln?.kind === "held" ? anchor : zip;
    this.pad.visible = !!stuck;
    if (stuck) this.pad.position.copy(stuck);
    /* The sky: the Builder's background until 320 up, black with stars by 600 (only where there is a moon to fly to). */
    const dark = this.scene.world.moon ? Math.max(0, Math.min(1, (p.pos[1] - SKY_FADE[0]) / (SKY_FADE[1] - SKY_FADE[0]))) : 0;
    this.renderer.setClearColor(0x000000, dark);
    (this.stars.material as THREE.PointsMaterial).opacity = dark;
    this.stars.position.copy(this.camera.position);
    const now = performance.now();
    /* The block under the crosshair, by the physics' own walk through the blocks (not a ray through every mesh). */
    const hit = raycast(this.scene.world, eye, f, 60);
    this.shaders.apply(this.solid, this.ground.set(eye[0], Math.max(0, eye[1] - 40), eye[2]), hit && Number.isFinite(hit.block[0]) ? hit : null);
    /* 🎮 PLAYFEEL: the sky on the eye, the fog melting into its horizon (and black as the sky goes to space). */
    this.sky.update(this.camera, now / 1000, dark);
    const fog = this.scene3.fog as THREE.Fog | null;
    if (fog && this.sky.look.id !== "builder") {
      fog.color.copy(this.sky.horizon(this.skyTint)).multiplyScalar(1 - dark);
      fog.far *= this.sky.look.fogFar; fog.near *= this.sky.look.fogFar;
    }
    this.shaders.draw(now, this.lastFrame ? now - this.lastFrame : 0);
    this.rider?.overlay(this.renderer);
    this.lastFrame = now;
  }

  /** A line from the hand to `to` (a method, not a closure made every frame: less for the browser to sweep). */
  private lay(hand: THREE.Vector3, mesh: THREE.Mesh, to: THREE.Vector3 | null) {
    mesh.visible = !!to && hand.distanceTo(to) > 0.01;
    if (!to) return;
    mesh.position.copy(hand).lerp(to, 0.5);
    mesh.scale.set(1, 1, hand.distanceTo(to));
    mesh.lookAt(to);
  }

  private sizeDue = false;
  private care: ContextCare; private unpixel: () => void;
  private resize() {
    this.sizeDue = false;
    const r = this.host.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    if (this.renderer.getPixelRatio() !== this.pace.ratio) this.renderer.setPixelRatio(this.pace.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.shaders?.resize(w, h);
  }

  private onDown = (e: MouseEvent) => {
    if (this.bench.on) { if (e.button === 0) this.bench.down(this.ndcOf(e), this.bench.camera, e.clientX); return; }
    if (!this.locked()) { this.lock(); return; }
    this.buttons = e.buttons;
  };
  private onUp = (e: MouseEvent) => { this.buttons = e.buttons; if (this.bench.on) this.bench.up(); };
  private onMenu = (e: Event) => e.preventDefault();
  private onMove = (e: MouseEvent) => {
    if (this.bench.on) { if (e.buttons & 1) this.bench.move(this.ndcOf(e), this.bench.camera, e.clientX); return; }
    if (!this.locked()) return;
    this.input.yaw -= e.movementX * TURN;
    this.input.pitch = Math.max(-1.55, Math.min(1.55, this.input.pitch - e.movementY * TURN));
  };
  /** The keys are the game's only while it has the mouse (or over the box for tests): typing elsewhere is left alone. */
  private mine(e: KeyboardEvent) {
    if ((e.target as HTMLElement)?.closest?.("input,textarea,select,[contenteditable]")) return false;
    return this.locked() || !!(e.target as HTMLElement)?.closest?.("[data-playtest]") || document.activeElement === document.body;
  }
  private onKey = (e: KeyboardEvent) => {
    if (!this.mine(e)) return;
    if (this.bench.on) { this.benchKey(e); return; }
    if (e.code === "KeyV" && !e.repeat && this.bench.near(this.player.pos)) { e.preventDefault(); void this.enterBench(); return; }
    /* 🎮 INSTAPLAY: with a take in, R starts it again (not the tower); N, ] and [ go to another take, still playing. */
    if (e.code === "KeyR") { if (this.take) { if (!e.repeat) this.restartTake(); } else this.reset(); return; }
    if (this.take && this.onTakeKey && !e.repeat && (e.code === "KeyN" || e.code === "BracketRight" || e.code === "BracketLeft")) {
      e.preventDefault();
      this.onTakeKey(e.code === "KeyN" ? "untested" : e.code === "BracketRight" ? "next" : "prev");
      return;
    }
    if (e.code === "KeyF" && !e.repeat) { this.frozen = !this.frozen; e.preventDefault(); return; }
    if (e.code === "KeyB" && !e.repeat) { this.breakBlock(); e.preventDefault(); return; }
    if (!["KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyQ", "Space", "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight"].includes(e.code)) return;
    if (!e.repeat && !this.keys.has(e.code)) {
      const now = e.timeStamp / 1000, twice = now - (this.lastTap[e.code] ?? -9) < DOUBLE_TAP;
      this.lastTap[e.code] = twice ? -9 : now;
      if (twice && e.code === "KeyW") this.sprintOn = true;
      if (twice && e.code === "Space") this.flyOn = !this.flyOn;
    }
    this.keys.add(e.code);
    e.preventDefault();
    e.stopPropagation();
  };
  /** At the bench: Q / E or ↑ ↓ cycle the models, A / D or ← → turn, M marks, Z takes the last mark back, V or Esc leaves. */
  private benchKey(e: KeyboardEvent) {
    const b = this.bench, c = e.code;
    const act = c === "KeyV" || c === "Escape" ? () => this.leaveBench()
      : c === "KeyQ" || c === "ArrowUp" ? () => void b.cycle(-1) : c === "KeyE" || c === "ArrowDown" ? () => void b.cycle(1)
      : c === "KeyA" || c === "ArrowLeft" ? () => b.turn(-0.2) : c === "KeyD" || c === "ArrowRight" ? () => b.turn(0.2)
      : c === "KeyM" && !e.repeat ? () => b.toggleMark() : c === "KeyZ" ? () => b.undo()
      : c === "Space" || c === "KeyP" ? () => b.togglePlay() : c === "KeyX" ? () => b.setSeeThrough(!b.seeThrough)
      : c === "KeyT" ? () => void this.tryFullSize() : null;
    if (!act) return;
    if (["KeyV", "KeyM", "Space", "KeyP", "KeyX", "KeyT"].includes(c) && e.repeat) return;
    act(); e.preventDefault(); e.stopPropagation();
  }
  /* A tap counts from its press or its release, whichever is later (a slow first press still double-taps). */
  private onKeyUp = (e: KeyboardEvent) => { if (this.keys.delete(e.code) && (this.lastTap[e.code] ?? -9) > 0) this.lastTap[e.code] = e.timeStamp / 1000; };
  private onBlur = () => { this.keys.clear(); this.buttons = 0; };

  dispose() {
    this.sky.dispose();
    this.wind.dispose();
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    if (this.locked()) document.exitPointerLock();
    const el = this.renderer.domElement;
    el.removeEventListener("mousedown", this.onDown);
    el.removeEventListener("contextmenu", this.onMenu);
    window.removeEventListener("mouseup", this.onUp);
    window.removeEventListener("mousemove", this.onMove);
    window.removeEventListener("keydown", this.onKey, true);
    window.removeEventListener("keyup", this.onKeyUp, true);
    window.removeEventListener("blur", this.onBlur);
    this.ro.disconnect();
    this.shaders.dispose();
    this.scene3.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.MeshLambertMaterial | undefined)?.alphaMap?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); });
    for (const t of this.textures) t.dispose();
    if (this.looks) for (const x of [this.looks.cube, this.looks.plane, this.looks.bit, this.looks.stoneA, this.looks.stoneB, this.looks.dirt, this.looks.dirtBit, this.looks.stoneBit]) x.dispose();
    this.dropTake();
    this.gameArm.dispose();
    this.bench.dispose();
    this.care.stop(); this.unpixel();
    letGo(this.renderer);
    el.remove();
  }
}
