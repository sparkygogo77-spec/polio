/**
 * ⚔ FIGHTS (J, 2 Dec: "give me good fights"; 1 Dec: "a camera shake setting and a radius around each mob that shows not
 * only how far it can see, hear, but also how far it can be heard and the strength of the waves of the camera shake
 * based on its movements which is why i want slow HEAVY really physics movements").
 *
 * One fighter against one foe, on the ground plane, in blocks and seconds. Import-free, so `tests/fights.mjs` runs it
 * in Node. The sandbox's guests (`guest.ts`) run the same loop and map each phase to their own clips.
 *
 *   approach → circle / feint at range → wind-up (the telegraph; slower the heavier) → strike: a lunge that lands only
 *   when the bodies touch (gap under 0.1 blocks; no hits through air) → the foe dodges, blocks or takes it: damage,
 *   knockback by mass, a stagger → recover → press again or back off. At no health it dies.
 *
 * Weight: mass grows with the cube of its size; a heavy one accelerates and turns slowly, winds up longer, hits
 * harder, is pushed less, and its steps and hits shake the ground further (camera shake and the rings).
 */

import { GROUND_FRICTION, AIR_FRICTION, GRAVITY, AIR_DRAG_Y, TPS, hitDamage, knockback, mcFallDamage, mcStatsFor, meleeKnock, throughIframes, type McStats } from "./mc.ts";
import { TUNE } from "./senses.ts";
import { damageBy } from "./mobDamage.ts";
import { CHARGE_MOST, DOWN_S, GETUP_S, MAKE_ROOM_S, chargeFor, chargeRoomOf, chargeSpeedOf, flightOf, heightAt, rollAt, type ChargeSpec, type Flight } from "./charge.ts";
import { bodyGap, closeOn, nearFlesh, partToBody, separateBodies, worldCaps, type Cap, type V3c } from "./sensesContact.ts";

export type Phase = "approach" | "circle" | "windup" | "strike" | "recover" | "backoff" | "stagger" | "dead"
  /* 🎬 MOBMOVE2: the run-up and its impact; thrown, lying where it crashed, getting up. */
  | "charge" | "impact" | "launched" | "down" | "getup";
export type Fighter = {
  id: string;
  x: number; z: number;
  /** Facing (world yaw: 0 looks down +z). */
  heading: number;
  /** Its own forward speed now (blocks/s; feet planted: the walk clip plays at this pace). */
  speed: number;
  /** Knockback it is carried by (blocks/s), dying away. */
  vx: number; vz: number;
  r: number; mass: number; hp: number; maxHp: number;
  /** Its top walking speed (blocks/s). */
  walk: number;
  phase: Phase;
  /** Time left in this phase. */
  t: number;
  fear: number; anger: number;
  circleDir: 1 | -1;
  /** 0…1 while it winds up (and a little during a feint): how far it has drawn back. */
  telegraph: number;
  feint: number;
  strideLeft: number;
  /** Gap to the foe when the strike set off, and how fast it drives. */
  lunge: number;
  /** ⚔ FIGHTS 2: its Minecraft numbers (`mc.ts`), and how many world blocks one of its Minecraft blocks is (a
   *  spider drawn 48× the game's size moves 48× as far: the same fight, filmed bigger). */
  mc: McStats; scale: number;
  /** Height over the ground (blocks) and vertical speed (blocks/s); a knockback lifts it, gravity brings it down. */
  y: number; vy: number; onGround: boolean; peak: number;
  /** Invulnerability left (s) and the hit that started it (LivingEntity.hurt). */
  inv: number; lastDmg: number; lastTaken: number;
  /** Ticks not yet run (its knockback and fall run on the game's 20 ticks a second). */
  acc: number;
  /** 👁 SENSES: its striking part (jaw, claw, tusk) as [side, forward] blocks from its centre in its own frame (none:
   *  the front of its circle), how far past that part a strike still lands, and its body as boxes on the ground
   *  ([minX, minZ, maxX, maxZ], world axes, from its centre; none: its circle). The viewer reads them off the model. */
  tip?: [number, number]; reach?: number; body?: [number, number, number, number][];
  /** 🥊 CONTACT: its striking part's height over its feet, and its body as capsules in 3D (sensesContact.ts `Cap`: x, z
   *  from its centre, y over its feet), read off the animated bones each frame. */
  tipY?: number; caps?: Cap[];
  /** 🥊 CONTACT: the ground under it (world y; its height `y` is over this). */
  gy?: number;
  /** 🥊 CONTACT: time left it keeps its grip after a hit landed (it stays on the other's body: a bite, a coil, a clinch). */
  hold?: number;
  /** 🎬 MOBMOVE2: how it charges (none: it doesn't), whether this attack is a charge, its throw, its roll (radians). */
  charger?: ChargeSpec; charging?: boolean; air?: Flight; tumble?: number;
  /** 🥊 CONTACT: it grips what it strikes (a jaw, fang, pincer, a coil): it keeps hold, and its blow does not throw the other up. */
  grips?: boolean;
};
export type FightEvent =
  /* 🐊 BITEFIGHT: `bite`: a tear from a jaw that is in (a croc's squeeze or death roll, a shark's shake; `bite.ts`) */
  | { kind: "hit"; from: string; to: string; at: [number, number]; at3?: V3c; grip?: boolean; bite?: "clamp" | "roll" | "shake"; gap: number; damage: number; knock: number; dir: [number, number]; mass: number; speed: number; blocked: boolean; crit?: boolean; arrow?: boolean; launch?: { up: number; back: number } }
  /* 🎬 MOBMOVE2: a thrown body crashes down (dust and shake; 🐘 MOBMASS can throw its dirt blocks from here). */
  | { kind: "land"; from: string; at: [number, number]; mass: number; speed: number }
  | { kind: "fall"; from: string; to: string; at: [number, number]; damage: number; blocks: number }
  | { kind: "dodge"; from: string; to: string; at: [number, number] }
  | { kind: "whiff"; from: string; to: string; at: [number, number] }
  | { kind: "step"; from: string; at: [number, number]; mass: number; speed: number }
  | { kind: "death"; from: string; to: string; at: [number, number] };

