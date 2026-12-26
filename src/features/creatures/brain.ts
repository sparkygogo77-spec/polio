/**
 * 🕷 SPIDERBOX: the creature's brain, legs and room, with no drawing in it (J, 29 Nov 2026: "have it move live in a box
 * as if its actually moving in game instead of looping … pressing a certain button instantly puts it in a situation and
 * sees how it decides to get down up across or to something, enraged modes or modes where it has an enemy to hunt").
 *
 * Nothing here is keyed. Every frame the brain looks (what it can see), picks a goal, and moves the body over whatever
 * surface it is on: floor, wall, ledge side or ceiling. Corners are emergent: walking into a wall climbs it, walking off
 * an edge either wraps round it, leaps the gap, or drops on a silk line, by what the target is and the creature's mood.
 * The legs follow 🕷 SPIDER's movement rules (handovers/open/spider.md section 3, sizes scaled to this spider): each
 * leg steps when it needs to, neighbours hold it down, a landing wakes the leg in front.
 * 🕸 SPIDERSTEP: on a surface the legs carry the body (spiderStep.ts); the brain only says how fast and which way.
 *
 * Imports only spiderStep.ts (itself import-free): Node runs it directly in tests/spiderbox-brain.mjs.
 * Units are blocks; time is seconds.
 */

import { seat, stepSpider, type StepShape } from "./spiderStep.ts";
import { isCreatureName, thingOf } from "./behave.ts";

export type Vec = [number, number, number];
export type Box = { min: Vec; max: Vec; kind: "rock" | "ledge" | "pillar" | "block"; mat?: string };
export type Gait = "walk" | "run" | "dash" | "bound" | "creep";
export type Mood = "calm" | "hunting" | "enraged";
export type Doing = "pause" | "look" | "walk" | "run" | "dash" | "bound" | "creep" | "climb" | "ceiling" | "leap" | "pounce" | "drop" | "silk" | "climb line" | "strike" | "hurt" | "backing off" | "threat" | "dying" | "dead";
export type Situation = string;
/** A situation button: where the creature is put and where its target goes. */
export type Spot = { id: string; label: string; what: string; pos: Vec; n: Vec; face: Vec; marker: Vec };
/** A world to test in: its rock, its inside, where things start, the camera, its situations. */
export type Course = { id: string; label: string; what: string; boxes: Box[]; inner: { min: Vec; max: Vec }; start: Vec; player: Vec; yaw: number; view: { pos: Vec; target: Vec }; spots: Spot[]; /** 🕳 SIMROOM: a dark course lit only by these (the cave). */ lamps?: Vec[]; seed?: number };
export type Leg = {
  side: 1 | -1; k: number; foot: Vec; from: Vec; to: Vec; t: number; dur: number; lift: number;
  lifted: boolean; trigger: number; wake: number; gone: boolean; settle: number;
  /** 🕸 SPIDERSTEP: where the planted foot should be in body space. */
  pose?: [number, number];
};
export type Creature = {
  /** 🕳 SIMROOM: its build from the sliders (none: as drawn). */
  build?: Build;
  id: string; name: string; tint: number; size: number;
  pos: Vec; n: Vec | null; up: Vec; face: Vec; vel: Vec; speed: number;
  state: "ground" | "air" | "silk" | "dead";
  mood: Mood; force: Gait | null; doing: Doing; note: string;
  hp: number; maxHp: number; hurt: number; legsLost: number; blind: boolean; enemy: string | null;
  timer: number; dashLeft: number; stuckT: number; stuckAt: Vec; strikeT: number; cool: number; sink: number; deadT: number; burst: boolean;
  silk: { anchor: Vec; len: number; brake: number; spin: number } | null;
  goal: Vec | null; seen: string | null; legs: Leg[];
  head: { yaw: number; pitch: number };
  /** 🕸 SPIDERSTEP: the heading it wants (the legs turn it) and what the legs last left behind. */
  aim?: Vec | null; carried?: { pos: Vec; n: Vec; face: Vec } | null;
};
export type Player = { pos: Vec; yaw: number; pitch: number; vel: Vec; hp: number; maxHp: number; hurt: number; onGround: boolean; flying: boolean };
export type World = {
  boxes: Box[]; creatures: Creature[]; player: Player | null; marker: Vec | null;
  seeEachOther: boolean; seePlayer: boolean; timeScale: number; t: number; seed: number;
  /** Creative (J, 29 Nov: "should be able to do everything like its creative"): you take no damage unless this is on. */
  hurtMe: boolean; hour: number; blocks: number; course: Course;
  brood: { pos: Vec; vel: Vec; life: number; face: number }[]; log: string[];
};

/**
 * 🕳 SIMROOM (J, 1 Dec: "maybe we'll make it smaller which is why I want sliders for all of that"): the live spider's
 * build, every number 1 = as drawn before. size scales everything (its reach, its senses); height lifts the body off its
 * feet; femur and tibia are the two leg segments' lengths; thick is the legs' girth (a look only).
 */
export type Build = { size: number; height: number; femur: number; tibia: number; thick: number };
export const BUILD: Build = { size: 1, height: 1, femur: 1, tibia: 1, thick: 1 };
export const BUILD_RANGE: Record<keyof Build, { min: number; max: number; label: string; hint: string }> = {
  size: { min: 0.25, max: 3, label: "Size", hint: "The whole creature, its reach and senses with it" },
  height: { min: 0.5, max: 2, label: "Height", hint: "How high the body rides over its feet" },
  femur: { min: 0.4, max: 2.2, label: "Upper leg", hint: "The femur: the leg's first long segment" },
  tibia: { min: 0.4, max: 2.2, label: "Lower leg", hint: "The tibia to the foot: the leg's second long segment" },
  thick: { min: 0.4, max: 2.5, label: "Leg thickness", hint: "How thick the legs are" },
};
export const buildOf = (c: Creature): Build => c.build ?? BUILD;
/** How much longer the legs are than drawn before (both segments together). */
export const legScale = (b: Build) => (2.45 * b.femur + 2.9 * b.tibia) / 5.35;
export function setBuild(c: Creature, b: Partial<Build>) {
  const next = { ...buildOf(c), ...b };
  c.build = next; c.size = next.size;
  plantAll(c, null);
}

/* ---------- small vector helpers (arrays, no classes: cheap and import-free) ---------- */
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: Vec): Vec => { const l = len(a); return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0]; };
const lerpV = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const flat = (v: Vec, n: Vec): Vec => sub(v, mul(n, dot(v, n)));
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/* ---------- seeded randomness: a run with the same seed is the same run ---------- */
export function rand(w: World) { w.seed = (w.seed * 1664525 + 1013904223) >>> 0; return w.seed / 4294967296; }
const range = (w: World, a: number, b: number) => a + (b - a) * rand(w);

/* ---------- the room ---------- */
/** Room inside: x -30..30, y 0..20 (ceiling), z -18..18. A pit across the floor at x 4..12 (8 deep), a ledge 9 high
 *  in the back-left corner, a pillar on the right. */
