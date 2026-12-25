/**
 * 🎮 PLAYTEST: the sandbox's physics. Headless simulation: the mod's Java can be a line-for-line copy.
 *
 * Round 1 (J, 28 Nov 2026): "can I test the physics like im playing the game myself". Round 2 (J, 28 Nov): "sprinting
 * double tap w … crouch physics added and rules … as many adjustable in builder values … my super jump physics from
 * lanterns and the flight physics and want to try the flying to the moon finally".
 *
 * Units: 1 = one block, seconds, blocks a second. +Y up; yaw 0 looks along -Z; yaw grows turning left (three.js).
 * Every number is in TUNE below (the sliders change it live); MOVES says which slider belongs to which move.
 */

/* ───────────────────────── The numbers (the sliders change these) ───────────────────────── */

import { GROUND_REST, SLIDE, canWaterRun, slideTier, stepTitanfallSlide, useModPhysics } from "../play/modPhysics.ts";
import { aboveLandingThreshold, usePowerSlam } from "../play/powerSlam.ts";
import { canWallJump, createWallJumpState, detectWall, useWallJump, wallJumpVelocity, type WallJumpState } from "../play/wallJump.ts";
export { SLIDE };
/** Shift tapped in the air slams from this high up, blocks: over any jump, so sliding out of one never digs. */
const SLAM_TAP_HEIGHT = 3;
export const SLAM_NOTE = "flight slam (H6)";
import { jumpGate, jumped, newJumpGate, type JumpGate } from "./controls.ts";

export const DEFAULTS = {
  /* Moving (Minecraft's own) */
  /** Gravity, blocks/s². Minecraft's 0.08 a tick², the same as every take. */
  gravity: 32,
  /** Walking, blocks/s. */
  walk: 4.317,
  /** Sprinting (double-tap W), blocks/s. */
  sprint: 5.612,
  /** Crouching (Shift), blocks/s: 0.3 of the walk. */
  crouch: 1.295,
  /**
   * Jump speed straight up, blocks/s. The game's jump: 0.42 a tick (× 20). 🔁 SAMEFEEL: the Builder now runs the game's
   * own ticks, so 0.42 peaks at the game's 1.2522 blocks and lands in 12 ticks (PLAYFEEL's 9.29 made up for a smooth
   * curve that no longer runs).
   */
  jump: 8.4,
  /** Steering in the air, blocks/s². */
  airSteer: 6,
  /** Air drag: speed kept each game tick (the takes: 0.99; Minecraft: 0.98). */
  dragPerTick: 0.99,
  /** 🎮 PLAYFEEL: Minecraft's view bobbing (Video Settings → View Bobbing): 1 on, 0 off. */
  viewBob: 1,

  /* Web swing (webswing.md, webswing5.md) */
  /** The line flies from the hand at this speed, blocks/s. */
  lineSpeed: 160,
  /** The farthest a web reaches, blocks. */
  lineRange: 50,
  /** Nearer than this no rope is made, blocks (the takes: 6). */
  lineShortest: 3,
  /** E reels the line in, blocks/s (the takes: 1.0-1.5). */
  reel: 1.5,
  /** 1: the line winds in its own slack (never pays out). 0: fixed length from the moment it sticks. */
  slackTakeUp: 1,

  /* Web zip (webswing.md round 3: "zip up to 50 blocks") */
  /** The pull along the line, blocks/s² (2.5 g). */
  zipPull: 80,
  /** The fastest the zip goes, blocks/s. */
  zipTop: 36,
  /** The farthest a zip reaches, blocks. */
  zipRange: 50,
  /** How much of gravity acts while the line pulls (the takes' game rule: 0.1). */
  zipWeight: 0.1,

  /* Flips (webswing5.md part 2: 360° in 0.53 s tucked) */
  /** Spin, degrees a second. */
  flipSpin: 680,
  /** How much the 1st person view turns with the flip: 0 = eyes stay level (J: "eyes forward"), 1 = the whole turn. */
  flipView: 0.3,

  /* Super jump (LanternLive passes 81-91: crouch to charge, armed at 0.35 s, full at 1.25 s, 28 blocks) */
  /** Height of a full-charge jump, blocks. */
  superHeight: 28,
  /** Height the moment it is armed, blocks. */
  superMin: 6,
  /** Seconds of crouch until it is armed (his game: super_jump_arm 0.45). */
  superArmed: 0.45,
  /** Seconds of crouch until full (his game: super_jump_charge 1.75). */
  superFull: 1.75,

  /* 🎮 PLAYTEST3: J's own game, read from .minecraft/config/lanternring-tuning.json and lanternring-lab.json (29 Nov). */
  /** Super speed (superSprint FAST): seconds of sprint before it reaches full (super_sprint_build 1.5). */
  superSprintBuild: 1.5,
  /** FAST: the super speed, blocks/s (BELIEVED: the code's number is not written down; 5x the sprint). */
  superSprint: 28,
  /** Sprint carry S5B: how high the lantern is carried, degrees (pass 227 "S5b higher 57°"; looks only). */
  sprintCarry: 57,
  /** Super landing E1: seconds you are held in the landing (super_landing 1.15). */
  landHold: 1.15,
  /** Crater SURFACE (every landing): top radius on grass, blocks, scaled by clamp(drop / 28, 0.7, 1.5). */
  craterRadius: 3,
  /** A fall faster than this, blocks/s, lands as a super landing (a full jump lands near 40). */
  landHard: 18,
  /** Landing slide DISSOLVE: slides once faster than this along the ground, blocks/s (pass 400 A1: 8). */
  slideFrom: 8,
  /** The longest slide, blocks (pass 400: min(5, 5 × speed / 28)). */
  slideMost: 5,
  /** Soft landing L4: double-tap Space within this height of the ground drops you in, blocks (pass 405: about 5). */
  softFrom: 5,
  /** L4: forward carry from the tap to touchdown, blocks (J: "0.3 carry blocks"). */
  softCarry: 0.3,
  /** L4: seconds from the tap to touchdown (0.30 s). */
  softTime: 0.3,
  /** Take-off F2 / standing S2A: double-tap Space on the ground springs you up this high, blocks (pass 407: 2.2). */
  takeoffHeight: 2.2,
  /** S2A: seconds to 90% of the climb (2 ticks). */
  takeoffTime: 0.1,
  /** Flight slam H6: a dive in flight this near the ground slams down, blocks (H6 = 6). */
  slamHeight: 6,
  /** The slam's dive: at least this steep, degrees (pass 510: 40). */
  slamPitch: 40,
  /** And at least this fast, blocks/s (pass 510: 20). */
  slamSpeed: 20,
  /** Flight slam lock: seconds held on touchdown (flight_slam_lock 0.9). */
  slamLock: 0.9,
  /** Screen shake SUBTLE: the most the view shakes, degrees (BELIEVED). */
  shake: 0.5,

  /* Flight (compile.md: "allow me to fly once im flying"; moon.md: the ring holds a speed) */
  /** Flight speed, blocks/s (moon.md "super-speed"). */
  flySpeed: 60,
  /** How hard the ring pushes to reach that speed, blocks/s². */
  flyPush: 160,

  /* Fly to the moon (moon.md, mc-brief.md) */
  /** Above this height the flight speeds up, blocks. */
  moonBoostFrom: 600,
  /** Speed × (1 + (height − boostFrom) / this), blocks. */
  moonBoostK: 200,
  /** The most the speed is multiplied by. */
  moonBoostCap: 4,
  /** Nearer the moon's ground than this, its gravity takes over and "down" flips, blocks. */
  moonPull: 200,
  /** The moon's gravity as a part of the planet's (0.16 g). */
  moonGravity: 0.16,
  /** Seconds the turn-over takes. */
  moonTurn: 0.6,
};
export type Tune = typeof DEFAULTS;
export type TuneKey = keyof Tune;
/** The live numbers. */
export const TUNE: Tune = { ...DEFAULTS };

