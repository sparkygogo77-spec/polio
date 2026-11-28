/**
 * 🎮 PLAYTEST part 2: the web swing you play yourself. Pure maths, no three.js and no page: the mod's Java can be a
 * line-for-line copy of this file.
 *
 * J (28 Nov 2026): "can I test the physics like im playing the game myself … I want to test how the physics moves
 * against my movement and swing and test singular scenarios just movement and the mod".
 *
 * Units: 1 = one block. Time in seconds. Speeds in blocks a second. Angles in radians unless named deg.
 * Axes as the Builder draws them: +Y up; yaw 0 looks along -Z; yaw grows turning left (three.js).
 * Every number J may want to tune is a named constant just below, with where it came from.
 */

/* ───────────────────────── The numbers (tune these) ───────────────────────── */

/** Gravity, blocks/s². Minecraft's 0.08 blocks per tick², the same as every web take (webswing.md, webswing5.md). */
export const GRAVITY = 32;
/** Air drag: speed kept per game tick (20 ticks a second). The takes' card: 0.99 (Minecraft itself uses 0.98). */
export const DRAG_PER_TICK = 0.99;
/** The same drag as a rate, per second (drag_per_tick ^ 20 each second). */
export const DRAG_RATE = -Math.log(DRAG_PER_TICK) * 20;
/** Walking speed, blocks/s (Minecraft's walk). */
export const WALK_SPEED = 4.317;
/** Sprinting (hold Ctrl), blocks/s (Minecraft's sprint). */
export const SPRINT_SPEED = 5.612;
/** How quickly the feet reach walking speed on the ground, blocks/s². High: Minecraft's walk starts almost at once. */
export const GROUND_ACCEL = 60;
/** Steering in the air, blocks/s². Small: in the air you mostly keep what you had (Minecraft-like). */
export const AIR_ACCEL = 6;
/** Jump speed straight up, blocks/s. 8.4 is the normal jump in webswing.md (about 1.1 blocks high). */
export const JUMP_SPEED = 8.4;
/** The player's box: 0.6 wide, 1.8 tall; eyes 1.62 above the feet (Minecraft; the takes use the same). */
export const PLAYER_WIDTH = 0.6;
export const PLAYER_HEIGHT = 1.8;
export const EYE_HEIGHT = 1.62;
/** Where the line pulls on the body: the shooting hand held up, blocks above the feet. The takes pull from the hand. */
export const HAND_HEIGHT = 1.9;
/** The web line flies at this speed from the hand, blocks/s (every web take: line_speed 160). */
export const LINE_SPEED = 160;
/** The farthest a web reaches, blocks (the zip range in webswing.md: "zip up to 50 blocks"). */
export const LINE_RANGE = 50;
/** Nearer than this the line does not make a rope, blocks. The takes' rope "shortest" is 6; this is lower for play. */
export const LINE_SHORTEST = 3;
/** Holding Shift (or the right button) reels the line in, blocks/s. The takes reel at 1.0-1.5. */
export const REEL_SPEED = 1.5;
/**
 * The line winds in its own slack: when the hand comes nearer the anchor, the rope shortens to match, and it never
 * pays out. So a run and jump under the anchor swings from where you left the roof, not after a free fall. The takes'
 * card has "slack_takeup 0.75" (BELIEVED to be this, part-way); false gives a fixed-length rope from the moment it sticks.
 */
export const TAKE_UP_SLACK = true;
/** The line is never reeled shorter than this, blocks. */
export const LINE_MIN_LENGTH = 1.5;
/** Physics steps a second. The takes run 480; the same here so the numbers match. */
export const STEPS_PER_SECOND = 480;

/* ───────────────────────── Types ───────────────────────── */

export type Vec3 = [number, number, number];

/** What the player is pressing this moment. */
export type Input = {
  forward?: boolean; back?: boolean; left?: boolean; right?: boolean;
  jump?: boolean; sprint?: boolean;
  /** Left mouse held: shoot a web at the crosshair on the press, keep the line while held. */
  fire?: boolean;
  /** Shift or right mouse: reel the line in. */
  reel?: boolean;
  /** Where the view looks (mouse). */
  yaw: number; pitch: number;
};