export const ROOM = { x: 30, y: 20, z: 18, pit: [4, 12] as [number, number], pitDepth: 8, ledge: { x: [-30, -18], y: 9, z: [-18, -4] } };
export function room(): Box[] {
  const B = (min: Vec, max: Vec, kind: Box["kind"] = "rock"): Box => ({ min, max, kind });
  return [
    B([-32, -10, -20], [4, 0, 20]), B([12, -10, -20], [32, 0, 20]), B([4, -12, -20], [12, -8, 20]),
    B([-32, 20, -20], [32, 22, 20]),
    B([-32, -12, -20], [-30, 22, 20]), B([30, -12, -20], [32, 22, 20]), B([-32, -12, -20], [32, 22, -18]), B([-32, -12, 18], [32, 22, 20]),
    B([-30, 0, -18], [-18, 9, -4], "ledge"),
    B([20, 0, 6], [24, 20, 10], "pillar"),
  ];
}
const E = 1e-4;
const inBox = (b: Box, p: Vec) => p[0] > b.min[0] + E && p[0] < b.max[0] - E && p[1] > b.min[1] + E && p[1] < b.max[1] - E && p[2] > b.min[2] + E && p[2] < b.max[2] - E;
/* 🕳 SIMROOM: a big cave is thousands of boxes; a grid of 8-block cells finds the few near a point (small worlds stay a plain loop). */
const CELL = 8;
type Index = { n: number; cells: Map<number, Box[]> };
const indexes = new WeakMap<Box[], Index>();
const cellKey = (i: number, j: number, k: number) => ((i + 1024) * 2048 + (j + 1024)) * 2048 + (k + 1024);
function addToIndex(ix: Index, b: Box) {
  const lo = b.min.map((v) => Math.floor(v / CELL)), hi = b.max.map((v) => Math.floor((v - E) / CELL));
  for (let i = lo[0]!; i <= hi[0]!; i++) for (let j = lo[1]!; j <= hi[1]!; j++) for (let k = lo[2]!; k <= hi[2]!; k++) {
    const key = cellKey(i, j, k), list = ix.cells.get(key);
    if (list) list.push(b); else ix.cells.set(key, [b]);
  }
}
export function solidAt(boxes: Box[], p: Vec): Box | null {
  if (boxes.length < 64) { for (const b of boxes) if (inBox(b, p)) return b; return null; }
  let ix = indexes.get(boxes);
  /* Placed blocks are pushed on the end: add only those; anything else (a new array) builds it again. */
  if (!ix || ix.n > boxes.length) { ix = { n: 0, cells: new Map() }; indexes.set(boxes, ix); }
  while (ix.n < boxes.length) addToIndex(ix, boxes[ix.n++]!);
  const list = ix.cells.get(cellKey(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL), Math.floor(p[2] / CELL)));
  if (list) for (const b of list) if (inBox(b, p)) return b;
  return null;
}
/** March from `from` along `dir` until inside rock; the last free point and the face normal it entered by. */
export function cast(boxes: Box[], from: Vec, dir: Vec, max: number, step = 0.05): { point: Vec; n: Vec; dist: number } | null {
  const d = norm(dir);
  let prev = from;
  for (let s = step; s <= max + 1e-9; s += step) {
    const p = add(from, mul(d, s)), b = solidAt(boxes, p);
    if (b) {
      /* The face: the axis on which the previous point was outside the box. */
      const n: Vec = [0, 0, 0];
      for (let i = 0; i < 3; i++) {
        if (prev[i]! <= b.min[i]! + E) { n[i] = -1; const q = [...prev] as Vec; q[i] = b.min[i]!; return { point: q, n, dist: s }; }
        if (prev[i]! >= b.max[i]! - E) { n[i] = 1; const q = [...prev] as Vec; q[i] = b.max[i]!; return { point: q, n, dist: s }; }
      }
      return { point: prev, n: mul(d, -1), dist: s };
    }
    prev = p;
  }
  return null;
}
/** Can a see b? (Rock in between blocks the view.) */
export function sight(boxes: Box[], a: Vec, b: Vec) {
  const d = sub(b, a), l = len(d);
  for (let s = 0.5; s < l - 0.5; s += 0.5) if (solidAt(boxes, add(a, mul(d, s / l)))) return false;
  return true;
}

/* ---------- the spider ---------- */
/** Legs front to back; sizes are for a spider of size 1 (leg span about 8 blocks; 🕷 SPIDER's brute is 36). */
const HIP_Z = [1.0, 0.45, -0.15, -0.7], REST_Z = [3.3, 1.5, -0.7, -2.7], REST_X = [2.9, 3.6, 3.6, 3.0];
export const HIP = 1.15;
export const REACH = 3.2;
/** How far it notices you or a rival (blocks), and the reach it strikes from: both drawn as rings round it. */
export const SENSE = 30;
export const STRIKE = REACH + 1.4;
export const SPEED: Record<Gait, number> = { creep: 1.6, walk: 5, run: 11, bound: 15, dash: 22 };

export function spider(id: string, name: string, at: Vec, tint = 0x0e0b0a): Creature {
  const c: Creature = {
    id, name, tint, size: 1, pos: [...at] as Vec, n: [0, 1, 0], up: [0, 1, 0], face: [1, 0, 0], vel: [0, 0, 0], speed: 0,
    state: "ground", mood: "calm", force: null, doing: "pause", note: "", hp: 30, maxHp: 30, hurt: 0, legsLost: 0, blind: false, enemy: null,
    head: { yaw: 0, pitch: 0 },
    timer: 0.5, dashLeft: 0, stuckT: 0, stuckAt: [...at] as Vec, strikeT: 0, cool: 0, sink: 0, deadT: 0, burst: false, silk: null, goal: null, seen: null, legs: [],
  };
  for (const side of [1, -1] as const) for (let k = 0; k < 4; k++) c.legs.push({ side, k, foot: [0, 0, 0], from: [0, 0, 0], to: [0, 0, 0], t: 0, dur: 0.3, lift: 0.6, lifted: false, trigger: 1, wake: 0, gone: false, settle: 0 });
  plantAll(c, null);
  return c;
}
export function roomCourse(): Course {
  return {
    id: "room", label: "Room", what: "One cave room: a pit across the floor, a ledge 9 high, a pillar, the ceiling.",
    boxes: room(), inner: { min: [-ROOM.x, 0, -ROOM.z], max: [ROOM.x, ROOM.y, ROOM.z] }, start: [-6, 0, 2], player: [-20, 0, 12], yaw: -Math.PI * 0.75,
    view: { pos: [0, 30, 40], target: [0, 0, 0] }, spots: SITUATIONS,
  };
}
export function world(seed = 7, course: Course = roomCourse()): World {
  const w: World = { boxes: [...course.boxes], creatures: [], player: null, marker: null, seeEachOther: true, seePlayer: true, timeScale: 1, t: 0, seed, brood: [], log: [], hurtMe: false, hour: 13, blocks: 0, course };
  w.creatures.push(spider("a", "Spider", course.start));
  return w;
}
/** Swaps the world's course: its rock (your placed blocks go with the old one), the creatures to its start, you to its door. */
export function setCourse(w: World, course: Course) {
  w.course = course; w.boxes = [...course.boxes]; w.blocks++; w.brood = []; w.marker = null;
  w.creatures.forEach((c, i) => {
    c.pos = [course.start[0] + i * 6, course.start[1], course.start[2]]; c.n = [0, 1, 0]; c.up = [0, 1, 0]; c.face = [1, 0, 0];
    c.state = c.hp > 0 ? "ground" : "dead"; c.silk = null; c.speed = 0; c.vel = [0, 0, 0]; c.goal = null; c.stuckAt = [...c.pos] as Vec; plantAll(c, w);
  });
  if (w.player) { w.player.pos = [...course.player] as Vec; w.player.yaw = course.yaw; w.player.vel = [0, 0, 0]; }
  say(w, `course: ${course.label.toLowerCase()}`);
}
/** The body's frame: right, up, forward. */
export function frame(c: Creature): { r: Vec; u: Vec; f: Vec } {
  const u = norm(c.up), f = norm(flat(c.face, u));
  const ff = len(f) > 0.1 ? f : norm(flat([1, 0, 0.01], u));
  return { r: norm(cross(ff, u)), u, f: ff };
}
/** Local angles only. Positive yaw looks toward r, positive pitch toward u.
 * Keep a small forward component so a target passing behind or overhead
 * eases through centre instead of switching between opposite yaw stops. */