export type MoveId = "move" | "superspeed" | "swing" | "zip" | "flip" | "superjump" | "landing" | "takeoff" | "flight" | "moon";
/** The keys whose first value is J's own game (the "my game" button puts these back). */
export const FROM_GAME: TuneKey[] = ["superArmed", "superFull", "superSprintBuild", "superSprint", "sprintCarry", "landHold", "craterRadius", "slideFrom", "slideMost", "softFrom", "softCarry", "softTime", "takeoffHeight", "takeoffTime", "slamHeight", "slamPitch", "slamSpeed", "slamLock", "shake"];
export type Slider = { key: TuneKey; label: string; min: number; max: number; step: number; unit?: string };
/** Each move (an "addition"): its line of sliders, and how to do it. */
export const MOVES: { id: MoveId; name: string; how: string; sliders: Slider[] }[] = [
  { id: "move", name: "Moving", how: "WASD · double-tap W sprint · Shift crouch · Space jump", sliders: [
    { key: "walk", label: "walk", min: 1, max: 12, step: 0.1 }, { key: "sprint", label: "sprint", min: 1, max: 20, step: 0.1 },
    { key: "crouch", label: "crouch", min: 0.3, max: 5, step: 0.05 }, { key: "jump", label: "jump", min: 2, max: 20, step: 0.1 },
    { key: "gravity", label: "gravity", min: 2, max: 64, step: 1 }, { key: "airSteer", label: "air steer", min: 0, max: 40, step: 1 },
    { key: "viewBob", label: "view bob", min: 0, max: 1, step: 1 },
  ] },
  { id: "superspeed", name: "Super speed", how: "sprint (double-tap W) and keep going: it builds to FAST", sliders: [
    { key: "superSprintBuild", label: "builds over", min: 0, max: 5, step: 0.05, unit: "s" }, { key: "superSprint", label: "FAST", min: 6, max: 80, step: 1 },
    { key: "sprintCarry", label: "carry S5B", min: 0, max: 90, step: 1, unit: "°" },
  ] },
  { id: "swing", name: "Web swing", how: "hold left click · E reels in", sliders: [
    { key: "lineSpeed", label: "line speed", min: 20, max: 320, step: 5 }, { key: "lineRange", label: "range", min: 10, max: 120, step: 1 },
    { key: "lineShortest", label: "shortest", min: 0, max: 10, step: 0.5 }, { key: "reel", label: "reel", min: 0, max: 12, step: 0.1 },
    { key: "slackTakeUp", label: "winds slack", min: 0, max: 1, step: 1 },
  ] },
  { id: "zip", name: "Web zip", how: "hold right click", sliders: [
    { key: "zipPull", label: "pull", min: 10, max: 240, step: 5 }, { key: "zipTop", label: "top speed", min: 5, max: 90, step: 1 },
    { key: "zipRange", label: "range", min: 10, max: 120, step: 1 }, { key: "zipWeight", label: "weight", min: 0, max: 1, step: 0.05 },
  ] },
  { id: "flip", name: "Flips", how: "Q in the air (hold S: backwards)", sliders: [
    { key: "flipSpin", label: "spin", min: 180, max: 1440, step: 10, unit: "°/s" }, { key: "flipView", label: "view turns", min: 0, max: 1, step: 0.05 },
  ] },
  { id: "superjump", name: "Super jump", how: "hold Shift to charge, then Space", sliders: [
    { key: "superHeight", label: "full height", min: 4, max: 80, step: 1 }, { key: "superMin", label: "armed height", min: 1, max: 30, step: 1 },
    { key: "superArmed", label: "armed after", min: 0, max: 2, step: 0.05, unit: "s" }, { key: "superFull", label: "full after", min: 0.2, max: 4, step: 0.05, unit: "s" },
  ] },
  { id: "landing", name: "Landings", how: "land hard: E1 crater (SURFACE); fast: DISSOLVE slide; in flight low: double-tap Space for the L4 soft landing", sliders: [
    { key: "landHold", label: "E1 hold", min: 0, max: 3, step: 0.05, unit: "s" }, { key: "craterRadius", label: "crater", min: 0.5, max: 8, step: 0.1 },
    { key: "landHard", label: "hard from", min: 4, max: 60, step: 1 }, { key: "slideFrom", label: "slide from", min: 2, max: 40, step: 1 },
    { key: "slideMost", label: "slide most", min: 0, max: 15, step: 0.5 }, { key: "softFrom", label: "soft within", min: 1, max: 20, step: 0.5 },
    { key: "softCarry", label: "soft carry", min: 0, max: 3, step: 0.05 }, { key: "softTime", label: "soft time", min: 0.1, max: 1.5, step: 0.05, unit: "s" },
    { key: "shake", label: "shake", min: 0, max: 5, step: 0.1, unit: "°" },
  ] },
  { id: "takeoff", name: "Take-off, slam", how: "double-tap Space on the ground (F2 / S2A) · dive at the ground in flight, or look down and tap Shift 3 blocks up (H6 slam)", sliders: [
    { key: "takeoffHeight", label: "S2A height", min: 0, max: 8, step: 0.1 }, { key: "takeoffTime", label: "S2A time", min: 0.05, max: 1, step: 0.05, unit: "s" },
    { key: "slamHeight", label: "H6 height", min: 1, max: 20, step: 0.5 }, { key: "slamPitch", label: "dive", min: 10, max: 89, step: 1, unit: "°" },
    { key: "slamSpeed", label: "dive speed", min: 2, max: 80, step: 1 }, { key: "slamLock", label: "lock", min: 0, max: 3, step: 0.05, unit: "s" },
  ] },
  { id: "flight", name: "Flight", how: "double-tap Space · W where you look · Space up · Shift down", sliders: [
    { key: "flySpeed", label: "speed", min: 5, max: 150, step: 1 }, { key: "flyPush", label: "push", min: 10, max: 400, step: 5 },
  ] },
  { id: "moon", name: "Fly to the moon", how: "Moon scene: fly straight up", sliders: [
    { key: "moonBoostFrom", label: "boost from", min: 100, max: 900, step: 10 }, { key: "moonBoostK", label: "boost over", min: 40, max: 600, step: 10 },
    { key: "moonBoostCap", label: "boost cap", min: 1, max: 8, step: 0.5, unit: "×" }, { key: "moonPull", label: "pull within", min: 50, max: 500, step: 10 },
    { key: "moonGravity", label: "moon gravity", min: 0.05, max: 1, step: 0.01, unit: "g" }, { key: "moonTurn", label: "turn-over", min: 0.1, max: 3, step: 0.1, unit: "s" },
  ] },
];

/* Fixed sizes (Minecraft's player). */
export const PLAYER_WIDTH = 0.6;
export const PLAYER_HEIGHT = 1.8;
export const EYE_HEIGHT = 1.62;
/** Crouched: the box is 1.5 tall and the eyes 1.27 up. */
export const CROUCH_HEIGHT = 1.5;
export const CROUCH_EYE = 1.27;
/** Where the line pulls on the body: the shooting hand held up, blocks above the feet. */
export const HAND_HEIGHT = 1.9;
/** How quickly the feet reach their speed on the ground, blocks/s² (before PLAYFEEL; kept for the tests that read it). */
export const GROUND_ACCEL = 60;

/*
 * 🎮 PLAYFEEL (J, 30 Nov 2026: "moving doesnt feel like the game"). Minecraft moves the player once a tick (20 a second):
 *   on the ground: speed × 0.546 (block slipperiness 0.6 × 0.91), plus a push of 0.1 (walk) or 0.13 (sprint) a tick
 *     → top speeds 4.317 and 5.612 blocks/s, 90% of it in about 0.19 s, and the same quick stop;
 *   in the air: speed × 0.91, plus a push of 0.02 (0.026 sprinting): you keep your run, steer a little, and with no key
 *     held you slow down within about a second;
 *   falling: (speed − 0.08) × 0.98 a tick; a jump is 0.42 up (1.2522 blocks), and a sprinting jump adds 0.2 forward;
 *   a step up to 0.6 blocks is taken without a jump.
 * Here each of those runs as the same curve per second, so it is the same at any frame rate.
 */
export const MC = {
  /** Ground speed kept each tick, and the rate per second it gives: −ln(0.546) × 20. */
  groundKeep: 0.546, groundRate: -Math.log(0.546) * 20,
  /** Air speed kept each tick, and its rate: −ln(0.91) × 20. */
  airKeep: 0.91, airRate: -Math.log(0.91) * 20,
  /** The air push a tick, walking and sprinting: their top speeds are push / (1 − 0.91) × 20 = 4.44 and 5.78 blocks/s. */
  airPush: 0.02, airPushSprint: 0.026,
  /** Up-and-down speed kept each tick while falling, and its rate. */
  fallKeep: 0.98, fallRate: -Math.log(0.98) * 20,
  /** A sprinting jump's push forward: 0.2 a tick = 4 blocks/s. */
  sprintJump: 4,
  /** The highest step taken without a jump, blocks. */
  stepUp: 0.6,
  /** Faster than this sideways, blocks/s, the air is the mod's (a swing's or zip's carry): its 0.99 drag and air steer. */
  ownAirAbove: 11,
} as const;
/** The line is never reeled shorter than this, blocks. */
export const LINE_MIN_LENGTH = 1.5;
/** A zip lets go this near its anchor, blocks. */
export const ZIP_ARRIVE = 1.5;
/** Physics steps a second (the takes run 480). */
export const STEPS_PER_SECOND = 480;

/* ───────────────────────── Types ───────────────────────── */

export type Vec3 = [number, number, number];

/** What the player is pressing this moment. */
export type Input = {
  forward?: boolean; back?: boolean; left?: boolean; right?: boolean;
  jump?: boolean;
  /** Sprint is on (the page latches it on a double-tap of W, or Ctrl). */
  sprint?: boolean;
  /** The sandbox opts in per player. The dedicated movement lab keeps its power demo. */
  superSpeed?: boolean;
  slideEnabled?: boolean; waterRunEnabled?: boolean;
  /** Wall-jumping enabled (defaults to useWallJump store). */
  wallJumpEnabled?: boolean;
  /** Explicit fresh wall-jump press (never eaten by leftover Space tail across 20Hz ticks). */
  wallJumpPress?: boolean;
  /** Shift: crouch (and down, when flying). */
  crouch?: boolean;
  /** Left mouse held: web swing. */
  fire?: boolean;
  /** Right mouse held: web zip. */
  zip?: boolean;
  /** E: reel the swing line in. */
  reel?: boolean;
  /** Q pressed: flip. */
  flip?: boolean;
  /** Flight on (the page toggles it on a double-tap of Space). */
  fly?: boolean;
  yaw: number; pitch: number;
};

export type Line =
  | { kind: "flying"; anchor: Vec3; distance: number; flown: number }
  | { kind: "held"; anchor: Vec3; length: number };

export type LandingImpact = { speed: number; dirXZ: [number, number]; pos: Vec3 };

