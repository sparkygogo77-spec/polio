/**
 * ⚔ FIGHTS 2 (J, 2 Dec: "perfect fight physics to minecraft, arrows stick how they should, damage makes sense"):
 * Minecraft Java Edition's combat numbers, from the game's own code (LivingEntity, AbstractArrow, BowItem,
 * CombatRules) as the Minecraft Wiki gives them. Import-free (tests/fights2.mjs runs it in Node). Units are the game's:
 * blocks, ticks (20 a second), health in half-hearts (a player has 20).
 *
 *   gravity (living)         0.08 blocks/tick², then vertical drag × 0.98 a tick         LivingEntity.travel
 *   ground friction          × 0.546 a tick (block slipperiness 0.6 × 0.91); air × 0.91  LivingEntity.travel
 *   knockback                0.4 per hit: horizontal = v/2 − away·s, vertical = min(0.4, vy/2 + s) on the ground;
 *                            s × (1 − knockback resistance); a mob's attack_knockback adds s/2 more   LivingEntity.knockback
 *   invulnerability          10 ticks (0.5 s) after a hit: a weaker hit does nothing, a stronger one only its
 *                            difference, and neither knocks back                                    LivingEntity.hurt
 *   armour                   damage × (1 − min(20, max(armour/5, armour − 4·damage/(toughness + 8)))/25)  CombatRules
 *   critical                 × 1.5 when the attacker is falling (not on the ground, moving down)      Player.attack
 *   fall damage              ceil(blocks fallen − 3)                                                  LivingEntity.calculateFallDamage
 *   arrow                    gravity 0.05/tick, drag × 0.99 a tick in air (× 0.6 in water); bow speed 3.0 × power,
 *                            power = (t² + 2t)/3 for t = seconds drawn (max 1); damage = ceil(speed × 2.0); a full-draw
 *                            (critical) arrow adds a random 0…damage/2+1; stuck arrows fall out one at a time after
 *                            20 × (30 − count) ticks; an arrow in the ground despawns after 1200 ticks   AbstractArrow, BowItem
 */

export const TPS = 20;
export const GRAVITY = 0.08, AIR_DRAG_Y = 0.98, GROUND_FRICTION = 0.6 * 0.91, AIR_FRICTION = 0.91;
export const KNOCKBACK = 0.4, IFRAMES = 10;
export const ARROW_GRAVITY = 0.05, ARROW_DRAG = 0.99, ARROW_DRAG_WATER = 0.6, BOW_SPEED = 3.0, ARROW_BASE = 2.0;
export const ARROW_GROUND_LIFE = 1200;

/** A mob's numbers (Java Edition, Normal difficulty). `as`: the Minecraft mob it is matched to; `width`: its hitbox width. */
export type McStats = { as: string; health: number; damage: number; armor: number; toughness: number; kbRes: number; attackKb: number; width: number; ranged?: boolean };
const M = (as: string, health: number, damage: number, width: number, o: Partial<McStats> = {}): McStats => ({ as, health, damage, armor: 0, toughness: 0, kbRes: 0, attackKb: 0, width, ...o });
/** The wiki's values for the mobs J's creatures are matched to. */
export const MC_MOBS: Record<string, McStats> = {
  spider: M("spider", 16, 2, 1.4),
  cave_spider: M("cave spider", 12, 2, 0.7),
  zombie: M("zombie", 20, 3, 0.6, { armor: 2 }),
  skeleton: M("skeleton", 20, 2, 0.6, { ranged: true }),
  silverfish: M("silverfish", 8, 1, 0.4),
  wolf: M("wolf", 8, 4, 0.6),
  polar_bear: M("polar bear", 30, 6, 1.4),
  hoglin: M("hoglin", 40, 6, 1.4, { kbRes: 0.6, attackKb: 1 }),
  ravager: M("ravager", 100, 12, 1.95, { kbRes: 0.75, attackKb: 1.5 }),
  iron_golem: M("iron golem", 100, 14.5, 1.4, { kbRes: 1 }),
  guardian: M("guardian", 30, 6, 0.85),
  elder_guardian: M("elder guardian", 80, 8, 2),
  dolphin: M("dolphin", 10, 3, 0.9),
  enderman: M("enderman", 40, 7, 0.6),
  warden: M("warden", 500, 30, 0.9, { kbRes: 1, attackKb: 1.5 }),
};
/** J's creatures, by the word in their name, to the nearest Minecraft mob (first match wins). */
const MATCH: [RegExp, string][] = [
  [/cave.?spider|jumping/i, "cave_spider"], [/spider|tarantula|weaver/i, "spider"], [/crab|lobster|scorpion/i, "zombie"],
  [/skeleton|archer|bow/i, "skeleton"], [/mammoth|elephant|rhino/i, "ravager"], [/orangutan|gorilla|ape|golem/i, "iron_golem"],
  [/bear|tiger|lion/i, "polar_bear"], [/boar|hog/i, "hoglin"], [/wolf|dog/i, "wolf"], [/megalodon|kraken|squid|octopus|whale/i, "elder_guardian"],
  [/shark|eel/i, "guardian"], [/dolphin|fish/i, "dolphin"], [/titanoboa|snake|boa/i, "ravager"], [/warden|titan/i, "warden"], [/rat|worm|beetle/i, "silverfish"],
];
/** The Minecraft numbers for a creature (by name; an unknown one by its size: small → spider, big → ravager). */
export function mcStatsFor(name: string, radius = 1): McStats {
  for (const [re, k] of MATCH) if (re.test(name)) return MC_MOBS[k]!;
  return radius < 1.5 ? MC_MOBS.spider! : radius < 4 ? MC_MOBS.polar_bear! : MC_MOBS.ravager!;
}