export function turnSpiderHead(c: Creature, direction: Vec | null, dt: number) {
  const { r, u, f } = frame(c);
  const d = direction && direction.every(Number.isFinite) ? norm(direction) : [0, 0, 0] as Vec;
  const side = dot(d, r), forward = dot(d, f);
  const yaw = clamp(Math.atan2(side, Math.max(0.25, forward)), -0.85, 0.85);
  const pitch = clamp(Math.atan2(dot(d, u), Math.hypot(side, forward)), -0.55, 0.55);
  const k = Number.isFinite(dt) ? -Math.expm1(-10 * Math.max(0, dt)) : 0;
  c.head.yaw += (yaw - c.head.yaw) * k;
  c.head.pitch += (pitch - c.head.pitch) * k;
}

export function bodyPos(c: Creature): Vec {
  const lifted = c.legs.filter((l) => l.lifted).length;
  const bh = buildOf(c).height;
  const h = c.state === "dead" ? 0.55 * c.size : c.state === "ground" ? HIP * c.size * bh - lifted * 0.05 - c.sink : HIP * c.size * 0.6 * bh;
  /* On a surface the body sits off that surface (half-way between its tilt and the surface's normal), never in it. */
  const dir = c.state === "ground" && c.n ? norm(add(norm(c.up), c.n)) : norm(c.up);
  return add(c.pos, mul(len(dir) > 0.5 ? dir : c.n ?? c.up, h));
}
const local = (c: Creature, x: number, y: number, z: number): Vec => { const { r, u, f } = frame(c); return add(bodyPos(c), add(add(mul(r, x * c.size), mul(u, y * c.size)), mul(f, z * c.size))); };
export const hipOf = (c: Creature, l: Leg) => local(c, l.side * 0.55, 0, HIP_Z[l.k]!);
/** The highest rise it walks over on its legs; anything taller is a wall to climb. */
const stepUp = (c: Creature) => 1.3 * c.size;
/** The solid point for a wanted foot spot: down onto the surface, or back under a lip. */
function footAt(w: World | null, c: Creature, p: Vec): Vec | null {
  const n = c.n ?? c.up;
  p = sub(p, mul(n, dot(sub(p, c.pos), n)));
  if (!w) return p;
  /* From as high above as is open (under a low roof, lower). */
  const high = [1.6, 0.9, 0.35].find((h) => !solidAt(w.boxes, add(p, mul(n, h * c.size)))) ?? 1.6;
  const down = cast(w.boxes, add(p, mul(n, high * c.size)), mul(n, -1), (high + 1.6) * c.size, 0.1);
  if (down) return down.point;
  /* Past an edge: the foot hooks the lip (cast back toward the body under the surface). */
  const back = cast(w.boxes, sub(p, mul(n, 0.3)), sub(c.pos, p), 4 * c.size, 0.1);
  return back ? back.point : null;
}
function shapeOf(w: World | null, c: Creature): StepShape {
  const ls = legScale(buildOf(c)), s = c.size;
  return {
    S: 8 * s * ls, reach: 4.6 * s * ls,
    home: (l) => [l.side * REST_X[l.k]! * ls * s, REST_Z[l.k]! * (0.6 + 0.4 * ls) * s],
    hip: (l) => [l.side * 0.55 * s, HIP_Z[l.k]! * s],
    foothold: (p) => footAt(w, c, p),
    solid: (p) => !!w && !!solidAt(w.boxes, p),
  };
}
function plantAll(c: Creature, w: World | null) {
  const n = c.n ?? c.up;
  seat({ ...c, n, legs: c.legs }, shapeOf(w, c));
  c.carried = null; c.aim = null;
  for (const l of c.legs) l.pose = undefined;
}

/* ---------- the world's situations (J: "pressing a certain button instantly puts it in a situation") ---------- */
export const SITUATIONS: Spot[] = [
  { id: "ceiling", label: "On the ceiling", what: "Upside down on the ceiling; the target is on the floor. Does it walk down a wall, drop, or come down on silk?", pos: [-4, 20, 0], n: [0, -1, 0], face: [1, 0, 0], marker: [-6, 0, 6] },
  { id: "gap", label: "Across the pit", what: "On one side of the pit; the target is on the other. Does it leap the gap or climb down and up?", pos: [-4, 0, 0], n: [0, 1, 0], face: [1, 0, 0], marker: [22, 0, -2] },
  { id: "ledge", label: "On the ledge", what: "On top of the ledge; the target is below it. Silk line, jump down, or down the face?", pos: [-24, 9, -11], n: [0, 1, 0], face: [1, 0, 0], marker: [-8, 0, 6] },
  { id: "above", label: "Target up high", what: "On the floor; the target is on top of the ledge. It climbs, or leaps up when angry.", pos: [14, 0, -8], n: [0, 1, 0], face: [-1, 0, 0], marker: [-24, 9, -11] },
  { id: "wall", label: "On a wall", what: "Halfway up the far wall, sideways. The target is on the floor.", pos: [30, 9, -6], n: [-1, 0, 0], face: [0, 0, 1], marker: [10, 0, -10] },
];
export function situation(w: World, s: Situation, c: Creature = w.creatures[0]!) {
  const spot = w.course.spots.find((x) => x.id === s) ?? w.course.spots[0];
  if (!spot) return;
  c.pos = [...spot.pos] as Vec; c.n = spot.n; c.up = spot.n; c.face = spot.face; c.state = "ground"; c.silk = null; c.speed = 0; c.vel = [0, 0, 0]; c.sink = 0;
  if (c.hp <= 0) revive(c);
  if (c.mood === "calm") c.mood = "hunting";
  w.marker = [...spot.marker] as Vec; c.timer = 0.4; c.doing = "look"; c.stuckT = 0; c.stuckAt = [...c.pos] as Vec; plantAll(c, w);
  say(w, `${c.name}: ${spot.label.toLowerCase()}`);
}
export function revive(c: Creature) {
  c.hp = c.maxHp; c.state = "ground"; c.deadT = 0; c.burst = false; c.legsLost = 0; c.hurt = 0;
  if (!c.n) c.n = [0, 1, 0];
  c.up = c.n; for (const l of c.legs) l.gone = false;
}
function say(w: World, s: string) { w.log.unshift(`${w.t.toFixed(1)}s ${s}`); if (w.log.length > 14) w.log.length = 14; }

/* ---------- forcing (J: "force it to travel with a certain animation") ---------- */
export type Act = "leap" | "silk" | "climb" | "strike" | "look" | "hurt" | "die" | "revive" | "drop";
export function act(w: World, c: Creature, a: Act) {
  if (a === "revive") { revive(c); say(w, `${c.name} is back`); return; }
  if (c.state === "dead" && a !== "die") return;
  const goal = goalOf(w, c) ?? add(c.pos, mul(frame(c).f, 12));
  if (a === "leap") leapTo(w, c, goal, true);
  else if (a === "silk") { if (!startSilk(w, c)) c.note = "nothing under it to drop to"; }
  else if (a === "drop") { if (c.n && c.n[1] < -0.5) { fall(c, [0, -2, 0]); c.doing = "drop"; } else c.note = "drop works from the ceiling"; }
  else if (a === "climb") { c.goal = nearestWallUp(w, c); c.doing = "climb"; c.timer = 4; }
  else if (a === "strike") { c.strikeT = 0.7; c.doing = "strike"; }
  else if (a === "look") { c.doing = "look"; c.timer = 1.4; c.speed = 0; }
  else if (a === "hurt") damage(w, c, 6, null);
  else if (a === "die") damage(w, c, c.hp + 1, null);
}

