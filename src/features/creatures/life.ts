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
export type ClipFacts = { name: string; duration: number; travel: [number, number, number] };

const STAGE = /hatchling|juvenile|subadult|baby|young|calf|pup|cub|newborn|_egg/i;
const NEVER = /death|dies|dead|brood|wall|ceiling|drop_from|hang/i;
const ACT = /bite|strike|attack|pounce|tear|feed|(^|_)eat|sink|strangle|hunt|threat|swipe|crush|hurt|leap|ink|retreat|breach|lunge|grab|pinch|squeeze|charge|trumpet|rear|shake|roll|thrash|snap|wake|haul|dragline|bound|turn|hide|den/i;
const MOVE = /walk|swim|crawl|roam|run|drift|glide|cruise|jet|travel|patrol|scuttle|dash|trot|gallop|stalk|propel/i;
const REST = /idle|rest|breath|dormant|sleep|hover|stand|graze|wait|float/i;

/** What a clip is for the brain (see the top of this file). */
export function kindOf(c: ClipFacts): ClipKind {
  const n = c.name.toLowerCase();
  if (STAGE.test(n) || NEVER.test(n)) return "skip";
  const far = Math.hypot(c.travel[0], c.travel[2]);
  if (ACT.test(n) && !(MOVE.test(n) && !/turn|leap|bound/.test(n) && far > 1)) return "act";
  if (MOVE.test(n) && far > 0.5) return "move";
  if (REST.test(n)) return "rest";
  if (far > 1.5) return "move";
  return c.duration > 0 ? "rest" : "skip";
}

/** The clips sorted for the brain; a clip that travels gives the creature's forward. */
export function sortClips(clips: readonly ClipFacts[]): { moves: string[]; rests: string[]; acts: string[]; forward: number | null; speed: Record<string, number> } {
  const moves: string[] = [], rests: string[] = [], acts: string[] = [];
  const speed: Record<string, number> = {};
  let forward: number | null = null, best = 0;
  for (const c of clips) {
    const k = kindOf(c);
    const far = Math.hypot(c.travel[0], c.travel[2]);
    if (k === "move") {
      moves.push(c.name);
      speed[c.name] = c.duration > 0 ? far / c.duration : 0;
      /* The slowest steady move is the walk: its direction is the creature's front. */
      if (far > best) { best = far; forward = Math.atan2(c.travel[0], c.travel[2]); }
    } else if (k === "rest") rests.push(c.name);
    else if (k === "act") acts.push(c.name);
  }
  /* A creature that never travels in place still rests and acts; one with no rest uses its slowest move as its rest. */
  if (!rests.length && moves.length) rests.push(slowest(moves, speed));
  return { moves, rests, acts, forward, speed };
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
