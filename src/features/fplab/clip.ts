/**
 * 🔦 FPLAB (J, 2 Dec 2026: "a very quick first person lab ... in game items used and the 1st person animations as well
 * as 3rd, I want the lantern charging animation first"): the clip format and its sampler. Import-free, so Node runs it
 * in tests and the mod can read the same JSON later.
 *
 * A clip is one action on one item ("charge" on dark_lantern). It has takes (ways of doing it J judges), and each take
 * has a 1st-person track (the arm in camera space), a 3rd-person track (the player's arms at the shoulder), a glow
 * track (0..3, the item's light) and an optional shake track (0..1). The held item rides on the hand, so it moves with
 * the arm; its own place in the hand is the grip (`grips.json`, editable in the lab).
 */

export type V3 = [number, number, number];
/** One pose: `p` position, `r` rotation in degrees (x pitch, y yaw, z roll). Missing parts keep the rest pose. */
export interface Key { t: number; p?: V3; r?: V3 }
export interface ValKey { t: number; v: number }

export interface Take {
  id: string;
  label: string;
  note?: string;
  /** Seconds. */
  duration: number;
  /** 1st person: arm in camera space (metres, camera looks down -z). `armL` only for two-handed takes. */
  fp: { arm: Key[]; armL?: Key[] };
  /** 3rd person: shoulder rotations of the blocky player (deg; x < 0 swings the arm forward and up). */
  tp: { armR: Key[]; armL?: Key[] };
  glow: ValKey[];
  shake?: ValKey[];
}

export interface Clip {
  id: string;
  name: string;
  item: string;
  /** Which slot it fills: "charge", "pick-up", "use", "idle", "walk-bob". */
  slot: string;
  takes: Take[];
}

/** Rest poses: where an arm sits when a track says nothing. */
export const REST = {
  fp: { p: [0.42, -0.42, -0.62] as V3, r: [8, -12, 0] as V3 },
  fpL: { p: [-0.42, -0.62, -0.62] as V3, r: [8, 12, 0] as V3 },
  tp: { p: [0, 0, 0] as V3, r: [-18, 0, 0] as V3 },
  tpL: { p: [0, 0, 0] as V3, r: [0, 0, 0] as V3 },
};

const ease = (k: number) => k * k * (3 - 2 * k);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

function around<T extends { t: number }>(keys: T[], t: number): [T, T, number] {
  const first = keys[0]!;
  if (t <= first.t) return [first, first, 0];
  const last = keys[keys.length - 1]!;
  if (t >= last.t) return [last, last, 0];
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1]!.t <= t) i++;
  const a = keys[i]!, b = keys[i + 1]!;
  return [a, b, ease((t - a.t) / Math.max(1e-6, b.t - a.t))];
}

/** The pose a key track gives at time `t` (eased between keys), filling gaps from `rest`. */
export function samplePose(keys: Key[] | undefined, t: number, rest: { p: V3; r: V3 }): { p: V3; r: V3 } {
  if (!keys?.length) return { p: [...rest.p] as V3, r: [...rest.r] as V3 };
  const [a, b, k] = around(keys, t);
  return { p: lerp3(a.p ?? rest.p, b.p ?? rest.p, k), r: lerp3(a.r ?? rest.r, b.r ?? rest.r, k) };
}

/** A value track at `t` (glow, shake); 0 when there is none. */
export function sampleValue(keys: ValKey[] | undefined, t: number): number {
  if (!keys?.length) return 0;
  const [a, b, k] = around(keys, t);
  return lerp(a.v, b.v, k);
}

/** Everything a take says at time `t`. Shake adds a small fast jitter to the 1st-person arm and the 3rd-person shoulder. */
export function sampleTake(take: Take, t: number) {
  const shake = sampleValue(take.shake, t);
  const j = (f: number) => Math.sin(t * f) * shake;
  const fp = samplePose(take.fp.arm, t, REST.fp);
  fp.p = [fp.p[0] + 0.012 * j(71), fp.p[1] + 0.012 * j(83), fp.p[2]];
  const tpR = samplePose(take.tp.armR, t, REST.tp);
  tpR.r = [tpR.r[0] + 3 * j(67), tpR.r[1], tpR.r[2] + 3 * j(59)];
  return {
    fp,
    fpL: take.fp.armL ? samplePose(take.fp.armL, t, REST.fpL) : null,
    tpR,
    tpL: samplePose(take.tp.armL, t, REST.tpL),
    glow: sampleValue(take.glow, t),
    shake,
  };
}

/** The clip slots the lab shows, filled or waiting (J's brief: charge first; pick-up, use, idle, walk bob later). */
export const SLOTS = [
  { id: "charge", label: "Charge" },
  { id: "pick-up", label: "Pick up" },
  { id: "use", label: "Use" },
  { id: "idle", label: "Idle" },
  { id: "walk-bob", label: "Walk bob" },
] as const;
