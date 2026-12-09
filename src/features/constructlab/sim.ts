/**
 * 🐂 CONSTRUCTLAB: the destruction loop, a side slice down the middle of the bull's run (no imports: Node tests it).
 *
 * The rules are the mod's (RageBull.java): it moves a steady speed a tick, a block goes when its centre is inside the
 * round tunnel and the nose has reached it, air / unbreakable blocks are skipped, a share of broken blocks throws
 * debris, mobs in its box are hit, then re-hit no sooner than `hitAgain` ticks, and thrown forward, aside and up.
 * Sand and gravel fall like in Minecraft. What the mod does not have yet ("new" settings) is added on top:
 * explosions by Minecraft's own ray rule (power, block blast resistance, 0.3 steps), fire, a hardness limit,
 * debris that lands as blocks, digging below the hooves.
 *
 * x runs along the bull's path from the player's feet (blocks); y is up, row 0 is bedrock.
 */

export type Mat = { id: number; name: string; fill: string; hard: number; resist: number; falls?: boolean; burns?: boolean };

export const MATS: Mat[] = [
  { id: 0, name: "air", fill: "", hard: 0, resist: 0 },
  { id: 1, name: "grass", fill: "#4f9a3a", hard: 0.6, resist: 0.6, burns: true },
  { id: 2, name: "dirt", fill: "#7a5536", hard: 0.5, resist: 0.5 },
  { id: 3, name: "stone", fill: "#7c7c80", hard: 1.5, resist: 6 },
  { id: 4, name: "deepslate", fill: "#4a4a52", hard: 3, resist: 6 },
  { id: 5, name: "granite", fill: "#9a6b58", hard: 1.5, resist: 6 },
  { id: 6, name: "andesite", fill: "#8a8b8c", hard: 1.5, resist: 6 },
  { id: 7, name: "gravel", fill: "#857a74", hard: 0.6, resist: 0.6, falls: true },
  { id: 8, name: "sand", fill: "#d8c98f", hard: 0.5, resist: 0.5, falls: true },
  { id: 9, name: "coal ore", fill: "#2b2b2e", hard: 3, resist: 3 },
  { id: 10, name: "iron ore", fill: "#c9a68a", hard: 3, resist: 3 },
  { id: 11, name: "copper ore", fill: "#c06a3c", hard: 3, resist: 3 },
  { id: 12, name: "gold ore", fill: "#f2cf3a", hard: 3, resist: 3 },
  { id: 13, name: "redstone ore", fill: "#d8262a", hard: 3, resist: 3 },
  { id: 14, name: "diamond ore", fill: "#4fe3e0", hard: 3, resist: 3 },
  { id: 15, name: "obsidian", fill: "#24163a", hard: 50, resist: 1200 },
  { id: 16, name: "bedrock", fill: "#2a2a2a", hard: -1, resist: 3600000 },
];

export type SimValues = import("./model").Values;

export type Bit = { x: number; y: number; vx: number; vy: number; mat: number; life: number; lands: boolean };
export type Mob = { kind: "zombie" | "cow" | "skeleton"; x: number; y: number; z: number; vx: number; vy: number; vz: number; hp: number; until: number; burn: number; dead: number };

export type Scene = {
  W: number;
  H: number;
  floor: number;
  grid: Uint8Array;
  /** Ticks each burning cell has left (index as grid). */
  fire: Map<number, number>;
  lights: { x: number; y: number; left: number }[];
  bits: Bit[];
  falling: { x: number; y: number; vy: number; mat: number }[];
  mobs: Mob[];
  blasts: { x: number; y: number; r: number; age: number }[];
  /** The bull's middle, along x. */
  bx: number;
  tick: number;
  stopped: number;
  broken: number;
  brokenByBlast: number;
  hits: number;
  done: boolean;
  /** Inputs the loop was built from. */
  p: Params;
  rand: () => number;
  next: number;
  nextLight: number;
  nextBlast: number;
  cuts: { along: number; x: number; y: number }[];
};

