/**
 * 🎬 SIMSTUDIO part 2 (J, 1 Dec 2026, megalodon marks 19:23-19:29): "the screen shouldn't move with the animation";
 * "it swam off the coral: every model is bound by its display box (sea floor, walls)"; "hurt = instant damage and its
 * hurt reaction with the red damage flash like in game, not a video".
 *
 * Plain numbers, no imports, so `tests/simstudio-2.mjs` runs them in Node; `viewer.ts` uses them in a scene.
 */
export type V3 = [number, number, number];
export type Box = { min: V3; max: V3 };

/**
 * Where the body may be: inside the scene's box on x and z (`margin` in from each wall), never under the ground (`low`
 * is how far the body's centre sits above its own lowest point), never above the box's top. Hands back the spot it is
 * pulled to (the same spot when it is inside).
 */
export function keepInBox(p: V3, box: Box, margin: number, ground: number | null, low: number): V3 {
  const c = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)));
  const x = c(p[0], box.min[0] + margin, box.max[0] - margin);
  const z = c(p[2], box.min[2] + margin, box.max[2] - margin);
  let y = Math.min(p[1], box.max[1] + 40);
  if (ground !== null) y = Math.max(y, ground + low);
  return [x, y, z];
}

/**
 * The camera's spot to follow: it stays put while the body sways within `r` of it (a tail beat, a bob, a lunge and
 * back) and is dragged along only by the part of a move past `r` (the body really going somewhere).
 */
export function deadZone(at: V3, body: V3, r: number): V3 {
  const d: V3 = [body[0] - at[0], body[1] - at[1], body[2] - at[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  if (len <= r) return at;
  const k = (len - r) / len;
  return [at[0] + d[0] * k, at[1] + d[1] * k, at[2] + d[2] * k];
}

/** Minecraft's hurt: 10 ticks (0.5 s) of red, full for most of it, gone at the end. 0 when not hurt. */
export const HURT_TIME = 0.5;
export function hurtRed(since: number): number {
  if (since < 0 || since >= HURT_TIME) return 0;
  return since < HURT_TIME * 0.7 ? 1 : 1 - (since - HURT_TIME * 0.7) / (HURT_TIME * 0.3);
}
/** The file's hurt clip, by name (hurt, hit, damage, flinch), or null. */
export const hurtClip = <T extends { name: string }>(clips: readonly T[]): T | null => clips.find((c) => /hurt|hit\b|_hit|damage|flinch/i.test(c.name)) ?? null;

/**
 * J, 1 Dec ~19:45 (the camera ended up inside the mammoth): a camera inside a creature's box (grown by `pad`) is put
 * just outside it through the nearest face; null when it is already outside.
 */
export function outOfBox(cam: V3, box: Box, pad: number): V3 | null {
  const lo = box.min.map((v) => v - pad), hi = box.max.map((v) => v + pad);
  if (![0, 1, 2].every((i) => cam[i]! > lo[i]! && cam[i]! < hi[i]!)) return null;
  let best = 0, side = 0, gap = Infinity;
  for (let i = 0; i < 3; i++) {
    if (cam[i]! - lo[i]! < gap) { gap = cam[i]! - lo[i]!; best = i; side = -1; }
    if (hi[i]! - cam[i]! < gap) { gap = hi[i]! - cam[i]!; best = i; side = 1; }
  }
  const out: V3 = [cam[0], cam[1], cam[2]];
  out[best] = side < 0 ? lo[best]! : hi[best]!;
  return out;
}

/** 🎬 SIMONE: the one right-hand pane's width in the model view; the bottom bar stops short of it, the picker opens left of it. */
export const paneWidth = 264;
