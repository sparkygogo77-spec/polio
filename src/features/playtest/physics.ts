/**
 * 🎮 PLAYTEST: the sandbox's physics. Pure maths, no three.js and no page: the mod's Java can be a line-for-line copy.
 *
 * Round 1 (J, 28 Nov 2026): "can I test the physics like im playing the game myself". Round 2 (J, 28 Nov): "sprinting
 * double tap w … crouch physics added and rules … as many adjustable in builder values … my super jump physics from
 * lanterns and the flight physics and want to try the flying to the moon finally".
 *
 * Units: 1 = one block, seconds, blocks a second. +Y up; yaw 0 looks along -Z; yaw grows turning left (three.js).
 * Every number is in TUNE below (the sliders change it live); MOVES says which slider belongs to which move.
 */

/* ───────────────────────── The numbers (the sliders change these) ───────────────────────── */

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
  /** Jump speed straight up, blocks/s (about 1.1 blocks high; webswing.md). */
  jump: 8.4,
  /** Steering in the air, blocks/s². */
  airSteer: 6,
  /** Air drag: speed kept each game tick (the takes: 0.99; Minecraft: 0.98). */
  dragPerTick: 0.99,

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
  /** Seconds of crouch until it is armed. */
  superArmed: 0.35,
  /** Seconds of crouch until full. */
  superFull: 1.25,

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