export type Player = {
  /** 🛬 A slam is on its way down (a dive in flight, or Shift tapped in the air looking down). Water ends it. */
  slamArmed?: boolean;
  /** Once at touchdown, before interpolation. Speed is the final horizontal stride in blocks/s. */
  onLandingImpact?: (impact: LandingImpact) => void;
  /** Feet: the middle of the bottom of the box. */
  pos: Vec3; vel: Vec3;
  yaw: number; pitch: number;
  onGround: boolean;
  line: Line | null;
  /** The zip's anchor while it pulls. */
  zip: Vec3 | null;
  crouching: boolean; sprinting: boolean; flying: boolean;
  /** Seconds the super jump has charged. */
  charge: number;
  /** A flip under way: which way (+1 front, −1 back) and degrees turned so far. */
  flip: { dir: number; turned: number } | null;
  /** Which way is up for the feet and eyes: [right, up, back]. Only changes near the moon. */
  frame: [Vec3, Vec3, Vec3];
  /** In the moon's pull. */
  onMoon: boolean;
  /** Buttons held last step (a press is held now and not before). */
  was: { fire: boolean; zip: boolean; flip: boolean; jump: boolean };
  note: string;
  time: number;
  /** PLAYTEST3: seconds sprinted without a stop (super speed builds on it). */
  sprintTime: number;
  /** 🎮 PLAYFEEL: in the air from a super jump (the mod's air until it lands, not the game's). */
  superAir?: boolean;
  /** 🧗 Wall-jump airborne momentum carry (low horizontal drag until touchdown). */
  wallAir?: boolean;
  /** True while airborne next to a jumpable wall with chains remaining. */
  wallReady?: boolean;
  /** Wall-jump state: chain count, last wall face, cooldown, live contact and latest trigger event. */
  wallJump: WallJumpState;
  /** Highest point since leaving the ground (the drop sizes the crater). */
  peak: number;
  /** A landing under way (E1 crater, DISSOLVE slide, D0 stop, L4 soft, H6 slam): seconds still held, crater radius. */
  landing: { kind: "crater" | "slide" | "stop" | "soft" | "slam"; left: number; crater: number; at: Vec3; dig?: number;
    /** Out of a super jump or a slam: it throws what stands near. */
    power?: boolean } | null;
  /** The L4 soft landing's drop while it runs. */
  soft: { left: number; down: number; carry: Vec3 } | null;
  /** The S2A take-off's spring while it runs: the height it settles at. */
  takeoff: { left: number; to: number } | null;
  /** A slam or soft landing ended the flight: the page lets its latch go. */
  flightEnded: boolean;
  /** How hard the view shakes now, degrees. */
  shakeNow: number;
  wasFly: boolean;
  /** 🔁 SAMEFEEL: the game's own speed (deltaMovement), blocks a tick, as the last tick left it (after its drag). */
  dm: Vec3;
  /** The tick clock: seconds into this tick, the feet at the last two ticks (`pos` is shown between them, as the game
   *  draws), and what the last step showed (a change since is someone else's: a respawn, a hand-over). */
  clock: { acc: number; prev: Vec3; at: Vec3; shownPos: Vec3; shownVel: Vec3 };
  /** Keys seen down since the last tick. */
  seen: { fire: boolean; zip: boolean; flip: boolean; jump: boolean; crouch: boolean; wallJump?: boolean };
  /** Ticks before holding Space jumps again (the game's noJumpDelay). */
  jumpDelay: number;
  /** 🫨 FEELPACK: coyote time and the jump buffer (controls.ts `jumpGate`). */
  jumpGate: JumpGate;
  /** 🫨 FEELPACK: gravity this tick as a part of home's (0.16 on the moon); the feel lands by height × this. */
  gScale: number;
  /** 🛝 The mod's Titanfall slide: sliding, or carried through the air after it (ticks left), its way and speed a tick. */
  slide: { state: "slide" | "carry"; dir: Vec3; speed: number; carry: number; keep?: number } | null;
  /** Ticks since the last slide along the ground (the default slide's push needs a rest). */
  sinceSlide?: number;
  wasShift: boolean; wasSprint: boolean;
  /** How far the last tick moved the feet. */
  moved: Vec3;
  /** Ticks a zip that arrived still holds you on the surface; ticks the line has pulled; blocks the zip line has still to fly. */
  perch: number; pulling: number; zipFly: number;
  /** 🏊 SAMEFEEL2: water on the box (the game's isInWater), the eyes under it, and the sprint-swim (box 0.6, eyes 0.4). */
  inWater?: boolean; eyesUnder?: boolean; swimming?: boolean;
};

/** A moon over the scene: where its middle is and how big. */
export type Moon = { centre: Vec3; radius: number };
/** The world: which blocks are solid (the ground, y below 0, always is), and its moon if it has one; `water` gives the
 *  water's top at a column (null: no water there), as the sandbox's sea. */
export type World = { solid(x: number, y: number, z: number): boolean; moon?: Moon; surface?(x: number, z: number): number; water?(x: number, z: number): number | null };

/* ───────────────────────── Small vector helpers ───────────────────────── */

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Vec3): Vec3 => scale(a, 1 / (length(a) || 1));
/** Turns v round the unit axis k by `angle` radians (Rodrigues). */
const turn = (v: Vec3, k: Vec3, angle: number): Vec3 => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return add(add(scale(v, c), scale(cross(k, v), s)), scale(k, dot(k, v) * (1 - c)));
};
/** Moves a towards b by at most `most`. */
const towards = (a: Vec3, b: Vec3, most: number): Vec3 => {
  const d = sub(b, a), l = length(d);
  return l <= most ? b : add(a, scale(d, most / l));
};

/** Where yaw and pitch look on level ground, as a unit vector. */
export function lookDir(yaw: number, pitch: number): Vec3 {
  return [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
}
/** A direction given in the player's own frame (x right, y up, z back), in the world. */
const inFrame = (p: Player, v: Vec3): Vec3 => add(add(scale(p.frame[0], v[0]), scale(p.frame[1], v[1])), scale(p.frame[2], v[2]));
/** Where the player looks, in the world (the crosshair). */
export const lookOf = (p: Player): Vec3 => inFrame(p, lookDir(p.yaw, p.pitch));
export const upOf = (p: Player): Vec3 => p.frame[1];
export const eyeHeightOf = (p: Player) => (p.swimming ? WATER.swimEye : p.crouching ? CROUCH_EYE : EYE_HEIGHT);
/** The box's height now: swimming 0.6, crouching 1.5, else 1.8. */
export const heightOf = (p: Player) => (p.swimming ? WATER.swimHeight : p.crouching ? CROUCH_HEIGHT : PLAYER_HEIGHT);
export const eyeOf = (p: Player): Vec3 => add(p.pos, scale(p.frame[1], eyeHeightOf(p)));
export const handOf = (p: Player): Vec3 => add(p.pos, scale(p.frame[1], HAND_HEIGHT));

/* ───────────────────────── The web shot: a ray to the first block ───────────────────────── */

export type Hit = { point: Vec3; block: Vec3; distance: number };

/** Walks the ray block by block (Amanatides and Woo) to the first solid block within `range`; the moon counts too. */
export function raycast(world: World, from: Vec3, dir: Vec3, range: number): Hit | null {
  const pos: Vec3 = [Math.floor(from[0]), Math.floor(from[1]), Math.floor(from[2])];
  const stepBy: Vec3 = [Math.sign(dir[0]), Math.sign(dir[1]), Math.sign(dir[2])];
  const tMax: Vec3 = [0, 0, 0], tDelta: Vec3 = [0, 0, 0];
  for (const i of [0, 1, 2] as const) {
    const d = dir[i];
    tDelta[i] = d === 0 ? Infinity : Math.abs(1 / d);
    const edge = d > 0 ? pos[i] + 1 - from[i] : from[i] - pos[i];
    tMax[i] = d === 0 ? Infinity : edge * tDelta[i];
  }
  let best: Hit | null = null;
  if (world.moon) {
    /* The moon is a ball: the near crossing of the ray and the sphere. */
    const oc = sub(from, world.moon.centre), b = dot(oc, dir), c = dot(oc, oc) - world.moon.radius ** 2, disc = b * b - c;
    const t = disc >= 0 ? -b - Math.sqrt(disc) : -1;
    if (t >= 0 && t <= range) best = { point: add(from, scale(dir, t)), block: [0, 0, 0], distance: t };
  }
  let t = 0;
  for (let n = 0; n < 4 * range + 8 && t <= range && (!best || t < best.distance); n++) {
    if (world.solid(pos[0], pos[1], pos[2])) return { point: add(from, scale(dir, t)), block: [...pos] as Vec3, distance: t };
    const i = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : tMax[1] < tMax[2] ? 1 : 2;
    t = tMax[i];
    pos[i] += stepBy[i];
    tMax[i] += tDelta[i];
  }
  return best;
}

/* ───────────────────────── Moving the box through the blocks ───────────────────────── */

function boxHits(world: World, pos: Vec3, height: number): boolean {
  const h = PLAYER_WIDTH / 2, e = 1e-7;
  for (let x = Math.floor(pos[0] - h + e); x <= Math.floor(pos[0] + h - e); x++)
    for (let y = Math.floor(pos[1] + e); y <= Math.floor(pos[1] + height - e); y++)
      for (let z = Math.floor(pos[2] - h + e); z <= Math.floor(pos[2] + h - e); z++)
        if (world.solid(x, y, z)) return true;
  return false;
}

/**
 * Moves one axis at a time; a block stops that axis (its speed goes to 0), Minecraft's way. With `edge` (crouching on
 * the ground) a sideways step that would leave nothing under the feet is not taken: you cannot walk off a block.
 */
function moveBox(world: World, p: Player, delta: Vec3, edge = false): { hitY: number; hitSide: boolean } {
  const height = heightOf(p);
  let hitY = 0, hitSide = false;
  for (const i of [1, 0, 2] as const) {
    if (delta[i] === 0) continue;
    const next = [...p.pos] as Vec3;
    next[i] += delta[i];
    if (edge && i !== 1 && !boxHits(world, [next[0], next[1] - 0.05, next[2]], 0.04)) { p.vel[i] = 0; continue; }
    if (!boxHits(world, next, height)) { p.pos = next; continue; }
    /* 🎮 PLAYFEEL: on the ground a ledge up to 0.6 high is stepped onto, as in the game. */
    if (i !== 1 && p.onGround && !p.onMoon) {
      const up = [next[0], next[1] + MC.stepUp, next[2]] as Vec3;
      if (!boxHits(world, [p.pos[0], p.pos[1] + MC.stepUp, p.pos[2]], height) && !boxHits(world, up, height)) {
        let a = 0, b: number = MC.stepUp;
        for (let k = 0; k < 12; k++) { const mid = (a + b) / 2; if (boxHits(world, [next[0], next[1] + mid, next[2]], height)) a = mid; else b = mid; }
        p.pos = [next[0], next[1] + b, next[2]];
        continue;
      }
    }
    let lo = 0, hi = 1;
    for (let k = 0; k < 12; k++) {
      const mid = (lo + hi) / 2, test = [...p.pos] as Vec3;
      test[i] += delta[i] * mid;
      if (boxHits(world, test, height)) hi = mid; else lo = mid;
    }
    p.pos[i] += delta[i] * lo;
    if (i === 1) hitY = Math.sign(delta[1]); else hitSide = true;
    p.vel[i] = 0;
  }
  return { hitY, hitSide };
}

/* ───────────────────────── One step ───────────────────────── */

export function newPlayer(pos: Vec3, yaw = 0, pitch = 0): Player {
  return {
    pos: [...pos] as Vec3, vel: [0, 0, 0], yaw, pitch, onGround: false, line: null, zip: null,
    crouching: false, sprinting: false, flying: false, charge: 0, flip: null,
    frame: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], onMoon: false,
    was: { fire: false, zip: false, flip: false, jump: false }, note: "", time: 0,
    sprintTime: 0, peak: pos[1], landing: null, soft: null, takeoff: null, flightEnded: false, shakeNow: 0, wasFly: false,
    dm: [0, 0, 0], clock: { acc: 0, prev: [...pos] as Vec3, at: [...pos] as Vec3, shownPos: [...pos] as Vec3, shownVel: [0, 0, 0] },
    seen: { fire: false, zip: false, flip: false, jump: false, crouch: false }, jumpDelay: 0, jumpGate: newJumpGate(), gScale: 1, slide: null, wasShift: false, wasSprint: false,
    moved: [0, 0, 0], perch: 0, pulling: 0, zipFly: 0, inWater: false, eyesUnder: false, swimming: false,
    wallJump: createWallJumpState(), wallReady: false, wallAir: false,
  };
}