/** Armour: what a hit does after it (CombatRules.getDamageAfterAbsorb). */
export function afterArmor(damage: number, armor: number, toughness = 0): number {
  const f = Math.min(20, Math.max(armor / 5, armor - (4 * damage) / (toughness + 8)));
  return damage * (1 - f / 25);
}
/** Fall damage in half-hearts. */
export const mcFallDamage = (blocks: number) => Math.max(0, Math.ceil(blocks - 3));
/** A hit's damage: × 1.5 for a critical (falling) one, then the target's armour. */
export const hitDamage = (base: number, crit: boolean, armor = 0, toughness = 0) => Math.round(afterArmor(base * (crit ? 1.5 : 1), armor, toughness) * 100) / 100;

/** A velocity in blocks/tick (x, y, z). */
export type V = [number, number, number];
/**
 * One knockback (LivingEntity.knockback): away from (dx, dz) (the attacker → target direction), strength `s` scaled by
 * the target's resistance. Returns the new velocity (blocks/tick).
 */
export function knockback(v: V, dx: number, dz: number, s: number, kbRes = 0, onGround = true): V {
  s *= 1 - kbRes;
  if (s <= 0) return v;
  const n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n;
  return [v[0] / 2 + ux * s, onGround ? Math.min(0.4, v[1] / 2 + s) : v[1], v[2] / 2 + uz * s];
}
/** The knockback a mob's melee hit gives: the 0.4 of any hit plus half its attack_knockback (Mob.doHurtTarget). */
export const meleeKnock = (attackKb: number) => KNOCKBACK + attackKb * 0.5;

/** One tick of a living body: moves, then gravity and drag (vertical), friction (horizontal); lands on `ground`. */
export function bodyTick(p: V, v: V, ground: number): { p: V; v: V; onGround: boolean; landed: boolean } {
  const np: V = [p[0] + v[0], p[1] + v[1], p[2] + v[2]];
  let onGround = false, landed = false;
  if (np[1] <= ground) { landed = p[1] > ground + 1e-6; np[1] = ground; onGround = true; }
  const f = onGround ? GROUND_FRICTION : AIR_FRICTION;
  const vy = onGround ? 0 : (v[1] - GRAVITY) * AIR_DRAG_Y;
  return { p: np, v: [v[0] * f, vy, v[2] * f], onGround, landed };
}

/** Invulnerability frames (LivingEntity.hurt): what a hit does now, and whether it knocks back. */
export function throughIframes(left: number, last: number, amount: number): { take: number; knock: boolean; left: number; last: number } {
  if (left > 0) {
    if (amount <= last) return { take: 0, knock: false, left, last };
    return { take: amount - last, knock: false, left, last: amount };
  }
  return { take: amount, knock: true, left: IFRAMES / TPS, last: amount };
}

/** The bow's power for seconds drawn (BowItem.getPowerForTime): 0…1, full at 1 s. */
export function bowPower(seconds: number): number {
  const t = Math.max(0, seconds);
  return Math.min(1, (t * t + 2 * t) / 3);
}
export type Arrow = { p: V; v: V; crit: boolean; age: number };
/** An arrow loosed from `from` along `dir` (unit) with `power` (0…1): speed 3 blocks/tick at full draw; full draw is critical. */
export function loose(from: V, dir: V, power: number): Arrow {
  const n = Math.hypot(...dir) || 1, s = BOW_SPEED * power;
  return { p: [...from] as V, v: [(dir[0] / n) * s, (dir[1] / n) * s, (dir[2] / n) * s], crit: power >= 1, age: 0 };
}
/** One tick of an arrow in flight (AbstractArrow.tick): moves, then drag, then gravity. */
export function arrowTick(a: Arrow, inWater = false): { from: V; to: V } {
  const from: V = [...a.p] as V;
  a.p = [a.p[0] + a.v[0], a.p[1] + a.v[1], a.p[2] + a.v[2]];
  const d = inWater ? ARROW_DRAG_WATER : ARROW_DRAG;
  a.v = [a.v[0] * d, a.v[1] * d - ARROW_GRAVITY, a.v[2] * d];
  a.age++;
  return { from, to: [...a.p] as V };
}
/** An arrow's damage when it hits (AbstractArrow.onHitEntity): ceil(speed × 2), a critical adds 0…damage/2+1. */
export function arrowDamage(a: Arrow, rand: () => number = Math.random): number {
  const speed = Math.hypot(...a.v);
  let d = Math.ceil(Math.max(0, speed * ARROW_BASE));
  if (a.crit) d += Math.floor(rand() * (Math.floor(d / 2) + 2));
  return d;
}
/** How long until the next stuck arrow falls out of a creature carrying `count` (LivingEntity: 20 × (30 − count) ticks). */
export const arrowOutTicks = (count: number) => 20 * Math.max(1, 30 - count);
/** At most this many arrows show stuck in one creature (the game's count drops one at a time; past 30 the wait is a second). */
export const STUCK_CAP = 30;
