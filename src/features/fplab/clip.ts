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
import { comfortAmount } from "../playtest/feel/comfort.ts";

export type V3 = [number, number, number];
/** One pose: `p` position, `r` rotation in degrees (x pitch, y yaw, z roll). Missing parts keep the rest pose. */
export interface Key {
  t: number;
  p?: V3;
  r?: V3;
  /**
   * 1st person only, the game's way (`RingFirstPerson.aimArm`): [fist, elbow, back] in first-person hand space (x right,
   * y up, -z ahead, blocks = metres). The arm runs elbow → fist with the back of the hand toward `back`. Wins over p/r.
   */
  aim?: [V3, V3, V3];
}
export interface ValKey { t: number; v: number }

/**
 * A construct the ring casts (🔦 FPLAB2). J's rules (mod-design 26, 45): it forms from random points and circles that
 * spread and connect, never bottom up; see-through (≤ 99% opaque), outer shell only, no seams.
 * `anchor` "world": `at` is in the player's space (x right, y up from the feet, -z ahead), cells of `cell` metres;
 * "fist": `at` is in the fist's space (the 1st-person arm group / the 3rd-person hand), so it forms round the fist.
 */
export interface ConstructSpec {
  shape: "wall" | "disc" | "hammer" | "lance" | "dome" | "blade";
  anchor: "world" | "fist";
  at: V3;
  cell: number;
  /** wall: [across, up]; disc: [radius in cells]; hammer: [head long, head thick, handle long]; 🫨 FEELPACK: lance: [long, head long];
   *  dome: [radius in cells] (a half sphere's shell over you); blade: [long, wide]. */
  size: number[];
  /** Seconds: the first point lights, all points have lit, and the circles spread this many cells a second. */
  start: number;
  spread: number;
  speed: number;
  /** How many points it starts from. */
  points: number;
  /** Seconds it starts to fade, and is gone. Omit to hold to the end. */
  fadeAt?: number;
  goneAt?: number;
  /** 0..0.99, the shell's opacity at full. */
  opacity: number;
  seed: number;
}

/** One construct cell (grid units) and when it forms; `seed` is the point whose circle reached it first. */
export interface Cell { c: V3; at: number; seed: number }
export interface Seed { c: V3; at: number }

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** The construct's cells in grid units (centred across, from 0 up for a wall), before any timing. */
export function constructShape(spec: ConstructSpec): V3[] {
  const out: V3[] = [];
  if (spec.shape === "wall") {
    const [w = 9, h = 9] = spec.size;
    const half = Math.floor(w / 2);
    for (let x = -half; x <= w - 1 - half; x++) for (let y = 0; y < h; y++) out.push([x, y, 0]);
  } else if (spec.shape === "disc") {
    const r = spec.size[0] ?? 4;
    for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) if (x * x + y * y <= r * r + r * 0.6) out.push([x, y, 0]);
  } else if (spec.shape === "lance") {
    /* 🫨 FEELPACK: a lance thrown from the fist along the look (-z): a guard, a long shaft and a head that narrows to the point. */
    const [long = 20, head = 4] = spec.size;
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) if (x || y) out.push([x, y, 0]);
    for (let z = 0; z < long; z++) out.push([0, 0, -z]);
    for (let z = 0; z < head; z++) { const w = z < head / 2 ? 1 : 0; for (let x = -w; x <= w; x++) for (let y = -w; y <= w; y++) out.push([x, y, -(long + z)]); }
  } else if (spec.shape === "dome") {
    /* 🫨 FEELPACK: the Dome over you (HeldConstructs DOME_RADIUS 4.5): the shell of a half sphere, one cell thick. */
    const r = spec.size[0] ?? 9, R = Math.ceil(r);
    for (let x = -R; x <= R; x++) for (let y = 0; y <= R; y++) for (let z = -R; z <= R; z++) if (Math.abs(Math.hypot(x, y, z) - r) < 0.5) out.push([x, y, z]);
  } else if (spec.shape === "blade") {
    /* 🫨 FEELPACK: a blade from the fist (+y), flat across x, its edge narrowing to the tip. */
    const [long = 12, wide = 3] = spec.size, hw = Math.floor(wide / 2);
    for (let y = 0; y < long; y++) { const w = y > long - 3 ? Math.max(0, hw - (y - (long - 3))) : hw; for (let x = -w; x <= w; x++) out.push([x, y, 0]); }
    for (let x = -hw - 1; x <= hw + 1; x++) out.push([x, -1, 0]);
  } else {
    /* A hammer held in the fist: the handle runs up through the fist (+y), the head across the top (x). */
    const [head = 5, thick = 3, handle = 5] = spec.size;
    for (let y = -1; y < handle; y++) out.push([0, y, 0]);
    const hh = Math.floor(head / 2), ht = Math.floor(thick / 2);
    for (let x = -hh; x <= hh; x++) for (let y = handle; y < handle + thick; y++) for (let z = -ht; z <= ht; z++) out.push([x, y, z]);
  }
  return out;
}

