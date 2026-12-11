/**
 * 🦕 MODELFLOOR (J, 11 Dec 2026: "completely reformat the model grid … I want all of the models to be on the same floor
 * of a grid like any big folder would, laid out biggest to smallest, godzilla would be the one right now that would start
 * or be the biggest then id want the scroll wheel to focus the next one in front of it … models move out of focus when
 * you focus one and you can only see the next one and previous one in proportionate size so the camera zooms down for a
 * better angle for each mob, this will be one view").
 *
 * The rules of the floor as plain numbers: how long each mob is in the game, where each stands in the line, which ones
 * show, where the camera stands for the one in focus; the bench the items come onto; and the live animation map (which
 * icon a move lights, and where the icons sit, the best of many tried layouts).
 *
 * Import-free (Node runs it in tests/modelfloor.mjs).
 */

/* ---------- how big a mob is in the game ---------- */
/** Blocks from nose to tail. J has not given these: they are this lane's reading of each mob, and J's own answer (the
 *  course's "How big is it in the game?") wins wherever he has given one. */
const LENGTHS: readonly [RegExp, number][] = [
  [/godzilla|kaiju/, 48], [/kraken/, 26], [/titan|boa|snake/, 15], [/mammoth/, 8], [/therop|rex|raptor|dino/, 9], [/shark/, 7],
  [/croc|gator/, 5.5], [/spider\s*crab|spidercrab/, 2.6], [/spider/, 4], [/lizard/, 2.2], [/orang|ape/, 1.7], [/batman|bat/, 2],
  [/wasp|bee/, 1.3], [/crab/, 1.4], [/tree/, 6],
];
export type Size3 = { w: number; h: number; d: number };
/** The mob's length in the game (blocks): J's answer, else the table, else the model's own length kept sane. */
export function gameLength(name: string, own?: Size3 | null, asked?: Size3 | null): number {
  if (asked && asked.d > 0) return asked.d;
  const n = name.toLowerCase();
  for (const [re, len] of LENGTHS) if (re.test(n)) return len;
  const d = own ? Math.max(own.w, own.d) : 2;
  return Math.max(0.6, Math.min(12, d));
}

/* ---------- the line ---------- */
export type FloorMob = { id: string; name: string; length: number };
export type Spot = { id: string; name: string; length: number; x: number; z: number };
/** Each next mob stands in front of the last one and to its right (toward the camera: +z). */
export const LINE_DIR: readonly [number, number] = [0.86, 0.5];
/** Biggest first; each next one a clear gap in front of the last, the gap growing with the two of them. */
export function lineUp(mobs: readonly FloorMob[]): Spot[] {
  const sorted = [...mobs].sort((a, b) => b.length - a.length || a.name.localeCompare(b.name));
  let x = 0, z = 0;
  return sorted.map((m, i) => {
    if (i > 0) { const gap = (sorted[i - 1]!.length + m.length) * 0.62 + 0.6; x += LINE_DIR[0] * gap; z += LINE_DIR[1] * gap; }
    return { ...m, x, z };
  });
}

export const stepFocus = (i: number, dir: number, n: number) => (n ? Math.max(0, Math.min(n - 1, i + (dir > 0 ? 1 : -1))) : 0);

/** Which places of the line show: the one in focus, the one before and the one after; every one when J asks for the
 *  whole line; and any he pinned to stay. */
export function shownAt(focus: number, n: number, whole: boolean, pinned: readonly number[] = []): number[] {
  const out = new Set<number>();
  for (let i = 0; i < n; i++) if (whole || Math.abs(i - focus) <= 1 || pinned.includes(i)) out.add(i);
  return [...out].sort((a, b) => a - b);
}

export type Cam = { /** where it looks */ tx: number; ty: number; tz: number; /** where it stands */ x: number; y: number; z: number; dist: number };
/**
 * The camera for the mob in focus: in front of it and a little to its left, low (about its shoulder), far enough that
 * it fills the picture's height or width and its neighbours show at their true size beside it. A small mob brings the
 * camera down and in. `open` = it has gone to its course on the right, so the camera looks a little left of it.
 */
