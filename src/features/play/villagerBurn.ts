/**
 * VILLAGER_BURN_AND_PROPAGATION: per-limb burning for villagers (and pigs).
 *
 * Pure and deterministic (fixed 50 ms ticks, no randomness) so it runs the same
 * in Node tests, in the Builder panel and on every multiplayer client.
 *
 *  - Six body zones joined by an anatomy graph. Fire starts on the zone that was
 *    touched and climbs only to touching neighbours (left leg → torso → arms/head).
 *  - Each zone singes through clean → warm → singed → charred → burnt_out.
 *  - A short ~2.2 s save window after the first singe: one water splash or one
 *    drop-and-roll puts it out. After that the fire is self-sustaining, the
 *    villager panics (sprint + arm flail) and it takes several splashes / rolls.
 *  - Floor and wall heat sources, charred-tree embers, and the pig sear rule
 *    (a burning pig drops cooked porkchop / bacon and nothing else).
 *  - Compact server snapshot export/apply for multiplayer.
 */

export const BURN_ZONES = ["head", "torso", "leftArm", "rightArm", "leftLeg", "rightLeg"] as const;
export type BurnZone = (typeof BURN_ZONES)[number];
export type BurnStage = "clean" | "warm" | "singed" | "charred" | "burnt_out";
export type HeatSource = "direct_flame" | "burning_wall" | "furnace_breath" | "ember_patch" | "charred_tree_ember";
export type BurnAi = "idle" | "flinch_pat" | "panic_sprint" | "drop_and_roll" | "recovering" | "down";
export type BurnKind = "villager" | "pig";
export type Extinguisher = "water" | "roll";

export interface ZoneBurn { heat: number; char: number; burning: boolean }
export interface Contact { zone: BurnZone; source: HeatSource }
export interface BurnState {
  kind: BurnKind;
  /** Seconds since the sim started (always a whole number of ticks): `ticks` as seconds. */
  t: number;
  /** The clock itself, in whole ticks: what snapshots carry, exact up to Number.MAX_SAFE_INTEGER. */
  ticks: number;
  zones: Record<BurnZone, ZoneBurn>;
  /** The zone the fire started on, for this burn. */
  origin: BurnZone | null;
  /** When the first zone of this burn started singeing; null while not burning. */
  firstSingeAt: number | null;
  /** The same moment in whole ticks. */
  firstSingeTick: number | null;
  /** True once the save window has passed: the fire feeds itself. */
  sustained: boolean;
  ai: BurnAi;
  hp: number;
  /** Seconds left in the current drop-and-roll. */
  rolling: number;
  drops: string[];
  /** Order zones caught fire in, for debugging and the panel. */
  ignitionOrder: BurnZone[];
}

const TICK = 0.05;
/** Ticks a second. Ticks become seconds by this whole number: 0.05 is not exact, and slips on long clocks. */
const PER_SECOND = 20;
/** Most ticks one stepBurn call runs (two minutes); time past that is dropped. */
const MAX_TICKS = 2400;
const IGNITE = 1;
const MAX_HEAT = 2;
const SAVE_WINDOW = 2.2;
const SAVE_TICKS = Math.round(SAVE_WINDOW * PER_SECOND);
const OUT_BELOW = 0.6;

/** Anatomy: which zones touch, so fire can only climb along the body. */
export const BURN_ADJACENCY: Record<BurnZone, readonly BurnZone[]> = {
  head: ["torso"],
  torso: ["head", "leftArm", "rightArm", "leftLeg", "rightLeg"],
  leftArm: ["torso"],
  rightArm: ["torso"],
  leftLeg: ["torso"],
  rightLeg: ["torso"],
};