/** How fast the ring flies at this height: moon.md's rule, v = v0 × min(cap, 1 + (y − from) / k). */
export function flySpeedAt(height: number): number {
  return TUNE.flySpeed * Math.min(TUNE.moonBoostCap, Math.max(1, 1 + (height - TUNE.moonBoostFrom) / TUNE.moonBoostK));
}

/*
 * 🔁 SAMEFEEL (J, 6 Dec 2026: "the physics are also not 1 to 1 in the builder to the game"). The game moves the player
 * once a tick (20 a second) and draws it between its last two ticks. The Builder now does the same: step() may be called
 * at any rate; whole ticks run inside it (tick(), Minecraft's LivingEntity.aiStep and the mod's afterMove hooks, in their
 * order), and `pos` is shown between the last two ticks, as the game draws it. So the feet at every tick are the game's.
 */

/** One game tick, seconds. */
export const TICK = 1 / 20;
/** The tick's numbers that are the game's own, blocks a tick (sliders in blocks/s turn into these). */
export const VANILLA = {
  /** Block slipperiness under the feet (any ordinary block) × 0.91: ground speed kept a tick. */
  groundKeep: 0.6 * 0.91,
  /** Air speed kept a tick. */
  airKeep: 0.91,
  /** Up-and-down speed kept a tick. */
  fallKeep: 0.98,
  /** Keys give 0.98 of a step (LivingEntity.aiStep: xxa, zza × 0.98); crouching takes 0.3 of it. */
  input: 0.98, sneak: 0.3,
  /** The air push, walking and sprinting (Player.getFlyingSpeed). */
  airPush: 0.02, airPushSprint: 0.026,
  /** Holding Space jumps again only this many ticks after the last jump (noJumpDelay). */
  jumpDelay: 10,
  /** Speeds under this, blocks a tick, are taken to 0 (LivingEntity.aiStep). */
  tiny: 0.003,
} as const;
/**
 * 🏊 SAMEFEEL2 (J, 6 Dec 2026: "I cant swim and go under the water"): Minecraft 26.3's water, blocks a tick, read from
 * the game's own classes (handovers/open/samefeel2.md ## Numbers has each one's class and line).
 */
export const WATER = {
  /** Kept a tick sideways (getWaterSlowDown), sprinting 0.9; up and down 0.8 (LivingEntity.travelInWater). */
  drag: 0.8, dragSprint: 0.9, dragY: 0.8,
  /** The keys' push in water (travelInWater → moveRelative). */
  push: 0.02,
  /** Space adds this up a tick (jumpInLiquid); Shift takes it away (LocalPlayer → goDownInWater). */
  up: 0.04, down: 0.04,
  /** Gravity in water: gravity ÷ 16 after the drag, none while sprinting (getFluidFallingAdjustedMovement). */
  sinkPart: 1 / 16,
  /** Water over the feet deeper than this: Space swims up even standing on the floor (getFluidJumpThreshold). */
  jumpThreshold: 0.4,
  /** Pushing into a wall in water: up speed 0.3 if the box fits 0.6 higher (jumpOutOfFluid). */
  climbOut: 0.3, climbRoom: 0.6,
  /** The eyes count as under water this far under their place (Entity.updateFluidOnEyes). */
  eyeDip: 0.11111111,
  /** Sprint-swim follows the look (Player.travel): q 0.085 looking down past −0.2, else 0.06; water this far over the
   *  feet counts as "water above". */
  lookDown: -0.2, followDown: 0.085, follow: 0.06, above: 0.9,
  /** The swimming pose: box 0.6 high, eyes 0.4. */
  swimHeight: 0.6, swimEye: 0.4,
} as const;
/** 🕸 The mod's web lines (web/WebRope.java, WebShooterClient.afterMove). */
export const WEB = {
  /** On a line in the air everything keeps this a tick (the game's air: 0.91 sideways, 0.98 up and down). */
  drag: 0.99,
  /** A held swing line pulls you along itself, blocks/s² (AUTO_PULL). */
  swingPull: 40,
  /** A zip that arrives holds you on the surface this many ticks (PERCH). */
  perch: 10,
  /** A zip that moves under this a tick after 4 ticks of pulling has stalled, blocks. */
  stall: 0.05,
} as const;

/** The push a tick the keys give: the game's input vector (0.98 a key, 0.3 crouched, cut to length 1) × `speed`. */
function pushOf(fwd: Vec3, right: Vec3, input: Input, crouched: boolean, speed: number): Vec3 {
  const k = VANILLA.input * (crouched ? VANILLA.sneak : 1);
  const z = ((input.forward ? 1 : 0) - (input.back ? 1 : 0)) * k, x = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * k;
  const l2 = x * x + z * z;
  const s = l2 > 1 ? speed / Math.sqrt(l2) : speed;
  return add(scale(fwd, z * s), scale(right, x * s));
}
/** A ground speed slider (blocks/s, the top speed) as the game's movement-speed attribute (0.1 walking). */
const attributeOf = (topSpeed: number) => (topSpeed / 20) * (1 - VANILLA.groundKeep) / VANILLA.input;

/** Moves the player one step of `dt` seconds: whole game ticks are run inside, and the feet are shown between ticks.
 *  A bad frame time (not a number, endless, or backwards) counts as no time; a bad look keeps the last good one. */
export function step(world: World, p: Player, input: Input, dt: number) {
  const T = TUNE;
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(FRAME_CAP, dt) : 0;
  if (Number.isFinite(input.yaw)) p.yaw = input.yaw;
  if (Number.isFinite(input.pitch)) p.pitch = Math.max(-Math.PI / 2 + 0.001, Math.min(Math.PI / 2 - 0.001, input.pitch));
  p.time += safeDt;

  /* Which way is up. Near the moon (within moonPull of its ground) down is towards the moon; the frame turns over in
     moonTurn seconds, carried round the shortest way (straight under the moon: a forward roll). Per step: it is how the
     view turns. */
  const moon = world.moon;
  const toMoon = moon ? sub(moon.centre, p.pos) : null;
  p.onMoon = !!(moon && toMoon && length(toMoon) < moon.radius + T.moonPull);
  const wantUp: Vec3 = p.onMoon && toMoon ? scale(unit(toMoon), -1) : [0, 1, 0];
  const up = p.frame[1], off = Math.acos(Math.max(-1, Math.min(1, dot(up, wantUp))));
  if (off > 1e-6) {
    const axis = off > Math.PI - 1e-3 ? p.frame[0] : unit(cross(up, wantUp));
    const a = Math.min(off, (Math.PI / Math.max(0.05, T.moonTurn)) * safeDt);
    p.frame = [unit(turn(p.frame[0], axis, a)), unit(turn(p.frame[1], axis, a)), unit(turn(p.frame[2], axis, a))];
  }
  /* A flip turns the body round its own middle; it is only drawn, so it turns every step. */
  if (p.flip) { p.flip.turned += T.flipSpin * safeDt; if (p.flip.turned >= 360 || p.onGround) p.flip = null; }

  /* Keys seen down at any step since the last tick count at the next tick (a quick tap between ticks is not lost). */
  const s = p.seen;
  s.fire ||= !!input.fire; s.zip ||= !!input.zip; s.flip ||= !!input.flip; s.jump ||= !!input.jump; s.crouch ||= !!input.crouch; s.wallJump ||= !!input.wallJumpPress;

  /* Anything outside that moved the feet or set a speed since the last step (a respawn, a hand-over, the sandbox's
     smooth ground) moves the tick state with it. */
  const c = p.clock;
  const dPos = sub(p.pos, c.shownPos);
  if (dPos[0] || dPos[1] || dPos[2]) { c.at = add(c.at, dPos); c.prev = add(c.prev, dPos); }
  for (const i of [0, 1, 2] as const) if (p.vel[i] !== c.shownVel[i]) p.dm[i] = p.vel[i] * TICK;
  p.pos = [...c.at] as Vec3;

  c.acc += safeDt;
  while (c.acc >= TICK - 1e-9) {
    c.acc -= TICK;
    c.prev = [...p.pos] as Vec3;
    tick(world, p, { ...input, fire: s.fire, zip: s.zip, flip: s.flip, jump: s.jump, crouch: s.crouch, wallJumpPress: s.wallJump });
    s.fire = s.zip = s.flip = s.jump = s.crouch = s.wallJump = false;
  }
  c.at = [...p.pos] as Vec3;
  const k = Math.max(0, Math.min(1, c.acc / TICK));
  p.pos = add(c.prev, scale(sub(c.at, c.prev), k));
  c.shownPos = [...p.pos] as Vec3;
  c.shownVel = [...p.vel] as Vec3;
  p.shakeNow = p.landing ? T.shake * Math.max(0, p.landing.left / Math.max(0.05, T.landHold)) : 0;
}