/* ---------- damage (J: "play with them and damage them as realistically works") ---------- */
export function damage(w: World, c: Creature, dmg: number, from: Vec | null) {
  if (c.state === "dead") return;
  c.hp -= dmg; c.hurt = 0.4; c.doing = "hurt"; c.strikeT = 0;
  if (from && c.state === "ground") c.speed = -7;
  /* A heavy hit, or a wounded body, can take a leg (it limps from then on). */
  if ((dmg >= 6 || c.hp < c.maxHp * 0.5) && c.legsLost < 3 && rand(w) < 0.55) {
    const alive = c.legs.filter((l) => !l.gone), l = alive[Math.floor(rand(w) * alive.length)];
    if (l) { l.gone = true; c.legsLost++; say(w, `${c.name} lost a leg`); }
  }
  if (c.mood !== "enraged") { c.mood = "enraged"; say(w, `${c.name} is enraged`); }
  if (c.hp <= 0) { c.hp = 0; c.state = "dead"; c.doing = "dying"; c.deadT = 0; c.silk = null; say(w, `${c.name} dies`); }
}

/* ---------- what it goes for ---------- */
function find(w: World, id: string | null) { return id ? w.creatures.find((x) => x.id === id && x.state !== "dead") ?? null : null; }
function canSee(w: World, c: Creature, at: Vec, isCreature: boolean, isPlayer: boolean) {
  if (c.blind) return false;
  if (isCreature && !w.seeEachOther) return false;
  if (isPlayer && !w.seePlayer) return false;
  /* It notices things within its sense radius only (J, 29 Nov: "I would want to see range radius"). */
  if (len(sub(at, bodyPos(c))) > SENSE * c.size) return false;
  return sight(w.boxes, bodyPos(c), at);
}
/** The goal: its enemy, you, or the marker. */
export function goalOf(w: World, c: Creature): Vec | null {
  c.seen = null;
  const foe = find(w, c.enemy);
  if (foe && canSee(w, c, bodyPos(foe), true, false)) { c.seen = foe.id; return foe.pos; }
  if (w.player && w.player.hp > 0 && c.mood !== "calm" && canSee(w, c, add(w.player.pos, [0, 1.2, 0]), false, true)) { c.seen = "you"; return w.player.pos; }
  if (c.goal) return c.goal;
  return w.marker;
}
function nearestWallUp(w: World, c: Creature): Vec {
  const top = w.course.inner.max[1];
  let best: Vec = [c.pos[0], top, c.pos[2]], bd = 1e9;
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] as Vec[]) {
    const h = cast(w.boxes, add(c.pos, [0, 0.5, 0]), d, 70, 0.25);
    if (h && h.dist < bd) { bd = h.dist; best = [h.point[0], top, h.point[2]]; }
  }
  return best;
}

/* ---------- moving ---------- */
function fall(c: Creature, vel: Vec) { c.state = "air"; c.vel = vel; c.n = null; c.silk = null; for (const l of c.legs) l.lifted = false; }
/** A ballistic leap at `to` (the apex is set first, so the arc never goes flat). Off a ceiling it drops away first. */
export function leapTo(w: World, c: Creature, to: Vec, pounce: boolean) {
  const from = bodyPos(c), g = 30;
  const onCeil = !!c.n && c.n[1] < -0.5;
  const apexH = onCeil ? 0 : clamp(2 + len(sub(to, from)) * 0.12, 2, 6);
  const apex = Math.max(from[1], to[1]) + apexH;
  const up = onCeil ? -2 : Math.sqrt(2 * g * Math.max(0.2, apex - from[1]));
  const down = Math.sqrt(2 * g * Math.max(0.2, apex - to[1]));
  const t = onCeil ? Math.max(0.3, (-up + Math.sqrt(up * up + 2 * g * Math.max(0, from[1] - to[1]))) / g) : up / g + down / g;
  const h = sub(to, from);
  c.pos = from; fall(c, [h[0] / t, up, h[2] / t]);
  c.doing = pounce ? "pounce" : "leap";
  say(w, `${c.name} ${pounce ? "pounces" : "leaps"}`);
}
function startSilk(w: World, c: Creature): boolean {
  const n = c.n ?? c.up;
  /* From a ceiling straight down; from a top surface, over the lip it stands at. */
  const base = n[1] < -0.5 ? c.pos : n[1] > 0.5 ? add(c.pos, mul(frame(c).f, 1.2)) : null;
  if (!base) return false;
  const below = cast(w.boxes, add(base, [0, n[1] > 0.5 ? -0.3 : -0.5, 0]), [0, -1, 0], 40, 0.25);
  if (!below || below.dist < 3) return false;
  c.state = "silk"; c.n = null; c.silk = { anchor: [...base] as Vec, len: 1, brake: range(w, 0.5, 1.2), spin: range(w, -0.5, 0.5) };
  c.pos = add(base, [0, -1, 0]); c.vel = [0, 0, 0]; c.doing = "silk";
  say(w, `${c.name} drops on silk`);
  return true;
}

/** How fast it wants to go and what it is doing, by mood, distance and timers (every timer a range). */
function choose(w: World, c: Creature, goal: Vec | null, dist: number, dt: number): { gait: Gait | null; doing: Doing } {
  const angry = c.mood === "enraged";
  if (c.force) return { gait: c.force, doing: c.force };
  if (!goal) {
    /* Calm with nothing to go for: patrol, pause, look round. */
    c.timer -= dt;
    if (c.timer <= 0) {
      const r = rand(w);
      if (c.doing === "walk") { c.doing = r < 0.5 ? "pause" : "look"; c.timer = range(w, 0.6, 2.4); }
      else { c.doing = "walk"; c.timer = range(w, 2, 5); const { min, max } = w.course.inner; c.goal = [range(w, min[0] + 4, max[0] - 4), min[1], range(w, min[2] + 2, max[2] - 2)]; }
    }
    return { gait: c.doing === "walk" ? "walk" : null, doing: c.doing };
  }
  if (angry) {
    if (c.dashLeft > 0) { c.dashLeft -= dt; return { gait: "dash", doing: "dash" }; }
    if (dist > 14 && rand(w) < dt * 0.8) { c.dashLeft = range(w, 0.7, 1.3); }
    return { gait: dist > 8 ? "bound" : "run", doing: dist > 8 ? "bound" : "run" };
  }
  /* Hunting: pauses and looks, creeps when close and unseen, runs when far, dashes in bursts. */
  c.timer -= dt;
  if ((c.doing === "pause" || c.doing === "look") && c.timer > 0) return { gait: null, doing: c.doing };
  if (c.timer <= 0) {
    const r = rand(w);
    if (r < 0.18) { c.doing = r < 0.09 ? "pause" : "look"; c.timer = range(w, 0.6, 1.8); return { gait: null, doing: c.doing }; }
    c.timer = range(w, 1.5, 4);
    if (dist > 18 && r > 0.8) c.dashLeft = range(w, 0.7, 1.3);
  }
  if (c.dashLeft > 0) { c.dashLeft -= dt; return { gait: "dash", doing: "dash" }; }
  if (dist < 7) return { gait: "creep", doing: "creep" };
  return { gait: dist > 14 ? "run" : "walk", doing: dist > 14 ? "run" : "walk" };
}