export function camFor(s: Spot, height: number, aspect: number, fov = 32): Cam {
  const reach = Math.max(s.length * 0.62, height * 0.75, 0.5);
  const dist = (reach / Math.tan((fov * Math.PI) / 360)) * 1.25 / Math.min(1, Math.max(0.45, aspect / 1.5));
  const az = (-24 * Math.PI) / 180, el = (9 * Math.PI) / 180;
  const ty = height * 0.48;
  return { tx: s.x, ty, tz: s.z, x: s.x + Math.sin(az) * Math.cos(el) * dist, y: ty + Math.sin(el) * dist, z: s.z + Math.cos(az) * Math.cos(el) * dist, dist };
}
/** The camera that takes in the whole line. */
export function camWhole(spots: readonly Spot[], aspect: number, fov = 32): Cam {
  if (!spots.length) return { tx: 0, ty: 0, tz: 0, x: 0, y: 4, z: 10, dist: 10 };
  const a = spots[0]!, b = spots[spots.length - 1]!;
  const tx = (a.x + b.x) / 2, tz = (a.z + b.z) / 2;
  const reach = Math.hypot(b.x - a.x, b.z - a.z) / 2 + a.length * 0.6;
  const dist = (reach / Math.tan((fov * Math.PI) / 360)) * 1.1 / Math.min(1, Math.max(0.45, aspect / 1.5));
  const az = (-52 * Math.PI) / 180, el = (24 * Math.PI) / 180;
  return { tx, ty: 0, tz, x: tx + Math.sin(az) * Math.cos(el) * dist, y: Math.sin(el) * dist, z: tz + Math.cos(az) * Math.cos(el) * dist, dist };
}

/* ---------- the items' bench ---------- */
export type ItemKind = "ring" | "lantern" | "other";
export const itemKind = (name: string): ItemKind => (/ring/i.test(name) ? "ring" : /lantern|lamp/i.test(name) ? "lantern" : "other");
/** A player's eyes, in blocks above the ground. */
export const EYE = 1.62;
export type Bench = {
  kind: ItemKind; /** its longest side, in blocks */ size: number; /** where it rests */ on: "anvil" | "ground";
  /** how it arrives */ arrive: "drop" | "set" | "slide"; /** seconds its arrival takes */ seconds: number;
};
/** How each kind of item is shown: a ring lies on the ground as a dropped item does; a lantern is set down on the
 *  anvil; anything else slides onto it. Sizes are the game's (a lantern fills most of a block's width, a ring a hand's). */
export function benchFor(name: string): Bench {
  const kind = itemKind(name);
  if (kind === "ring") return { kind, size: 0.3, on: "ground", arrive: "drop", seconds: 0.55 };
  if (kind === "lantern") return { kind, size: 0.55, on: "anvil", arrive: "set", seconds: 0.4 };
  return { kind, size: 0.6, on: "anvil", arrive: "slide", seconds: 0.32 };
}
/** A clock laid on the ground round the item, 12 away from the viewer's side of the bench: the angle of an hour, in
 *  radians round from +z (6 o'clock) toward +x. */
export const clockAngle = (hour: number) => ((6 - hour) * Math.PI) / 6;
/** J: "if I were viewing at 8 o clock view sun would be 6 directly in front of its face maybe or 5 o clock". */
export const VIEW_HOUR = 8, SUN_HOUR = 5.5, FACE_HOUR = 6;
/**
 * Where an arriving item is, `t` seconds after it was called (0 → 1 = resting): a drop falls and bounces twice, a set
 * comes down and settles with a small give, a slide comes in from the right and eases to a stop.
 * Returns its offset from its resting place in blocks, and a small tilt (radians) that dies away.
 */
export function arriveAt(b: Bench, t: number): { dx: number; dy: number; tilt: number; done: boolean } {
  const u = Math.max(0, Math.min(1, t / b.seconds));
  if (u >= 1) return { dx: 0, dy: 0, tilt: 0, done: true };
  if (b.arrive === "drop") {
    /* Falls for the first 55 %, then two bounces, each a third of the last. */
    if (u < 0.55) { const f = u / 0.55; return { dx: 0, dy: 1.1 * (1 - f * f), tilt: 0.5 * (1 - f), done: false }; }
    const r = (u - 0.55) / 0.45, hop = r < 0.6 ? r / 0.6 : (r - 0.6) / 0.4, high = r < 0.6 ? 0.16 : 0.05;
    return { dx: 0, dy: high * 4 * hop * (1 - hop), tilt: 0.12 * (1 - r), done: false };
  }
  if (b.arrive === "set") { const e = 1 - Math.pow(1 - u, 3); return { dx: 0, dy: 0.5 * (1 - e) + (u > 0.7 ? -0.015 * Math.sin(((u - 0.7) / 0.3) * Math.PI) : 0), tilt: 0, done: false }; }
  const e = 1 - Math.pow(1 - u, 3);
  return { dx: 1.6 * (1 - e), dy: 0, tilt: 0, done: false };
}

