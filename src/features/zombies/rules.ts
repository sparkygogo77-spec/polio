/**
 * 🧟 ZOMBIES (J, 11 Dec 2026: "I want my bo3 zombies mechanics in the game, i want zombies to move with varying speed"):
 * the round mode's rules, one source for the Builder's sandbox and the Lantern Ring mod (which mirrors these lines in
 * ZombieRules.java). Every number comes from `zombies.json` (passed in as `n`), never written here, so a slider J moves
 * changes the game and the Builder the same way. Report and sources: handovers/open/zombies.md.
 *
 * No imports, so Node 24 runs it directly (tests/zombies-rules.mjs). The JSON is loaded by `index.ts`.
 */

/* ---------- the numbers file's shape ---------- */
export type Tier = "crawl" | "shamble" | "walk" | "run" | "sprint" | "super_sprint";
export type TierInfo = { blocks_per_s: number; clips: string[] };
export type ZombieNumbers = {
  rounds: {
    health_start: number; health_add: number; health_mult_from: number; health_mult: number; health_cap: number;
    base_count: number; per_player: number; solo_share: number; count_div: number; count_mult_from: number; count_round_mult: number;
    early_solo: number[]; early_coop: number[]; alive_max: number;
    spawn_gap: number; spawn_gap_mult: number; spawn_gap_min: number; pause_between: number;
  };
  speed: {
    per_round: number; roll_width: number; walk_up_to: number; run_up_to: number; spread: number;
    tiers: Record<Tier, TierInfo>; shamble_share: number; super_sprint_on: boolean; super_sprint_share: number; tier_up_on_noise: number;
  };
  points: { hit: number; kill: number; kill_head: number; kill_melee: number; board: number; board_cap_per_round: number; start: number };
  player: { health: number; swipe: number; regen_after: number; regen_per_s: number };
  barricade: { boards: number; tear_every: number; repair_every: number };
  drops: { first_at: number; per_extra_player: number; bar_mult: number; max_per_round: number; kinds: string[]; lasts_s: number; stays_s: number };
  /** 🧟 ZOMBIEMOD: one zombie's reach and swipe pace, each leg's share of its health, the rise out of the ground, where a shot counts as head or legs (share of its height). */
  zombie: { reach: number; swipe_every: number; leg_share: number; rise_s: number; head_from: number; legs_below: number };
  /** 🧟 ZOMBIEMOD: the gun every player starts with: 🔫 GUN1911's card numbers, plus its reload time and clip order. */
  start_gun: Weapon & { card: string; reload_s: number; reload_clips: string[] };
};
/** The gun card's `weapon` block (🔫 GUN1911's cards: creatures/gun1911/gun1911_<T>.card.json). */
export type Weapon = {
  magazine: number; reserve: number; damage: number; damage_min: number;
  falloff_start_blocks: number; falloff_end_blocks: number; headshot_x: number; sound_range_blocks: number; rpm_max?: number;
};

/* ---------- rounds ---------- */
/** A zombie's health on round r: +health_add a round, then ×(1 + health_mult) a round from health_mult_from; never past the cap. */
export function health(r: number, n: ZombieNumbers): number {
  const R = n.rounds;
  let h = R.health_start;
  for (let i = 2; i <= r; i++) {
    const next = i >= R.health_mult_from ? h + Math.floor(h * R.health_mult) : h + R.health_add;
    if (next > R.health_cap) return h; /* keep the last good value (BO3's overflow guard) */
    h = next;
  }
  return h;
}

/** How many zombies round r sends in all, for this many players. */
export function count(r: number, players: number, n: ZombieNumbers): number {
  const R = n.rounds;
  const p = Math.max(1, Math.floor(players));
  let mult = Math.max(1, r / R.count_div);
  if (r >= R.count_mult_from) mult *= r * R.count_round_mult;
  let max = R.base_count + (p === 1 ? Math.floor(R.solo_share * R.per_player * mult) : Math.floor((p - 1) * R.per_player * mult));
  const early = p === 1 ? R.early_solo : R.early_coop;
  if (r >= 1 && r <= early.length) max = Math.floor(max * (early[r - 1] ?? 1));
  return max;
}