/** One step of one creature. */
export function think(w: World, c: Creature, dt: number) {
  c.note = ""; c.aim = null;
  c.cool = Math.max(0, c.cool - dt);
  if (c.hurt > 0) c.hurt -= dt;
  if (c.state !== "ground") turnSpiderHead(c, null, dt);
  if (c.state === "dead") return dying(w, c, dt);
  if (c.state === "air") return flying(w, c, dt);
  if (c.state === "silk") return silking(w, c, dt);
  const goal = goalOf(w, c);
  const n = c.n!;
  const g = goal ? sub(goal, c.pos) : null, dist = g ? len(g) : 0;
  turnSpiderHead(c, g, dt);
  /* Arrived at a plain goal (a climb or patrol point): drop it. */
  if (c.goal && goal === c.goal && dist < 2.5) c.goal = null;

  /* Strike: rears, then stabs; it only rears once its eyes are on the thing. */
  if (c.strikeT > 0) {
    c.strikeT -= dt; c.speed *= Math.exp(-dt * 10); c.doing = "strike";
    if (c.strikeT <= 0.3 && c.strikeT + dt > 0.3) bite(w, c);
    if (c.strikeT <= 0) c.cool = range(w, 0.9, 1.6);
    return legs(w, c, dt);
  }
  if (c.hurt > 0) { c.speed *= Math.exp(-dt * 6); c.doing = "hurt"; moveOn(w, c, dt); return legs(w, c, dt); }

  const facing = g ? dot(norm(flat(g, n)), frame(c).f) : 0;
  if (goal && (c.seen || goal === w.marker) && c.mood !== "calm" && dist < STRIKE && c.cool <= 0 && facing > 0.96) { c.strikeT = 0.7; return legs(w, c, dt); }

  /* Two creatures that see each other but are not enemies: they size each other up and keep apart. */
  const other = w.creatures.find((o) => o !== c && o.state !== "dead");
  if (other && !c.enemy && w.seeEachOther && !c.blind && sight(w.boxes, bodyPos(c), bodyPos(other))) {
    const d = len(sub(other.pos, c.pos));
    if (d < 9) { c.doing = d < 6 ? "backing off" : "threat"; turnTo(c, sub(other.pos, c.pos)); c.speed += ((d < 6 ? -3 : 0) - c.speed) * Math.min(1, dt * 4); moveOn(w, c, dt); return legs(w, c, dt); }
  }

  /* Big decisions first. */
  if (goal) {
    const onCeil = n[1] < -0.5, onTop = n[1] > 0.5, below = goal[1] < c.pos[1] - 3, above = goal[1] > c.pos[1] + 3;
    const hd = Math.hypot(g![0], g![2]);
    const sees = sight(w.boxes, bodyPos(c), add(goal, [0, 1, 0]));
    if (onCeil && below && hd < 5 && !c.force) { if (c.mood === "enraged" || rand(w) < 0.3) { fall(c, [0, -2, 0]); c.doing = "drop"; say(w, `${c.name} lets go`); } else startSilk(w, c); return; }
    if (c.mood === "enraged" && sees && !c.force && dist > 7 && dist < 30 && rand(w) < dt * 1.2 && (onTop || onCeil || above)) { leapTo(w, c, goal, true); return; }
    if (onTop && above && sees && dist < 24 && !c.force && rand(w) < dt * 0.25) { leapTo(w, c, goal, false); return; }
  }

  const pick = choose(w, c, goal, dist, dt);
  c.doing = pick.doing;
  let want = pick.gait ? SPEED[pick.gait] * (c.mood === "enraged" ? 1.15 : 1) : 0;
  want *= 1 - 0.14 * c.legsLost;
  if (goal && g) {
    let dir = flat(g, n);
    /* The goal is straight off this surface (above or below it): head for the nearest wall to climb. */
    if (len(dir) < 1.5 && dist > 3) dir = flat(sub(nearestWallUp(w, c), c.pos), n);
    if (len(dir) > 0.01) turnTo(c, dir);
    if (dist < REACH && c.mood !== "calm") want = Math.min(want, 0.5);
  }
  /* Speed changes like a mass (7-16 blocks/s², faster when angry). */
  const acc = c.mood === "enraged" ? 30 : pick.gait === "dash" ? 40 : 14;
  c.speed += clamp(want - c.speed, -acc * 1.6 * dt, acc * dt);
  if (Math.abs(n[1]) < 0.5 && c.doing !== "pause" && c.doing !== "look") c.doing = "climb";
  else if (n[1] < -0.5 && (c.doing === "walk" || c.doing === "run")) c.doing = "ceiling";
  /* Bounding: hops between strides. */
  if (pick.gait === "bound" && c.speed > 10 && n[1] > 0.5 && rand(w) < dt * 2.2) {
    const f = frame(c).f; c.pos = add(c.pos, mul(n, 0.05)); fall(c, add(mul(f, c.speed), [0, 7, 0])); c.doing = "bound"; return;
  }
  moveOn(w, c, dt, goal);
  if (c.state === "ground" && unstick(w, c, goal, want, dt)) return;
  legs(w, c, dt);
}
/** Hard terrain can wedge it: wanting to move for 2.5 s but getting under 1.2 blocks, it leaps for the goal (or turns and tries). */
function unstick(w: World, c: Creature, goal: Vec | null, want: number, dt: number): boolean {
  if (want < 1) { c.stuckT = 0; c.stuckAt = [...c.pos] as Vec; return false; }
  c.stuckT += dt;
  if (c.stuckT < 2.5) return false;
  const moved = len(sub(c.pos, c.stuckAt));
  c.stuckT = 0; c.stuckAt = [...c.pos] as Vec;
  if (moved > 1.2) return false;
  say(w, `${c.name} is stuck: it tries another way`);
  if (goal && sight(w.boxes, bodyPos(c), add(goal, [0, 1, 0]))) { leapTo(w, c, goal, false); return true; }
  const n = c.n ?? [0, 1, 0], f = frame(c).f, side = norm(cross(n, f));
  c.face = norm(add(mul(side, rand(w) < 0.5 ? 1 : -1), mul(f, -0.3)));
  leapTo(w, c, add(add(c.pos, mul(c.face, 6)), mul(n, 3)), false);
  return true;
}

function turnTo(c: Creature, dir: Vec) {
  const n = c.n ?? c.up, d = norm(flat(dir, n));
  if (len(d) < 0.5) return;
  c.aim = d;
}

/** Looks where it is going (the legs do the moving): climbs into walls ahead, and at an edge decides: wrap, leap the gap, or silk down. */
function moveOn(w: World, c: Creature, dt: number, goal: Vec | null = null) {
  const n = c.n!, f = norm(flat(c.face, n));
  const step = c.speed * dt;
  if (Math.abs(step) < 1e-6) return;
  const dir = step >= 0 ? f : mul(f, -1);
  /* A wall ahead: climb onto it. */
  const ahead = cast(w.boxes, add(c.pos, mul(n, stepUp(c))), dir, Math.abs(step) + 1.1 * c.size, 0.05);
  if (ahead && step > 0) {
    c.pos = sub(ahead.point, mul(n, stepUp(c) - 0.001));
    c.pos = add(sub(c.pos, mul(ahead.n, 0)), mul(ahead.n, 0.001));
    const oldN = n; c.n = ahead.n; c.face = oldN; c.speed *= 0.85;
    snapTo(w, c);
    return;
  }
  if (ahead && step < 0) { c.speed = 0; return; }
  const next = add(c.pos, mul(dir, Math.abs(step)));
  /* Still something under it, or a step down its legs can reach? */
  if (cast(w.boxes, add(next, mul(n, 0.4)), mul(n, -1), 0.4 + stepUp(c), 0.05)) return;
  if (step < 0) { c.speed = 0; return; }
  /* An edge. On a top surface it decides. */
  if (n[1] > 0.5 && goal && !c.force && c.mood !== "calm") {
    const gap = gapAhead(w, c, f);
    const g = sub(goal, c.pos), beyond = dot(g, f) > 2, lower = goal[1] < c.pos[1] - 2;
    if (beyond && gap !== null && gap < 14 && !lower) { leapTo(w, c, add(c.pos, mul(f, gap + 3)), false); return; }
    if (beyond && lower) {
      if (c.mood === "enraged") { leapTo(w, c, goal, true); return; }
      if (gap === null || gap > 3) { if (startSilk(w, c)) return; }
    }
  } else if (n[1] > 0.5 && c.force === "bound") { const gap = gapAhead(w, c, f); if (gap !== null && gap < 14) { leapTo(w, c, add(c.pos, mul(f, gap + 3)), false); return; } }
  /* Wrap round the edge onto the face below it. */
  const round = cast(w.boxes, sub(next, mul(n, 0.3)), mul(dir, -1), 1.5, 0.02);
  if (round) { c.pos = round.point; const oldN = n; c.n = round.n; c.face = mul(oldN, -1); snapTo(w, c); return; }
  /* Nothing to hold: it falls. */
  fall(c, add(mul(dir, c.speed), [0, 0, 0]));
}
/** Keeps the contact point on its face (a little off it, never in it). */
function snapTo(w: World, c: Creature) {
  const n = c.n!; const h = cast(w.boxes, add(c.pos, mul(n, 0.5)), mul(n, -1), 1.2, 0.02);
  if (h && h.n[0] === n[0] && h.n[1] === n[1] && h.n[2] === n[2]) c.pos = add(h.point, mul(n, 0.001));
}
/** How far to the next floor at this height straight ahead (null: none within 20). */
function gapAhead(w: World, c: Creature, f: Vec): number | null {
  const n = c.n!; let started = false;
  for (let k = 0.5; k <= 20; k += 0.5) {
    const p = sub(add(c.pos, mul(f, k)), mul(n, 0.3)), s = solidAt(w.boxes, p);
    if (!s) started = true; else if (started) return k;
  }
  return null;
}
/** The body's up turns toward the surface normal as an arc (corners at full speed). */
function smoothUp(c: Creature, dt: number) {
  const target = c.state === "dead" ? [0, 1, 0] as Vec : c.n ?? c.up;
  c.up = norm(lerpV(c.up, target, Math.min(1, dt * 9)));
  if (len(c.up) < 0.5) c.up = target;
  c.sink *= Math.exp(-dt * 5);
}

