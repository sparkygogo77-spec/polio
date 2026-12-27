/**
 * J: "kind of splattering whatever i land on various monsters and mobs ... I should be able to if i am dense and strong
 * enough which should be a metric i control". What a landing does to a mob right under his feet, from his two sliders.
 * No imports: Node runs it (tests/osw3-sandbox-mobs.mjs).
 */
export type Crush = { kind: "none" } | { kind: "damage"; damage: number } | { kind: "splatter" };

export const crushDefaults = { crushDensity: 1, crushStrength: 1 };
export const crushRanges: Record<keyof typeof crushDefaults, [number, number]> = { crushDensity: [1, 5], crushStrength: [1, 5] };

/** A flat-out slam (blocks a second), and a man-sized mob. */
const FULL = 28, MAN = 1.8;
/** From here it hurts, and from here nothing is left of it. */
const HURTS = 0.5, SPLATTERS = 3;

/**
 * `speed` in blocks a second, `mobHeight` in blocks. At density 1 and strength 1 (an ordinary body) nothing is crushed at
 * any speed. Twice the height takes four times as much.
 */
export function landingCrush({ speed, density, strength, mobHeight }: { speed: number; density: number; strength: number; mobHeight: number }): Crush {
  if (![speed, density, strength, mobHeight].every((n) => Number.isFinite(n) && n > 0)) return { kind: "none" };
  const force = (density * strength - 1) * speed / FULL / Math.max(0.25, (mobHeight / MAN) ** 2);
  if (force < HURTS) return { kind: "none" };
  return force >= SPLATTERS ? { kind: "splatter" } : { kind: "damage", damage: Math.round(force * 20) };
}

/** A mob whose body, seen from above, is under his feet, on the level he landed at (all in blocks). */
export function underFeet(at: { x: number; y: number; z: number }, box: { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } }): boolean {
  const FOOT = 0.45;
  return at.x > box.min.x - FOOT && at.x < box.max.x + FOOT && at.z > box.min.z - FOOT && at.z < box.max.z + FOOT
    && at.y > box.min.y - 1.5 && at.y < box.max.y + 1;
}
