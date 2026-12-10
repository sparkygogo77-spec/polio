/**
 * 🏃 MOBMOVE (J, 3 Dec 2026: sliders for how fast the rig's idle and look-around clips play, and for how far a stride
 * takes a mob against its pace; a shark faster the farther it goes). Import-free so node tests run it
 * (tests/mobmove-pace.mjs); `guest.ts` registers `moveSettings()` with the Tune panel.
 */
export const MOVE_TUNE = { animSpeed: 1, stride: 1, cadence: 1, sharkNear: 4, sharkFar: 40 };
type Key = keyof typeof MOVE_TUNE;

export function moveSettings() {
  const one = (k: Key, label: string, hint: string, min: number, max: number, step: number, unit: string) => ({
    key: `move.${k}`, label, group: "Creature", hint, kind: "number" as const, min, max, step, unit, def: MOVE_TUNE[k],
    owner: "src/features/creatures/moveTune.ts", get: () => MOVE_TUNE[k], set: (v: unknown) => { MOVE_TUNE[k] = Number(v); },
  });
  return [
    one("animSpeed", "Idle and look speed", "How fast idle clips and head turns play.", 0.25, 3, 0.05, "×"),
    one("stride", "Stride length", "Ground covered per step cycle.", 0.5, 2, 0.05, "×"),
    one("cadence", "Step pace", "Step cycles per second.", 0.5, 2, 0.05, "×"),
    one("sharkNear", "Swim: near distance", "A target this close is swum to slowly.", 1, 30, 1, "blocks"),
    one("sharkFar", "Swim: far distance", "A target this far gets the fastest swim.", 10, 120, 1, "blocks"),
  ];
}

/**
 * Speed on the ground = stride × cadence. `speed` is the clip's own blocks/s at size 1; `stride` is blocks per second
 * of clip time, `cadence` how fast the clip plays. A bigger body takes a longer stride and, by default, a slower pace.
 */
export function strideCadence(size: number, speed: number, strideMul = MOVE_TUNE.stride, cadenceMul = MOVE_TUNE.cadence) {
  const s = Math.max(0.05, size), stride = speed * s * strideMul, cadence = Math.pow(s, -0.25) * cadenceMul;
  return { stride, cadence, speed: stride * cadence };
}

/**
 * 🌫 SANDREAL (J, 10 Dec, Godzilla: "animations swap abruptly"): how long one clip takes to blend into the next, by how
 * big the body is (its radius in blocks). A fixed 0.4 s suits a spider; a 20-block body swinging from a roar into a walk
 * in 0.4 s reads as a cut. About 0.55 s at 1 block, 0.75 s at 4, 1.1 s at 15, never over 1.4 s. `clipSeconds` (the clip
 * coming in, when it plays once) keeps the blend under a third of it, so a short flinch is still seen.
 */
export function blendTime(radius: number, clipSeconds?: number): number {
  const t = Math.min(1.4, 0.35 + 0.2 * Math.sqrt(Math.max(0.05, radius)));
  return clipSeconds !== undefined && clipSeconds > 0 ? Math.max(0.15, Math.min(t, clipSeconds / 3)) : t;
}

/** Slow when the target is near, fastest at `far` and beyond, rising smoothly between. */
export function speedForDistance(dist: number, near: number, far: number, minSpeed: number, maxSpeed: number): number {
  const t = Math.max(0, Math.min(1, (dist - near) / Math.max(0.001, far - near)));
  return minSpeed + (maxSpeed - minSpeed) * t * t * (3 - 2 * t);
}

/** The swim for a target `dist` away: its speed, and the swim clip nearest that speed (the fastest one at `far`). */
export function swimFor(moves: readonly string[], speeds: Record<string, number>, dist: number): { move: string; speed: number } | null {
  if (!moves.length) return null;
  const own = moves.map((m) => speeds[m] || 1), min = Math.min(...own), max = Math.max(...own);
  /* One swim speed only: the distance still counts, from 0.6× to 1.6× of it. */
  const [lo, hi] = max - min < 0.01 ? [min * 0.6, max * 1.6] : [min, max];
  const speed = speedForDistance(dist, MOVE_TUNE.sharkNear, MOVE_TUNE.sharkFar, lo, hi);
  const far = dist >= MOVE_TUNE.sharkFar;
  const move = [...moves].sort((a, b) => (far ? (speeds[b] || 1) - (speeds[a] || 1) : Math.abs((speeds[a] || 1) - speed) - Math.abs((speeds[b] || 1) - speed)))[0]!;
  return { move, speed };
}

export type ClipNow = { name: string; clip: string; rate: number; time: number; duration: number };
export const clipLine = (c: ClipNow) => (c.clip ? `${c.clip}, ${Math.round(c.rate * 100) / 100}x, ${c.time.toFixed(1)} s of ${c.duration.toFixed(1)} s` : "no clip");

/** "6 mammoths: 4 play walk_roam, 2 play idle", and one line per creature. `same`: they all play one clip. */
export function clipReadout(creatures: readonly ClipNow[]) {
  const by = new Map<string, number>();
  for (const c of creatures) by.set(c.clip || "nothing", (by.get(c.clip || "nothing") ?? 0) + 1);
  const kinds = new Set(creatures.map((c) => (c.name.split(/[_\s-]/)[0] ?? "").replace(/\d+/g, "").toLowerCase()));
  const kind = kinds.size === 1 && [...kinds][0] ? [...kinds][0]! : "creature";
  const n = creatures.length;
  const parts = [...by].sort((a, b) => b[1] - a[1]).map(([clip, k]) => `${k} ${k === 1 ? "plays" : "play"} ${clip}`);
  return { same: by.size <= 1, lines: creatures.map(clipLine), summary: n ? `${n} ${kind}${n === 1 ? "" : "s"}: ${parts.join(", ")}` : "" };
}