/* ---------- the live animation map ---------- */
/** One icon a family of moves (J: "all types of walking would be 1 walk icon please"). */
export type NodeId = "idle" | "walk" | "run" | "turn" | "swim" | "fly" | "climb" | "jump" | "threat" | "attack" | "hurt" | "death" | "feed" | "groom" | "rest" | "other";
export type Group = "about" | "fight" | "living";
export const NODES: Record<NodeId, { label: string; icon: string; group: Group }> = {
  idle: { label: "Standing", icon: "idle", group: "about" },
  walk: { label: "Walking (every walk, creep, start and stop)", icon: "walk", group: "about" },
  run: { label: "Running", icon: "run", group: "about" },
  turn: { label: "Turning", icon: "turn", group: "about" },
  swim: { label: "Swimming", icon: "swim", group: "about" },
  fly: { label: "Flying", icon: "fly", group: "about" },
  climb: { label: "Climbing", icon: "climb", group: "about" },
  jump: { label: "Jumping", icon: "bound", group: "about" },
  threat: { label: "Threatening", icon: "roar", group: "fight" },
  attack: { label: "Attacking", icon: "attack", group: "fight" },
  hurt: { label: "Hurt", icon: "hurt", group: "fight" },
  death: { label: "Dying", icon: "death", group: "fight" },
  feed: { label: "Feeding", icon: "eat", group: "living" },
  groom: { label: "Small habits", icon: "groom", group: "living" },
  rest: { label: "Resting", icon: "sleep", group: "living" },
  other: { label: "Its own moves", icon: "move", group: "living" },
};
const FAMILY: Record<string, NodeId> = { start: "walk", stop: "walk", sneak: "walk", back: "walk", side: "walk", react: "hurt" };
/** The icon a kind of move (`courseRules.ts` `Kind`) lights. */
export const nodeOf = (kind: string): NodeId => FAMILY[kind] ?? (kind in NODES ? (kind as NodeId) : "other");

export type MapLeg = { kind: string; label: string; at: number; seconds: number };
export type MapNode = { id: NodeId; moves: number; seconds: number; /** every move it stands for, for the hover */ names: string[]; /** where each of its moves begins on the time line */ starts: number[] };
export type MapEdge = { a: NodeId; b: NodeId; n: number };
/** The icons a course lights and the lines between them (one move following another). */
export function mapOf(legs: readonly MapLeg[]): { nodes: MapNode[]; edges: MapEdge[] } {
  const nodes = new Map<NodeId, MapNode>(), edges = new Map<string, MapEdge>();
  let last: NodeId | null = null;
  for (const l of legs) {
    const id = nodeOf(l.kind);
    const n = nodes.get(id) ?? nodes.set(id, { id, moves: 0, seconds: 0, names: [], starts: [] }).get(id)!;
    n.moves++; n.seconds += l.seconds; n.starts.push(l.at);
    if (!n.names.includes(l.label)) n.names.push(l.label);
    if (last && last !== id) { const [a, b] = last < id ? [last, id] : [id, last]; const k = `${a}|${b}`; const e = edges.get(k) ?? edges.set(k, { a, b, n: 0 }).get(k)!; e.n++; }
    last = id;
  }
  return { nodes: [...nodes.values()], edges: [...edges.values()] };
}

