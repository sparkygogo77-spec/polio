/**
 * 🐘 MOBMASS (J, 3 Dec: "weight should increase with size"): a creature's weight, what it flattens or drags through at
 * that weight, and how hurt one part of it is. Import-free, so `tests/mobmass.mjs` runs it in Node.
 */

export type AgeStage = "baby" | "young" | "adult";
const AGE: Record<AgeStage, number> = { baby: 0.4, young: 0.7, adult: 1 };

/** Size is the body's radius in blocks: weight grows with its cube; a young one weighs less. */
export const weightOf = (size: number, age: AgeStage = "adult") => Math.max(0, size) ** 3 * AGE[age];

export type Thing = "foliage" | "sand" | "dirt" | "trees" | "blocks" | "mountains";
/** Easiest first. */
export const LADDER: readonly Thing[] = ["foliage", "sand", "dirt", "trees", "blocks", "mountains"];
/** Each kind's weight, as a multiple of the flatten slider (mountains have their own setting). */
const STEP: Record<Exclude<Thing, "mountains">, number> = { foliage: 1, sand: 2, dirt: 4, trees: 8, blocks: 16 };

export type MassSettings = { flattenAt: number; dragSize: number };
export const MASS_DEFAULTS: MassSettings = { flattenAt: 1, dragSize: 4 };

/** The weight a kind gives way at. */
export const needs = (thing: Thing, s: MassSettings) => (thing === "mountains" ? weightOf(s.dragSize) : s.flattenAt * STEP[thing]);
/** Whether this weight ploughs through it (flattens it; for mountains, drags through instead of climbing). */
export const passes = (weight: number, thing: Thing, s: MassSettings) => weight >= needs(thing, s);

export type PartStage = "intact" | "scuffed" | "cracked" | "broken";
export function partStage(hp: number, maxHp: number): PartStage {
  const left = maxHp > 0 ? hp / maxHp : 0;
  return left >= 0.9 ? "intact" : left >= 0.5 ? "scuffed" : left > 0 ? "cracked" : "broken";
}
