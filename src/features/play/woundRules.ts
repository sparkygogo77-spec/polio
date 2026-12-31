/**
 * 🔫 GUNHAND (J, 13 Dec 2026: "i want to be able to blow brains out that come out as little blocks (not too little we need the game to
 * be able to run) and there being actual matter inside depending where i shot and wounds depend on the size of what i shot"):
 * the sandbox's wounds in numbers, the same as the game's (WOUNDSALL: lanternring/creatures.json and WoundRules): the force a
 * round has, the hide that stops it, what a creature is made of. Zombies, bones and golems never bleed.
 */
import { classifyMobKind, type WeaponKind } from "../creatures/boneBreak.ts";
import { getPhysicsSettings, losesLimb, type PhysicsSettings } from "./physicsSettings.ts";
import { WEAPON_SHAPES, WEAPON_SHAPE_PROFILES, weaponShapeOf, type WeaponShape } from "./pixelGore.ts";

export type Round = {
  weaponKind?: WeaponKind;
  /** PixelGore+ weapon wound geometry shape (defaults to "bullet" when omitted). */
  shape?: WeaponShape;
  impact?: number;
  hitZone?: string;
  /** 1 is a 1911 up close */ force: number;
  /** the hole, blocks across */ hole: number;
  /** Optional bullet caliber in mm (4-25) from the Ballistics panel */ bulletMm?: number;
  /** Optional explicit head-burst permission (pistols NEVER burst heads!) */ canBurstHead?: boolean;
};
/** Resolves a round's effective PixelGore+ wound shape (defaults to "bullet"). */
export function roundShape(round: Round, fallback: WeaponShape = "bullet"): WeaponShape {
  if (round.shape && WEAPON_SHAPES.includes(round.shape)) return round.shape;
  if (round.weaponKind === "sword") return "slash";
  if (round.weaponKind === "explosion") return "blast";
  return fallback;
}
/** A round by the gun's name: the game's own forces. */
export function roundOf(gun: string, quiet = false): Round {
  const g = (gun ?? "").toLowerCase();
  const shape = weaponShapeOf(g);
  const r: Round = /awm|sniper|barrett|railgun/.test(g)
    ? { force: 17, hole: 0.15, bulletMm: 14.5, canBurstHead: true }
    : /shotgun|spas|olympia/.test(g)
      ? { force: 3.4, hole: 0.2, bulletMm: 18.5, canBurstHead: true }
      : /deagle|eagle|magnum|revolver/.test(g)
        ? { force: 2.8, hole: 0.11, bulletMm: 11.0, canBurstHead: false }
        : /an-?94|ak|rifle|m4|m16|m14/.test(g)
          ? { force: 2.4, hole: 0.09, bulletMm: 7.62, canBurstHead: false }
          : { force: 1, hole: 0.075, bulletMm: 9.0, canBurstHead: false };
  if (shape === "cleave") return { weaponKind: "sword", shape: "cleave", force: 2.1, hole: .14, canBurstHead: false };
  if (shape === "slash") return { weaponKind: "sword", shape: "slash", force: 1.6, hole: .12, canBurstHead: false };
  if (shape === "crush") return { weaponKind: "heavy", shape: "crush", force: 2.2, hole: .16, canBurstHead: false };
  if (shape === "blast") return { weaponKind: "explosion", shape: "blast", force: 6, hole: .25, canBurstHead: false };
  if (/smg|mp[- ]?(5|40)|thompson|vector|uzi|p90/.test(g)) r.weaponKind = "smg";
  else if (/pistol|1911|glock|deagle|eagle|magnum|revolver/.test(g)) r.weaponKind = "pistol";
  return quiet ? { ...r, force: r.force * 0.8 } : r;
}
/** Realistic head-burst rule (J): pistols/SMGs NEVER blow heads off — ONLY heavy shotguns, snipers, or large high-power calibers! */
export function allowsHeadBurst(round: Round): boolean {
  if (round.weaponKind && ["sword", "pistol", "smg", "fire"].includes(round.weaponKind)) return false;
  if (round.bulletMm !== undefined && round.bulletMm < 11.5) return false;
  if (typeof round.canBurstHead === "boolean") return round.canBurstHead;
  if (typeof round.bulletMm === "number") return round.bulletMm >= 12.0 && round.force >= 3.0;
  return round.force >= 10 || (round.force >= 3.0 && round.hole >= 0.16);
}
export type Stuff = "flesh" | "dry" | "bone" | "stone" | "wood";
/** What it is made of, and its blood's colour (null: none). */
export function madeOf(name: string): { stuff: Stuff; blood: string | null } {
  const n = name.toLowerCase();
  if (classifyMobKind(n) === "skeleton") return { stuff: "bone", blood: null };
  if (/zombi|husk|drowned|rot|undead|mummy/.test(n)) return { stuff: "dry", blood: null };
  if (/skelet|bone|stray|wither/.test(n)) return { stuff: "bone", blood: null };
  if (/golem|construct|mech|robot|statue|stone|gargoyle/.test(n)) return { stuff: "stone", blood: null };
  if (/anvil|stand|crate|target|dummy|carriage/.test(n)) return { stuff: "wood", blood: null };
  return { stuff: "flesh", blood: /ender/.test(n) ? "#7a2fb0" : /spider|wasp|bug/.test(n) ? "#6f8f2a" : /squid|kraken/.test(n) ? "#27406e" : /creeper/.test(n) ? "#4f9a3d" : "#a3161b" };
}
/** The force its hide stops: a person 0, a bull 1, an elephant 4, a giant 8. `tall`: blocks. */
export const hideOf = (tall: number, stuff: Stuff) => Math.round(Math.max(0, Math.min(8, (tall - 2.2) * 0.75 + (stuff === "stone" ? 1.5 : 0))) * 100) / 100;