const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const crosses = (p: number[], q: number[], r: number[], s: number[]) => {
  const d = (a: number[], b: number[], c: number[]) => (b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!);
  return d(p, q, r) * d(p, q, s) < 0 && d(r, s, p) * d(r, s, q) < 0;
};
export type Layout = { pos: Record<string, [number, number]>; score: number; crossings: number; tries: number; groups: Group[] };
/**
 * Where each icon sits, in a box 1 wide and `tall` high. J: "I want the animation map to be well mapped multiple
 * attempts of the layout of the icons make it grouped intelligently and cleverly you can simulate dozens of attempts".
 *
 * Every try keeps a family together: the three groups (getting about, the fight, living) each take a column, in a tried
 * order, and the icons of a group a tried order down it, each column bowed or staggered a little so a line does not
 * run through an icon it passes. A try is scored by the lines it makes: the fewer cross and the shorter the busy ones, the
 * better; the best of `tries` is kept. The same moves always give the same map.
 */
export function layMap(nodes: readonly MapNode[], edges: readonly MapEdge[], tries = 64, tall = 0.62): Layout {
  const groups = (["about", "fight", "living"] as Group[]).filter((g) => nodes.some((n) => NODES[n.id].group === g));
  if (!nodes.length) return { pos: {}, score: 0, crossings: 0, tries: 0, groups };
  const rand = rng(nodes.length * 7919 + edges.reduce((s, e) => s + e.n * (e.a.length + e.b.length), 0));
  const shuffle = <T,>(a: readonly T[]) => { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [o[i], o[j]] = [o[j]!, o[i]!]; } return o; };
  let best: Layout | null = null;
  for (let t = 0; t < Math.max(1, tries); t++) {
    const order = t === 0 ? groups : shuffle(groups);
    const pos: Record<string, [number, number]> = {};
    order.forEach((g, gi) => {
      const mine = nodes.filter((n) => NODES[n.id].group === g);
      const list = t === 0 ? mine : shuffle(mine);
      const cx = order.length === 1 ? 0.5 : 0.14 + (gi * 0.72) / (order.length - 1);
      /* A long family takes two staggered files, so its icons keep their room. */
      const files = list.length > 5 ? 2 : 1, per = Math.ceil(list.length / files);
      list.forEach((n, i) => {
        const f = Math.floor(i / per), k = i % per, inFile = f === files - 1 ? list.length - per * f : per;
        const y = inFile === 1 ? tall / 2 : tall * (0.1 + (0.8 * k) / (inFile - 1));
        const bow = Math.sin((Math.PI * (k + 0.5)) / inFile) * 0.035 * (gi === 0 ? -1 : gi === order.length - 1 ? 1 : 0) + (gi > 0 && gi < order.length - 1 ? (k % 2 ? 0.032 : -0.032) : 0);
        pos[n.id] = [cx + (files === 2 ? (f ? 0.075 : -0.075) : 0) + bow, y + (files === 2 && f ? tall * 0.04 : 0)];
      });
    });
    let cost = 0, cross = 0;
    for (const e of edges) { const a = pos[e.a]!, b = pos[e.b]!; cost += Math.hypot(a[0] - b[0], a[1] - b[1]) * e.n; }
    for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
      const e = edges[i]!, f = edges[j]!;
      if (e.a === f.a || e.a === f.b || e.b === f.a || e.b === f.b) continue;
      if (crosses(pos[e.a]!, pos[e.b]!, pos[f.a]!, pos[f.b]!)) cross++;
    }
    /* A line that runs through an icon it does not belong to reads as two lines: counted like a crossing. */
    let through = 0;
    for (const e of edges) { const a = pos[e.a]!, b = pos[e.b]!, vx = b[0] - a[0], vy = b[1] - a[1], len2 = vx * vx + vy * vy || 1e-9;
      for (const n of nodes) { if (n.id === e.a || n.id === e.b) continue; const q = pos[n.id]!, u = Math.max(0, Math.min(1, ((q[0] - a[0]) * vx + (q[1] - a[1]) * vy) / len2)); if (Math.hypot(q[0] - a[0] - u * vx, q[1] - a[1] - u * vy) < 0.045) through++; } }
    cross += through;
    const score = cost + cross * 0.9;
    if (!best || score < best.score - 1e-9) best = { pos, score, crossings: cross, tries: 0, groups: order };
  }
  best!.tries = Math.max(1, tries);
  return best!;
}

/** The words a dragged time-line chip carries into a prompt: the mob, the move and the second, so the Builder knows
 *  what and when a note is about. */
export const chipWords = (says: string) => `[${says}] `;