function flying(w: World, c: Creature, dt: number) {
  const prev = c.pos;
  c.vel = add(c.vel, [0, -30 * dt, 0]);
  const next = add(prev, mul(c.vel, dt));
  /* Feet-first: the body turns toward the surface it is heading for. */
  const toward: Vec = c.vel[1] < 0 ? [0, 1, 0] : norm(mul(c.vel, -1));
  c.up = norm(lerpV(c.up, toward, Math.min(1, dt * 4)));
  const hit = cast(w.boxes, prev, sub(next, prev), len(sub(next, prev)) + 0.05, 0.05);
  if (hit && len(sub(next, prev)) > 1e-6) {
    const hard = Math.abs(dot(c.vel, hit.n));
    c.pos = add(hit.point, mul(hit.n, 0.001)); c.n = hit.n; c.state = "ground";
    /* Landed still turning over: the feet come round onto the surface at once. */
    if (dot(c.up, hit.n) < 0.3) c.up = norm(lerpV(c.up, hit.n, 0.8));
    const along = flat(c.vel, hit.n);
    if (len(along) > 0.5) c.face = norm(along);
    c.speed = len(along) * 0.35; c.vel = [0, 0, 0];
    /* It sinks into a landing by how hard it came down (capped so the hips stay off the ground). */
    c.sink = clamp(hard / 40, 0, 0.6);
    if (hard > 26) damage(w, c, Math.round((hard - 26) / 3), null);
    plantAll(c, w);
    for (const l of c.legs) l.wake = 0.3;
    c.doing = "walk";
    return;
  }
  c.pos = next;
  if (c.pos[1] < w.course.inner.min[1] - 20) { c.pos = [...w.course.start] as Vec; c.n = [0, 1, 0]; c.up = [0, 1, 0]; c.state = "ground"; plantAll(c, w); say(w, `${c.name} fell out of the world; back at the start`); }
  legsAir(c, dt);
}
function silking(w: World, c: Creature, dt: number) {
  const s = c.silk!;
  /* Pays out 8-14 blocks/s, brakes in jerks, spins; hangs a moment and lets go 1.5-3 blocks up. */
  const goal = goalOf(w, c);
  s.brake -= dt;
  const climbing = !!goal && goal[1] > s.anchor[1] - 1 && c.mood !== "enraged";
  if (climbing) { s.len = Math.max(0.5, s.len - 5 * dt); c.doing = "climb line"; }
  else if (s.brake < 0) { if (s.brake < -range(w, 0.15, 0.4)) s.brake = range(w, 0.5, 1.2); c.doing = "silk"; }
  else s.len += (c.mood === "enraged" ? 16 : range(w, 8, 14)) * dt;
  s.spin += dt * 0.4;
  c.pos = [s.anchor[0] + Math.sin(w.t * 1.7) * 0.15 * s.len * 0.05, s.anchor[1] - s.len, s.anchor[2]];
  c.up = norm(lerpV(c.up, [Math.sin(s.spin) * 0.3, -1, Math.cos(s.spin) * 0.3], Math.min(1, dt * 3)));
  c.face = norm([Math.cos(s.spin), 0, Math.sin(s.spin)]);
  const floor = cast(w.boxes, c.pos, [0, -1, 0], 60, 0.1);
  const h = floor ? floor.dist : 99;
  if (climbing && s.len <= 0.6) { c.pos = s.anchor; c.n = solidAt(w.boxes, add(s.anchor, [0, 0.3, 0])) ? [0, -1, 0] : [0, 1, 0]; c.state = "ground"; c.silk = null; plantAll(c, w); return; }
  if (h < range(w, 2.2, 3.2) + HIP) { c.silk = null; fall(c, [0, -1, 0]); c.up = [0, -1, 0]; c.doing = "drop"; say(w, `${c.name} lets go of the line`); return; }
  legsAir(c, dt);
}

function bite(w: World, c: Creature) {
  const head = local(c, 0, 0.2, 2.4);
  if (c.seen === "you" && w.player) {
    if (len(sub(add(w.player.pos, [0, 0.9, 0]), head)) < REACH + 0.8) {
      if (w.hurtMe) { w.player.hp = Math.max(0, w.player.hp - (c.mood === "enraged" ? 5 : 3)); w.player.hurt = 0.35; say(w, `${c.name} bites you`); }
      else say(w, `${c.name} bites you (no damage: creative)`);
    }
    return;
  }
  const foe = find(w, c.enemy);
  if (foe && len(sub(bodyPos(foe), head)) < REACH + 1.2) { damage(w, foe, c.mood === "enraged" ? 6 : 4, c.pos); say(w, `${c.name} bites ${foe.name}`); }
}

function dying(w: World, c: Creature, dt: number) {
  c.deadT += dt;
  /* Pressure lost: the legs curl under it, it twitches, it sinks; then the abdomen rips open and the brood pours out. */
  /* J (29 Nov, mark on grid tile 9): "the flip when it dies look unnatural, keep it right up instead": it stays on its feet. */
  c.up = norm(lerpV(c.up, [0, 1, 0], Math.min(1, dt * 3)));
  c.n = [0, 1, 0];
  const floor = cast(w.boxes, add(c.pos, [0, 0.5, 0]), [0, -1, 0], 60, 0.1);
  if (floor) c.pos = floor.point;
  c.doing = c.deadT < 2.2 ? "dying" : "dead";
  if (!c.burst && c.deadT > 1.6) {
    c.burst = true;
    const count = 35 + Math.floor(rand(w) * 12);
    for (let i = 0; i < count; i++) {
      const a = rand(w) * Math.PI * 2, s = range(w, 2, 9);
      w.brood.push({ pos: add(c.pos, [0, 0.6, 0]), vel: [Math.cos(a) * s, range(w, 2, 7), Math.sin(a) * s], life: range(w, 2.5, 4), face: a });
    }
    say(w, `brood burst: ${count} spiderlings`);
  }
}

