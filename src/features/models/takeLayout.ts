/**
 * 🧪 SANDBOXQ (J, 6 Dec 2026): takes are compared side by side in the sandbox, never picked from a multi-choice;
 * a new model is traced in from the floor up like a laser; small models float and can be cycled at one angle.
 * Pure helpers (no React, no three): the sandbox and the status lines both draw from these.
 */

export type TakeSlot = { index: number; x: number; z: number; floating: boolean; y: number };

/** Takes in one row facing the same way, centred on 0, `gap` apart (closer when there are many). */
export function sideBySide(count: number, size = 1, gap = 0.4): TakeSlot[] {
  const n = Math.max(0, Math.floor(count));
  const step = Math.max(0.1, size) * (1 + Math.max(0, gap)) * (n > 8 ? 0.8 : 1);
  return Array.from({ length: n }, (_, index) => ({ index, x: (index - (n - 1) / 2) * step, z: 0, floating: false, y: 0 }));
}

/** Models under this height (in blocks) float when they arrive; bigger ones stand on the floor. */
export const FLOAT_BELOW = 1.2;
export const floatsAtArrival = (height: number) => height > 0 && height < FLOAT_BELOW;
/** The height a floating model hangs at: its own height again, so it clears the floor and the ground reads. */
export const floatHeight = (height: number) => Math.max(0.6, height * 1.5);

/** The laser trace: 0..1 over `ms`, eased; the cut plane rises from the floor to the model's top. */
export function laserProgress(elapsedMs: number, ms = 2200): number {
  const t = Math.min(1, Math.max(0, elapsedMs / Math.max(1, ms)));
  return t * t * (3 - 2 * t);
}
/** Height of the laser's cut plane for a model `height` tall, and the width of its glowing edge. */
export const laserPlane = (progress: number, height: number) => ({ y: progress * height, glow: Math.max(0.02, height * 0.04) * (progress > 0 && progress < 1 ? 1 : 0) });

/** The next/previous model in a cycle of `n` (wraps), for the floating cycler. */
export const cycle = (at: number, n: number, dir: 1 | -1 = 1) => (n <= 0 ? 0 : (((at + dir) % n) + n) % n);

/** Put one piece (or all) back on the ground: the slots with `ground` ids are standing, the rest keep floating. */
export function grounded(slots: readonly TakeSlot[], ground: ReadonlySet<number> | "all"): TakeSlot[] {
  return slots.map((s) => (ground === "all" || ground.has(s.index) ? { ...s, floating: false, y: 0 } : s));
}

/** A new model's arrival: floating (small) or standing, with the laser starting at `at`. */
export function arrive(height: number, at: number) { const f = floatsAtArrival(height); return { floating: f, y: f ? floatHeight(height) : 0, laserFrom: at }; }