/** Seconds between two spawns on round r: ×spawn_gap_mult a round from round 2, never under spawn_gap_min. */
export function spawnGap(r: number, n: ZombieNumbers): number {
  const R = n.rounds;
  let g = R.spawn_gap;
  for (let i = 2; i <= r; i++) if (g > R.spawn_gap_min) g *= R.spawn_gap_mult;
  return Math.max(R.spawn_gap_min, g);
}

/* ---------- speeds ---------- */
/** The round's speed number (round × per_round). */
export const speedNumber = (r: number, n: ZombieNumbers) => r * n.speed.per_round;

/** Walk, run or sprint for a speed number. */
export function tierOf(v: number, n: ZombieNumbers): "walk" | "run" | "sprint" {
  return v <= n.speed.walk_up_to ? "walk" : v <= n.speed.run_up_to ? "run" : "sprint";
}

/** The exact share of walk, run and sprint on round r (every whole roll in [speed number, + roll_width) equally likely). */
export function tierMix(r: number, n: ZombieNumbers): Record<"walk" | "run" | "sprint", number> {
  const base = speedNumber(r, n), w = n.speed.roll_width;
  const mix = { walk: 0, run: 0, sprint: 0 };
  for (let v = base; v < base + w; v++) mix[tierOf(v, n)] += 1 / w;
  return mix;
}

/** A seeded random source (mulberry32), so a test or a replay gets the same zombies every time. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type ZombieRoll = { roll: number; tier: Tier; speed: number; clip: string };

/** One zombie's own speed when it spawns on round r: its roll, tier, blocks a second (± spread) and its walk variant. */
export function rollZombie(r: number, rand: () => number, n: ZombieNumbers): ZombieRoll {
  const S = n.speed;
  const roll = speedNumber(r, n) + Math.floor(rand() * S.roll_width);
  let tier: Tier = tierOf(roll, n);
  if (tier === "walk" && rand() < S.shamble_share) tier = "shamble";
  if (tier === "sprint" && S.super_sprint_on && rand() < S.super_sprint_share) tier = "super_sprint";
  return withTier(tier, rand, n, roll);
}

/** A zombie set to a tier (also used when its legs go: crawl). */
export function withTier(tier: Tier, rand: () => number, n: ZombieNumbers, roll = 0): ZombieRoll {
  const info = n.speed.tiers[tier];
  const speed = info.blocks_per_s * (1 + (rand() * 2 - 1) * n.speed.spread);
  const clip = info.clips[Math.floor(rand() * info.clips.length) % info.clips.length] ?? tier;
  return { roll, tier, speed: Math.round(speed * 1000) / 1000, clip };
}

/** The speed band a tier's zombies stay inside. */
export function tierBand(tier: Tier, n: ZombieNumbers): [number, number] {
  const b = n.speed.tiers[tier].blocks_per_s;
  return [b * (1 - n.speed.spread), b * (1 + n.speed.spread)];
}

/* ---------- the gun ---------- */
/** Damage at a distance: full to falloff start, a straight line down to damage_min at falloff end, then flat. */
export function damageAt(dist: number, w: Weapon, head = false): number {
  const a = w.falloff_start_blocks, b = w.falloff_end_blocks;
  const t = dist <= a ? 0 : dist >= b ? 1 : (dist - a) / Math.max(1e-9, b - a);
  const d = w.damage + (w.damage_min - w.damage) * t;
  return Math.round(d * (head ? w.headshot_x : 1) * 100) / 100;
}

/** Whether a shot is heard this far away (the zombie then turns toward it). */
export const heard = (dist: number, w: Weapon) => dist <= w.sound_range_blocks;

/** Shots it takes to kill `hp` at `dmg` a shot. */
export const shotsToKill = (hp: number, dmg: number) => Math.ceil(hp / Math.max(1e-9, dmg));

