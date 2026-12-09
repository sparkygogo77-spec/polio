/**
 * 🐂 BULLMAP: one whole ram, played once through the Construct Lab's destruction loop (the mod's carving rule, J's
 * values), so the animation map's small bull can say how many blocks it has broken at every moment of its run
 * without running the loop itself. Kept per set of values.
 */
import { track, type Construct, type Values } from "./model.ts";
import { makeScene, step } from "./sim.ts";

export type RamRun = {
  /** Seconds of the summon (charge), the run, and the fade when it stops. */
  charge: number;
  run: number;
  fade: number;
  /** Blocks broken after each tick of the run (index = tick). */
  brokenAt: number[];
  /** Blocks broken by the end. */
  total: number;
  /** Blocks per second it moves. */
  speed: number;
};

const kept = new Map<string, RamRun>();

export function ramRun(c: Construct, v: Values, seed = 7): RamRun {
  const sig = `${c.id}|${seed}|${JSON.stringify(v)}`;
  const hit = kept.get(sig);
  if (hit) return hit;
  const t = track(c, v);
  const s = makeScene(t, v, seed);
  const brokenAt = [0];
  while (!s.done && s.tick < 6000) { step(s); brokenAt.push(s.broken); }
  const out: RamRun = { charge: v.chargeTime ?? 0.5, run: t.seconds, fade: Math.max(0, v.fade ?? 20) / 20, brokenAt, total: s.broken, speed: t.speed * 20 };
  kept.set(sig, out);
  return out;
}

/** Blocks broken `sec` seconds into the run. */
export const brokenBy = (r: RamRun, sec: number) => r.brokenAt[Math.max(0, Math.min(r.brokenAt.length - 1, Math.floor(sec * 20)))] ?? 0;