export type Zone = "head" | "jaw" | "body" | "limb" | "tusk";
export type LimbJoint = "elbow" | "shoulder" | "knee" | "hip";
/** One hit takes the limb off: a sniper, a slug or a blade, never a pistol or a rifle round. J's "Force to lose a limb" slider (`s`, the saved one unless given) scales what it needs. */
export function allowsLimbSever(round: Round, s: Readonly<PhysicsSettings> = getPhysicsSettings()): boolean {
  const need = s.dismemberForceThreshold;
  const shape = roundShape(round);
  if (shape === "cleave") return (round.impact ?? round.force) >= WEAPON_SHAPE_PROFILES.cleave.severThresholdMul * need;
  if (round.weaponKind === "sword" || shape === "slash") return (round.impact ?? round.force) >= .85 * need;
  const mul = shape ? WEAPON_SHAPE_PROFILES[shape].severThresholdMul : 1;
  return round.force >= 4 * mul * need || (round.bulletMm ?? 0) >= 12 * mul * need;
}

/** Names run from the triangle up to the root. Stop before a torso's ancestors. */
export function limbJointOf(names: readonly string[]): LimbJoint | null {
  for (const name of names) {
    const n = name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/[^a-z]+/g, " ");
    if (/\b(body|torso|chest|robe|spine|pelvis|belly|neck|head)\b/.test(n)) return null;
    if (/\barm (l |r |left |right )?lower\b/.test(n)) return "elbow";
    if (/\bleg (l |r |left |right )?lower\b/.test(n)) return "knee";
    if (/\b(fore ?arm|lower ?arm|elbow|wrist|hand|fist)\b/.test(n)) return "elbow";
    if (/\b(shin|calf|lower ?leg|knee|foot|feet|ankle)\b/.test(n)) return "knee";
    if (/\b((left|right|upper)?arm|shoulder)\b/.test(n)) return "shoulder";
    if (/\b((left|right|upper)?leg|thigh|hip)\b/.test(n)) return "hip";
  }
  return null;
}
/** Where it struck: tusks/horns first (damageable/chippable!), then the jaw (it hangs on the head), then head/limb/body. */
export function zoneOf(names: readonly string[], share: number, tall: boolean): Zone {
  for (const n of names) {
    if (/tusk|horn|antler|ivory|fang/i.test(n)) return "tusk";
    if (/jaw|mandible|(?<!ma|ur)chin(?!ch)/i.test(n)) return "jaw"; // not a machine, an urchin or a chinchilla
    if (/head|skull|brain|snout|muzzle|(^|[^a-z])(eye|ear|hat|hair|nose)/i.test(n)) return "head";
    if (limbJointOf([n])) return "limb";
    if (/body|torso|chest|rib|spine|pelvis|belly|neck|robe/i.test(n)) return "body";
    if (/arm|leg|hand|foot|feet|thigh|shin|calf|claw|tail|wing|paw/i.test(n)) return "limb";
  }
  return tall && share > 0.8 ? "head" : share < 0.4 ? "limb" : "body";
}
/** What is inside there, from the skin in: colours of the blocks that come out. */
export function matterOf(at: Zone, stuff: Stuff): string[] {
  const zone = at === "jaw" ? "head" : at;
  if (zone === "tusk") return ["#ece6d4", "#cfc7ae", "#8c7f68"];
  if (stuff === "bone") return ["#e6e0cd", "#cfc7ae"];
  if (stuff === "stone") return ["#8b8b88", "#6f6f6c"];
  if (stuff === "wood") return ["#b08a55", "#8c6a3c"];
  if (stuff === "dry") return zone === "head" ? ["#5d6b45", "#cfc7ae", "#6b5a4a"] : ["#5d6b45", "#4d4436", "#b9b096"];
  return zone === "head" ? ["#8e2320", "#e9e2cf", "#d98f97"] : zone === "body" ? ["#a02a26", "#6e1518", "#e9e2cf"] : ["#a02a26", "#e9e2cf"];
}
/** Shots a head takes before it comes apart: fewer for a stronger round, more for a bigger head. `big`: the head, blocks across. */
export const headShots = (force: number, big: number) => Math.max(1, Math.min(12, Math.ceil((1.6 * Math.max(0.5, big / 0.5)) / Math.max(0.1, force))));
/** Most loose blocks and holes at once, so the game keeps its pace (the game's own cap is 160). */
export const LOOSE = 160, HOLES = 48;
/** A head's blocks: 4 by 4 by 4, the outside skin, then bone, the middle brain. Never smaller than 1/16 of a block. */
export function headBlocks(size: readonly [number, number, number]): { at: [number, number, number]; s: number; layer: 0 | 1 | 2 }[] {
  const n = size.map((v) => Math.max(1, Math.min(4, Math.floor(v / 0.0625)))), out: { at: [number, number, number]; s: number; layer: 0 | 1 | 2 }[] = [], s = Math.max(0.0625, Math.min(...size.map((v, i) => v / n[i]!)));
  for (let x = 0; x < n[0]!; x++) for (let y = 0; y < n[1]!; y++) for (let z = 0; z < n[2]!; z++) {
    const edge = [x === 0 || x === n[0]! - 1, y === 0 || y === n[1]! - 1, z === 0 || z === n[2]! - 1].filter(Boolean).length;
    out.push({ at: [((x + 0.5) / n[0]! - 0.5) * size[0], ((y + 0.5) / n[1]! - 0.5) * size[1], ((z + 0.5) / n[2]! - 0.5) * size[2]], s, layer: edge >= 2 ? 0 : edge === 1 ? 1 : 2 });
  }
  return out;
}