/* ---------- legs (🕷 SPIDER's step-on-need rules; 🕸 SPIDERSTEP: the planted feet carry the body) ---------- */
export function legs(w: World, c: Creature, dt: number) {
  if (!c.n) return;
  const body = { pos: c.pos, n: c.n, up: c.up, face: frameFlat(c), legs: c.legs, carried: c.carried };
  /* A turn spring: quick when angry, slower at speed. */
  const turnRate = (c.mood === "enraged" ? 7 : 4.5) / (1 + Math.abs(c.speed) / 25);
  stepSpider(body, shapeOf(w, c), { speed: c.speed, aim: c.aim ?? null, turnRate, rand: () => rand(w) }, dt);
  c.pos = body.pos; c.up = body.up; c.face = body.face; c.carried = body.carried;
  c.sink *= Math.exp(-dt * 5);
}
/** Its heading laid along the surface it is on. */
const frameFlat = (c: Creature): Vec => { const n = c.n!, f = norm(flat(c.face, n)); return len(f) > 0.1 ? f : norm(flat([1, 0, 0.01], n)); };
function legsAir(c: Creature, dt: number) {
  c.carried = null;
  /* In the air the legs reach forward and down (a leap) or spread (a drop). */
  for (const l of c.legs) {
    if (l.gone) continue;
    l.lifted = false;
    const spread = c.state === "silk" ? 1.15 : 0.9;
    l.foot = lerpV(l.foot, local(c, l.side * REST_X[l.k]! * spread, -0.9, REST_Z[l.k]! * 1.1 + (c.state === "air" ? 0.6 : 0)), Math.min(1, dt * 12));
  }
  smoothUp(c, dt);
}

/* ---------- the player, a box of 0.6 × 1.8 ---------- */
export function enter(w: World): Player {
  w.player = { pos: [...w.course.player] as Vec, yaw: w.course.yaw, pitch: -0.1, vel: [0, 0, 0], hp: 20, maxHp: 20, hurt: 0, onGround: true, flying: false };
  return w.player;
}
export function walkPlayer(w: World, keys: { f: number; r: number; jump: boolean; sprint: boolean; down?: boolean }, dt: number) {
  const p = w.player; if (!p) return;
  if (p.hurt > 0) p.hurt -= dt;
  if (p.hp <= 0) { p.hp = p.maxHp; p.pos = [...w.course.player] as Vec; say(w, "you were killed; back at the start"); }
  const sp = keys.sprint ? 8 : 4.5, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  const vx = (fx * keys.f + Math.cos(p.yaw) * keys.r) * sp, vz = (fz * keys.f - Math.sin(p.yaw) * keys.r) * sp;
  if (p.flying) p.vel = [vx * 2, ((keys.jump ? 1 : 0) - (keys.down ? 1 : 0)) * 9, vz * 2];
  else p.vel = [vx, p.vel[1] - 30 * dt, vz];
  if (keys.jump && p.onGround && !p.flying) { p.vel[1] = 9; p.onGround = false; }
  p.onGround = false;
  for (let i = 0; i < 3; i++) {
    const q = [...p.pos] as Vec; q[i] = q[i]! + p.vel[i]! * dt;
    const blocked = !!(solidAt(w.boxes, [q[0], q[1] + 0.05, q[2]]) || solidAt(w.boxes, [q[0], q[1] + 1.7, q[2]]) || solidAt(w.boxes, [q[0], q[1] - 0.001, q[2]]) && i === 1);
    if (!blocked) { p.pos = q; continue; }
    if (i === 1 && p.vel[1] < 0) { p.onGround = true; p.pos[1] = Math.round(p.pos[1]); }
    p.vel[i] = 0;
  }
}
/** Your hit: the creature you look at within reach takes it (the body, not only the head). */
export function swing(w: World, eye: Vec, look: Vec, dmg = 5): Creature | null {
  let best: Creature | null = null, bd = 4.2;
  for (const c of w.creatures) {
    if (c.state === "dead") continue;
    const b = bodyPos(c), to = sub(b, eye), along = dot(to, look);
    if (along < 0 || along > bd) continue;
    const off = len(sub(to, mul(look, along)));
    if (off < 1.6 * c.size) { best = c; bd = along; }
  }
  if (best) { damage(w, best, dmg, eye); say(w, `you hit ${best.name} (${best.hp} left)`); }
  return best;
}

/** The whole world, one step (the speed slider scales the clock). */
export function step(w: World, dt: number) {
  const d = Math.min(0.05, dt) * w.timeScale;
  w.t += d;
  for (const c of w.creatures) think(w, c, d);
  for (const b of w.brood) {
    b.life -= d;
    b.vel = [b.vel[0] * Math.exp(-d * 1.2), b.vel[1] - 30 * d, b.vel[2] * Math.exp(-d * 1.2)];
    const next = add(b.pos, mul(b.vel, d));
    if (solidAt(w.boxes, next)) { b.vel = [b.vel[0] + (Math.random() - 0.5) * 2, 0, b.vel[2] + (Math.random() - 0.5) * 2]; b.pos = [next[0], b.pos[1], next[2]]; if (solidAt(w.boxes, b.pos)) b.vel = [-b.vel[0], 0, -b.vel[2]]; }
    else b.pos = next;
    b.face = Math.atan2(b.vel[2], b.vel[0]);
  }
  w.brood = w.brood.filter((b) => b.life > 0);
}
/** A second spider, an enemy to the first or not. */
export function addSecond(w: World, enemies: boolean) {
  if (w.creatures.length > 1) return w.creatures[1]!;
  const b = spider("b", "Rival", [18, 0, -6], 0x3a1608);
  b.face = [-1, 0, 0]; b.mood = "hunting"; plantAll(b, w);
  w.creatures.push(b);
  setEnemies(w, enemies);
  return b;
}
export function setEnemies(w: World, on: boolean) {
  const [a, b] = w.creatures;
  if (!a || !b) return;
  a.enemy = on ? b.id : null; b.enemy = on ? a.id : null;
  if (on) { a.mood = a.mood === "calm" ? "hunting" : a.mood; b.mood = b.mood === "calm" ? "hunting" : b.mood; }
}

/* ---------- creative (J, 29 Nov: "should be able to do everything like its creative") ---------- */
export const BLOCKS: { id: string; label: string; color: number; glow?: boolean; see?: boolean }[] = [
  { id: "stone", label: "Stone", color: 0x8a8580 }, { id: "dirt", label: "Dirt", color: 0x6b4a2f }, { id: "grass", label: "Grass", color: 0x4f8a35 },
  { id: "wood", label: "Wood", color: 0x9b7444 }, { id: "glass", label: "Glass", color: 0xbfe6ff, see: true }, { id: "lamp", label: "Lamp", color: 0xffd36b, glow: true },
  { id: "web", label: "Web", color: 0xe8e6dc, see: true },
];
/** The hotbar: blocks, then the creatures you can drop in. */
export const SLOTS: { id: string; label: string; kind: "block" | "creature" }[] = [
  ...BLOCKS.map((b) => ({ id: b.id, label: b.label, kind: "block" as const })),
  { id: "spider", label: "Spider", kind: "creature" }, { id: "rival", label: "Rival spider", kind: "creature" },
];
const cellOf = (p: Vec): Vec => [Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2])];
/** What you look at within reach: a creature (nearest along the look), or a surface. */
export function aim(w: World, eye: Vec, look: Vec, reach = 8): { creature: Creature | null; point: Vec | null; n: Vec | null; box: Box | null } {
  const hit = cast(w.boxes, eye, look, reach, 0.04);
  let creature: Creature | null = null, bd = hit ? hit.dist : reach;
  for (const c of w.creatures) {
    const to = sub(bodyPos(c), eye), along = dot(to, look);
    if (along < 0 || along > bd) continue;
    if (len(sub(to, mul(look, along))) < 1.6 * c.size) { creature = c; bd = along; }
  }
  /* ♊ NEONFIX: guards the looked-at box: `cast` gives the face's outward normal, so the probe steps 0.02 against it
     (into the box); stepping along it probed the air in front and the box was always null. */
  const box = hit ? solidAt(w.boxes, sub(hit.point, mul(hit.n, 0.02))) : null;
  return { creature, point: hit ? hit.point : null, n: hit ? hit.n : null, box };
}
/** Places a block in the cell in front of the face you look at (not inside you or a creature). */
export function place(w: World, point: Vec, n: Vec, mat: string): Box | null {
  const c = cellOf(add(point, mul(n, 0.5)));
  const b: Box = { min: c, max: [c[0] + 1, c[1] + 1, c[2] + 1], kind: "block", mat };
  const inside = (q: Vec) => q[0] > b.min[0] - 0.3 && q[0] < b.max[0] + 0.3 && q[2] > b.min[2] - 0.3 && q[2] < b.max[2] + 0.3 && q[1] + 1.8 > b.min[1] && q[1] < b.max[1];
  if (w.player && inside(w.player.pos)) return null;
  if (solidAt(w.boxes, [c[0] + 0.5, c[1] + 0.5, c[2] + 0.5])) return null;
  w.boxes.push(b); w.blocks++;
  return b;
}
/** Breaks a placed block at once (the room's own rock stays: it is the box). */
export function breakBox(w: World, b: Box | null) {
  if (!b || b.kind !== "block") return false;
  w.boxes = w.boxes.filter((x) => x !== b); w.blocks++;
  /* A creature standing on it loses its footing. */
  for (const c of w.creatures) if (c.state === "ground" && !solidAt(w.boxes, sub(c.pos, mul(c.n ?? [0, 1, 0], 0.15)))) fall(c, [0, 0, 0]);
  return true;
}
/** Drops a creature in where you point. */
export function spawn(w: World, at: Vec, n: Vec, kind: "spider" | "rival"): Creature {
  const id = `c${w.creatures.length}-${Math.floor(w.t * 1000)}`;
  const rival = kind === "rival";
  const c = spider(id, rival ? `Rival ${w.creatures.length}` : w.creatures.length ? `Spider ${w.creatures.length + 1}` : "Spider", add(at, mul(n, 0.001)), rival ? 0x3a1608 : 0x0e0b0a);
  c.n = n; c.up = n; c.face = norm(flat([1, 0, 0.2], n)); c.mood = "hunting";
  plantAll(c, w);
  w.creatures.push(c);
  say(w, `${c.name} dropped in`);
  return c;
}
export function remove(w: World, c: Creature) {
  w.creatures = w.creatures.filter((x) => x !== c);
  for (const o of w.creatures) if (o.enemy === c.id) o.enemy = null;
  say(w, `${c.name} removed`);
}