/* ---------- a shot on a zombie's body (🧟 ZOMBIEMOD) ---------- */
export type Part = "head" | "body" | "leg_l" | "leg_r";
/** The part a shot lands on, from how far up the zombie it lands (0 feet, 1 top) and its side (below 0 = its left). */
export function partAt(share: number, side: number, n: ZombieNumbers): Part {
  return share >= n.zombie.head_from ? "head" : share < n.zombie.legs_below ? (side < 0 ? "leg_l" : "leg_r") : "body";
}
export type Body = { hp: number; legL: number; legR: number; crawling: boolean };
/** A new zombie's body: its round's health, each leg leg_share of it. */
export function freshBody(hp: number, n: ZombieNumbers): Body {
  const leg = Math.round(hp * n.zombie.leg_share * 100) / 100;
  return { hp, legL: leg, legR: leg, crawling: false };
}
/** One shot: the body loses the damage, a leg too when hit there; both legs gone and it crawls. The points it earns: a kill's (head or body) or a hit's. */
export function shotOn(b: Body, part: Part, dmg: number, n: ZombieNumbers, double = false): { killed: boolean; points: number; legsLost: boolean } {
  b.hp = Math.max(0, Math.round((b.hp - dmg) * 100) / 100);
  if (part === "leg_l") b.legL = Math.max(0, Math.round((b.legL - dmg) * 100) / 100);
  if (part === "leg_r") b.legR = Math.max(0, Math.round((b.legR - dmg) * 100) / 100);
  const killed = b.hp <= 0;
  let legsLost = false;
  if (!killed && !b.crawling && b.legL <= 0 && b.legR <= 0) { b.crawling = true; legsLost = true; }
  const points = pointsFor(killed ? (part === "head" ? "kill_head" : "kill") : "hit", n, double);
  return { killed, points, legsLost };
}

/** A reload: what moves from the reserve into the magazine. [magazine, reserve] after. */
export function reloadInto(mag: number, reserve: number, size: number): [number, number] {
  const take = Math.max(0, Math.min(size - mag, reserve));
  return [mag + take, reserve - take];
}
/** The reload's clips in order: the slide is only let go when it was locked back (the magazine ran dry). */
export function reloadClips(locked: boolean, n: ZombieNumbers): string[] {
  return n.start_gun.reload_clips.filter((c) => locked || c !== "slide_release");
}

/* ---------- points ---------- */
export type PointEvent = "hit" | "kill" | "kill_head" | "kill_melee" | "board";
export function pointsFor(e: PointEvent, n: ZombieNumbers, double = false): number {
  return n.points[e] * (double ? 2 : 1);
}
/** Spend points: the new total, or null when there are not enough (never below 0). */
export const spend = (have: number, cost: number): number | null => (cost <= have ? have - cost : null);

/* ---------- the player ---------- */
export type PlayerState = { hp: number; maxHp: number; sinceHit: number; down: boolean };
export const freshPlayer = (n: ZombieNumbers): PlayerState => ({ hp: n.player.health, maxHp: n.player.health, sinceHit: 0, down: false });
/** A zombie's swipe: true when it puts the player down. */
export function swipe(p: PlayerState, n: ZombieNumbers, by = n.player.swipe): boolean {
  if (p.down) return false;
  p.hp = Math.max(0, p.hp - by); p.sinceHit = 0;
  if (p.hp <= 0) p.down = true;
  return p.down;
}
/** Time passes: health comes back once regen_after seconds pass without a hit. */
export function stepPlayer(p: PlayerState, dt: number, n: ZombieNumbers) {
  if (p.down) return;
  p.sinceHit += dt;
  if (p.sinceHit >= n.player.regen_after) p.hp = Math.min(p.maxHp, p.hp + n.player.regen_per_s * dt);
}

/* ---------- barricades ---------- */
/** Boards left on a window after a zombie tears at it for `seconds` (one board every tear_every). */
export const boardsAfterTear = (boards: number, seconds: number, n: ZombieNumbers) =>
  Math.max(0, boards - Math.floor(seconds / n.barricade.tear_every + 1e-9));