/* ───────────── ⚡ RAY GUN WOUNDS (J, 21 Dec 2026) ─────────────
 * "mobs should be kind of hurt from the center but its a small zone of push and its powerful enough to take legs off
 * zombies or villagers and force them to crawl or die from leg loss as a villager, body shots should push them back and
 * send them flying but less mobs than splash damage" + "ray gun shot mobs should be blasted back with their arms flying
 * off them in appropriate random disconnected directions but of course considering the momentum of my bullet".
 * Blocks and blocks per second. Seeded, so a replay throws the same arms the same way. */
export type V3 = [number, number, number];
export type RayGunMob = { id: string; kind: string; at: V3; alive?: boolean };
export type RayGunHit = {
  mode: "splash" | "body";
  /** Splash: the impact point. Body: the muzzle (or the bullet's last position). */
  origin: V3;
  bulletDir: V3;
  /** Blocks per second; the Ray Gun's bolt is ~60. */
  bulletSpeed?: number;
  mobs: readonly RayGunMob[];
  /** Body shots: who the bolt hit (else the mob nearest the line). */
  targetId?: string;
  splashRadius?: number;
  seed?: number;
};
export type DetachedLimb = { part: "left_arm" | "right_arm" | "left_leg" | "right_leg"; velocity: V3; spin: V3 };
export type RayGunOutcome = {
  id: string; kind: string; distance: number; strength: number;
  knockbackImpulse: V3; legsSevered: boolean; armsSevered: boolean;
  state: "standing" | "staggered" | "crawling" | "fatal_leg_loss" | "blasted" | "killed";
  alive: boolean; detached: DetachedLimb[];
};

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3, fallback: V3 = [1, 0, 0]): V3 => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : fallback; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const r3 = (a: V3): V3 => a.map(v => Math.round(v * 1000) / 1000) as V3;
function rng(seed: number) {
  let s = seed >>> 0 || 0x9e3779b9;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Undead and bone keep going on their arms; people bleed out. */
function crawls(kind: string) { const s = madeOf(kind).stuff; return s === "dry" || s === "bone"; }
/** Sideways (right-hand) and up for a direction, even a straight-up one. */
function basis(dir: V3) {
  const up: V3 = Math.abs(dir[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  const side = norm(cross(dir, up), [0, 0, 1]);
  return { side, up: norm(cross(side, dir), [0, 1, 0]) };
}

export const RAYGUN_SPLASH_MAX = 6, RAYGUN_BODY_MAX = 2;

/** A slider's number, or 1 (as it comes) for one that is broken. */
const scaleOf = (v: number) => (Number.isFinite(v) && v >= 0 ? v : 1);

/** `s`: J's physics sliders (the saved ones unless given): how hard it shoves, how wide the splash's push is, and how
 *  strong a blast takes legs off. `hit.splashRadius` is the gun's own radius; it is scaled here, once. */
export function resolveRayGunImpact(hit: RayGunHit, s: Readonly<PhysicsSettings> = getPhysicsSettings()): { mode: RayGunHit["mode"]; pushRadius: number; affected: RayGunOutcome[] } {
  const dir = norm(hit.bulletDir), speed = Number.isFinite(hit.bulletSpeed) ? Math.max(1, hit.bulletSpeed!) : 60, shove = scaleOf(s.knockbackScale), rand = rng(hit.seed ?? 1);
  const { side, up } = basis(dir);
  const living = hit.mobs.filter(m => m.alive !== false);
  const limb = (part: DetachedLimb["part"], base: V3, sideSign: number, forward: number): DetachedLimb => {
    // Forward share of the bolt's momentum + its own side + a random kick up/sideways: never back toward the shooter.
    const lateral = (0.35 + rand() * 0.55) * sideSign, lift = 0.25 + rand() * 0.6, wobble = (rand() - 0.5) * 0.4;
    const v = add(add(add(mul(dir, forward), mul(side, lateral * speed * 0.12)), mul(up, lift * speed * 0.12)), mul(base, wobble * speed * 0.05));
    const fixed = dot(v, dir) <= 0 ? add(v, mul(dir, -dot(v, dir) + speed * 0.1)) : v;
    return { part, velocity: r3(fixed), spin: r3([(rand() - 0.5) * 24, (rand() - 0.5) * 24, (rand() - 0.5) * 24]) };
  };

  if (hit.mode === "splash") {
    const pushRadius = Math.max(0.75, Math.min(1.6, (Number.isFinite(hit.splashRadius) ? hit.splashRadius! : 3) * 0.35)) * scaleOf(s.rayGunSplashScale);
    if (pushRadius <= 0) return { mode: "splash", pushRadius: 0, affected: [] }; // the slider at nothing: no push, not even at its centre
    const near = living.map(m => ({ m, d: len(sub(m.at, hit.origin)) }))
      .filter(x => x.d <= pushRadius).sort((a, b) => a.d - b.d).slice(0, RAYGUN_SPLASH_MAX);
    const affected = near.map(({ m, d }): RayGunOutcome => {
      const strength = Math.round((1 - d / pushRadius * 0.7) * 1000) / 1000; // 1 at the centre, 0.3 at the edge
      const out = norm(sub(m.at, hit.origin), side);
      const flat = norm([out[0], 0, out[2]], side);
      const push = r3(mul(add(add(mul(flat, 14 * strength), mul(up, 6 * strength)), mul(dir, 3 * strength)), shove));
      const legs = losesLimb(strength, s);
      const base: RayGunOutcome = { id: m.id, kind: m.kind, distance: Math.round(d * 1000) / 1000, strength, knockbackImpulse: push,
        legsSevered: false, armsSevered: false, state: "staggered", alive: true, detached: [] };
      if (!legs) return base;
      const crawl = crawls(m.kind);
      return { ...base, legsSevered: true, state: crawl ? "crawling" : "fatal_leg_loss", alive: crawl,
        detached: [limb("left_leg", flat, -1, speed * 0.25 * strength), limb("right_leg", flat, 1, speed * 0.25 * strength)] };
    });
    return { mode: "splash", pushRadius, affected };
  }

  // Body: the one it hit, and at most one right behind it on the bolt's line.
  const along = (m: RayGunMob) => { const rel = sub(m.at, hit.origin), t = dot(rel, dir); return { t, off: len(sub(rel, mul(dir, t))) }; };
  const target = living.find(m => m.id === hit.targetId) ?? living.map(m => ({ m, ...along(m) })).filter(x => x.t > 0 && x.off < 0.8).sort((a, b) => a.t - b.t)[0]?.m;
  if (!target) return { mode: "body", pushRadius: 0, affected: [] };
  const tAt = along(target).t;
  const behind = living.filter(m => m !== target).map(m => ({ m, ...along(m) }))
    .filter(x => x.t > tAt && x.t - tAt < 1.2 && x.off < 0.6).sort((a, b) => a.t - b.t).slice(0, RAYGUN_BODY_MAX - 1).map(x => x.m);
  const affected = [target, ...behind].map((m, i): RayGunOutcome => {
    const strength = i === 0 ? 1 : 0.4;
    const push = r3(mul(add(mul(dir, speed * 0.45 * strength), mul(up, speed * 0.12 * strength)), shove));
    if (i > 0) return { id: m.id, kind: m.kind, distance: Math.round(len(sub(m.at, hit.origin)) * 1000) / 1000, strength, knockbackImpulse: push,
      legsSevered: false, armsSevered: false, state: "staggered", alive: true, detached: [] };
    const crawl = crawls(m.kind);
    return { id: m.id, kind: m.kind, distance: Math.round(len(sub(m.at, hit.origin)) * 1000) / 1000, strength, knockbackImpulse: push,
      legsSevered: false, armsSevered: true, state: crawl ? "blasted" : "killed", alive: crawl,
      detached: [limb("left_arm", side, -1, speed * (0.55 + rand() * 0.35)), limb("right_arm", side, 1, speed * (0.55 + rand() * 0.35))] };
  });
  return { mode: "body", pushRadius: 0, affected };
}