/* ------------------------------------------------------------------------------------------------------------------
 * 🧟 WAVE23 MOBRULES (J, 21 Dec 2026: "why are my floating cities acting like animals"; "my cities are stil walking
 * around"; "when swimming it needs to be placed in water, we need this 1 to 1"; "take legs off zombies or villagers and
 * force them to crawl or die from leg loss as a villager"). Plain rules, no drawing, so Node runs them in a test
 * (tests/zombie-crawl-mobs-w23.mjs) and the sandbox (`models/stage/life.ts`, `models/stage/zombies.ts`) uses the same.
 * ------------------------------------------------------------------------------------------------------------------ */

/** A name's words, lower case: split at spaces, marks and case changes ("NeonCity2" is neon, city, 2). */
const wordsOfName = (s: string) => s.replace(/\.(glb|gltf|blend|bbmodel)$/i, "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/** Structure and item words: a model named with one of these is a thing, never an animal. */
const STATIC_WORDS = /^(city|cities|citadel|neighbou?rhoods?|nuketown|cruise|cruiser|cruiseship|house|houses|building|buildings|tower|towers|bridge|bridges|wall|walls|prop|props|weapon|weapons|ring|rings|gauntlet|gauntlets|mask|masks)\d*$/;
/**
 * True for a city, a citadel, a neighbourhood (Nuketown), a cruise ship, a house or other building, a tower, a bridge, a
 * wall, a prop, or an item (a `gun_` file, a weapon, a ring, a gauntlet, a mask): it never wanders, bobs, flees or
 * thinks; it stays where it was put.
 */
export function isStaticPropOrStructure(nameOrKind: string): boolean {
  if (!nameOrKind) return false;
  if (/(^|[\\/\s])([a-z0-9]+_)*gun_/i.test(nameOrKind)) return true;
  if (thingOf(nameOrKind) !== null) return true;
  if (isCreatureName(nameOrKind)) return false;
  /* a model chat names its takes after its lane ("ringten", "city2"): the word without the take is read too */
  return wordsOfName(nameOrKind).some((w) => STATIC_WORDS.test(w) || STATIC_WORDS.test(w.replace(/(ten|\d+)$/, "")));
}

/** Sea creatures that live in the water whatever they are doing. */
const AQUATIC_WORDS = /^(megalodon|kraken|shark|sharks|whale|whales|leviathan|fish|fishes|eel|eels|stalker)\d*$/;
/**
 * A creature of the water: a megalodon, kraken, shark, whale, leviathan, fish, eel or water stalker; a crab only while
 * it swims (a crab walks on the beach too). A structure never is (a cruise ship floats; it does not swim).
 */
export function isAquaticMob(name: string, swimming = false): boolean {
  if (!name || isStaticPropOrStructure(name)) return false;
  const words = wordsOfName(name);
  if (words.some((w) => AQUATIC_WORDS.test(w) && (w !== "stalker" || words.includes("water")))) return true;
  return swimming && words.some((w) => /^crabs?\d*$/.test(w));
}

/**
 * Where a swimming creature's feet (its lowest point) go: in the water, 1 to 1. `y` is where it is now, `top` the
 * water's top there (null: dry land, left as it is), `bed` the ground under the water, `tall` the body's height. Its
 * whole body is kept under the top and above the bed; water shallower than the body: it lies on the bed.
 */
export function swimDepthY(y: number, top: number | null, bed: number, tall: number): number {
  if (top === null || !Number.isFinite(top)) return y;
  const highest = top - Math.max(0, tall);
  return Math.max(bed, Math.min(y, highest));
}

/** A crawler goes at this share of its walking speed (J: legs off, it drags itself). */
export const CRAWL_PACE = 0.35;
/** How high a crawler's torso rides over the ground (blocks), and how far forward it is tipped (radians from upright). */
export const CRAWL_TORSO_Y = 0.24;
export const CRAWL_TILT = Math.PI / 2 - 0.12;
/** The speed of a zombie that has just lost its legs: its own pace, cut to a crawl. */
export function crawlSpeed(walking: number): number { return Math.max(0.05, walking * CRAWL_PACE); }
/**
 * One moment of the arm-pull crawl (`phase` in radians, a full stroke 2π): the arms reach and pull in turn (left out
 * while right pulls in), the body lurches forward on each pull and rolls toward the pulling arm; `surge` scales the
 * crawl speed this instant (its mean over a stroke is 1, so the pace stays CRAWL_PACE).
 */
export function crawlStroke(phase: number): { armL: number; armR: number; surge: number; roll: number; torsoY: number; tilt: number; lurch: number } {
  const s = Math.sin(phase), pull = Math.abs(s);
  return {
    armL: Math.PI - 0.5 + s * 0.75,
    armR: Math.PI - 0.5 - s * 0.75,
    surge: 0.4 + 0.6 * (Math.PI / 2) * pull,
    roll: s * 0.12,
    torsoY: CRAWL_TORSO_Y + pull * 0.03,
    tilt: CRAWL_TILT,
    lurch: pull * 0.08,
  };
}

/** What a villager's wound does to it: it collapses and dies on losing its legs (a villager never crawls). */
export function villagerLegLoss(state: string | undefined, legsSevered = false): "die" | "stand" {
  return state === "fatal_leg_loss" || state === "killed" || state === "crawling" || legsSevered ? "die" : "stand";
}
/** What a zombie's wound does to it: legs gone and it crawls on; only the kill ends it. */
export function zombieLegLoss(state: string | undefined, legsSevered = false): "die" | "crawl" | "stand" {
  if (state === "killed") return "die";
  if (state === "crawling" || state === "fatal_leg_loss" || legsSevered) return "crawl";
  return "stand";
}
