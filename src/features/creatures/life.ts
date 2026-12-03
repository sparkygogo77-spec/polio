/**
 * 🌊 SIMVIEW (J, 1 Dec 2026: "I need my simulated environment for everything with the behaviours and animations within
 * it, that will be the standard view"; on crab3r2_stilt: "more natural constantly flowing movement … capable of eating
 * while moving too and doing multiple behaviours and animations at once"): the creature's life in its world, import-free
 * so node tests run it. The viewer (`models/viewer.ts`) plays what this decides.
 *
 * Every creature file follows the modelling lanes' layout: `<name>_motion` carries the travel (ground point + heading),
 * `<name>_root` the body, props (`_prey|chunk|fish|splash…`) are keyed only in their clips. So one brain fits them all:
 * - a clip that travels (walk, swim, crawl …) is a MOVE: played in place, the brain moves the creature itself along a
 *   wander route at the clip's own speed, turned to face where it goes;
 * - a clip that stays (idle, rest, dormant …) is a REST;
 * - everything else (bite, feed, threat, sink a boat …) is an ACT: played once ON TOP of what it is doing (a layer), its
 *   legs left to the move while it travels, so it eats while it walks; then it carries on.
 * Life-stage clips (hatchling, juvenile …), death and wall/ceiling moves that need a wall are left to the pane.
 */

export type ClipKind = "move" | "rest" | "act" | "skip";
/** `loops`: its last pose is its first (🎞 ANIMAUDIT; unset = taken as looping). */
export type ClipFacts = { name: string; duration: number; travel: [number, number, number]; loops?: boolean };

const STAGE = /hatchling|juvenile|subadult|baby|young|calf|pup|cub|newborn|_egg/i;
/* 🎞 ANIMAUDIT (3 Dec 2026, every creature file measured): a staged fight or kill ("crab_fight_shark_shark_wins" was
   taken for a WALK, "…_crab_wins" for a REST, the spider's "kill_…_wrap" scenes for walks) is a scene for the pane, and
   a "…_layer_…" clip (a tongue flick, an eye lid: two parts keyed) is an overlay, never a rest that would leave the
   whole body in its file pose. */
const NEVER = /death|dies|dead|brood|wall|ceiling|drop_from|hang|_layer_|fight|_wins|kill|_wrap|_tour/i;
const ACT = /bite|strike|attack|pounce|tear|feed|(^|_)eat|sink|strangle|hunt|threat|swipe|crush|hurt|leap|ink|retreat|breach|lunge|grab|pinch|squeeze|charge|trumpet|rear|shake|roll|thrash|snap|wake|haul|dragline|bound|turn|hide|den|swat|swing|sweep|constrict|shed|spin/i;
const MOVE = /walk|swim|crawl|roam|run|drift|glide|cruise|jet|travel|patrol|scuttle|dash|trot|gallop|stalk|propel|slither|creep|concertina/i;
const REST = /idle|rest|breath|dormant|sleep|hover|stand|graze|wait|float/i;

/** What a clip is for the brain (see the top of this file). */
export function kindOf(c: ClipFacts): ClipKind {
  const n = c.name.toLowerCase();
  if (STAGE.test(n) || NEVER.test(n)) return "skip";
  const far = Math.hypot(c.travel[0], c.travel[2]);
  if (ACT.test(n) && !(MOVE.test(n) && !/turn|leap|bound/.test(n) && far > 1)) return "act";
  if (MOVE.test(n) && far > 0.3) return "move";
  if (REST.test(n)) return "rest";
  if (far > 1.5) return "move";
  return c.duration > 0 ? "rest" : "skip";
}