/** Heat per second a contact pushes into a zone (ignites at 1.0). */
const SOURCE_RATE: Record<HeatSource, number> = {
  direct_flame: 2.5,
  burning_wall: 1.2,
  furnace_breath: 0.9,
  ember_patch: 0.6,
  charred_tree_ember: 0.45,
};
/** Floor sources only reach the legs. */
const SOURCE_REACH: Partial<Record<HeatSource, readonly BurnZone[]>> = {
  ember_patch: ["leftLeg", "rightLeg"],
};
/** How fast each zone chars once alight (hair and cloth go quickest). */
const CHAR_RATE: Record<BurnZone, number> = {
  head: 0.16, torso: 0.1, leftArm: 0.13, rightArm: 0.13, leftLeg: 0.12, rightLeg: 0.12,
};
const RATES = {
  burningHeatGain: 0.5,
  spreadPerSecond: 0.55,
  coolPerSecond: 0.15,
  waterInWindow: "puts out every zone",
  waterAfterWindow: 0.7,
  rollInWindow: "puts out every zone",
  rollCoolPerSecond: 0.9,
  rollSeconds: 1.2,
  damagePerZone: 0.45,
  headDamageMul: 2,
};
const MAX_HP: Record<BurnKind, number> = { villager: 20, pig: 10 };
export const PIG_SEAR_DROPS = ["cooked_porkchop", "bacon"] as const;
const SPEED: Record<BurnAi, number> = {
  idle: 1, flinch_pat: 0.6, panic_sprint: 1.6, drop_and_roll: 0, recovering: 0.8, down: 0,
};

const round = (n: number) => Math.round(n * 1e6) / 1e6;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** The whole ticks behind a clock: the kept count, or worked out from the seconds if those were set by hand. */
const ticksOf = (seconds: number, kept: number) => kept / PER_SECOND === seconds ? kept : Math.round(seconds * PER_SECOND);
/** Ticks since the first singe. */
const sinceSinge = (s: BurnState, at: number) => ticksOf(s.t, s.ticks) - ticksOf(at, s.firstSingeTick ?? -1);
function advance(s: BurnState) {
  s.ticks = Math.min(ticksOf(s.t, s.ticks) + 1, Number.MAX_SAFE_INTEGER);
  s.t = s.ticks / PER_SECOND;
}

export function createBurnState(kind: BurnKind = "villager"): BurnState {
  const zones = {} as Record<BurnZone, ZoneBurn>;
  for (const z of BURN_ZONES) zones[z] = { heat: 0, char: 0, burning: false };
  return {
    kind, t: 0, ticks: 0, zones, origin: null, firstSingeAt: null, firstSingeTick: null, sustained: false,
    ai: "idle", hp: MAX_HP[kind], rolling: 0, drops: [], ignitionOrder: [],
  };
}

export function cloneBurnState(s: BurnState): BurnState {
  const zones = {} as Record<BurnZone, ZoneBurn>;
  for (const z of BURN_ZONES) zones[z] = { ...s.zones[z] };
  return { ...s, zones, drops: [...s.drops], ignitionOrder: [...s.ignitionOrder] };
}

export function zoneStage(z: ZoneBurn): BurnStage {
  if (z.char >= 1) return "burnt_out";
  if (z.char >= 0.5) return "charred";
  if (z.char > 0 || z.burning) return "singed";
  if (z.heat >= 0.2) return "warm";
  return "clean";
}

export const burningZones = (s: BurnState) => BURN_ZONES.filter(z => s.zones[z].burning);
export const isBurning = (s: BurnState) => burningZones(s).length > 0;

/** Seconds left in the save window, or 0 once it is gone (or nothing burns). */
export function saveWindowLeft(s: BurnState): number {
  if (s.firstSingeAt === null || s.sustained) return 0;
  return round(Math.max(0, SAVE_WINDOW - sinceSinge(s, s.firstSingeAt) / PER_SECOND));
}

export function panicInfo(s: BurnState) {
  return { ai: s.ai, armFlail: s.ai === "panic_sprint", speedMul: SPEED[s.ai] };
}

function ignite(s: BurnState, zone: BurnZone) {
  const z = s.zones[zone];
  if (z.burning || z.char >= 1) return;
  z.burning = true;
  z.heat = Math.max(z.heat, IGNITE);
  s.ignitionOrder.push(zone);
  if (s.firstSingeAt === null) { s.firstSingeAt = s.t; s.firstSingeTick = ticksOf(s.t, s.ticks); s.origin = zone; }
}

function putOut(s: BurnState, zone: BurnZone) {
  s.zones[zone].burning = false;
}

