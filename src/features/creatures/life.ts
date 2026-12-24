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
import { mulberry32 as rng } from "../../core/lib/rng.ts";

export type ClipKind = "move" | "rest" | "act" | "skip";
export type ClipFacts = {
  name: string; duration: number; travel: [number, number, number];
  /** 🕷 SPIDERACT: how far up or down its travel goes (blocks), how far its body tips from upright (degrees), and
   *  whether it moves a prop (a prey cow, a chunk, a fish). Left out: not known (treated as 0 / false). */
  rise?: number; tilt?: number; props?: boolean;
  /** 🎞 ANIMAUDIT: its last pose is its first (unset = taken as looping). */
  loops?: boolean;
  /** 🐊 CROCWALK: the pace (blocks/s at size 1) an in-place walk is moved at when the file has no travelling clip. */
  stride?: number;
  /** 🦖 C129FIGHT: `stride` was read off its feet (`gait.ts`), not guessed from its size. */
  paced?: boolean;
};
type TrackLike = { name: string; values: ArrayLike<number> };

/**
 * 🕷 SPIDERACT (J, 3 Dec, on spider_orb in the land sandbox: "oh my?" (legs splayed up, body tipped); "what the hell is it
 * climbing"; "its eating cows the weird way"): a clip's facts from its tracks. Its travel off the `motion` node, how far
 * that travel climbs, how far the motion or `body` node tips from upright, and whether it moves a prop.
 */
export function factsOf(c: { name: string; duration: number; tracks: readonly TrackLike[] }, motion: string, body: string, props: readonly string[] = []): ClipFacts {
  const v = c.tracks.find((t) => t.name === `${motion}.position`)?.values;
  const n = v ? v.length / 3 : 0;
  let lo = Infinity, hi = -Infinity;
  if (v) for (let i = 1; i < v.length; i += 3) { lo = Math.min(lo, v[i]!); hi = Math.max(hi, v[i]!); }
  let tilt = 0;
  for (const t of c.tracks) {
    if (t.name !== `${motion}.quaternion` && t.name !== `${body}.quaternion`) continue;
    /* The node's up after the turn: y of (0,1,0) rotated by (x,y,z,w) is 1 - 2(x² + z²). */
    for (let i = 0; i + 3 < t.values.length; i += 4) { const x = t.values[i]!, z = t.values[i + 2]!; tilt = Math.max(tilt, Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (x * x + z * z)))) * 180 / Math.PI); }
  }
  const moved = (t: TrackLike) => { const s = t.name.endsWith(".quaternion") ? 4 : 3; for (let i = s; i < t.values.length; i++) if (Math.abs(t.values[i]! - t.values[i % s]!) > 1e-4) return true; return false; };
  const usesProp = props.length > 0 && c.tracks.some((t) => props.includes(t.name.slice(0, t.name.lastIndexOf("."))) && moved(t));
  return {
    name: c.name, duration: c.duration,
    travel: v && n > 1 ? [v[(n - 1) * 3]! - v[0]!, v[(n - 1) * 3 + 1]! - v[1]!, v[(n - 1) * 3 + 2]! - v[2]!] : [0, 0, 0],
    rise: n > 1 ? Math.round((hi - lo) * 100) / 100 : 0, tilt: Math.round(tilt), props: usesProp,
  };
}

/**
 * 🕷 SPIDERACT: a clip made for a wall, a ceiling, a cave or a prey prop: never one it does by itself on open ground.
 * - it tips the body past 75° and climbs (sleeps, hammock, kills and tours planned up a cave wall: played in place on
 *   flat ground they draw the spider on its back with its legs up);
 * - it is not a move and it ends over 1.5 blocks higher or lower than it began (wakes that start on a ceiling; a pounce
 *   that lands where it left the ground stays);
 * - it moves a prop (a kill with its cow: the cow pops up out of nowhere).
 * The pane can still play any of them.
 */
export function needsPlace(c: ClipFacts, kind: ClipKind): boolean {
  const rise = c.rise ?? 0;
  if ((c.tilt ?? 0) > 75 && rise > 1.5) return true;
  if (kind !== "move" && Math.abs(c.travel[1]) > 1.5) return true;
  return !!c.props;
}

const STAGE = /hatchling|juvenile|subadult|baby|young|calf|pup|cub|newborn|_egg/i;
/* 🎞 ANIMAUDIT (3 Dec 2026, every creature file measured): a staged fight or kill ("crab_fight_shark_shark_wins" was
   taken for a WALK, "…_crab_wins" for a REST, the spider's "kill_…_wrap" scenes for walks) is a scene for the pane, and
   a "…_layer_…" clip (a tongue flick, an eye lid: two parts keyed) is an overlay, never a rest that would leave the
   whole body in its file pose. */
const NEVER = /death|dies|dead|brood|wall|ceiling|drop_from|hang|fight|_wins|kill|_wrap|_tour/i;
/* 🌫 SANDREAL (J, 10 Dec: "behavior in sandbox is currently unnatural as hell"): Godzilla's atomic breath, roar and tail
   whip were RESTS ("breath" reads as breathing), so it stood "resting" by firing its beam on a loop. A roar, a tail
   whip, a stomp and anything it shoots (a beam, a blast, a breath of fire) is an act: once, now and then, for a reason. */