/** One game tick: the game's LivingEntity.aiStep (jump, push, move, gravity and drag), then the mod's afterMove hooks
 *  (the web lines, then the slide), in the game's order. `p.pos` is the tick's own place here. */
function tick(world: World, p: Player, input: Input) {
  const T = TUNE, dt = TICK;
  const moon = world.moon;
  const look = lookOf(p);

  /* Flight on or off (the page toggles input.fly); landing does not end it, as in the mod ("fly once im flying").
     PLAYTEST3: turning it on from the ground is the S2A take-off; turning it off low is the L4 soft landing. */
  const flyNow = !!input.fly, wasGround = p.onGround;
  if (flyNow && !p.wasFly) { p.flightEnded = false; if (p.onGround) p.takeoff = { left: 3 * T.takeoffTime, to: p.pos[1] + T.takeoffHeight }; }
  if (!flyNow && p.wasFly && !p.onGround && !p.onMoon) {
    const below = raycast(world, p.pos, [0, -1, 0], T.softFrom);
    if (below) {
      const h: Vec3 = [p.vel[0], 0, p.vel[2]], hl = length(h);
      p.soft = { left: T.softTime, down: below.distance, carry: hl > 0 ? scale(h, T.softCarry / hl) : [0, 0, 0] };
    }
  }
  p.wasFly = flyNow;
  p.flying = flyNow && !p.flightEnded;
  /* 🏊 SAMEFEEL2: water, as the game sees it at the start of the tick (Entity.baseTick): water on the box, the eyes under.
     A fall into water lands nothing; the mod has no slide or super jump in water. */
  const top = p.onMoon ? null : world.water?.(p.pos[0], p.pos[2]) ?? null;
  const settings = useModPhysics.getState();
  const slideEnabled = input.slideEnabled ?? settings.slideEnabled;
  const running = (input.waterRunEnabled ?? settings.waterRunEnabled) && input.sprint && input.forward &&
    !input.crouch && !p.flying && !p.onMoon && p.sprintTime > 0 &&
    canWaterRun(Math.hypot(p.moved[0], p.moved[2]) / dt, !!input.superSpeed);
  if (running && top !== null && p.pos[1] < top && top - p.pos[1] <= MC.stepUp) {
    p.pos[1] = top; p.onGround = true;
  }
  const depth = top === null ? 0 : top - p.pos[1];
  const wet = depth > 0.001;
  const under = top !== null && p.pos[1] + eyeHeightOf(p) - WATER.eyeDip < top;
  p.inWater = wet; p.eyesUnder = under;
  if (wet) { p.peak = p.pos[1]; p.superAir = false; p.slide = null; if (p.landing || p.slamArmed) { p.landing = null; p.note = ""; } p.slamArmed = false; }
  else p.swimming = false;
  /* 🏃 ONESTEP: the landing's note goes with it (it stayed on screen, "landing slide 3.8 blocks", standing still). */
  if (p.landing) { p.landing.left -= dt; if (p.landing.left <= 0) { if (/^(landing slide|super landing|flight slam|soft landing)/.test(p.note)) p.note = ""; p.landing = null; } }

  /* Crouch: Shift on the ground or in the air (not while flying, where Shift is down). Standing up needs headroom. */
  const wantCrouch = !!input.crouch && !p.flying;
  if (wantCrouch) p.crouching = true;
  else if (p.crouching && (p.onMoon || !boxHits(world, p.pos, PLAYER_HEIGHT))) p.crouching = false;

  /* Web swing: a press shoots at the crosshair; letting go drops the line and you keep your speed. The line flies
     lineSpeed blocks/s and holds once it reaches (the mod's flight, before the move). */
  const fire = !!input.fire;
  if (fire && !p.was.fire) {
    const hit = raycast(world, eyeOf(p), look, T.lineRange);
    if (!hit) p.note = `nothing within ${T.lineRange} blocks`;
    else if (hit.distance < T.lineShortest) p.note = `too close (under ${T.lineShortest} blocks)`;
    else { p.line = { kind: "flying", anchor: hit.point, distance: length(sub(hit.point, handOf(p))), flown: 0 }; p.note = ""; p.pulling = 0; }
  }
  if (!fire) p.line = null;
  if (p.line?.kind === "flying") {
    p.line.flown += T.lineSpeed * dt;
    if (p.line.flown >= p.line.distance) p.line = { kind: "held", anchor: p.line.anchor, length: length(sub(p.line.anchor, handOf(p))) };
  }

  /* Web zip: a right press shoots (the line flies the same way); while held and stuck it pulls you to the anchor. */
  const zip = !!input.zip;
  if (zip && !p.was.zip) {
    const hit = raycast(world, eyeOf(p), look, T.zipRange);
    if (hit) { p.zip = hit.point; p.zipFly = length(sub(hit.point, handOf(p))); p.note = ""; p.pulling = 0; } else p.note = `nothing within ${T.zipRange} blocks`;
  }
  if (!zip) p.zip = null;
  if (p.zip && p.zipFly > 0) p.zipFly = Math.max(0, p.zipFly - T.lineSpeed * dt);

  /* Flip: Q in the air starts one whole turn (backwards with S held). */
  if (input.flip && !p.was.flip && !p.onGround && !p.flip && !p.flying) p.flip = { dir: input.back ? -1 : 1, turned: 0 };

  /* Forward is where you look, flattened to the ground you stand on. */
  const upNow = p.frame[1];
  const flat = sub(look, scale(upNow, dot(look, upNow)));
  const fwd = length(flat) > 1e-6 ? unit(flat) : scale(p.frame[2], -1);
  const right = cross(fwd, upNow);
  let wish: Vec3 = [0, 0, 0];
  if (input.forward) wish = add(wish, fwd);
  if (input.back) wish = sub(wish, fwd);
  if (input.right) wish = add(wish, right);
  if (input.left) wish = sub(wish, right);
  if (length(wish) > 0) wish = unit(wish);
  const locked = !!p.landing;
  const jumpPress = !!input.jump && !p.was.jump;

  /* Super jump: crouching on the ground charges it; Space while armed lets it go (height by how long it charged). */
  p.charge = p.crouching && p.onGround && !wet && !p.slide ? p.charge + dt : 0;
  const armed = p.charge >= T.superArmed;

  const g = (T.gravity * (p.onMoon ? T.moonGravity : 1)) / 400;
  p.gScale = (T.gravity / 32) * (p.onMoon ? T.moonGravity : 1);
  const onLine = p.line?.kind === "held" || (!!p.zip && p.zipFly <= 0);
  let dm: Vec3 = [...p.dm] as Vec3;
  /* The tick's drag: speed kept along the ground and up-and-down (null: the move keeps its speed, a control rule). */
  let keepH: number | null = null, keepY: number = VANILLA.fallKeep, gravityOn = true, sink = 0;
  /* Shift is an edge, so a crouch held through a charged jump does not slam. */
  if (input.crouch && !p.wasShift && !wasGround && !wet && !p.onMoon && !p.flying && !p.landing && !onLine && !p.slide &&
      look[1] <= -Math.sin((T.slamPitch * Math.PI) / 180) && !raycast(world, p.pos, [0, -1, 0], SLAM_TAP_HEIGHT) &&
      !(p.pos[1] - (world.surface?.(p.pos[0], p.pos[2]) ?? -Infinity) < SLAM_TAP_HEIGHT)) {
    p.slamArmed = true; p.soft = null; p.note = SLAM_NOTE;
  }
  if (p.slamArmed) {
    dm[1] = Math.min(dm[1], -T.slamSpeed * dt);
    p.sprinting = false; p.sprintTime = 0;
  } else if (p.flying) {
    /* Flight: the ring holds a speed (a control rule, not free fall). W flies where you look, Space up, Shift down. */
    let want: Vec3 = [0, 0, 0];
    if (input.forward) want = add(want, look);
    if (input.back) want = sub(want, look);
    if (input.right) want = add(want, right);
    if (input.left) want = sub(want, right);
    if (input.jump) want = add(want, upNow);
    if (input.crouch) want = sub(want, upNow);
    const speed = flySpeedAt(p.pos[1]);
    let v = towards(scale(dm, 20), length(want) > 0 ? scale(unit(want), speed) : [0, 0, 0], T.flyPush * dt);
    /* S2A take-off: a fast spring to takeoffHeight, never over it; any steering ends it. */
    if (p.takeoff) {
      p.takeoff.left -= dt;
      if (p.takeoff.left <= 0 || length(want) > 0) p.takeoff = null;
      else { const w = 2.3 / Math.max(0.02, T.takeoffTime); v = [v[0], (Math.max(0, p.takeoff.to - p.pos[1]) * (1 - Math.exp(-w * dt))) / dt, v[2]]; }
    }
    /* H6 flight slam: a steep, fast dive this near the ground ends the flight in a slam. */
    const sp = length(v);
    if (!wet && !p.onMoon && sp >= T.slamSpeed && v[1] < 0 && -v[1] / sp >= Math.sin((T.slamPitch * Math.PI) / 180) && raycast(world, p.pos, [0, -1, 0], T.slamHeight)) {
      p.slamArmed = true; p.flightEnded = true; p.flying = false; p.peak = Math.max(p.peak, p.pos[1] + 28); p.note = SLAM_NOTE;
    }
    dm = scale(v, dt);
    gravityOn = false; keepY = 1;
    p.sprinting = false; p.sprintTime = 0; p.slide = null;
  } else if (p.soft) {
    /* L4 soft landing: brake, carry softCarry forward and drop the measured height in softTime. */
    p.soft.left -= dt;
    dm = [p.soft.carry[0] / T.softTime * dt, -p.soft.down / T.softTime * dt, p.soft.carry[2] / T.softTime * dt];
    if (p.soft.left <= 0) p.soft = null;
    gravityOn = false; keepY = 1;
  } else if (wet) {
    /* 🏊 SAMEFEEL2: the game's water (LivingEntity.aiStep's jump, Player.travel's swim, LivingEntity.travelInWater). In
       water you sprint only with the eyes under (or already swimming); sprinting with the eyes under swims (box 0.6). */
    p.sprinting = !!input.sprint && !!input.forward && !p.crouching && (!!p.swimming || under);
    p.swimming = p.swimming ? p.sprinting : p.sprinting && under;
    p.sprintTime = 0;
    for (const i of [0, 1, 2] as const) if (Math.abs(dm[i]) < VANILLA.tiny) dm[i] = 0;
    if (!input.jump) p.jumpDelay = 0; else if (p.jumpDelay > 0) p.jumpDelay--;
    /* Shift goes down (goDownInWater); Space goes up (jumpInLiquid), or jumps from the floor in shallow water. */
    if (input.crouch) dm[1] -= WATER.down;
    if (input.jump) {
      if (!p.onGround || depth > WATER.jumpThreshold) dm[1] += WATER.up;
      else if (p.jumpDelay === 0) { dm[1] = Math.max(T.jump * dt, dm[1]); p.jumpDelay = VANILLA.jumpDelay; }
    }
    /* Sprint-swimming follows the look up and down (Player.travel). */
    if (p.swimming) {
      const ly = look[1], q = ly < WATER.lookDown ? WATER.followDown : WATER.follow;
      if (ly <= 0 || input.jump || depth > WATER.above) dm[1] += (ly - dm[1]) * q;
    }
    dm = add(dm, pushOf(fwd, right, input, p.crouching, WATER.push));
    keepH = p.sprinting ? WATER.dragSprint : WATER.drag; keepY = WATER.dragY; gravityOn = false;
    sink = p.sprinting ? 0 : g * WATER.sinkPart;
  } else {
    p.sprinting = !!input.sprint && !!input.forward && !p.crouching && !locked;
    p.sprintTime = p.sprinting && input.superSpeed !== false ? p.sprintTime + dt : 0;
    for (const i of [0, 1, 2] as const) if (Math.abs(dm[i]) < VANILLA.tiny) dm[i] = 0;
    /* Jumping (LivingEntity.jumpFromGround): 0.42 up, and a sprinting jump 0.2 forward. Holding Space jumps again
       after noJumpDelay ticks. */
    if (!input.jump) p.jumpDelay = 0; else if (p.jumpDelay > 0) p.jumpDelay--;
    const speed = p.crouching ? T.crouch : !p.sprinting ? T.walk : input.superSpeed === false ? T.sprint : superSpeedOf(p);
    const fast = p.sprinting && speed > T.sprint + 1e-6;
    const wallCfg = useWallJump.getState();
    const wallEnabled = input.wallJumpEnabled ?? wallCfg.enabled;
    if (p.wallJump.cooldownTicks > 0) p.wallJump.cooldownTicks--;
    const wallContact = (!p.onGround && !p.onMoon && !locked && !onLine)
      ? detectWall((x, y, z) => world.solid(x, y, z), p.pos, heightOf(p), p.yaw)
      : null;
    p.wallJump.contact = wallContact;
    p.wallReady = canWallJump(p.wallJump, wallContact, { enabled: wallEnabled, maxChains: wallCfg.maxChains });

    /* 🫨 FEELPACK: a press just after walking off an edge (coyote time) or just before landing (the buffer) jumps too. */
    const gate = jumpGate(p.jumpGate, p.onGround, jumpPress, dot(dm, upNow) > 1e-4 || onLine);
    let didGroundJump = false;
    if (!locked && p.jumpDelay === 0 && (gate.late || (p.onGround && (gate.early || jumpPress || (input.jump && !p.crouching))))) {
      didGroundJump = true;
      jumped(p.jumpGate);
      let v = T.jump;
      if (p.crouching && armed) {
        const k = Math.max(0, Math.min(1, (p.charge - T.superArmed) / Math.max(0.01, T.superFull - T.superArmed)));
        v = Math.sqrt(2 * g * 400 * (T.superMin + (T.superHeight - T.superMin) * k));
        p.note = `super jump ${(v * v / (2 * g * 400)).toFixed(0)} blocks`;
        p.superAir = true;
      }
      const vUp = dot(dm, upNow);
      dm = add(dm, scale(upNow, Math.max(v * dt, vUp) - vUp));
      if (p.sprinting && !(p.crouching && armed) && !fast) dm = add(dm, scale(fwd, MC.sprintJump * dt));
      p.jumpDelay = VANILLA.jumpDelay; p.charge = 0;
    } else if (!didGroundJump && !locked && (jumpPress || !!input.wallJumpPress) && p.wallReady && wallContact) {
      /* 🧗 Wall-jump kick-off: higher launch + strong momentum toward where you jumped, with chain tracking & flip trigger. */
      const nextVel = wallJumpVelocity(scale(dm, 20), wallContact, fwd, wish, wallCfg);
      dm = scale(nextVel, dt);
      p.wallJump.chainsUsed++;
      p.wallJump.lastWallKey = wallContact.wallKey;
      p.wallJump.cooldownTicks = 4;
      p.wallJump.lastEvent = {
        id: p.wallJump.nextId++,
        at: p.time,
        side: wallContact.side,
        spinSign: wallContact.spinSign,
        chain: p.wallJump.chainsUsed,
        normal: wallContact.normal,
      };
      p.wallAir = true;
      p.wallReady = false;
      p.slide = null;
      p.jumpDelay = 4;
      p.charge = 0;
      p.note = p.wallJump.chainsUsed > 1 ? `wall jump ×${p.wallJump.chainsUsed}` : "wall jump";
    } else if (!p.onGround && p.wallReady && wallContact && dm[1] < -wallCfg.wallSlideCap * dt) {
      /* Gentle foot-plant wall friction while falling next to a jumpable wall. */
      dm = [dm[0], -wallCfg.wallSlideCap * dt, dm[2]];
    }
    if (locked) {
      if (p.onGround && p.landing?.kind === "slide") {
        /* DISSOLVE: the slide runs out over its length; you halt on the block at its end. */
        const h: Vec3 = sub(dm, scale(upNow, dot(dm, upNow)));
        dm = add(scale(towards(scale(h, 20), [0, 0, 0], (p.landing.crater || 1) * dt), dt), scale(upNow, dot(dm, upNow)));
        keepH = 1;
      } else if (p.onGround) keepH = VANILLA.groundKeep;
      else keepH = VANILLA.airKeep;
    } else if (p.onGround && fast) {
      /* Super speed (FAST, J's mod) builds on its own ramp above the sprint: the game has no such speed. */
      const vUp = dot(dm, upNow), along = sub(dm, scale(upNow, vUp));
      dm = add(scale(towards(scale(along, 20), scale(wish, speed), GROUND_ACCEL * dt), dt), scale(upNow, vUp));
      keepH = 1;
    } else if (!p.onGround && (p.superAir || p.wallAir || p.onMoon) && !onLine) {
      /* The mod's own air after a super jump / wall jump (and near the moon): steer airSteer, keep horizontal momentum. */
      dm = add(dm, scale(wish, T.airSteer * dt * dt));
      keepH = T.dragPerTick;
      keepY = p.wallAir && !p.superAir && !p.onMoon ? VANILLA.fallKeep : T.dragPerTick;
    } else {
      /* The game's push (LivingEntity.travel → moveRelative): on the ground the movement speed, in the air 0.02 (0.026
         sprinting), along the keys; then the drag of the ground under you (or the air) after the move. */
      const push = p.onGround ? attributeOf(speed) : p.sprinting ? VANILLA.airPushSprint : VANILLA.airPush;
      /* On the ground the crouch slider already holds the game's 0.3; in the air the keys are cut to 0.3 crouched. */
      dm = add(dm, pushOf(fwd, right, input, p.crouching && !p.onGround, push));
      keepH = p.onGround ? VANILLA.groundKeep : VANILLA.airKeep;
      /* On a web line in the air the mod keeps 0.99 a tick every way (WebShooterClient.afterMove). */
      if (!p.onGround && onLine) { keepH = WEB.drag; keepY = WEB.drag; }
    }
  }

  /* The move (Entity.move): blocks stop the axes they hit; a 0.6 ledge is stepped onto. */
  const vBefore: Vec3 = scale(dm, 20);
  p.vel = [...vBefore] as Vec3;
  const from: Vec3 = [...p.pos] as Vec3;
  let hitY = 0, hitSide = false;
  if (p.onMoon && moon) {
    /* On and near the moon there are no blocks: only the ball. Touching it stops the speed into it. */
    p.pos = add(p.pos, dm);
    const d = sub(p.pos, moon.centre), dl = length(d);
    if (dl < moon.radius) {
      const n = scale(d, 1 / dl);
      p.pos = add(moon.centre, scale(n, moon.radius));
      const into = dot(p.vel, n);
      if (into < 0) p.vel = sub(p.vel, scale(n, into));
      hitY = -1;
    }
  } else {
    const sliding = slideEnabled && p.slide?.state === "slide" && input.crouch && wasGround;
    const r = moveBox(world, p, dm, p.crouching && p.onGround && !sliding);
    hitY = r.hitY; hitSide = r.hitSide;
    if (running && dm[1] <= 0) {
      const surface = world.water?.(p.pos[0], p.pos[2]);
      if (surface != null && from[1] >= surface - MC.stepUp && p.pos[1] <= surface) {
        p.pos[1] = surface; p.vel[1] = 0; hitY = -1;
      }
    }
    /* A slam meets smooth ground itself, before the walker lifts the feet onto it (no landing would be seen). */
    if (p.slamArmed && dm[1] < 0) {
      const floor = world.surface?.(p.pos[0], p.pos[2]);
      if (floor != null && p.pos[1] <= floor && floor <= from[1] + .001) { p.pos[1] = floor; p.vel[1] = 0; hitY = -1; }
    }
    // Slides follow stairs and smooth terrain, bypassing the normal crouch edge guard.
    if (sliding && dm[1] <= 0 && !hitSide) {
      const floor = world.surface?.(p.pos[0], p.pos[2]);
      if (floor != null && floor - from[1] <= SLIDE.lip && from[1] - floor <= SLIDE.stepDown &&
          !boxHits(world, [p.pos[0], floor, p.pos[2]], heightOf(p))) {
        p.pos[1] = floor; p.vel[1] = 0; hitY = -1;
      } else if (!hitY && boxHits(world, [p.pos[0], from[1] - SLIDE.stepDown, p.pos[2]], heightOf(p))) {
        hitY = moveBox(world, p, [0, from[1] - SLIDE.stepDown - p.pos[1], 0]).hitY;
      }
    }
    /* Sprint ends on a wall (the page lets its latch go when it sees this). */
    if (r.hitSide && p.sprinting) { p.sprinting = false; p.note = "sprint stopped (wall)"; }
  }
  /* Through the water's top within one tick: that is a splash, not a slam on the bed. */
  const splash = !!p.slamArmed && (world.water?.(p.pos[0], p.pos[2]) ?? -Infinity) > p.pos[1] + .001;
  if (splash) { p.slamArmed = false; p.superAir = false; p.peak = p.pos[1]; p.note = ""; }
  const moved = sub(p.pos, from);
  /* What the move left of the speed, then gravity and the drag (LivingEntity.travel's end). */
  dm = scale(p.vel, dt);
  {
    const vUp = dot(dm, upNow), along = sub(dm, scale(upNow, vUp));
    const yNext = ((gravityOn ? vUp - g : vUp) * keepY) - sink;
    dm = add(keepH === null ? along : scale(along, keepH), scale(upNow, yNext));
  }
  /* 🏊 Pushing into a wall in water climbs out where the box fits 0.6 higher (LivingEntity.jumpOutOfFluid). */
  if (wet && hitSide && !boxHits(world, add(p.pos, [dm[0], dm[1] + WATER.climbRoom - moved[1], dm[2]]), heightOf(p))) dm[1] = WATER.climbOut;
  p.onGround = hitY < 0 || (!p.onMoon && p.vel[1] <= 0 && boxHits(world, [p.pos[0], p.pos[1] - 0.001, p.pos[2]], 0.5));

  /* The mod's web (WebShooterClient.afterMove): a zip that arrived perches; a stuck line pulls you along itself (a zip
     hard, with most of gravity taken away; a swing gently); the rope only pulls. */
  if (p.perch > 0) { p.perch--; dm = [0, 0, 0]; }
  else if (onLine) {
    const isZip = !!p.zip && p.zipFly <= 0;
    const anchor = isZip ? p.zip! : (p.line as { anchor: Vec3 }).anchor;
    p.pulling++;
    const dir = sub(anchor, handOf(p));
    const stalled = isZip && p.pulling > 4 && length(moved) < WEB.stall;
    if (length(dir) < ZIP_ARRIVE || stalled) {
      if (isZip) { p.zip = null; p.perch = WEB.perch; dm = [0, 0, 0]; } else p.line = null;
    } else {
      const accel = isZip ? T.zipPull : WEB.swingPull, weight = isZip ? T.zipWeight : 1;
      dm = add(add(dm, scale(unit(dir), accel / 400)), scale(upNow, g * VANILLA.fallKeep * (1 - weight)));
      const top = T.zipTop / 20, sp = length(dm);
      if (sp > top) dm = scale(dm, top / sp);
    }
  }
  if (p.line?.kind === "held") {
    if (T.slackTakeUp >= 0.5) p.line.length = Math.max(LINE_MIN_LENGTH, Math.min(p.line.length, length(sub(handOf(p), p.line.anchor))));
    if (input.reel) p.line.length = Math.max(LINE_MIN_LENGTH, p.line.length - T.reel * dt);
    const d = sub(handOf(p), p.line.anchor), dl = length(d);
    if (dl > p.line.length) {
      const n = scale(d, 1 / dl), back = scale(n, -(dl - p.line.length));
      if (p.onMoon) p.pos = add(p.pos, back); else { const keep = [...p.vel] as Vec3; moveBox(world, p, back); p.vel = keep; }
      const out = dot(dm, n);
      if (out > 0) dm = sub(dm, scale(n, out));
    }
  }

  // SlideSlamClient.afterMove compares the last stride with the crouched one.
  const shift = !!input.crouch, prev = p.slide;
  const free = slideEnabled && !p.slamArmed && !p.flying && !p.landing && !p.onMoon && !wet;
  const stride = Math.hypot(moved[0], moved[2]), last = Math.hypot(p.moved[0], p.moved[2]);
  const way = !prev && last > stride ? p.moved : moved;
  const tier = slideTier(settings);
  const next = free && (prev || (!p.wasShift && (p.wasSprint || input.sprint || Math.max(last, stride) >= SLIDE.start)))
    ? stepTitanfallSlide(prev, {
      grounded: p.onGround, crouch: shift, sprint: p.wasSprint || (!!input.sprint && stride > 0 && !!input.forward),
      jump: !p.onGround && dm[1] > .2, blocked: hitSide, onLine,
      speed: prev ? stride : Math.max(last, stride), rested: (p.sinceSlide ?? GROUND_REST) >= GROUND_REST,
    }, moved[1], dt, tier) : null;
  p.sinceSlide = next?.state === "slide" ? 0 : (p.sinceSlide ?? GROUND_REST) + 1;
  if (!next) p.slide = null;
  else {
    let dir: Vec3 = prev?.dir ?? unit([way[0], 0, way[2]]);
    if (prev?.state === "carry" && stride > 1e-6) dir = unit([moved[0], 0, moved[2]]);
    if (prev?.state === "slide" && next.state === "slide") {
      const want = unit([look[0], 0, look[2]]);
      const cr = dir[0] * want[2] - dir[2] * want[0];
      const a = Math.max(-SLIDE.steer, Math.min(SLIDE.steer, Math.atan2(cr, dot(dir, want))));
      const cs = Math.cos(a), sn = Math.sin(a);
      dir = unit([dir[0] * cs - dir[2] * sn, 0, dir[0] * sn + dir[2] * cs]);
    }
    p.slide = { ...next, dir };
    // Without Frost Walker the game's own air has you after the jump out.
    if (tier.frost || next.state === "slide" || prev?.state !== "carry") dm = [dir[0] * next.speed, dm[1], dir[2] * next.speed];
  }
  p.wasShift = shift;
  p.wasSprint = p.sprinting;

  p.dm = dm;
  p.moved = moved;
  p.was = { fire, zip, flip: !!input.flip, jump: !!input.jump };
  if (!p.onGround) p.peak = Math.max(p.peak, p.pos[1]);
  else if (!wasGround && !wet && !splash) {
    const previous = p.landing;
    const superJump = p.superAir && !p.soft && !p.flying;
    land(p, vBefore);
    const dive = p.landing !== previous && p.landing?.kind === "slam";
    if (p.landing && p.landing !== previous && (superJump || dive)) p.landing.power = true;
    if (p.landing && (p.landing.kind === "crater" || p.landing.kind === "slam" || p.landing.kind === "stop")) p.dm = [0, 0, 0];
    if (!p.onMoon && (superJump || dive) && p.onLandingImpact && aboveLandingThreshold(stride / dt, usePowerSlam.getState().mode)) {
      const dirXZ: [number, number] = stride ? [moved[0] / stride, moved[2] / stride] : [0, 0];
      p.onLandingImpact({ speed: stride / dt, dirXZ, pos: [...p.pos] });
    }
  }
  if (p.onGround || wet || p.flying || p.onMoon) {
    p.superAir = false;
    p.wallAir = false;
    p.wallReady = false;
    p.wallJump.chainsUsed = 0;
    p.wallJump.lastWallKey = null;
    p.wallJump.contact = null;
  } else if (!p.landing) {
    /* Refresh wall readiness after movement so Space immediately knows if a wall is in reach on the next frame. */
    const wallCfgNow = useWallJump.getState();
    const wallEnabledNow = input.wallJumpEnabled ?? wallCfgNow.enabled;
    const afterContact = detectWall((x, y, z) => world.solid(x, y, z), p.pos, heightOf(p), p.yaw);
    p.wallJump.contact = afterContact;
    p.wallReady = canWallJump(p.wallJump, afterContact, { enabled: wallEnabledNow, maxChains: wallCfgNow.maxChains });
  }
  if (p.onGround && !p.landing) p.peak = p.pos[1];
}