function afterPutOut(s: BurnState) {
  if (isBurning(s) || s.ai === "down") return;
  s.firstSingeAt = s.firstSingeTick = null;
  s.sustained = false;
  s.rolling = 0;
  s.ai = BURN_ZONES.some(z => s.zones[z].char > 0) ? "recovering" : "idle";
}

/** One water splash or one drop-and-roll. Returns true if every flame is out. */
export function extinguish(s: BurnState, how: Extinguisher): boolean {
  if (s.ai === "down" || !isBurning(s)) return !isBurning(s);
  if (!s.sustained) {
    // Inside the tight window: one splash or one roll smothers it.
    for (const z of BURN_ZONES) {
      putOut(s, z);
      s.zones[z].heat = round(s.zones[z].heat * 0.2);
    }
  } else if (how === "water") {
    for (const z of BURN_ZONES) {
      const zone = s.zones[z];
      zone.heat = round(Math.max(0, zone.heat - RATES.waterAfterWindow));
      if (zone.heat < OUT_BELOW) putOut(s, z);
    }
  } else {
    // Panicking villagers have to be made to roll; it takes a while.
    s.rolling = RATES.rollSeconds;
    s.ai = "drop_and_roll";
  }
  afterPutOut(s);
  return !isBurning(s);
}

/** Advance one fixed tick. Contacts are what touches the body this tick. */
function tick(s: BurnState, contacts: readonly Contact[]) {
  if (s.ai === "down") { advance(s); return; }
  const before = BURN_ZONES.map(z => s.zones[z].burning);
  const gain = Object.fromEntries(BURN_ZONES.map(z => [z, 0])) as Record<BurnZone, number>;

  for (const c of contacts) {
    const reach = SOURCE_REACH[c.source];
    if (reach && !reach.includes(c.zone)) continue;
    gain[c.zone] += SOURCE_RATE[c.source];
  }
  BURN_ZONES.forEach((z, i) => {
    // Rolling smothers the flames: no self-heating and no climbing while on the ground.
    if (!before[i] || s.rolling > 0) return;
    const zone = s.zones[z];
    gain[z] += RATES.burningHeatGain;
    const push = RATES.spreadPerSecond * clamp(zone.heat, 0.5, 1.5);
    for (const n of BURN_ADJACENCY[z]) if (!s.zones[n].burning) gain[n] += push;
  });

  const rollCool = s.rolling > 0 ? RATES.rollCoolPerSecond : 0;
  for (const z of BURN_ZONES) {
    const zone = s.zones[z];
    const cool = (zone.burning ? 0 : RATES.coolPerSecond) + rollCool;
    zone.heat = round(clamp(zone.heat + (gain[z] - cool) * TICK, 0, MAX_HEAT));
    if (zone.burning) {
      zone.char = round(Math.min(1, zone.char + CHAR_RATE[z] * TICK));
      if (zone.char >= 1) { putOut(s, z); zone.heat = round(zone.heat * 0.5); }
      else if (s.rolling > 0 && zone.heat < OUT_BELOW) putOut(s, z);
    } else if (zone.heat >= IGNITE && zone.char < 1) {
      ignite(s, z);
    }
  }

  // Damage from what was burning this tick.
  let dmg = 0;
  BURN_ZONES.forEach((z, i) => {
    if (before[i]) dmg += RATES.damagePerZone * (z === "head" ? RATES.headDamageMul : 1);
  });
  s.hp = round(Math.max(0, s.hp - dmg * TICK));
  advance(s);
  if (s.rolling > 0) s.rolling = round(Math.max(0, s.rolling - TICK));

  if (s.firstSingeAt !== null && !s.sustained && sinceSinge(s, s.firstSingeAt) >= SAVE_TICKS) s.sustained = true;

  if (s.hp <= 0) { die(s); return; }
  if (isBurning(s)) {
    if (s.rolling > 0) s.ai = "drop_and_roll";
    else s.ai = s.sustained ? "panic_sprint" : "flinch_pat";
  } else {
    afterPutOut(s);
  }
}