/** The contact a strike needs (blocks between the two bodies). */
export const CONTACT = 0.1;
const cbrt = Math.cbrt;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Mass from size: its radius on the ground cubed (a creature 2 blocks wide weighs 1). */
export const massOf = (r: number) => Math.max(0.01, r * r * r);
/** How long it draws back before it strikes (the telegraph): heavier is slower. */
export const windUpOf = (mass: number) => clamp(0.35 + 0.3 * cbrt(mass), 0.35, 1.6);
/** How fast it can turn (radians a second). */
/* 🦖 C129FIGHT: past 4 blocks across, as real giants do (time grows with the root of their size): by weight alone a
   1,200-block one took ten minutes to turn round and an hour to reach a walk. */
const BIG = 4;
export const turnRateOf = (mass: number) => { const r = cbrt(mass); return r <= BIG ? 4 / (1 + 0.6 * r) : (4 / (1 + 0.6 * BIG)) * Math.sqrt(BIG / r); };
/** How fast it can gain or lose speed (blocks/s²). */
export const accelOf = (mass: number) => { const r = cbrt(mass); return r <= BIG ? 10 / (1 + r) : (10 / (1 + BIG)) * Math.pow(r / BIG, 0.25); };
/** The knockback a strike gives (blocks/s): more from a heavier striker, less on a heavier target. */
export function knockOf(striker: number, target: number, power = 1): number {
  return clamp(9 * power * (striker / (striker + target)) * (0.6 + 0.4 * cbrt(striker)), 0, 14);
}
/** 🎬 MOBMOVE2: the throw of a hit: up and back by `knockOf` (the hitter's mass against the target's) and its speed. */
export function launchOf(striker: number, target: number, speed: number): { up: number; back: number } {
  const v = knockOf(striker, target, 0.6 + 0.4 * clamp(Math.abs(speed) / 8, 0, 1));
  return { up: clamp(v * 0.8, 3, 9), back: clamp(v * 0.5, 1.5, 7) };
}
/** A hitter this many times heavier throws its target even without a charge. */
export const THROWS_AT = 3;
/** A charge throws one up to twice the charger's own mass; a far heavier one only staggers. */
export const CHARGE_THROWS_AT = 0.5;
/** How far it stands off while it circles (the gap between bodies). */
export const rangeOf = (r: number) => 0.6 + 0.3 * r;

/** Camera shake setting: what each wave is worth. */
export type ShakeMode = "off" | "low" | "full";
export const SHAKE_MODES: ShakeMode[] = ["off", "low", "full"];
const SHAKE_BY: Record<ShakeMode, number> = { off: 0, low: 0.35, full: 1 };
/**
 * The shake a hit or a step sends to the camera `dist` blocks away (0…1.5; the viewer turns it into a jolt): from the
 * mover's mass and speed, falling off with distance (half at its reach, `waveOf`).
 */
export function shakeAt(mass: number, speed: number, dist: number, kind: "hit" | "step", mode: ShakeMode = "full"): number {
  const src = (kind === "hit" ? 0.45 : 0.15) * cbrt(mass) * (0.5 + Math.abs(speed) / 6);
  const reach = waveOf(mass);
  return clamp(SHAKE_BY[mode] * src / (1 + (dist / reach) ** 2), 0, 1.5);
}
/** How far its shake wave carries (blocks): the expanding ring it sends out when it hits or steps. */
export const waveOf = (mass: number) => (2 + 6 * cbrt(mass)) * TUNE.shake;
/** Its rings: how far it sees, hears, can be heard (louder the heavier and faster), and its shake wave's reach. */
export function ringsOf(r: number, speed = 0): { sees: number; hears: number; heard: number; wave: number } {
  const m = massOf(r);
  const round = (v: number) => Math.round(v * 100) / 100;
  return { sees: round(8 + 8 * r), hears: round(6 + 5 * r), heard: round(clamp((2 + 5 * cbrt(m)) * (0.4 + Math.abs(speed) / 4), 1, 80) * TUNE.heard), wave: round(waveOf(m)) };
}

export function makeFighter(o: { id: string; x: number; z: number; heading?: number; r: number; walk: number; hp?: number; maxHp?: number; fear?: number; anger?: number; mass?: number; mc?: McStats; name?: string }, rand: () => number = Math.random): Fighter {
  const mass = o.mass ?? massOf(o.r);
  const mc = o.mc ?? mcStatsFor(o.name ?? o.id, o.r);
  /* ⚔ FIGHTS 2: health is the Minecraft mob's, in half-hearts. */
  const maxHp = o.maxHp ?? mc.health;
  return {
    id: o.id, x: o.x, z: o.z, heading: o.heading ?? 0, speed: 0, vx: 0, vz: 0, r: o.r, mass, hp: o.hp ?? maxHp, maxHp,
    walk: Math.max(0, o.walk), phase: "approach", t: 0, fear: clamp(o.fear ?? 0.2, 0, 1), anger: clamp(o.anger ?? 0.5, 0, 1),
    circleDir: rand() < 0.5 ? 1 : -1, telegraph: 0, feint: 0, strideLeft: 0.9 + 0.9 * o.r, lunge: 0,
    mc, scale: scaleOf(o.r, mc), charger: chargeFor(o.name ?? o.id), y: 0, vy: 0, onGround: true, peak: 0, inv: 0, lastDmg: 0, lastTaken: 0, acc: 0,
  };
}