/* ---------- the round director ---------- */
export type DirectorEvent =
  | { kind: "round_start"; round: number; total: number }
  | { kind: "spawn"; round: number; index: number; zombie: ZombieRoll; hp: number }
  | { kind: "round_end"; round: number }
  | { kind: "drop"; round: number; what: string };

export type Director = {
  round: number; players: number; phase: "spawning" | "pause";
  total: number; toSpawn: number; alive: number; spawned: number;
  sinceSpawn: number; pauseLeft: number;
  teamPoints: number; dropBar: number; dropsThisRound: number; dropIndex: number;
  rand: () => number;
};

/** A new game: round `start` (1) begins at once. */
export function newDirector(n: ZombieNumbers, players = 1, seed = 1, start = 1): { d: Director; events: DirectorEvent[] } {
  const d: Director = {
    round: start, players, phase: "spawning", total: 0, toSpawn: 0, alive: 0, spawned: 0, sinceSpawn: 0, pauseLeft: 0,
    teamPoints: 0, dropBar: n.drops.first_at + n.drops.per_extra_player * (Math.max(1, players) - 1), dropsThisRound: 0, dropIndex: 0,
    rand: seeded(seed),
  };
  return { d, events: [beginRound(d, n)] };
}

function beginRound(d: Director, n: ZombieNumbers): DirectorEvent {
  d.phase = "spawning"; d.total = count(d.round, d.players, n); d.toSpawn = d.total; d.spawned = 0; d.sinceSpawn = 0; d.dropsThisRound = 0;
  return { kind: "round_start", round: d.round, total: d.total };
}

/** Time passes: spawn one zombie each spawn gap while fewer than alive_max are up; after the pause, the next round. */
export function stepDirector(d: Director, dt: number, n: ZombieNumbers): DirectorEvent[] {
  const out: DirectorEvent[] = [];
  if (d.phase === "pause") {
    d.pauseLeft -= dt;
    if (d.pauseLeft <= 1e-9) { d.round += 1; out.push(beginRound(d, n)); }
    return out;
  }
  d.sinceSpawn += dt;
  const gap = spawnGap(d.round, n);
  while (d.toSpawn > 0 && d.alive < n.rounds.alive_max && d.sinceSpawn + 1e-9 >= gap) {
    d.sinceSpawn -= gap; d.toSpawn -= 1; d.alive += 1; d.spawned += 1;
    out.push({ kind: "spawn", round: d.round, index: d.spawned, zombie: rollZombie(d.round, d.rand, n), hp: health(d.round, n) });
  }
  if (d.toSpawn > 0 && d.alive >= n.rounds.alive_max) d.sinceSpawn = Math.min(d.sinceSpawn, gap); /* no burst once room opens */
  return out;
}

/** A zombie died (giving these points to the team): may end the round and may drop a power-up. */
export function zombieDied(d: Director, n: ZombieNumbers, points = n.points.kill): DirectorEvent[] {
  const out: DirectorEvent[] = [];
  if (d.alive <= 0) return out;
  d.alive -= 1;
  d.teamPoints += points;
  if (d.teamPoints >= d.dropBar && d.dropsThisRound < n.drops.max_per_round) {
    const kinds = n.drops.kinds;
    out.push({ kind: "drop", round: d.round, what: kinds[d.dropIndex % kinds.length] ?? "drop" });
    d.dropIndex += 1; d.dropsThisRound += 1;
    d.dropBar = d.teamPoints + Math.round(nextBarStep(d, n));
  }
  if (d.toSpawn === 0 && d.alive === 0) { d.phase = "pause"; d.pauseLeft = n.rounds.pause_between; out.push({ kind: "round_end", round: d.round }); }
  return out;
}

/** The points still to earn for the next drop: first_at, then ×bar_mult after each drop. */
function nextBarStep(d: Director, n: ZombieNumbers): number {
  return (n.drops.first_at + n.drops.per_extra_player * (Math.max(1, d.players) - 1)) * Math.pow(n.drops.bar_mult, d.dropIndex);
}