const ACT = /bite|strike|attack|pounce|tear|feed|(^|_)eat|sink|strangle|hunt|threat|swipe|crush|hurt|leap|ink|retreat|breach|lunge|grab|pinch|squeeze|charge|trumpet|rear|shake|roll|thrash|snap|wake|haul|dragline|bound|turn|hide|den|swat|swing|sweep|constrict|shed|_spin_|roar|bellow|howl|whip|stomp|slam|beam|laser|blast|(atomic|fire|flame|ice|frost|acid|plasma|poison)_?breath/i;
/** 🦖 C129FIGHT: a boss's blow by name: "stalk_slash" is never a gait or a rest. */
const BLOW = /slash|slam|gore|(^|_)stomp$|tail_sweep/i;
const MOVE = /walk|swim|crawl|roam|run|drift|glide|cruise|jet|travel|patrol|scuttle|dash|trot|gallop|stalk|propel|slither|creep|concertina/i;
const REST = /idle|rest|breath|dormant|sleep|hover|stand|graze|wait|float/i;

/** What a clip is for the brain (see the top of this file). */
export function kindOf(c: ClipFacts): ClipKind {
  /* 🎞 ANIMAUDIT: an overlay ("…_layer_…": two or three parts keyed) may be an act on top (the spider's fangs feed), never
     a rest or a move that would leave the rest of the body in its file pose. */
  const k = kindByName(c);
  return /_layer_/i.test(c.name) && (k === "rest" || k === "move") ? "skip" : k;
}
/* 🐾 MOBWALK (J, 9 Dec: "theres something freakishly wrong with the way the mobs move in the builder sandbox"): the brain
   walked a creature on its SLOWEST travelling clip, and the slowest was a one-off: the mammoth roamed on `back_up` (its
   rear first), the croc on `walk_stop`, the kraken on `swim_land`, the megalodon on `spy_hop` and `yawn`. A way into or
   out of a gait (start, stop, enter, leave, land, surface, dive, back up) is never a gait: the pane still plays it. A
   show made on the move (inspect, bump, slap, spy hop, yawn, startle) is an act, played once now and then. */
const TRANSIT = /(^|_)(start|stop|enter|exit|leave|land|surface|emerge|dive|back_?up|reverse)(_|$)/i;
const SHOW = /(^|_)(inspect|bump|test|slap|spy_?hop|yawn|startle)(_|$)/i;
function kindByName(c: ClipFacts): ClipKind {
  const k = kindByWord(c);
  if (k !== "skip" && TRANSIT.test(c.name)) return "skip";
  return k === "move" && SHOW.test(c.name) ? "act" : k;
}
function kindByWord(c: ClipFacts): ClipKind {
  const n = c.name.toLowerCase();
  if (STAGE.test(n) || NEVER.test(n)) return "skip";
  const far = Math.hypot(c.travel[0], c.travel[2]);
  if (BLOW.test(n) && far <= 1) return "act";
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
    const k0 = kindOf(c), k = k0 !== "skip" && needsPlace(c, k0) ? "skip" : k0;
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
  /* 🐊 CROCWALK (J, 3 Dec: "its not moving to my thing"): a file whose walks are all made in place (the croc's walk,
     belly crawl and swim carry no travel) had no move at all, so it could never be sent anywhere. With no travelling
     clip, its in-place walks (named a move, not an act) are its moves, at the pace its body size gives (`stride`). */
  /* 🦖 C129FIGHT (J: "running all in the same static animation"): the bosses' own walks are made on the spot, so each was
     filed as a rest and every one of them ran on the same made-up gait. Its own walk wins over a made one. */
  const own: string[] = [];
  if (!moves.some((n) => !/^made_/i.test(n))) for (const c of clips) {
    if (/^made_/i.test(c.name)) continue;
    const n = c.name.toLowerCase();
    if (!c.stride || !rests.includes(c.name) || !MOVE.test(n) || BLOW.test(n) || ACT.test(n) || STAGE.test(n) || NEVER.test(n)) continue;
    rests.splice(rests.indexOf(c.name), 1);
    moves.push(c.name);
    own.push(c.name);
    speed[c.name] = !c.paced && /run|dash|gallop|jet/.test(n) ? c.stride * 2 : c.stride;
    if (forward !== null) dir[c.name] = forward;
  }
  if (own.length) for (let i = moves.length - 1; i >= 0; i--) if (/^made_/i.test(moves[i]!) && !/swim/i.test(moves[i]!)) moves.splice(i, 1);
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
 * 🎞 ANIMAUDIT: a clip's facts with its stride measured along the body's own nose (`strideOf`) and whether it ends
 * where it starts (`clipLoops`), on top of what `factsOf` read.
 */
export function auditFacts(f: ClipFacts, c: { tracks: readonly { name: string; values: ArrayLike<number>; times: ArrayLike<number> }[] }, motion: string, reach: number): ClipFacts {
  const p = c.tracks.find((t) => t.name === `${motion}.position`), q = c.tracks.find((t) => t.name === `${motion}.quaternion`);
  const loops = clipLoops(c.tracks.filter((t) => !t.name.startsWith(`${motion}.`)).map((t) => ({ name: t.name, values: t.values, size: t.name.endsWith(".quaternion") ? 4 : 3 })), reach);
  return { ...f, loops, stride: reach * 3, travel: p && p.values.length >= 6 ? strideOf(p.times, p.values, q?.times, q?.values).travel : f.travel };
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
export { rng };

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