function die(s: BurnState) {
  s.ai = "down";
  s.rolling = 0;
  for (const z of BURN_ZONES) putOut(s, z);
  // Minecraft villagers drop nothing; a pig that burns to death drops cooked meat only.
  if (s.kind === "pig") {
    const charred = BURN_ZONES.filter(z => s.zones[z].char >= 0.5).length;
    const chops = 1 + (charred >= 3 ? 1 : 0) + (charred >= 5 ? 1 : 0);
    for (let i = 0; i < chops; i++) s.drops.push("cooked_porkchop");
    if (s.zones.torso.char >= 0.3) s.drops.push("bacon");
  }
}

/** Run `seconds` of sim with the given contacts held the whole time. Mutates and returns `s`.
 *  A broken, endless or backwards time changes nothing. */
export function stepBurn(s: BurnState, seconds: number, contacts: readonly Contact[] = []): BurnState {
  if (!Number.isFinite(seconds) || seconds <= 0) return s;
  const n = Math.min(Math.round(seconds / TICK), MAX_TICKS);
  for (let i = 0; i < n; i++) tick(s, contacts);
  return s;
}

/** Touch a zone with a flame for one tick: lights exactly that zone. */
export function touchFlame(s: BurnState, zone: BurnZone): BurnState {
  if (s.ai === "down") return s;
  ignite(s, zone);
  s.ai = s.sustained ? "panic_sprint" : "flinch_pat";
  return s;
}

/** A charred tree drops embers onto whatever stands under it: heat on head and arms. */
export function treeEmberContacts(): Contact[] {
  return (["head", "leftArm", "rightArm"] as const).map(zone => ({ zone, source: "charred_tree_ember" }));
}

// ---------------------------------------------------------------------------
// Multiplayer: compact server-authoritative snapshot.

export interface BurnSnapshot {
  /** version */ v: 1;
  /** kind: 0 villager, 1 pig */ k: 0 | 1;
  /** time in ticks */ t: number;
  /** per zone in BURN_ZONES order: [heat 0..255, char 0..255, burning 0|1] */ z: [number, number, number][];
  /** origin index or -1 */ o: number;
  /** first singe tick or -1 */ f: number;
  /** sustained */ s: 0 | 1;
  /** ai index */ a: number;
  /** hp in tenths */ h: number;
  /** rolling ticks */ r: number;
  /** drops */ d: string[];
  /** ignition order as zone indices */ i: number[];
}

const AI_ORDER: BurnAi[] = ["idle", "flinch_pat", "panic_sprint", "drop_and_roll", "recovering", "down"];
const q = (v: number, max: number) => Math.round((v / max) * 255);
const dq = (v: number, max: number) => round((v / 255) * max);

export function exportBurnSnapshot(s: BurnState): BurnSnapshot {
  return {
    v: 1,
    k: s.kind === "pig" ? 1 : 0,
    t: ticksOf(s.t, s.ticks),
    z: BURN_ZONES.map(z => [q(s.zones[z].heat, MAX_HEAT), q(s.zones[z].char, 1), s.zones[z].burning ? 1 : 0]),
    o: s.origin ? BURN_ZONES.indexOf(s.origin) : -1,
    f: s.firstSingeAt === null ? -1 : ticksOf(s.firstSingeAt, s.firstSingeTick ?? -1),
    s: s.sustained ? 1 : 0,
    a: AI_ORDER.indexOf(s.ai),
    h: Math.round(s.hp * 10),
    r: Math.round(s.rolling / TICK),
    d: [...s.drops],
    i: s.ignitionOrder.map(z => BURN_ZONES.indexOf(z)),
  };
}

/** A number off the wire: kept in range, or `fallback` if it is not a real number. */
const wire = (v: unknown, hi: number, fallback = 0) =>
  typeof v === "number" && Number.isFinite(v) ? clamp(v, 0, hi) : fallback;
/** A clock off the wire, in whole ticks. */
const wireTicks = (v: unknown) => Math.round(wire(v, Number.MAX_SAFE_INTEGER));
/** What an index off the wire points at: only a real whole number inside the list (not "length", not an object). */
const pick = <T>(from: readonly T[], i: unknown): T | undefined =>
  typeof i === "number" && Number.isInteger(i) && i >= 0 && i < from.length ? from[i] : undefined;
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];