/** The points it starts from (random cells, each lighting at its own time) and when every cell forms. */
export function constructTimeline(spec: ConstructSpec): { seeds: Seed[]; cells: Cell[] } {
  const shape = constructShape(spec);
  const rand = rng(spec.seed);
  const n = Math.max(1, Math.min(spec.points, shape.length));
  const picked = new Set<number>();
  const seeds: Seed[] = [];
  while (seeds.length < n) {
    const i = Math.floor(rand() * shape.length);
    if (picked.has(i)) continue;
    picked.add(i);
    seeds.push({ c: shape[i]!, at: spec.start + (seeds.length === 0 ? 0 : rand() * spec.spread) });
  }
  const cells = shape.map((c) => {
    let best = Infinity, who = 0;
    seeds.forEach((s, i) => {
      const d = Math.hypot(c[0] - s.c[0], c[1] - s.c[1], c[2] - s.c[2]);
      const at = s.at + d / spec.speed;
      if (at < best) { best = at; who = i; }
    });
    return { c, at: best, seed: who };
  });
  return { seeds, cells };
}

/** How formed it is at `t` (0..1 of its cells) and its opacity then. */
export function sampleConstruct(spec: ConstructSpec | undefined, t: number): { formed: number; alpha: number } {
  if (!spec) return { formed: 0, alpha: 0 };
  const { cells } = constructTimeline(spec);
  const formed = cells.filter((c) => c.at <= t).length / Math.max(1, cells.length);
  let alpha = spec.opacity;
  if (spec.fadeAt != null && spec.goneAt != null && t > spec.fadeAt) alpha *= Math.max(0, 1 - (t - spec.fadeAt) / Math.max(1e-6, spec.goneAt - spec.fadeAt));
  return { formed: alpha > 0 ? formed : 0, alpha: formed > 0 ? alpha : 0 };
}

/**
 * The game's arm aim (`RingFirstPerson.aimArm` / `orient`) as the lab's arm pose: the arm group's origin on the fist,
 * its -z along elbow → fist and its +y toward the back of the hand. Rotation as XYZ Euler degrees (three's default).
 */
export function aimToPose(fist: V3, elbow: V3, back: V3): { p: V3; r: V3 } {
  const norm = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const along = norm([fist[0] - elbow[0], fist[1] - elbow[1], fist[2] - elbow[2]]);
  const z: V3 = [-along[0], -along[1], -along[2]];
  const d = back[0] * z[0] + back[1] * z[1] + back[2] * z[2];
  const y = norm([back[0] - z[0] * d, back[1] - z[1] * d, back[2] - z[2] * d]);
  const x: V3 = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
  /* Rotation matrix columns x, y, z → XYZ Euler (three's Euler.setFromRotationMatrix, order "XYZ"). */
  const m13 = z[0], m11 = x[0], m12 = y[0], m23 = z[1], m33 = z[2], m22 = y[1], m32 = y[2];
  const ry = Math.asin(Math.max(-1, Math.min(1, m13)));
  let rx: number, rz: number;
  if (Math.abs(m13) < 0.9999999) { rx = Math.atan2(-m23, m33); rz = Math.atan2(-m12, m11); } else { rx = Math.atan2(m32, m22); rz = 0; }
  const deg = 180 / Math.PI;
  return { p: [...fist] as V3, r: [rx * deg, ry * deg, rz * deg] };
}

const keyPose = (k: Key, rest: { p: V3; r: V3 }) => (k.aim ? aimToPose(k.aim[0], k.aim[1], k.aim[2]) : { p: k.p ?? rest.p, r: k.r ?? rest.r });

export interface Take {
  id: string;
  label: string;
  note?: string;
  /** Seconds. */
  duration: number;
  /** 1st person: arm in camera space (metres, camera looks down -z). `armL` only for two-handed takes. */
  fp: { arm: Key[]; armL?: Key[] };
  /**
   * 3rd person: shoulder rotations of the blocky player in the game's ModelPart convention (deg of xRot / yRot / zRot;
   * x < 0 swings the arm forward and up; y < 0 turns the right arm inward), so Java numbers copy straight in.
   */
  tp: { armR: Key[]; armL?: Key[] };
  glow: ValKey[];
  shake?: ValKey[];
  /** Which hand holds the item: "R" (default) or "L" (the game holds the lantern in the off hand while charging). */
  itemHand?: "R" | "L";
  /** The ring is worn on the right fist (on for every take of a ring clip). */
  ring?: boolean;
  /** A construct the ring casts during the take. */
  construct?: ConstructSpec;
  /** 3rd-person camera for this take, in the player's space: [eye, target]. */
  tpCam?: [V3, V3];
  /** 🏊 SAMEFEEL3: the lantern's own track (the game moves the lantern itself, not only the arm holding it). */
  lantern?: LanternTrack;
}

