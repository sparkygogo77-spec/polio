/**
 * 🫨 FEELPACK (J, 16 Dec 2026: "i want doom done"): the ground splitting open, as the mobs feel it. Doom's beam posts a
 * quake where its ravine opens (`skins/doom/hands.ts`); every SmartField takes the quakes it has not felt at its next
 * step, and each mob near one scatters from it (`decide.ts`, "the ground split open").
 *
 * No imports: tests run it in Node.
 */
export type Quake = { seq: number; x: number; z: number; r: number; at: number };

const list: Quake[] = [];
let seq = 0;
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** The ground split at (x, z); mobs within `r` blocks feel it. */
export function postQuake(x: number, z: number, r = 14, at = now()) {
  /* a beam held on one spot opens the same ravine every frame: one quake a quarter second near the last is enough */
  const last = list[list.length - 1];
  if (last && at - last.at < 250 && Math.hypot(last.x - x, last.z - z) < 3) return;
  list.push({ seq: ++seq, x, z, r, at });
  while (list.length > 32) list.shift();
}
export const quakeSeq = () => seq;
/** Quakes after `since`, no older than two seconds. */
export function quakesSince(since: number, at = now()): { quakes: Quake[]; last: number } {
  return { quakes: list.filter((q) => q.seq > since && at - q.at < 2000), last: seq };
}
export function clearQuakes() { list.length = 0; }