export type MoveId = "move" | "swing" | "zip" | "flip" | "superjump" | "flight" | "moon";
export type Slider = { key: TuneKey; label: string; min: number; max: number; step: number; unit?: string };
/** Each move (an "addition"): its line of sliders, and how to do it. */
export const MOVES: { id: MoveId; name: string; how: string; sliders: Slider[] }[] = [
  { id: "move", name: "Moving", how: "WASD · double-tap W sprint · Shift crouch · Space jump", sliders: [
    { key: "walk", label: "walk", min: 1, max: 12, step: 0.1 }, { key: "sprint", label: "sprint", min: 1, max: 20, step: 0.1 },
    { key: "crouch", label: "crouch", min: 0.3, max: 5, step: 0.05 }, { key: "jump", label: "jump", min: 2, max: 20, step: 0.1 },
    { key: "gravity", label: "gravity", min: 2, max: 64, step: 1 }, { key: "airSteer", label: "air steer", min: 0, max: 40, step: 1 },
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
/** How quickly the feet reach their speed on the ground, blocks/s². */
export const GROUND_ACCEL = 60;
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

export type Player = {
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
};

/** A moon over the scene: where its middle is and how big. */
export type Moon = { centre: Vec3; radius: number };
/** The world: which blocks are solid (the ground, y below 0, always is), and its moon if it has one. */
export type World = { solid(x: number, y: number, z: number): boolean; moon?: Moon };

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
export const eyeHeightOf = (p: Player) => (p.crouching ? CROUCH_EYE : EYE_HEIGHT);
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
  const height = p.crouching ? CROUCH_HEIGHT : PLAYER_HEIGHT;
  let hitY = 0, hitSide = false;
  for (const i of [1, 0, 2] as const) {
    if (delta[i] === 0) continue;
    const next = [...p.pos] as Vec3;
    next[i] += delta[i];
    if (edge && i !== 1 && !boxHits(world, [next[0], next[1] - 0.05, next[2]], 0.04)) { p.vel[i] = 0; continue; }
    if (!boxHits(world, next, height)) { p.pos = next; continue; }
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
  };
}

/** How fast the ring flies at this height: moon.md's rule, v = v0 × min(cap, 1 + (y − from) / k). */
export function flySpeedAt(height: number): number {
  return TUNE.flySpeed * Math.min(TUNE.moonBoostCap, Math.max(1, 1 + (height - TUNE.moonBoostFrom) / TUNE.moonBoostK));
}

/** Moves the player one step of `dt` seconds. */
export function step(world: World, p: Player, input: Input, dt: number) {
  const T = TUNE;
  p.yaw = input.yaw;
  p.pitch = Math.max(-Math.PI / 2 + 0.001, Math.min(Math.PI / 2 - 0.001, input.pitch));
  p.time += dt;

  /* Which way is up. Near the moon (within moonPull of its ground) down is towards the moon; the frame turns over in
     moonTurn seconds, carried round the shortest way (straight under the moon: a forward roll). */
  const moon = world.moon;
  const toMoon = moon ? sub(moon.centre, p.pos) : null;
  p.onMoon = !!(moon && toMoon && length(toMoon) < moon.radius + T.moonPull);
  const wantUp: Vec3 = p.onMoon && toMoon ? scale(unit(toMoon), -1) : [0, 1, 0];
  const up = p.frame[1], off = Math.acos(Math.max(-1, Math.min(1, dot(up, wantUp))));
  if (off > 1e-6) {
    const axis = off > Math.PI - 1e-3 ? p.frame[0] : unit(cross(up, wantUp));
    const a = Math.min(off, (Math.PI / Math.max(0.05, T.moonTurn)) * dt);
    p.frame = [unit(turn(p.frame[0], axis, a)), unit(turn(p.frame[1], axis, a)), unit(turn(p.frame[2], axis, a))];
  }
  const look = lookOf(p);

  /* Flight on or off (the page toggles input.fly); landing does not end it, as in the mod ("fly once im flying"). */
  p.flying = !!input.fly;

  /* Crouch: Shift on the ground or in the air (not while flying, where Shift is down). Standing up needs headroom. */
  const wantCrouch = !!input.crouch && !p.flying;
  if (wantCrouch) p.crouching = true;
  else if (p.crouching && (p.onMoon || !boxHits(world, p.pos, PLAYER_HEIGHT))) p.crouching = false;

  /* Web swing: a press shoots at the crosshair; letting go drops the line and you keep your speed. */
  const fire = !!input.fire;
  if (fire && !p.was.fire) {
    const hit = raycast(world, eyeOf(p), look, T.lineRange);
    if (!hit) p.note = `nothing within ${T.lineRange} blocks`;
    else if (hit.distance < T.lineShortest) p.note = `too close (under ${T.lineShortest} blocks)`;
    else { p.line = { kind: "flying", anchor: hit.point, distance: length(sub(hit.point, handOf(p))), flown: 0 }; p.note = ""; }
  }
  if (!fire) p.line = null;
  if (p.line?.kind === "flying") {
    p.line.flown += T.lineSpeed * dt;
    if (p.line.flown >= p.line.distance) p.line = { kind: "held", anchor: p.line.anchor, length: length(sub(p.line.anchor, handOf(p))) };
  }
  if (p.line?.kind === "held") {
    if (input.reel) p.line.length = Math.max(LINE_MIN_LENGTH, p.line.length - T.reel * dt);
    if (T.slackTakeUp >= 0.5) p.line.length = Math.max(LINE_MIN_LENGTH, Math.min(p.line.length, length(sub(handOf(p), p.line.anchor))));
  }

  /* Web zip: a right press shoots; while held the line pulls you to the anchor and lets go on arrival. */
  const zip = !!input.zip;
  if (zip && !p.was.zip) {
    const hit = raycast(world, eyeOf(p), look, T.zipRange);
    if (hit) { p.zip = hit.point; p.note = ""; } else p.note = `nothing within ${T.zipRange} blocks`;
  }
  if (!zip) p.zip = null;
  if (p.zip && length(sub(p.zip, handOf(p))) < ZIP_ARRIVE) p.zip = null;

  /* Flip: Q in the air starts one whole turn (backwards with S held). The path does not change: a flip turns the body
     round its own middle. */
  if (input.flip && !p.was.flip && !p.onGround && !p.flip && !p.flying) p.flip = { dir: input.back ? -1 : 1, turned: 0 };
  if (p.flip) { p.flip.turned += T.flipSpin * dt; if (p.flip.turned >= 360 || p.onGround) p.flip = null; }

  /* What the feet want: forward is where you look, flattened to the ground you stand on. */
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
  const jumpPress = !!input.jump && !p.was.jump;

  /* Super jump: crouching on the ground charges it; Space while armed lets it go (height by how long it charged). */
  p.charge = p.crouching && p.onGround ? p.charge + dt : 0;
  const armed = p.charge >= T.superArmed;

  const g = T.gravity * (p.onMoon ? T.moonGravity : 1);
  if (p.flying) {
    /* Flight: the ring holds a speed (a control rule, not free fall). W flies where you look, Space up, Shift down. */
    let want: Vec3 = [0, 0, 0];
    if (input.forward) want = add(want, look);
    if (input.back) want = sub(want, look);
    if (input.right) want = add(want, right);
    if (input.left) want = sub(want, right);
    if (input.jump) want = add(want, upNow);
    if (input.crouch) want = sub(want, upNow);
    const speed = flySpeedAt(p.pos[1]);
    p.vel = towards(p.vel, length(want) > 0 ? scale(unit(want), speed) : [0, 0, 0], T.flyPush * dt);
    p.sprinting = false;
  } else {
    p.sprinting = !!input.sprint && !!input.forward && !p.crouching;
    if (p.onGround) {
      const speed = p.crouching ? T.crouch : p.sprinting ? T.sprint : T.walk;
      /* Only the speed along the ground is steered; the speed up and down is left alone. */
      const vUp = dot(p.vel, upNow), along = sub(p.vel, scale(upNow, vUp));
      p.vel = add(towards(along, scale(wish, speed), GROUND_ACCEL * dt), scale(upNow, vUp));
      if (jumpPress || (input.jump && !p.crouching)) {
        let v = T.jump;
        if (p.crouching && armed) {
          const k = Math.max(0, Math.min(1, (p.charge - T.superArmed) / Math.max(0.01, T.superFull - T.superArmed)));
          v = Math.sqrt(2 * g * (T.superMin + (T.superHeight - T.superMin) * k));
          p.note = `super jump ${(v * v / (2 * g)).toFixed(0)} blocks`;
        }
        p.vel = add(sub(p.vel, scale(upNow, dot(p.vel, upNow))), scale(upNow, v));
        p.onGround = false; p.charge = 0;
      }
    } else p.vel = add(p.vel, scale(wish, T.airSteer * dt));
    /* Gravity (a tenth of it while a zip pulls), the zip's pull, air drag. */
    p.vel = sub(p.vel, scale(upNow, g * (p.zip ? T.zipWeight : 1) * dt));
    if (p.zip) {
      const dir = unit(sub(p.zip, handOf(p)));
      p.vel = add(p.vel, scale(dir, T.zipPull * dt));
      const sp = length(p.vel);
      if (sp > T.zipTop) p.vel = scale(p.vel, T.zipTop / sp);
    }
    if (!p.onGround) p.vel = scale(p.vel, Math.exp(Math.log(T.dragPerTick) * 20 * dt));
  }

  let hitY = 0;
  if (p.onMoon && moon) {
    /* On and near the moon there are no blocks: only the ball. Touching it stops the speed into it. */
    p.pos = add(p.pos, scale(p.vel, dt));
    const d = sub(p.pos, moon.centre), dl = length(d);
    if (dl < moon.radius) {
      const n = scale(d, 1 / dl);
      p.pos = add(moon.centre, scale(n, moon.radius));
      const into = dot(p.vel, n);
      if (into < 0) p.vel = sub(p.vel, scale(n, into));
      hitY = -1;
    }
  } else {
    const r = moveBox(world, p, scale(p.vel, dt), p.crouching && p.onGround);
    hitY = r.hitY;
    /* Sprint ends on a wall (the page lets its latch go when it sees this). */
    if (r.hitSide && p.sprinting) { p.sprinting = false; p.note = "sprint stopped (wall)"; }
  }

  /* The rope only pulls: past its length the hand is put back on the circle and the outward speed is taken away. */
  if (p.line?.kind === "held") {
    const d = sub(handOf(p), p.line.anchor), dl = length(d);
    if (dl > p.line.length) {
      const n = scale(d, 1 / dl), back = scale(n, -(dl - p.line.length));
      if (p.onMoon) p.pos = add(p.pos, back); else moveBox(world, p, back);
      const out = dot(p.vel, n);
      if (out > 0) p.vel = sub(p.vel, scale(n, out));
    }
  }
  p.onGround = hitY < 0 || (!p.onMoon && p.vel[1] <= 0 && boxHits(world, [p.pos[0], p.pos[1] - 0.001, p.pos[2]], 0.5));
  p.was = { fire, zip, flip: !!input.flip, jump: !!input.jump };
}

/** Runs `seconds` of play at STEPS_PER_SECOND with one input held. */
export function run(world: World, p: Player, input: Input, seconds: number) {
  const dt = 1 / STEPS_PER_SECOND;
  for (let i = 0, n = Math.round(seconds * STEPS_PER_SECOND); i < n; i++) step(world, p, input, dt);
}

/* ───────────────────────── What the corner shows ───────────────────────── */

export type Readout = { speed: number; height: number; line: number | null; swingDeg: number | null };
export function readout(p: Player): Readout {
  const r: Readout = { speed: length(p.vel), height: p.pos[1], line: null, swingDeg: null };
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