export type Params = {
  speed: number;
  run: number;
  ticks: number;
  spawn: number;
  nose: number;
  rump: number;
  height: number;
  v: SimValues;
  seed: number;
};

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 1D noise from a seed: 0..1. */
function noise1(seed: number, x: number) {
  const h = (i: number) => { const r = rng(seed * 7919 + i * 104729); return r(); };
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}

const at = (s: Pick<Scene, "W">, x: number, y: number) => y * s.W + x;
export function cell(s: Scene, x: number, y: number) {
  if (x < 0 || x >= s.W || y < 0 || y >= s.H) return y < 0 ? 16 : 0;
  return s.grid[at(s, x, y)] ?? 0;
}
const solid = (s: Scene, x: number, y: number) => cell(s, Math.floor(x), Math.floor(y)) !== 0;

/** A natural hillside where the bull will hit it: grass, dirt, stone with granite and andesite, gravel and sand pockets, ores by depth, deepslate deep, bedrock. */
export function terrain(W: number, H: number, floor: number, wallX: number, seed: number) {
  const grid = new Uint8Array(W * H);
  const r = rng(seed);
  const top: number[] = [];
  const hill = H - floor - 5;
  for (let x = 0; x < W; x++) {
    let h = floor;
    if (x >= wallX) {
      const t = Math.min(1, (x - wallX) / (5 + 4 * noise1(seed, 3)));
      h = floor + Math.round(Math.pow(t, 0.55) * hill * (0.78 + 0.22 * noise1(seed + 1, x / 9)) + (noise1(seed + 2, x / 3) - 0.5) * 3);
    } else h = floor + Math.round((noise1(seed + 3, x / 5) - 0.5) * 0.9);
    top.push(Math.min(H - 2, Math.max(1, h)));
  }
  /* Blobs: pockets of rock kinds and ores, picked by how deep they sit. */
  const blobs: { x: number; y: number; r: number; m: number }[] = [];
  const count = Math.round(W * H / 55);
  for (let i = 0; i < count; i++) {
    const x = r() * W, y = r() * H, deep = floor + 6 - y;
    const roll = r();
    let m = roll < 0.18 ? 5 : roll < 0.34 ? 6 : roll < 0.42 ? 7 : roll < 0.62 ? 9 : roll < 0.74 ? 10 : roll < 0.82 ? 11 : 3;
    if (deep > 8 && r() < 0.25) m = r() < 0.5 ? 13 : 14;
    if (deep > 4 && r() < 0.08) m = 12;
    if (r() < 0.012) m = 15;
    const size = m === 5 || m === 6 || m === 7 ? 1.2 + r() * 2.4 : 0.6 + r() * 1.1;
    blobs.push({ x, y, r: size, m });
  }
  for (let x = 0; x < W; x++) {
    const t = top[x]!;
    for (let y = 0; y < t; y++) {
      const below = t - 1 - y;
      let m = below === 0 ? 1 : below <= 2 + Math.round(noise1(seed + 4, x / 4) * 2) ? 2 : y < floor - 6 + Math.round(noise1(seed + 5, x / 6) * 3) ? 4 : 3;
      if (below === 0 && x >= wallX && noise1(seed + 6, x / 7) > 0.83) m = 8;
      if (m === 3 || m === 4) for (const b of blobs) if ((x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2 < b.r * b.r) { m = b.m; break; }
      if (y === 0) m = 16;
      grid[y * W + x] = m;
    }
  }
  return { grid, top };
}

/**
 * The loop's scene. `t` is the run from model.track (speed, ticks, spawn, nose, rump), `v` every setting's value.
 */
export function makeScene(t: { speed: number; run: number; ticks: number; spawn: number; travelled: number; size: { nose: number; rump: number; height: number }; tunnelEnd: number }, v: SimValues, seed = 7): Scene {
  const D = Math.max(2, v.diameter), depth = Math.max(0, Math.round(v.depth ?? 0));
  const floor = 8 + depth + 4;
  const H = Math.max(floor + D + 10, floor + Math.ceil(t.size.height) + 8, 44);
  const blast = v.explosive > 0 ? Math.ceil(v.explosive * 2.2) : 0;
  const W = Math.min(420, Math.ceil(t.tunnelEnd + blast + 18));
  const wallX = Math.round(t.spawn + t.size.nose + 7);
  const { grid } = terrain(W, H, floor, wallX, seed);
  const rand = rng(seed * 31 + 5);
  /* The tunnel cut, in the order the nose reaches it (RageBull.planTunnel, the middle slice: across = 0). */
  const R = D / 2, low = floor - depth, axisY = low + R - 1;
  const end = t.spawn + t.travelled + t.size.nose + 0.5;
  const cuts: Scene["cuts"] = [];
  for (let x = 0; x < W; x++) {
    const along = x + 0.5;
    if (along < 1 || along > end) continue;
    for (let y = low; y <= low + D; y++) {
      const up = y + 0.5 - axisY;
      if (up * up <= R * R && y >= 0 && y < H) cuts.push({ along, x, y });
    }
  }
  cuts.sort((a, b) => a.along - b.along || a.y - b.y);
  const mobs: Mob[] = [
    { kind: "zombie", x: t.spawn + t.size.nose + 3, y: floor, z: 0, vx: 0, vy: 0, vz: 0, hp: 20, until: -1, burn: 0, dead: 0 },
    { kind: "skeleton", x: t.spawn + t.size.nose + 5.5, y: floor, z: 1, vx: 0, vy: 0, vz: 0, hp: 20, until: -1, burn: 0, dead: 0 },
  ];
  /* A cow grazing on the hill top, over where the tunnel goes. */
  const cx = Math.min(W - 3, wallX + 14);
  let cy = H - 1; while (cy > 0 && grid[(cy - 1) * W + cx] === 0) cy--;
  mobs.push({ kind: "cow", x: cx + 0.5, y: cy, z: 0, vx: 0, vy: 0, vz: 0, hp: 10, until: -1, burn: 0, dead: 0 });
  return {
    W, H, floor, grid, fire: new Map(), lights: [], bits: [], falling: [], mobs, blasts: [],
    bx: t.spawn, tick: 0, stopped: -1, broken: 0, brokenByBlast: 0, hits: 0, done: false,
    p: { speed: t.speed, run: t.run, ticks: t.ticks, spawn: t.spawn, nose: t.size.nose, rump: t.size.rump, height: t.size.height, v, seed },
    rand, next: 0, nextLight: 3, nextBlast: v.blastEvery > 0 ? v.blastEvery : Infinity, cuts,
  };
}

function breakable(s: Scene, m: number) {
  const mat = MATS[m]!;
  return m !== 0 && mat.hard >= 0 && mat.hard <= s.p.v.hardness;
}

function throwBits(s: Scene, x: number, y: number, m: number, out: number, dirX: number, dirY: number) {
  const v = s.p.v, r = s.rand;
  if (r() >= v.debrisShare * v.debrisChance) return;
  const n = Math.max(0, Math.round(v.debrisCount));
  for (let i = 0; i < n; i++) {
    const sp = (v.debrisThrow + out) * (0.4 + r() * 0.8);
    s.bits.push({
      x: x + 0.5 + (r() - 0.5) * 0.6, y: y + 0.5 + (r() - 0.5) * 0.6,
      vx: dirX * sp + (r() - 0.5) * sp, vy: dirY * sp + (r() - 0.3) * sp,
      mat: m, life: (v.debrisLands >= 0.5 && i === 0 ? 200 : 30) + Math.floor(r() * 30), lands: v.debrisLands >= 0.5 && i === 0,
    });
  }
}

function burnAt(s: Scene, x: number, y: number) {
  if (cell(s, x, y) === 0 && cell(s, x, y - 1) !== 0) s.fire.set(at(s, x, y), 60 + Math.floor(s.rand() * 80));
}

/** Minecraft's explosion, in this slice: rays out from the middle, each with power × (0.7..1.3) that every 0.3-block step loses 0.225 and (blast resistance + 0.3) × 0.3 inside a block. */
export function explode(s: Scene, cx: number, cy: number, power: number) {
  if (!(power > 0)) return 0;
  const hit = new Set<number>();
  const rays = 96;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
    let left = power * (0.7 + s.rand() * 0.6), x = cx, y = cy;
    while (left > 0) {
      const ix = Math.floor(x), iy = Math.floor(y);
      if (ix < 0 || ix >= s.W || iy < 0 || iy >= s.H) break;
      const m = s.grid[at(s, ix, iy)]!;
      if (m !== 0) left -= (MATS[m]!.resist + 0.3) * 0.3;
      if (left > 0 && m !== 0 && breakable(s, m)) hit.add(at(s, ix, iy));
      x += dx * 0.3; y += dy * 0.3; left -= 0.22500001;
    }
  }
  for (const k of hit) {
    const x = k % s.W, y = Math.floor(k / s.W), m = s.grid[k]!;
    s.grid[k] = 0;
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) || 1;
    throwBits(s, x, y, m, 0.12 * power, (x + 0.5 - cx) / d, (y + 0.5 - cy) / d + 0.4);
  }
  if (s.p.v.fire >= 0.5) for (const k of hit) if (s.rand() < 1 / 3) burnAt(s, k % s.W, Math.floor(k / s.W));
  /* Mobs: impact falls off to nothing at twice the power; damage = (i² + i) / 2 × 7 × 2 × power + 1. */
  for (const mob of s.mobs) {
    if (mob.dead) continue;
    const dx = mob.x - cx, dy = mob.y + 0.9 - cy, d = Math.hypot(dx, dy, mob.z);
    const i = 1 - d / (power * 2);
    if (i <= 0) continue;
    mob.hp -= ((i * i + i) / 2) * 7 * power * 2 + 1;
    const n = d || 1;
    mob.vx += (dx / n) * i; mob.vy += (dy / n) * i + 0.2 * i; mob.vz += (mob.z / n) * i;
  }
  s.blasts.push({ x: cx, y: cy, r: power * 1.6, age: 0 });
  s.broken += hit.size;
  s.brokenByBlast += hit.size;
  return hit.size;
}