/**
 * 🏊 SAMEFEEL3 (J, 6 Dec 2026: "changing it from the floating to the one in the hand"): where the lantern is, a key a
 * tick, from LanternFirstPerson / ChargeMotion.
 *   - "float": the summoned lantern (Shift + R), never in a hand. `p` is its handle top in first-person hand space
 *     (x right, y up, -z ahead, blocks); `r` = [swing about x, turn about y, 0] degrees, applied roll (live) → x → y;
 *     `raise` 0..1 fades the idle bob and roll (both run on the world's clock, so the rig adds them live).
 *   - "hand": the lantern hanging from the off-hand fist. `p` moves it from its hanging place (pull to the ring, buzz,
 *     shift toward you); `r` = [tilt about x, turn about y, lean about z] degrees, applied x → z → y.
 */
export interface LanternKey { t: number; p: V3; r: V3; raise: number }
export interface LanternTrack { at: "float" | "hand"; keys: LanternKey[] }
export type LanternPose = { at: "float" | "hand"; p: V3; r: V3; raise: number };

/** The lantern at `t` (straight between keys), or null for a take without a lantern track. */
export function sampleLantern(track: LanternTrack | undefined, t: number): LanternPose | null {
  const ks = track?.keys;
  if (!track || !ks?.length) return null;
  const at = (k: LanternKey): LanternPose => ({ at: track.at, p: [...k.p] as V3, r: [...k.r] as V3, raise: k.raise });
  if (t <= ks[0]!.t) return at(ks[0]!);
  const last = ks[ks.length - 1]!;
  if (t >= last.t) return at(last);
  let i = 1;
  while (ks[i]!.t < t) i++;
  const a = ks[i - 1]!, b = ks[i]!, k = (t - a.t) / Math.max(1e-6, b.t - a.t);
  const m = (x: number, y: number) => x + (y - x) * k;
  return { at: track.at, p: [m(a.p[0], b.p[0]), m(a.p[1], b.p[1]), m(a.p[2], b.p[2])], r: [m(a.r[0], b.r[0]), m(a.r[1], b.r[1]), m(a.r[2], b.r[2])], raise: m(a.raise, b.raise) };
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
  const k = (t - a.t) / Math.max(1e-6, b.t - a.t);
  /* Keys baked from the game (gen-game.mjs, every 0.1 s) already carry its easing: join them straight, or each short
   * segment would ease in and out on its own and the motion would pulse. */
  return [a, b, b.t - a.t <= 0.15 ? k : ease(k)];
}

/** The pose a key track gives at time `t` (eased between keys), filling gaps from `rest`. */
export function samplePose(keys: Key[] | undefined, t: number, rest: { p: V3; r: V3 }): { p: V3; r: V3 } {
  if (!keys?.length) return { p: [...rest.p] as V3, r: [...rest.r] as V3 };
  const [a, b, k] = around(keys, t);
  const pa = keyPose(a, rest), pb = keyPose(b, rest);
  return { p: lerp3(pa.p, pb.p, k), r: lerp3(pa.r, pb.r, k) };
}

/** A value track at `t` (glow, shake); 0 when there is none. */
export function sampleValue(keys: ValKey[] | undefined, t: number): number {
  if (!keys?.length) return 0;
  const [a, b, k] = around(keys, t);
  return lerp(a.v, b.v, k);
}

/** Everything a take says at time `t`. Shake adds a small fast jitter to the 1st-person arm and the 3rd-person shoulder. */
export function sampleTake(take: Take, t: number) {
  /* 🧺 BUILDERBITS (PLAYFEEL2's leftover): the motion comfort switch (Feel On / Calm / Off) scales the clip's shake too. */
  const shake = sampleValue(take.shake, t) * comfortAmount();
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
    construct: sampleConstruct(take.construct, t),
    lantern: sampleLantern(take.lantern, t),
  };
}

/** The clip slots the lab shows, filled or waiting (J's brief: charge first; pick-up, use, idle, walk bob later). */
export const SLOTS = [
  { id: "charge", label: "Charge" },
  { id: "construct", label: "Ring construct" },
  { id: "pick-up", label: "Pick up" },
  { id: "use", label: "Use" },
  { id: "idle", label: "Idle" },
  { id: "walk-bob", label: "Walk bob" },
] as const;