/** Snapshots come from outside, so every field is checked: a bad one falls back, the rest still applies. */
export function applyBurnSnapshot(snap: BurnSnapshot): BurnState {
  const s = createBurnState(snap.k === 1 ? "pig" : "villager");
  const ticks = wireTicks(snap.t), zones = list(snap.z);
  s.ticks = ticks;
  s.t = ticks / PER_SECOND;
  BURN_ZONES.forEach((z, i) => {
    const [h, c, b] = list(zones[i]);
    s.zones[z] = { heat: dq(wire(h, 255), MAX_HEAT), char: dq(wire(c, 255), 1), burning: b === 1 };
  });
  s.origin = pick(BURN_ZONES, snap.o) ?? null;
  s.firstSingeTick = Number.isFinite(snap.f) && snap.f >= 0 ? Math.min(wireTicks(snap.f), ticks) : null;
  s.firstSingeAt = s.firstSingeTick === null ? null : s.firstSingeTick / PER_SECOND;
  s.sustained = snap.s === 1;
  s.ai = pick(AI_ORDER, snap.a) ?? "idle";
  s.hp = wire(snap.h, MAX_HP[s.kind] * 10, MAX_HP[s.kind] * 10) / 10;
  s.rolling = round(wire(snap.r, Math.round(RATES.rollSeconds / TICK)) * TICK);
  s.drops = list(snap.d).filter((d): d is string => typeof d === "string");
  s.ignitionOrder = list(snap.i).map(i => pick(BURN_ZONES, i)).filter(z => z !== undefined);
  return s;
}

// ---------------------------------------------------------------------------
// Engine hand-off (Unreal / Fabric).

export const VILLAGER_BURN_SIM_SPEC = {
  name: "VILLAGER_BURN_AND_PROPAGATION",
  version: 1,
  tickSeconds: TICK,
  zones: BURN_ZONES,
  adjacency: BURN_ADJACENCY,
  stages: {
    clean: "heat < 0.2, no char",
    warm: "heat >= 0.2, no char (glow tint only)",
    singed: "alight or char > 0",
    charred: "char >= 0.5",
    burnt_out: "char >= 1, fuel gone, flame stops on that zone",
  },
  heat: { igniteAt: IGNITE, max: MAX_HEAT, extinguishedBelow: OUT_BELOW, ...RATES },
  sources: Object.fromEntries(Object.entries(SOURCE_RATE).map(([k, rate]) => [k, {
    heatPerSecond: rate, reaches: SOURCE_REACH[k as HeatSource] ?? "any zone touched",
  }])),
  charPerSecond: CHAR_RATE,
  saveWindowSeconds: SAVE_WINDOW,
  saveWindowRule: "Within 2.2 s of the first singe, one water splash or one drop-and-roll puts every flame out. After it, each splash removes 0.7 heat per zone and a roll smothers (no self-heat, no spread) and cools 0.9/s for 1.2 s.",
  ai: Object.fromEntries(AI_ORDER.map(a => [a, { speedMul: SPEED[a], armFlail: a === "panic_sprint" }])),
  hp: MAX_HP,
  pigSear: {
    drops: PIG_SEAR_DROPS,
    rule: "1 cooked_porkchop, +1 if 3+ zones charred, +1 if 5+; bacon if torso char >= 0.3. Nothing else (no organs, no occult items).",
  },
  villagerDrops: "none (matches Minecraft)",
  snapshot: {
    fields: "v,k,t(ticks),z[[heat255,char255,burning]x6],o,f,s,a,h(hp*10),r,d,i",
    authority: "server steps the sim; clients apply snapshots and render stages",
  },
  unreal: {
    component: "UVillagerBurnComponent",
    perZoneMaterialParam: "BurnChar (0..1) drives scorch blend; Heat drives emissive glow",
    niagara: "NS_LimbFire attached to the zone's socket while burning",
    replication: "FBurnSnapshot replicated (RepNotify) at 10 Hz",
  },
  fabric: {
    attachment: "villager_burn NBT compound with the snapshot fields",
    renderLayer: "FeatureRenderer tints each ModelPart from the zone stage",
    packet: "S2C burn_sync carrying the snapshot",
  },
} as const;