/** One game tick (1/20 s). */
export function step(s: Scene) {
  const v = s.p.v, R = Math.max(2, v.diameter) / 2, depth = Math.max(0, Math.round(v.depth ?? 0));
  const axisY = s.floor - depth + R - 1;
  s.tick++;
  if (s.stopped < 0) {
    s.bx += s.p.speed;
    const reach = s.bx + s.p.nose + 0.5;
    /* carve */
    while (s.next < s.cuts.length && s.cuts[s.next]!.along <= reach) {
      const c = s.cuts[s.next++]!;
      const m = cell(s, c.x, c.y);
      if (!breakable(s, m)) continue;
      s.grid[at(s, c.x, c.y)] = 0;
      s.broken++;
      throwBits(s, c.x, c.y, m, 0, 0.6, 0.5);
      if (v.fire >= 0.5 && s.rand() < 0.06) burnAt(s, c.x, c.y);
    }
    /* trample: the box from its rump to past its nose, the tunnel circle across */
    for (const mob of s.mobs) {
      if (mob.dead) continue;
      const along = mob.x - s.bx, up = mob.y + 0.9 - axisY;
      if (along < -s.p.rump || along > s.p.nose + 1 || mob.z * mob.z + up * up > (R + 0.5) ** 2) continue;
      if (s.tick < mob.until) continue;
      mob.until = s.tick + v.hitAgain;
      mob.hp -= v.damage;
      s.hits++;
      const kb = v.knockback;
      mob.vx = v.flingForward * kb;
      mob.vz = (mob.z >= 0 ? 1 : -1) * v.flingSide * kb;
      mob.vy = v.flingUp * kb;
      if (v.mobFire >= 0.5) mob.burn = 160;
    }
    /* lights down the tunnel behind it */
    if (v.afterglow > 0) for (const behind = reach - s.p.nose - s.p.rump; s.nextLight <= behind; s.nextLight += Math.max(1, v.lightEvery)) {
      for (const h of [2, R - 1 + 4]) s.lights.push({ x: s.nextLight, y: s.floor + h, left: Math.round(v.afterglow * 20) });
    }
    /* blasts along the way */
    const gone = s.bx - s.p.spawn;
    while (gone >= s.nextBlast && s.nextBlast < s.p.run) { explode(s, s.bx + s.p.nose, axisY, v.explosive > 0 ? v.explosive : 0); s.nextBlast += v.blastEvery; }
    if (gone >= s.p.run - 1e-9) {
      s.stopped = 0;
      if (v.explosive > 0) explode(s, s.bx + s.p.nose, axisY, v.explosive);
    }
  } else s.stopped++;

  /* sand and gravel fall */
  for (let y = 1; y < s.H; y++) for (let x = 0; x < s.W; x++) {
    const m = s.grid[at(s, x, y)]!;
    if (MATS[m]!.falls && s.grid[at(s, x, y - 1)] === 0) { s.grid[at(s, x, y)] = 0; s.falling.push({ x, y, vy: 0, mat: m }); }
  }
  for (const f of s.falling) {
    f.vy = (f.vy - 0.04) * 0.98;
    const ny = f.y + f.vy;
    if (solid(s, f.x, ny) || ny < 1) { const y = Math.floor(ny) + 1; if (y < s.H && cell(s, f.x, y) === 0) s.grid[at(s, f.x, y)] = f.mat; f.mat = -1; }
    else f.y = ny;
  }
  s.falling = s.falling.filter((f) => f.mat >= 0);

  /* debris */
  for (const b of s.bits) {
    b.vy -= 0.04; b.vx *= 0.98; b.vy *= 0.98;
    const nx = b.x + b.vx, ny = b.y + b.vy;
    if (solid(s, nx, ny)) {
      if (b.lands && solid(s, b.x, ny) && !solid(s, b.x, b.y)) { s.grid[at(s, Math.floor(b.x), Math.floor(b.y))] = b.mat; b.life = 0; continue; }
      b.vx *= -0.3; b.vy *= -0.3;
      if (b.lands) continue;
      b.life -= 4;
    } else { b.x = nx; b.y = ny; }
    b.life--;
    if (b.y < 0 || b.x < 0 || b.x > s.W) b.life = 0;
  }
  s.bits = s.bits.filter((b) => b.life > 0);

  /* mobs: gravity 0.08, drag 0.98, as Minecraft's living things */
  for (const mob of s.mobs) {
    if (mob.dead) { mob.dead++; continue; }
    mob.vy -= 0.08;
    mob.vx *= 0.91; mob.vz *= 0.91; mob.vy *= 0.98;
    const nx = mob.x + mob.vx;
    if (!solid(s, nx, mob.y + 0.5)) mob.x = nx; else mob.vx = 0;
    const ny = mob.y + mob.vy;
    if (mob.vy < 0 && solid(s, mob.x, ny)) { mob.y = Math.floor(ny) + 1; mob.vy = 0; mob.vx *= 0.6; mob.vz *= 0.6; }
    else mob.y = ny;
    mob.z += mob.vz;
    if (s.fire.has(at(s, Math.floor(mob.x), Math.floor(mob.y)))) mob.burn = Math.max(mob.burn, 100);
    if (mob.burn > 0) { mob.burn--; if (mob.burn % 20 === 0) mob.hp -= 1; }
    if (mob.hp <= 0 || mob.y < -4) mob.dead = 1;
  }

  for (const [k, left] of s.fire) { if (left <= 1 || s.grid[k - s.W] === 0) s.fire.delete(k); else s.fire.set(k, left - 1); }
  for (const l of s.lights) l.left--;
  s.lights = s.lights.filter((l) => l.left > 0);
  for (const b of s.blasts) b.age++;
  s.blasts = s.blasts.filter((b) => b.age < 14);
  if (s.stopped >= Math.max(0, v.fade) + 50 && !s.bits.length && !s.falling.length) s.done = true;
}

/** Plays a whole loop at once (the tests). */
export function runAll(s: Scene, cap = 6000) {
  while (!s.done && s.tick < cap) step(s);
  return s;
}