/** Super speed (FAST): the sprint builds from its own speed to superSprint over superSprintBuild seconds. */
export function superSpeedOf(p: Player): number {
  const T = TUNE, k = T.superSprintBuild <= 0 ? 1 : Math.min(1, p.sprintTime / T.superSprintBuild);
  return T.sprint + (T.superSprint - T.sprint) * k * k * (3 - 2 * k);
}

/** Touchdown: J's landings. A hard fall is E1 with a SURFACE crater; fast along the ground it is the DISSOLVE slide;
 *  the L4 soft landing and the H6 slam keep their own kinds. */
function land(p: Player, v: Vec3) {
  const T = TUNE, fall = -v[1], along = Math.hypot(v[0], v[2]);
  const drop = p.peak - p.pos[1];
  const crater = T.craterRadius * Math.max(0.7, Math.min(1.5, drop / 28));
  if (p.soft || p.slamArmed) {
    const slam = !!p.slamArmed;
    p.slamArmed = false;
    p.soft = null;
    p.landing = { kind: slam ? "slam" : "soft", left: slam ? T.slamLock : 0.35, crater: slam ? 3.5 : 0, at: [...p.pos] as Vec3 };
    if (slam) p.vel = [0, 0, 0];
    p.note = slam ? "flight slam: 7×7 crater" : "soft landing (L4)";
    return;
  }
  const mode = p.superAir ? usePowerSlam.getState().mode : "dissolve";
  if (mode === "stop") {
    p.landing = { kind: "stop", left: T.landHold, crater: 0, at: [...p.pos] };
    p.vel = [0, 0, 0];
    p.note = "super landing D0";
    return;
  }
  if (fall < T.landHard) return;
  if (along >= T.slideFrom) {
    const len = Math.min(T.slideMost, (T.slideMost * along) / 28);
    /* The slowing that stops `along` in `len` blocks: v² / 2len. */
    /* 🏃 ONESTEP (J, 29 Nov: "no crater formed on my landing in the play area"): a hard landing at a run slid and dug
       nothing; it now leaves the same crater where it touched down (`dig`), then slides on. */
    p.landing = { kind: "slide", left: T.landHold, crater: (along * along) / (2 * Math.max(0.1, len)), at: [...p.pos] as Vec3, dig: crater };
    p.note = `landing slide ${len.toFixed(1)} blocks (${mode.toUpperCase()})`;
  } else {
    p.landing = { kind: "crater", left: T.landHold, crater, at: [...p.pos] as Vec3 };
    p.vel = [0, 0, 0];
    p.note = `super landing E1 · crater ${crater.toFixed(1)}`;
  }
}