/** The clips sorted for the brain; a clip that travels gives the creature's forward. */
export function sortClips(clips: readonly ClipFacts[]): { moves: string[]; rests: string[]; acts: string[]; forward: number | null; speed: Record<string, number>; dir: Record<string, number>; once: string[] } {
  const moves: string[] = [], rests: string[] = [], acts: string[] = [];
  const speed: Record<string, number> = {};
  /* 🎞 ANIMAUDIT: the way each move's own stride goes (a crab's walk goes 62° off its scuttle: played along the
     scuttle's line its feet slid sideways), and the rests whose end is not their start (played once and held, never
     looped with a pop). */
  const dir: Record<string, number> = {}, once: string[] = [];
  let forward: number | null = null, best = 0;
  for (const c of clips) {
    const k = kindOf(c);
    const far = Math.hypot(c.travel[0], c.travel[2]);
    if (k === "move") {
      moves.push(c.name);
      speed[c.name] = c.duration > 0 ? far / c.duration : 0;
      dir[c.name] = Math.atan2(c.travel[0], c.travel[2]);
      /* The slowest steady move is the walk: its direction is the creature's front. */
      if (far > best) { best = far; forward = Math.atan2(c.travel[0], c.travel[2]); }
    } else if (k === "rest") { rests.push(c.name); if (c.loops === false) once.push(c.name); }
    else if (k === "act") acts.push(c.name);
  }
  /* A creature that never travels in place still rests and acts; one with no rest uses its slowest move as its rest. */
  if (!rests.length && moves.length) rests.push(slowest(moves, speed));
  return { moves, rests, acts, forward, speed, dir, once };
}

/**
 * 🎞 ANIMAUDIT: a travelling clip's `<name>_motion` positions for playing it in place. A MOVE keeps how the file's own
 * travel strays from a steady straight line (a mammoth's walk surges and eases 1.15 blocks either side of steady: with
 * the travel flattened and the creature moved at one speed its planted feet slid half again as much as in the file), so
 * moved at the clip's speed along the clip's line the creature goes exactly as the file has it. Anything else stays put.
 */
export function inPlaceTravel(times: ArrayLike<number>, values: ArrayLike<number>, sway: boolean, flatY = false): Float32Array {
  const v = Float32Array.from(values as ArrayLike<number>), n = v.length / 3;
  if (n < 2) return v;
  const t0 = times[0]!, span = times[n - 1]! - t0 || 1;
  const x0 = v[0]!, y0 = v[1]!, z0 = v[2]!, tx = v[(n - 1) * 3]! - x0, tz = v[(n - 1) * 3 + 2]! - z0;
  for (let i = 1; i < n; i++) {
    const u = (times[i]! - t0) / span;
    v[i * 3] = sway ? v[i * 3]! - tx * u : x0;
    v[i * 3 + 2] = sway ? v[i * 3 + 2]! - tz * u : z0;
    if (flatY) v[i * 3 + 1] = y0;
  }
  return v;
}

/**
 * 🎞 ANIMAUDIT: a travelling clip's stride in the BODY's own frame. Most walks are filed as a walk along a path: the
 * `<name>_motion` node goes forward AND turns (the spider crab's walk curves 52° over its 11 s, the mammoth's 14°). The
 * Builder turns the creature itself, so the clip's turn is dropped; measured straight across the curve the stride came
 * out too short and off to one side, and the feet slid. Here each step of the travel is turned back by the heading the
 * file had at that moment: `travel` is how far the body goes along its own nose and side over the clip (its speed and
 * its line), and `sway` the positions to play in place: the surge and side-step about that steady stride, kept.
 */
export function strideOf(times: ArrayLike<number>, values: ArrayLike<number>, qTimes?: ArrayLike<number> | null, qValues?: ArrayLike<number> | null): { travel: [number, number, number]; sway: Float32Array } {
  const n = Math.floor(values.length / 3), sway = Float32Array.from(values as ArrayLike<number>);
  if (n < 2) return { travel: [0, 0, 0], sway };
  const qn = qTimes && qValues ? Math.floor(qValues.length / 4) : 0;
  const yawKey = (i: number) => { const x = qValues![i * 4]!, y = qValues![i * 4 + 1]!, z = qValues![i * 4 + 2]!, w = qValues![i * 4 + 3]!; return Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)); };
  let k = 0;
  const yawAt = (t: number): number => {
    if (!qn) return 0;
    while (k < qn - 2 && qTimes![k + 1]! < t) k++;
    if (qn === 1 || t <= qTimes![k]!) return yawKey(k);
    const a = yawKey(k), b = yawKey(Math.min(qn - 1, k + 1)), span = qTimes![Math.min(qn - 1, k + 1)]! - qTimes![k]!;
    const f = span > 0 ? Math.min(1, (t - qTimes![k]!) / span) : 1;
    return a + turnTo(a, b) * f;
  };
  const lx = new Float64Array(n), lz = new Float64Array(n);
  let was = yawAt(times[0]!);
  for (let i = 1; i < n; i++) {
    const now = yawAt(times[i]!), mid = was + turnTo(was, now) / 2, c = Math.cos(mid), s = Math.sin(mid);
    const dx = values[i * 3]! - values[(i - 1) * 3]!, dz = values[i * 3 + 2]! - values[(i - 1) * 3 + 2]!;
    lx[i] = lx[i - 1]! + dx * c - dz * s;
    lz[i] = lz[i - 1]! + dx * s + dz * c;
    was = now;
  }
  const t0 = times[0]!, span = times[n - 1]! - t0 || 1, tx = lx[n - 1]!, tz = lz[n - 1]!;
  for (let i = 1; i < n; i++) {
    const u = (times[i]! - t0) / span;
    sway[i * 3] = values[0]! + lx[i]! - tx * u;
    sway[i * 3 + 2] = values[2]! + lz[i]! - tz * u;
  }
  return { travel: [tx, values[(n - 1) * 3 + 1]! - values[1]!, tz], sway };
}