export type Line =
  /** The web is flying to the anchor: it becomes a rope when it gets there. */
  | { kind: "flying"; anchor: Vec3; distance: number; flown: number }
  /** The rope: it only pulls, never pushes (slack is free). */
  | { kind: "held"; anchor: Vec3; length: number };

export type Player = {
  /** Feet: the middle of the bottom of the box. */
  pos: Vec3;
  vel: Vec3;
  yaw: number; pitch: number;
  onGround: boolean;
  line: Line | null;
  /** Was fire held last step (a press is fire now and not before). */
  firing: boolean;
  /** The last thing said about a shot ("too close", "nothing in range"), for the corner. */
  note: string;
  /** Seconds since the start. */
  time: number;
};

/** The world: which blocks are solid. The ground (y below 0) is always solid. */
export type World = { solid(x: number, y: number, z: number): boolean };

/* ───────────────────────── Small vector helpers ───────────────────────── */

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);

/** Where the view looks, as a unit vector. */
export function lookDir(yaw: number, pitch: number): Vec3 {
  return [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
}
export const eyeOf = (p: Player): Vec3 => [p.pos[0], p.pos[1] + EYE_HEIGHT, p.pos[2]];
export const handOf = (p: Player): Vec3 => [p.pos[0], p.pos[1] + HAND_HEIGHT, p.pos[2]];

/* ───────────────────────── The web shot: a ray to the first block ───────────────────────── */

export type Hit = { point: Vec3; block: Vec3; distance: number };

/** Walks the ray block by block (Amanatides and Woo) and returns the first solid block it meets, within `range`. */
export function raycast(world: World, from: Vec3, dir: Vec3, range: number): Hit | null {
  const pos: Vec3 = [Math.floor(from[0]), Math.floor(from[1]), Math.floor(from[2])];
  const step: Vec3 = [Math.sign(dir[0]), Math.sign(dir[1]), Math.sign(dir[2])];
  const tMax: Vec3 = [0, 0, 0], tDelta: Vec3 = [0, 0, 0];
  for (const i of [0, 1, 2] as const) {
    const d = dir[i];
    tDelta[i] = d === 0 ? Infinity : Math.abs(1 / d);
    const edge = d > 0 ? pos[i] + 1 - from[i] : from[i] - pos[i];
    tMax[i] = d === 0 ? Infinity : edge * tDelta[i];
  }
  let t = 0;
  for (let n = 0; n < 4 * range + 8 && t <= range; n++) {
    if (world.solid(pos[0], pos[1], pos[2])) {
      return { point: add(from, scale(dir, t)), block: [...pos] as Vec3, distance: t };
    }
    const i = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : tMax[1] < tMax[2] ? 1 : 2;
    t = tMax[i];
    pos[i] += step[i];
    tMax[i] += tDelta[i];
  }
  return null;
}

/* ───────────────────────── Moving the box through the blocks ───────────────────────── */

function boxHits(world: World, pos: Vec3): boolean {
  const h = PLAYER_WIDTH / 2, e = 1e-7;
  for (let x = Math.floor(pos[0] - h + e); x <= Math.floor(pos[0] + h - e); x++)
    for (let y = Math.floor(pos[1] + e); y <= Math.floor(pos[1] + PLAYER_HEIGHT - e); y++)
      for (let z = Math.floor(pos[2] - h + e); z <= Math.floor(pos[2] + h - e); z++)
        if (world.solid(x, y, z)) return true;
  return false;
}

/** Moves one axis at a time; a block stops that axis (its speed goes to 0), Minecraft's way. Returns what was hit. */
function moveBox(world: World, p: Player, delta: Vec3): { hitY: number } {
  let hitY = 0;
  for (const i of [1, 0, 2] as const) {
    if (delta[i] === 0) continue;
    const next = [...p.pos] as Vec3;
    next[i] += delta[i];
    if (!boxHits(world, next)) { p.pos = next; continue; }
    /* Blocked: slide up to the face (halving the step until it fits). */
    let lo = 0, hi = 1;
    for (let k = 0; k < 12; k++) {
      const mid = (lo + hi) / 2, test = [...p.pos] as Vec3;
      test[i] += delta[i] * mid;
      if (boxHits(world, test)) hi = mid; else lo = mid;
    }
    p.pos[i] += delta[i] * lo;
    if (i === 1) hitY = Math.sign(delta[1]);
    p.vel[i] = 0;
  }
  return { hitY };
}

/* ───────────────────────── One step ───────────────────────── */

export function newPlayer(pos: Vec3, yaw = 0, pitch = 0): Player {
  return { pos: [...pos] as Vec3, vel: [0, 0, 0], yaw, pitch, onGround: false, line: null, firing: false, note: "", time: 0 };
}

/** Moves the player one step of `dt` seconds. */
export function step(world: World, p: Player, input: Input, dt: number) {
  p.yaw = input.yaw;
  p.pitch = Math.max(-Math.PI / 2 + 0.001, Math.min(Math.PI / 2 - 0.001, input.pitch));
  p.time += dt;

  /* The web: a press shoots at the crosshair; letting go drops the line and you keep your speed. */
  const fire = !!input.fire;
  if (fire && !p.firing) {
    const hit = raycast(world, eyeOf(p), lookDir(p.yaw, p.pitch), LINE_RANGE);
    if (!hit) p.note = `nothing within ${LINE_RANGE} blocks`;
    else if (hit.distance < LINE_SHORTEST) p.note = `too close (under ${LINE_SHORTEST} blocks)`;
    else { p.line = { kind: "flying", anchor: hit.point, distance: length(sub(hit.point, handOf(p))), flown: 0 }; p.note = ""; }
  }
  if (!fire) p.line = null;
  p.firing = fire;
  if (p.line?.kind === "flying") {
    p.line.flown += LINE_SPEED * dt;
    /* It sticks: the rope is as long as the hand is from the anchor now. */
    if (p.line.flown >= p.line.distance) p.line = { kind: "held", anchor: p.line.anchor, length: length(sub(p.line.anchor, handOf(p))) };
  }
  if (p.line?.kind === "held" && input.reel) p.line.length = Math.max(LINE_MIN_LENGTH, p.line.length - REEL_SPEED * dt);
  if (p.line?.kind === "held" && TAKE_UP_SLACK) p.line.length = Math.max(LINE_MIN_LENGTH, Math.min(p.line.length, length(sub(handOf(p), p.line.anchor))));

  /* Feet and steering, on the level (yaw only). */
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  let wx = 0, wz = 0;
  if (input.forward) { wx += fx; wz += fz; }
  if (input.back) { wx -= fx; wz -= fz; }
  if (input.left) { wx += fz; wz -= fx; }
  if (input.right) { wx -= fz; wz += fx; }
  const wl = Math.hypot(wx, wz);
  if (wl > 0) { wx /= wl; wz /= wl; }
  if (p.onGround) {
    const speed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
    const tx = wx * speed, tz = wz * speed;
    const dx = tx - p.vel[0], dz = tz - p.vel[2], dl = Math.hypot(dx, dz), most = GROUND_ACCEL * dt;
    const k = dl > most ? most / dl : 1;
    p.vel[0] += dx * k; p.vel[2] += dz * k;
    if (input.jump) { p.vel[1] = JUMP_SPEED; p.onGround = false; }
  } else {
    p.vel[0] += wx * AIR_ACCEL * dt;
    p.vel[2] += wz * AIR_ACCEL * dt;
  }

  /* Gravity always; air drag on the whole speed. */
  p.vel[1] -= GRAVITY * dt;
  if (!p.onGround) p.vel = scale(p.vel, Math.exp(-DRAG_RATE * dt));

  const { hitY } = moveBox(world, p, scale(p.vel, dt));

  /* The rope: if the hand is farther from the anchor than the line is long, it is pulled back onto the circle and its
     outward speed is taken away (the line only pulls; going round the anchor is kept: a pendulum). */
  if (p.line?.kind === "held") {
    const d = sub(handOf(p), p.line.anchor), dl = length(d);
    if (dl > p.line.length) {
      const n = scale(d, 1 / dl);
      moveBox(world, p, scale(n, -(dl - p.line.length)));
      const out = dot(p.vel, n);
      if (out > 0) p.vel = sub(p.vel, scale(n, out));
    }
  }
  p.onGround = hitY < 0 || (p.vel[1] <= 0 && boxHits(world, [p.pos[0], p.pos[1] - 0.001, p.pos[2]]));
}

/** Runs `seconds` of play at STEPS_PER_SECOND with one input held. */
export function run(world: World, p: Player, input: Input, seconds: number) {
  const dt = 1 / STEPS_PER_SECOND;
  for (let i = 0, n = Math.round(seconds * STEPS_PER_SECOND); i < n; i++) step(world, p, input, dt);
}

/* ───────────────────────── What the corner shows ───────────────────────── */

export type Readout = {
  /** Speed, blocks/s. */ speed: number;
  /** Height of the feet above the ground, blocks. */ height: number;
  /** Rope length now, blocks (null with no rope). */ line: number | null;
  /** Swing angle: the rope from straight down, degrees (null with no rope). */ swingDeg: number | null;
};
export function readout(p: Player): Readout {
  const r: Readout = { speed: length(p.vel), height: p.pos[1], line: null, swingDeg: null };
  if (p.line?.kind === "held") {
    const d = sub(handOf(p), p.line.anchor);
    r.line = length(d);
    r.swingDeg = (Math.acos(Math.max(-1, Math.min(1, -d[1] / (r.line || 1)))) * 180) / Math.PI;
  }
  return r;
}

/* ───────────────────────── The scenes ───────────────────────── */

export type SceneName = "flat" | "tower" | "pillars" | "grid";
export type Scene = { name: SceneName; label: string; world: World; boxes: Box[]; start: { pos: Vec3; yaw: number; pitch: number } };
/** A solid box of blocks, min inclusive, max exclusive. */
export type Box = { min: Vec3; max: Vec3; tone?: number };

export function worldOf(boxes: Box[]): World {
  return {
    solid(x, y, z) {
      if (y < 0) return true;
      for (const b of boxes) if (x >= b.min[0] && x < b.max[0] && y >= b.min[1] && y < b.max[1] && z >= b.min[2] && z < b.max[2]) return true;
      return false;
    },
  };
}

export const SCENES: { name: SceneName; label: string }[] = [
  { name: "flat", label: "Flat ground" },
  { name: "tower", label: "Tower and beam" },
  { name: "pillars", label: "Row of pillars" },
  { name: "grid", label: "Grid and mountain" },
];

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
    /* Pillars 2 × 2 × 18 every 12 blocks, left and right of a street, going away (-Z). Start in the street. */
    for (let i = 0; i < 8; i++) {
      const z = -10 - i * 12, x = i % 2 ? 5 : -7;
      boxes.push({ min: [x, 0, z], max: [x + 2, 18, z + 2], tone: i % 2 });
    }
    start = { pos: [0, 0, 0], yaw: 0, pitch: 0.4 };
  } else if (name === "grid") {
    /* Round 5's standing base: you at the origin facing -Z, a stepped mountain 12 wide and 10 tall ahead. */
    for (let y = 0; y < 10; y++) {
      const half = 6 - Math.floor(y * 0.6);
      boxes.push({ min: [-half, y, -24 - half], max: [half, y + 1, -24 + half], tone: y % 2 });
    }
    start = { pos: [0.5, 0, 0.5], yaw: 0, pitch: 0.1 };
  }
  return { name, label: SCENES.find((s) => s.name === name)!.label, world: worldOf(boxes), boxes, start };
}

export function startPlayer(s: Scene): Player {
  return newPlayer(s.start.pos, s.start.yaw, s.start.pitch);
}