/*
 * 🏃 ONESTEP (J, 6 Dec 2026: "the running is different from thsi play mode to the sandbox"): the pieces Play, the
 * First-person lab and the sandbox player share, so every place runs, jumps, bobs and keeps time the same way.
 */

/** The most game time one drawn frame may add, seconds. Below 4 fps the game slows; above it no time is ever dropped
 *  (the lab used to cap a frame at 0.1 s, so under 10 fps it ran in slow motion). */
export const FRAME_CAP = 0.25;

/** Adds a drawn frame's time to `acc` (capped at FRAME_CAP) and runs whole fixed steps of 1/STEPS_PER_SECOND from it.
 *  Returns what is left over for the next frame. */
export function catchUp(acc: number, frameSeconds: number, run: (dt: number) => void): number {
  const dt = 1 / STEPS_PER_SECOND;
  const safeFrame = Number.isFinite(frameSeconds) ? Math.max(0, Math.min(FRAME_CAP, frameSeconds)) : 0;
  let left = (Number.isFinite(acc) ? acc : 0) + safeFrame;
  while (left >= dt) { run(dt); left -= dt; }
  return left;
}

/**
 * 🎮 PLAYFEEL's view bob (the game's `bobView`), at full strength and tipping DOWN: `walk` is the walked distance
 * (0.6 of the ground covered), `size` the bob's size (blocks a tick, at most 0.1, eased 0.4 a tick). Moves the eye
 * `x` sideways and `y` down (blocks), rolls it `rz` and tips it `rx` (radians, about the camera's own z then x).
 */