/**
 * 🎞 ANIMAUDIT: does a clip end where it starts? Each track's last key against its first (`size` values a key): a turn
 * of more than about 30° or a shift of more than `reach` on any part is a clip that pops when looped.
 */
export function clipLoops(tracks: readonly { name: string; values: ArrayLike<number>; size: number }[], reach: number): boolean {
  for (const t of tracks) {
    const v = t.values, s = t.size, e = v.length - s;
    if (e <= 0) continue;
    if (s === 4 && /\.quaternion$/.test(t.name)) {
      const dot = Math.abs(v[0]! * v[e]! + v[1]! * v[e + 1]! + v[2]! * v[e + 2]! + v[3]! * v[e + 3]!);
      if (2 * Math.acos(Math.min(1, dot)) > 0.5) return false;
    } else if (s === 3 && /\.position$/.test(t.name)) {
      if (Math.hypot(v[0]! - v[e]!, v[1]! - v[e + 1]!, v[2]! - v[e + 2]!) > reach) return false;
    }
  }
  return true;
}
function slowest(names: string[], speed: Record<string, number>): string { return [...names].sort((a, b) => (speed[a] ?? 0) - (speed[b] ?? 0))[0]!; }

/** A seeded random (mulberry32): the same seed gives the same life, a new one a new life. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export type Box = { min: [number, number, number]; max: [number, number, number] };
/** Somewhere new to go: inside the scene's box (kept `margin` from its walls), within `reach` of home, not too near where it stands. */
export function wanderTo(r: () => number, home: readonly number[], at: readonly number[], box: Box, margin: number, reach: number): [number, number] {
  const lo = (i: number) => Math.max(box.min[i]! + margin, home[i]! - reach), hi = (i: number) => Math.min(box.max[i]! - margin, home[i]! + reach);
  let best: [number, number] = [home[0]!, home[2]!], far = -1;
  for (let k = 0; k < 6; k++) {
    const x = lo(0) <= hi(0) ? lo(0) + r() * (hi(0) - lo(0)) : home[0]!;
    const z = lo(2) <= hi(2) ? lo(2) + r() * (hi(2) - lo(2)) : home[2]!;
    const d = Math.hypot(x - at[0]!, z - at[2]!);
    if (d > reach * 0.35) return [x, z];
    if (d > far) { far = d; best = [x, z]; }
  }
  return best;
}

/** The shortest turn from one heading to another (radians, -π..π). */
export function turnTo(from: number, to: number): number { let d = (to - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }

/** A part that carries the creature (legs, a kraken's arms): an act leaves these to the move while it travels. */
export const isLimb = (node: string): boolean => /leg|_[LR]\d(_|$)|femur|tibia|tarsus|patella|coxa|fin|tail|fluke/i.test(node) && !/arm(?!or)|claw|pincer|_A[LR]_|fang|jaw|beak|head/i.test(node);

/** How long a rest lasts and how long until it does something on its own (seconds, natural and never the same twice). */
export const restFor = (r: () => number) => 2.5 + r() * 5;
export const actAfter = (r: () => number) => 5 + r() * 9;
/** Pick one of a list (or null). */
export const pick = <T,>(r: () => number, list: readonly T[]): T | null => (list.length ? list[Math.floor(r() * list.length)]! : null);