/** World blocks per Minecraft block for a creature of this radius matched to this mob (never under 1). */
export const scaleOf = (r: number, mc: McStats) => Math.max(1, (2 * r) / mc.width);
/** Mobs that leap at their target (LeapAtTargetGoal, y 0.4): a strike from the leap lands falling, a critical. */
const LEAPS = /spider|wolf/i;

/** The gap between two bodies (negative: they overlap). */
export const gapOf = (a: { x: number; z: number; r: number }, b: { x: number; z: number; r: number }) => Math.hypot(b.x - a.x, b.z - a.z) - a.r - b.r;

type Shaped = { x: number; z: number; r: number; y?: number; gy?: number; heading: number; tip?: [number, number]; tipY?: number; caps?: Cap[]; body?: [number, number, number, number][] };
/** 👁 SENSES: where its striking part is now (world x, z). */
export function tipOf(f: Shaped): [number, number] {
  const [side, fwd] = f.tip ?? [0, f.r];
  const s = Math.sin(f.heading), c = Math.cos(f.heading);
  return [f.x + s * fwd + c * side, f.z + c * fwd - s * side];
}
/** 🥊 CONTACT: the height of the middle of its body (world). */
export const midOf = (b: Shaped) => { const c = worldCaps(b); return c.reduce((s, k) => s + (k[1] + k[4]) / 2, 0) / Math.max(1, c.length); };
/** How far a point is from a body (its boxes, or its circle); 0 inside. */
export function toBody(b: Shaped, px: number, pz: number): number {
  if (!b.body?.length) return Math.max(0, Math.hypot(px - b.x, pz - b.z) - b.r);
  let best = Infinity;
  for (const [x0, z0, x1, z1] of b.body) {
    const dx = Math.max(b.x + x0 - px, 0, px - (b.x + x1)), dz = Math.max(b.z + z0 - pz, 0, pz - (b.z + z1));
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}
/** 🦖 C129FIGHT: a giant fights with its whole body. Its mouth is tens of blocks up and back from its belly, so two of them stood
 *  pressed together for minutes with neither "in reach": their flesh touching (within 2% of its size) is a blow landing. */
const GIANT = (f: Shaped, foe: Shaped) => f.r > 8 && !!f.caps?.length && !!foe.caps?.length, PRESS = 0.02;
/** 👁 SENSES (J: "they dont touch eachother and strike well beyond their range"): its striking part to the other's body. */
export const strikeGap = (f: Shaped, foe: Shaped) => contactOf(f, foe).gap;
/**
 * 🥊 CONTACT: its striking part to the other's flesh in 3D (a claw above a body does not touch it), and where they
 * meet. A body known only as boxes on the ground (no capsules) is tested on the ground plane, as before.
 */
export function contactOf(f: Shaped, foe: Shaped): { gap: number; at: V3c } {
  if (foe.caps?.length || !foe.body?.length) {
    const part = partToBody(f, foe), body = GIANT(f, foe) ? bodyGap(f, foe) : null;
    return body && body.gap - PRESS * f.r < part.gap ? { gap: Math.max(0, body.gap - PRESS * f.r), at: body.pb } : part;
  }
  const [x, z] = tipOf(f);
  return { gap: toBody(foe, x, z), at: [x, (f.gy ?? 0) + (f.y ?? 0) + (f.tipY ?? f.r), z] };
}
/** How far its part must still travel if it faced the other: centre to body, less its part's length (for closing in). */
export function closeGap(f: Shaped, foe: Shaped): number {
  const [side, fwd] = f.tip ?? [0, f.r];
  /* 🥊 CONTACT: to the nearest of its flesh (a snake is a long coil, not a circle round its middle). */
  if (GIANT(f, foe)) return bodyGap(f, foe).gap - PRESS * f.r;
  if (foe.caps?.length) return nearFlesh(foe, aimFrom(f)).d - Math.hypot(side, fwd);
  return toBody(foe, f.x, f.z) - Math.hypot(side, fwd);
}
/** 🥊 CONTACT: where it strikes from: its centre at its striking part's height. */
const aimFrom = (f: Shaped): V3c => [f.x, (f.gy ?? 0) + (f.y ?? 0) + (f.tipY ?? f.r), f.z];
/** 🥊 CONTACT: which way to face to strike the other: its nearest flesh (else its centre). */
export function aimAt(f: Shaped, foe: Shaped): number {
  if (!foe.caps?.length) return Math.atan2(foe.x - f.x, foe.z - f.z);
  const [side] = f.tip ?? [0, 0], q = nearFlesh(foe, aimFrom(f)).q;
  /* Its part sits off to one side: turn so the part, not its nose, lines up. */
  const d = Math.hypot(q[0] - f.x, q[2] - f.z);
  return Math.atan2(q[0] - f.x, q[2] - f.z) - Math.asin(Math.max(-1, Math.min(1, side / Math.max(1e-6, d))));
}
/** The reach past its part a strike lands within (its own, or the contact, by the Settings). */
export const reachNow = (f: { reach?: number }) => f.reach ?? CONTACT * TUNE.reach;
const turnTo = (from: number, to: number) => { let d = (to - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/** The most one step moves a fight on (s), and the game ticks that is: a tab left asleep does not run its whole gap at once. */
export const MAX_STEP = 0.5, MAX_TICKS = MAX_STEP * TPS;
/** A time step that can be run: real and forward (NaN gets past a plain `dt <= 0`). */
const runs = (dt: number) => Number.isFinite(dt) && dt > 0;

/**
 * One step of `f`'s fight with `foe` (`foe` is read, never changed: what lands on it comes back as a "hit" event, and
 * its owner calls `takeHit`). Moves `f` along its heading at its own speed plus any knockback.
 */
export function stepFight(f: Fighter, foe: Fighter, dt: number, rand: () => number = Math.random): FightEvent[] {
  const out: FightEvent[] = [];
  if (!runs(dt)) return out;
  dt = Math.min(dt, MAX_STEP);
  /* 🎬 MOBMOVE2: thrown: it flies its arc (even when the blow killed it) and crashes. */
  if (f.air) { fly(f, dt, out); return out; }
  if (f.phase === "dead") return out;
  if (f.phase === "down" || f.phase === "getup") {
    f.t -= dt; f.speed = 0; f.inv = Math.max(0, f.inv - dt);
    /* 🐺 PACKHUNT (J: "i want it to be realer"): it lands with the speed it was thrown at and skids to a stop. */
    f.x += f.vx * dt; f.z += f.vz * dt;
    const skid = Math.hypot(f.vx, f.vz);
    const drag = Math.exp(-SKID_DRAG * dt); f.vx *= drag; f.vz *= drag;
    if (f.phase === "getup") f.vx = f.vz = 0;
    /* 🦖 C129FIGHT (J: "they seem to have a limited roll over limit"): it rolls on over the ground until its speed is gone, then lies on its side. */
    const rolling = f.phase === "down" && skid > 0.3;
    if (rolling) f.tumble = (f.tumble ?? Math.PI / 2) + (skid / Math.max(0.3, f.r * 0.6)) * dt;
    if (f.phase === "down" && !rolling && f.t <= 0) { f.phase = "getup"; f.t = GETUP_S; }
    else if (f.phase === "getup" && f.t <= 0) { f.phase = "recover"; f.t = 0.25; }
    if (f.phase === "down" && !rolling) { const lie = Math.PI / 2, d = turnTo(f.tumble ?? lie, lie); f.tumble = Math.abs(d) < 0.02 ? lie : (f.tumble ?? lie) + d * Math.min(1, dt * 8); }
    else if (f.phase !== "down") f.tumble = f.phase === "getup" ? (Math.PI / 2) * (f.t / GETUP_S) : 0;
    return out;
  }
  /* 👁 SENSES: how far it is from striking distance (its part to the other's body, as if it faced it). */
  const gap = closeGap(f, foe);
  const toFoe = aimAt(f, foe), range = rangeOf(f.r);
  const wind = windUpOf(f.mass);
  let want = toFoe, wantSpeed = 0, turnK = 1, accelK = 1;
  f.t -= dt;
  f.inv = Math.max(0, f.inv - dt);
  if (f.hold) f.hold = f.phase === "recover" ? Math.max(0, f.hold - dt) : 0;
  if (foe.phase === "dead") { f.phase = "recover"; f.t = Math.max(f.t, 0.5); }
  /* 🎬 MOBMOVE2: with room for a run-up, a charger charges instead of walking in. */
  if (f.charger && f.phase === "approach" && foe.phase !== "dead" && f.walk > 0 && gap >= chargeRoomOf(f.r) && gap <= chargeSpeedOf(f.walk) * CHARGE_MOST * 0.8) {
    f.phase = "windup"; f.charging = true; f.t = f.charger.wind; f.telegraph = 0; f.feint = 0;
  }
  switch (f.phase) {
    case "charge": {
      /* The run-up: flat out at it; the footfalls go out as steps (the shake). */
      wantSpeed = chargeSpeedOf(f.walk); turnK = 1.2; accelK = 3;
      const hit = contactOf(f, foe);
      if (f.charger?.leaps && gap <= Math.max(1, 1.5 * f.r)) {
        f.charging = false; f.phase = "windup"; f.t = 0;
      } else if (hit.gap <= reachNow(f)) {
        // A predicted step is not contact. The target can still turn or move out of the way.
        const e = resolveStrike(f, foe, Math.max(0, hit.gap), rand, true);
        if (e.kind === "hit") e.at3 = hit.at.map((v) => Math.round(v * 1000) / 1000) as V3c;
        out.push(e);
        wantSpeed = 0; f.speed = 0; f.charging = false; f.phase = "impact"; f.t = f.charger!.impact;
      } else if (f.t <= 0) {
        out.push({ kind: "whiff", from: f.id, to: foe.id, at: [f.x, f.z] });
        f.charging = false; f.phase = "recover"; f.t = f.charger!.recover;
      }
      break;
    }
    case "impact":
      wantSpeed = 0; turnK = 0; accelK = 4;
      if (f.t <= 0) { f.phase = "recover"; f.t = f.charger?.recover ?? 0.5; }
      break;
    case "approach":
      wantSpeed = f.walk * (gap > range * 3 ? 1 : 0.7);
      if (gap <= range * 1.1) {
        /* At range: circle and look for an opening (a quick one, the angrier and the closer); now and then a feint. */
        f.phase = "circle"; f.t = (0.6 + rand() * 1.6) * (1.2 - f.anger * 0.5); f.circleDir = rand() < 0.5 ? 1 : -1;
        f.feint = rand() < 0.35 ? 0.35 : 0;
      }
      break;
    case "circle": {
      /* Sideways round the foe, holding the range: it faces where it walks (feet planted; no sliding sideways). */
      const hold = clamp((gap - range) / Math.max(0.3, range), -1, 1);
      want = toFoe + f.circleDir * (Math.PI / 2 - hold * 0.9);
      wantSpeed = f.walk * 0.45;
      if (f.feint > 0) { f.feint -= dt; f.telegraph = Math.min(0.5, f.telegraph + dt * 3); if (f.feint <= 0) f.telegraph = 0; }
      /* 🦖 C129FIGHT (J: "the tabs are saying their fighting"): it only draws back with the other in reach of its lunge. */
      if (f.t <= 0) { f.telegraph = 0; f.feint = 0; if (gap <= range * 1.6) { f.phase = "windup"; f.t = wind; } else f.phase = "approach"; }
      if (gap > range * 3) f.phase = "approach";
      break;
    }
    case "windup":
      /* Faces it and draws back (the clip draws back; the body holds still): the telegraph. */
      turnK = 1.6; wantSpeed = 0;
      f.telegraph = clamp(1 - f.t / (f.charging ? f.charger!.wind : wind), 0, 1);
      if (f.t <= 0 && f.charging) { f.phase = "charge"; f.t = CHARGE_MOST; f.telegraph = 0; }
      else if (f.t <= 0) {
        f.phase = "strike"; f.telegraph = 1;
        const lungeT = Math.min(1.4, 0.22 + 0.08 * cbrt(f.mass));
        f.t = lungeT;
        f.lunge = Math.max(f.walk * 1.6, (Math.min(Math.max(0, gap), range * 1.6) + (f.r > BIG ? f.r * 0.35 : 0.05)) / lungeT * 1.15); /* 🦖 a giant's wings and arms swing back by a third of it as it strikes: it drives on till it touches */
        f.speed = Math.max(f.speed, f.lunge * (f.r > BIG ? 1 : 0.6)); /* 🦖 C129FIGHT: a giant gathers speed too slowly to make up the rest */
        if (LEAPS.test(f.mc.as) && f.onGround) { f.vy = 0.4 * TPS * f.scale; f.onGround = false; f.peak = f.y; }
      }
      break;
    case "strike":
      /* Drives in: lands only when its striking part touches the other's body (👁 SENSES: part to body, not circles). */
      turnK = 0.8; accelK = 6; wantSpeed = f.lunge;
      const hit = contactOf(f, foe), hitGap = hit.gap;
      /* 🥊 CONTACT: a leap that carries it over the other's middle comes down onto it (that blow lands on the way down);
         one that meets its side lands at once. */
      const rising = !f.onGround && f.vy > 0 && LEAPS.test(f.mc.as) && (f.gy ?? 0) + f.y > midOf(foe);
      if (rising && f.t <= 0) f.t = 1 / TPS;
      if (!rising && hitGap <= reachNow(f)) {
        f.telegraph = 0;
        const e = resolveStrike(f, foe, hitGap, rand);
        /* 🥊 CONTACT: where the part met the flesh (the replay's spark); a landed hit keeps its grip a moment. */
        if (e.kind === "hit") { e.at3 = hit.at.map((v) => Math.round(v * 1000) / 1000) as V3c; if (f.grips) { e.grip = true; f.hold = 0.35 + 0.4 * wind; } }
        out.push(e);
        f.speed = 0;
        f.phase = "recover"; f.t = 0.35 + 0.4 * wind;
      } else if (f.t <= 0 && f.r > 2 * BIG && f.t > -2.5 && hitGap < range * 3) { /* 🦖 a giant's lunge drives on till it touches */
      } else if (f.t <= 0) {
        if (f.r > BIG) f.speed *= 0.25; /* 🦖 C129FIGHT: a giant that missed plants its feet: it slid on for a hundred blocks */
        f.telegraph = 0;
        out.push({ kind: "whiff", from: f.id, to: foe.id, at: [f.x, f.z] });
        f.phase = "recover"; f.t = 0.5 + 0.5 * wind;
      }
      break;
    case "recover":
      wantSpeed = 0; turnK = 0.6;
      if (f.t <= 0 && foe.phase !== "dead") {
        /* 🎬 MOBMOVE2: a heavy charger goes back for a run-up. */
        if (f.charger && !f.charger.leaps && gap < chargeRoomOf(f.r)) { f.phase = "backoff"; f.t = MAKE_ROOM_S; }
        else if (f.anger + rand() * 0.35 >= f.fear + 0.1) { f.phase = gap > range * 1.5 ? "approach" : "circle"; f.t = 0.3 + rand() * 0.8; f.circleDir = rand() < 0.5 ? 1 : -1; }
        else { f.phase = "backoff"; f.t = 0.8 + rand() * 0.8; }
      }
      break;
    case "backoff":
      /* Arcs away, then comes again. */
      want = toFoe + Math.PI - f.circleDir * 0.7; wantSpeed = f.walk * 0.6;
      if (f.t <= 0 || (f.charger && !f.charger.leaps && gap >= chargeRoomOf(f.r) * 1.15)) { f.phase = "approach"; f.fear = Math.max(0, f.fear - 0.1); }
      break;
    case "stagger":
      /* Knocked: no control while it is carried; then it recovers. */
      wantSpeed = 0; turnK = 0; accelK = 3; f.telegraph = 0;
      /* Then it backs off (afraid), or (angry) counters at once, or steadies itself. */
      if (f.t <= 0) {
        if (f.fear > f.anger + 0.25) { f.phase = "backoff"; f.t = 0.8 + rand() * 0.6; }
        else if (rand() < 0.25 + f.anger * 0.4) { f.phase = "windup"; f.t = wind * 0.8; }
        else { f.phase = "recover"; f.t = 0.25; }
      }
      break;
  }
  move(f, want, wantSpeed, dt, turnK, accelK, out);
  return out;
}

/** 🐺 PACKHUNT: the part of its speed a thrown body keeps along the ground when it crashes, and how fast the ground takes it. */
export const SKID_KEEP = 0.6, SKID_DRAG = 3.5;
/** 🦖 C129FIGHT: are two really trading blows: did either land a hit on the other in the last few seconds? */
export const FIGHTING_FOR = 6;
export function tradingBlows(log: readonly { kind: string; t: number; from: string; to?: string }[], a: string, b: string, now: number): boolean {
  for (let i = log.length - 1; i >= 0 && log[i]!.t >= now - FIGHTING_FOR; i--) { const e = log[i]!; if (e.kind === "hit" && e.t <= now && ((e.from === a && e.to === b) || (e.from === b && e.to === a))) return true; }
  return false;
}
/** 🎬 MOBMOVE2: one step of a thrown body: along its arc, rolling, until it crashes and lies there. */
function fly(f: Fighter, dt: number, out: FightEvent[]) {
  if (!runs(dt)) return;
  const a = f.air!;
  /* A broken throw (no time in the air, or a number that is not one) comes down where it is, with no skid. */
  const ok = a.time > 0 && Number.isFinite(a.time + a.t + a.vx + a.vy + a.vz);
  f.speed = 0;
  if (ok) {
    const step = Math.min(dt, a.time - a.t);
    a.t += step; f.x += a.vx * step; f.z += a.vz * step;
    f.y = heightAt(a, a.t); f.tumble = rollAt(a, a.t); f.onGround = false;
    if (a.t < a.time - 1e-6) return;
  }
  f.air = undefined; f.y = 0; f.vy = 0; f.vx = ok ? a.vx * SKID_KEEP : 0; f.vz = ok ? a.vz * SKID_KEEP : 0; f.peak = 0; f.onGround = true; f.tumble = Math.PI / 2;
  if (f.phase !== "dead") { f.phase = "down"; f.t = DOWN_S; }
  out.push({ kind: "land", from: f.id, at: [f.x, f.z], mass: f.mass, speed: ok ? a.vy : 0 });
}

/** Turns toward `want` and eases its speed toward `wantSpeed`, by its weight; carried by any knockback; counts strides. */
export function move(f: Fighter, want: number, wantSpeed: number, dt: number, turnK: number, accelK: number, out: FightEvent[]) {
  if (!runs(dt)) return;
  dt = Math.min(dt, MAX_STEP);
  const turn = turnTo(f.heading, want), most = turnRateOf(f.mass) * turnK * dt;
  f.heading += clamp(turn, -most, most);
  /* A sharp turn wants a slower step (a heavy one swings round before it goes). */
  const target = wantSpeed * (Math.abs(turn) > 1.2 ? 0.35 : 1);
  const a = accelOf(f.mass) * accelK * dt;
  f.speed += clamp(target - f.speed, -a, a);
  f.x += Math.sin(f.heading) * f.speed * dt;
  f.z += Math.cos(f.heading) * f.speed * dt;
  /* ⚔ FIGHTS 2: knockback and falls on the game's ticks (mc.ts: gravity 0.08, drag 0.98, friction 0.546 / 0.91). */
  const x0 = f.x, z0 = f.z;
  f.acc = Number.isFinite(f.acc) ? f.acc + dt : dt;
  for (let n = 0; n < MAX_TICKS && f.acc >= 1 / TPS; n++) {
    f.acc -= 1 / TPS;
    const k = f.scale, step = 1 / TPS;
    f.x += f.vx * step; f.z += f.vz * step;
    if (!f.onGround || f.vy > 0) {
      f.y += f.vy * step;
      if (f.y <= 0) {
        f.y = 0; f.vy = 0; f.onGround = true;
        const blocks = (f.peak - 0) / k, dmg = mcFallDamage(blocks);
        if (dmg > 0) { f.hp = Math.max(0, f.hp - dmg); out.push({ kind: "fall", from: f.id, to: f.id, at: [f.x, f.z], damage: dmg, blocks: Math.round(blocks * 100) / 100 }); if (f.hp <= 0) f.phase = "dead"; }
        f.peak = 0;
      } else { f.onGround = false; f.peak = Math.max(f.peak, f.y); f.vy = ((f.vy / (TPS * k)) - GRAVITY) * AIR_DRAG_Y * TPS * k; }
    }
    const fr = f.onGround ? GROUND_FRICTION : AIR_FRICTION;
    f.vx *= fr; f.vz *= fr;
    if (Math.hypot(f.vx, f.vz) < 0.01 * k) f.vx = f.vz = 0;
  }
  /* Ticks past the most are let go, not owed to the next frame. */
  if (f.acc >= 1 / TPS) f.acc %= 1 / TPS;
  const kx = f.x - x0, kz = f.z - z0;
  f.strideLeft -= Math.abs(f.speed) * dt + Math.hypot(kx, kz);
  if (f.strideLeft <= 0) { f.strideLeft = 0.9 + 0.9 * f.r; out.push({ kind: "step", from: f.id, at: [f.x, f.z], mass: f.mass, speed: Math.abs(f.speed) }); }
}

/** A strike that touched: the foe dodges (small and afraid), blocks (big and angry), or takes it. */
function resolveStrike(f: Fighter, foe: Fighter, gap: number, rand: () => number, charged = false): FightEvent {
  const ready = !["windup", "strike", "stagger", "dead", "charge", "launched", "down", "getup"].includes(foe.phase);
  const nx = (foe.x - f.x), nz = (foe.z - f.z), n = Math.max(1e-6, Math.hypot(nx, nz));
  const dir: [number, number] = [nx / n, nz / n];
  const at: [number, number] = [f.x + dir[0] * (n - foe.r), f.z + dir[1] * (n - foe.r)];
  /* ⚔ FIGHTS 2: no mob blocks in the game; a ready one may still sidestep (a miss). */
  if (ready) {
    const nimble = 0.3 / (1 + cbrt(foe.mass));
    const dodge = clamp(0.05 + nimble + 0.25 * foe.fear * (f.mass > foe.mass ? 1.3 : 0.7), 0, 0.5);
    if (rand() < dodge) return { kind: "dodge", from: f.id, to: foe.id, at };
  }
  const crit = !f.onGround && f.vy < 0;
  const launch = !f.grips && f.mass >= foe.mass * (charged ? CHARGE_THROWS_AT : THROWS_AT) ? launchOf(f.mass, foe.mass, f.speed) : undefined;
  return { kind: "hit", launch, from: f.id, to: foe.id, at: f.tip || foe.body ? tipOf(f) : at, gap, damage: Math.round(hitDamage(f.mc.damage, crit, foe.mc.armor, foe.mc.toughness) * TUNE.damage * damageBy(f.id) * 100) / 100, knock: hitKnock(f.mc.attackKb, f.mass, foe.mass, f.speed, f.walk), dir, mass: f.mass, speed: f.speed, blocked: false, crit };
}

/**
 * What a hit does to the one it lands on: health, knockback along the blow, a stagger (not when blocked), and its
 * feelings (more afraid of a heavier striker, angrier either way). True when it killed it.
 */
export function takeHit(t: Fighter, e: Extract<FightEvent, { kind: "hit" }>): boolean {
  if (t.phase === "dead") return false;
  /* ⚔ FIGHTS 2: within 0.5 s of a hit only a stronger one counts, by its difference, and none knocks back. */
  const r = throughIframes(t.inv, t.lastDmg, e.damage);
  t.inv = r.left; t.lastDmg = r.last; t.lastTaken = r.take;
  if (r.take <= 0) return false;
  t.hp = Math.max(0, Math.round((t.hp - r.take) * 100) / 100);
  /* 🎬 MOBMOVE2: a charge is not stopped by a lighter one's blow; one already thrown or down is not knocked again. */
  if ((t.charging && e.mass < t.mass) || t.air || t.phase === "down" || t.phase === "getup") {
    if (t.hp <= 0) { t.phase = "dead"; t.speed = 0; return true; }
    return false;
  }
  t.charging = false;
  if (e.launch && r.knock) {
    t.air = flightOf(e.dir, e.launch.up, e.launch.back);
    t.vx = t.vz = t.vy = 0; t.speed = 0; t.telegraph = 0; t.onGround = false; t.hold = 0;
    t.phase = t.hp <= 0 ? "dead" : "launched";
    return t.hp <= 0;
  }
  if (r.knock && !e.bite) {
    const k = t.scale * TPS, v = knockback([t.vx / k, t.vy / k, t.vz / k], e.dir[0], e.dir[1], e.knock, t.mc.kbRes, t.onGround);
    /* 👁 SENSES (J, 21:10: "the titanaboa sent it insanely far"): never slides further than KNOCK_SLIDE of its own radius. */
    const most = slideCap(t.r, t.scale), h = Math.hypot(v[0], v[2]);
    if (h > most) { v[0] *= most / h; v[2] *= most / h; if (t.r > 2 * BIG) v[1] *= most / h; }
    t.vx = v[0] * k; t.vz = v[2] * k;
    if (v[1] > 0 && t.onGround && !e.grip) { t.vy = v[1] * k; t.onGround = false; t.peak = t.y; }
  }
  t.fear = clamp(t.fear + 0.12 * (e.mass / (e.mass + t.mass)) * 2, 0, 1);
  t.anger = clamp(t.anger + 0.08, 0, 1);
  t.telegraph = 0;
  if (t.hp <= 0) { t.phase = "dead"; t.speed = 0; return true; }
  /* 🐊 BITEFIGHT: a held one is not staggered by the jaw's tears: it keeps fighting (the shark bites back) */
  if (r.knock && !e.bite) { t.phase = "stagger"; t.t = 0.5; t.speed = 0; }
  return false;
}
/** The most a knock-back slides a body: this many times its radius (a hard Minecraft hit throws a mob a few of its widths). */
export const KNOCK_SLIDE = 3;
/** The strongest knock any Minecraft mob gives (a ravager or warden: 0.4 + 1.5 / 2 blocks a tick). */
export const KNOCK_MAX = 1.15;
/** The horizontal speed (Minecraft blocks a tick) that slides a body KNOCK_SLIDE radii in all (a lifted hit flies ~8 ticks' worth). */
/* 🦖 C129FIGHT: a giant rocks back at most 24 blocks: three of its own radii threw Cthulhu 145. */
export const slideCap = (r: number, scale: number) => (KNOCK_SLIDE * Math.min(r, 2 * BIG)) / Math.max(1e-6, scale) / 8;
/**
 * 👁 SENSES: a hit's knock-back from the real hit: the mob's own (0.4 + attack_knockback / 2) × how heavy the striker is
 * against the target (equal: 1×; far heavier: up to 1.5×; far lighter: down to 0.25×) × how fast it drove in, by the
 * Settings, never over the strongest mob's.
 */
export function hitKnock(attackKb: number, strikerMass: number, targetMass: number, speed: number, walk: number): number {
  const byMass = clamp((2 * strikerMass) / (strikerMass + targetMass), 0.25, 1.5);
  const bySpeed = 0.7 + 0.3 * clamp(Math.abs(speed) / Math.max(0.5, walk * 1.6), 0, 1);
  return Math.round(clamp(meleeKnock(attackKb) * byMass * bySpeed * TUNE.knock, 0, KNOCK_MAX * Math.max(1, TUNE.knock)) * 1000) / 1000;
}
/** A dodge: it hops aside (a quick push across the blow). */
export function takeDodge(t: Fighter, from: { x: number; z: number }, rand: () => number = Math.random) {
  const nx = t.x - from.x, nz = t.z - from.z, n = Math.max(1e-6, Math.hypot(nx, nz)), side = rand() < 0.5 ? 1 : -1;
  const hop = 4 / (1 + 0.5 * cbrt(t.mass));
  t.vx += (-nz / n) * side * hop + (nx / n) * hop * 0.3; t.vz += (nx / n) * side * hop + (nz / n) * hop * 0.3;
}

/** 👁 SENSES: how far from its centre another is held off: its body's narrower side (a snake is long and thin), else its circle. */
export function apartOf(f: { r: number; body?: [number, number, number, number][] }): number {
  if (!f.body?.length) return f.r;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const b of f.body) { x0 = Math.min(x0, b[0]); z0 = Math.min(z0, b[1]); x1 = Math.max(x1, b[2]); z1 = Math.max(z1, b[3]); }
  return Math.min(f.r, Math.max(0.15, Math.min(x1 - x0, z1 - z0) / 2));
}
/**
 * Two bodies never pass through each other: pushed apart, the lighter one further. 🥊 CONTACT: with capsules (read off
 * the model), where their flesh meets in 3D, so a snake's coil and a crab's leg can lie against each other.
 */
export function keepApart(a: Fighter, b: Fighter) {
  if (a.caps?.length || b.caps?.length) { separateBodies(a, b); return; }
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.max(1e-6, Math.hypot(dx, dz)), over = apartOf(a) + apartOf(b) - d;
  if (over <= 0) return;
  const wa = b.mass / (a.mass + b.mass), wb = 1 - wa;
  a.x -= (dx / d) * over * wa; a.z -= (dz / d) * over * wa;
  b.x += (dx / d) * over * wb; b.z += (dz / d) * over * wb;
}

/** How far apart two bodies' flesh is (3D; negative: overlapping). */
export const fleshGap = (a: Shaped, b: Shaped) => bodyGap(a, b).gap;
/** The most a body closes on the other in one step to keep its grip (a grab is lost past this). */
export const holdReach = (f: Fighter) => 0.5 * f.r + 0.3;
/**
 * 🥊 CONTACT: a fighter that just landed a hit keeps its grip (its jaw stays in, its coil stays on): it is drawn back
 * onto the other's body if a knock pulled them apart, or lets go if the other was thrown out of its reach. Run after
 * `keepApart`. Returns whether it still holds.
 */
export function holdOn(f: Fighter, foe: Fighter): boolean {
  if (!f.hold || f.phase !== "recover" || foe.phase === "dead") { f.hold = 0; return false; }
  const g = closeOn(f, foe, holdReach(f));
  if (g > 0.2) { f.hold = 0; return false; }
  return true;
}

/**
 * A whole 1v1 with no world round it (the tests, and a quick sense of who wins): both act each step until one dies or
 * time is up. Every event comes back, with when.
 */
export function duel(a: Fighter, b: Fighter, o: { seconds?: number; dt?: number; rand?: () => number; onFrame?: (time: number) => void } = {}): { events: (FightEvent & { time: number })[]; deadAt: number | null; winner: string | null } {
  const dt = o.dt ?? 1 / 30, rand = o.rand ?? Math.random, seconds = o.seconds ?? 60;
  const events: (FightEvent & { time: number })[] = [];
  const side = (me: Fighter, other: Fighter, time: number) => {
    for (const e of stepFight(me, other, dt, rand)) {
      events.push({ ...e, time });
      if (e.kind === "hit" && takeHit(other, e)) events.push({ kind: "death", from: me.id, to: other.id, at: [other.x, other.z], time });
      if (e.kind === "dodge") takeDodge(other, me, rand);
    }
  };
  for (let time = 0; time < seconds; time += dt) {
    side(a, b, time);
    if (b.phase !== "dead") side(b, a, time);
    keepApart(a, b);
    holdOn(a, b); holdOn(b, a);
    o.onFrame?.(time);
    if (a.phase === "dead" || b.phase === "dead") return { events, deadAt: time, winner: a.phase === "dead" ? b.id : a.id };
  }
  return { events, deadAt: null, winner: null };
}