export function bobView(walk: number, size: number): { x: number; y: number; rz: number; rx: number } {
  const g = walk * Math.PI, h = size;
  return { x: Math.sin(g) * h * 0.5, y: -Math.abs(Math.cos(g) * h), rz: (Math.sin(g) * h * 3 * Math.PI) / 180, rx: (-Math.abs(Math.cos(g - 0.2) * h) * 5 * Math.PI) / 180 };
}

/** The landing shake (`shakeNow`, degrees) as a turn of the view at time `t` seconds: two quick, unrelated wobbles. */
export function shakeView(t: number, degrees: number): { rx: number; rz: number } {
  if (!(degrees > 0)) return { rx: 0, rz: 0 };
  const k = (degrees * Math.PI) / 180;
  return { rx: k * Math.sin(t * 47), rz: k * Math.sin(t * 31 + 1.3) };
}

/** Runs `seconds` of play at STEPS_PER_SECOND with one input held. */
export function run(world: World, p: Player, input: Input, seconds: number) {
  const dt = 1 / STEPS_PER_SECOND;
  for (let i = 0, n = Math.round(seconds * STEPS_PER_SECOND); i < n; i++) step(world, p, input, dt);
}

/* ───────────────────────── What the corner shows ───────────────────────── */

export type Readout = { speed: number; height: number; line: number | null; swingDeg: number | null };
export function readout(p: Player): Readout {
  /* On the ground the game's speed holds a small fall into the floor each tick: only the speed along it is shown. */
  const r: Readout = { speed: p.onGround ? Math.hypot(p.vel[0], p.vel[2]) : length(p.vel), height: p.pos[1], line: null, swingDeg: null };
  if (p.line?.kind === "held") {
    const d = sub(handOf(p), p.line.anchor);
    r.line = length(d);
    r.swingDeg = (Math.acos(Math.max(-1, Math.min(1, -dot(d, p.frame[1]) / (r.line || 1)))) * 180) / Math.PI;
  }
  return r;
}

/* ───────────────────────── The scenes ───────────────────────── */

export type SceneName = "flat" | "tower" | "pillars" | "grid" | "moon";
export type Scene = { name: SceneName; label: string; world: World; boxes: Box[]; start: { pos: Vec3; yaw: number; pitch: number } };
/** A solid box of blocks, min inclusive, max exclusive. */
export type Box = { min: Vec3; max: Vec3; tone?: number };

export function worldOf(boxes: Box[], moon?: Moon): World {
  return {
    moon,
    solid(x, y, z) {
      if (y < 0) return true;
      for (const b of boxes) if (x >= b.min[0] && x < b.max[0] && y >= b.min[1] && y < b.max[1] && z >= b.min[2] && z < b.max[2]) return true;
      return false;
    },
  };
}

export const SCENES: { name: SceneName; label: string }[] = [
  { name: "flat", label: "Flat" },
  { name: "tower", label: "Tower" },
  { name: "pillars", label: "Pillars" },
  { name: "grid", label: "Mountain" },
  { name: "moon", label: "Moon" },
];

/** MOON round 2: the moon's ball is 300 across the half, its ground 1,136 blocks up, straight over you. */
export const MOON: Moon = { centre: [0, 1436, 0], radius: 300 };
/** Looking along -X: yaw +90°. */
const WEST = Math.PI / 2;

export function scene(name: SceneName): Scene {
  const boxes: Box[] = [];
  let start: Scene["start"] = { pos: [0.5, 0, 0.5], yaw: 0, pitch: 0 };
  if (name === "tower") {
    /* The shot J marked (webswing_r5f_f3): a tall tower and a beam out from near its top, seen from below. You start on
       a lower roof across the gap, facing the beam's end: shoot its underside, run off, swing under it. */
    boxes.push({ min: [0, 0, 0], max: [4, 30, 4] });
    boxes.push({ min: [4, 22, 1], max: [16, 24, 3], tone: 1 });
    boxes.push({ min: [24, 0, -3], max: [32, 14, 7], tone: 1 });
    start = { pos: [28, 14, 2], yaw: WEST, pitch: 0.45 };
  } else if (name === "pillars") {
    for (let i = 0; i < 8; i++) {
      const z = -10 - i * 12, x = i % 2 ? 5 : -7;
      boxes.push({ min: [x, 0, z], max: [x + 2, 18, z + 2], tone: i % 2 });
    }
    start = { pos: [0, 0, 0], yaw: 0, pitch: 0.4 };
  } else if (name === "grid") {
    for (let y = 0; y < 10; y++) {
      const half = 6 - Math.floor(y * 0.6);
      boxes.push({ min: [-half, y, -24 - half], max: [half, y + 1, -24 + half], tone: y % 2 });
    }
    start = { pos: [0.5, 0, 0.5], yaw: 0, pitch: 0.1 };
  } else if (name === "moon") {
    /* A small launch pad to stand on; the moon straight overhead. Double-tap Space and fly up. */
    boxes.push({ min: [-3, 0, -3], max: [3, 1, 3], tone: 1 });
    start = { pos: [0, 1, 0], yaw: 0, pitch: 0.6 };
  }
  return { name, label: SCENES.find((s) => s.name === name)!.label, world: worldOf(boxes, name === "moon" ? MOON : undefined), boxes, start };
}

export function startPlayer(s: Scene): Player {
  return newPlayer(s.start.pos, s.start.yaw, s.start.pitch);
}
