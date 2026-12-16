/**
 * 🧱 SANDROUNDS: what the person in the sandbox wants next (J, 12 Dec 2026: "he should be a guy that stays in the sandbox
 * at all times and does what any starter player might do, look for food or start getting wood to build"; "that will use
 * ANY item i drop to him").
 *
 * No page and no three.js (tests/sandrounds-rules.mjs runs it as it is): his needs, what he does next and why, how he uses
 * a thing, the little house he builds, and where a thing is held.
 */

export type V3 = [number, number, number];
export type Needs = { /** 20 is full, as the game's food bar */ food: number; logs: number; planks: number; /** house blocks still to place */ left: number; apples: number };
export const START: Needs = { food: 14, logs: 0, planks: 0, left: 0, apples: 0 };
export type Doing = "fetch" | "use" | "eat" | "forage" | "chop" | "craft" | "build" | "rest";
/** What lies about him now. */
export type Sees = { dropped: boolean; /** something in his hands he has not finished with */ using: boolean; tree: boolean; plant: boolean };

/** What he does next: yours first, then his stomach, then wood, then the house, then a rest by the anvil. */
export function nextDoing(n: Needs, s: Sees): Doing {
  if (s.dropped) return "fetch";
  if (s.using) return "use";
  if (n.food < 9 && n.apples > 0) return "eat";
  if (n.food < 7 && s.plant) return "forage";
  if (n.left > 0 && n.planks > 0) return "build";
  if (n.left > 0 && n.logs >= 4) return "craft";
  if (n.left > 0 && s.tree) return "chop";
  if (n.food < 14 && s.plant) return "forage";
  return "rest";
}
/** In his own words, over his head. */
export const SAYS: Record<Doing, string> = { fetch: "going to pick that up", use: "trying it out", eat: "eating an apple", forage: "looking for food", chop: "getting wood", craft: "making planks", build: "building a house", rest: "taking a rest" };

/** Hunger: a full bar lasts about ten minutes of work, twice that at rest. */
export const hungrier = (food: number, dt: number, working: boolean) => Math.max(0, food - dt * (working ? 1 / 30 : 1 / 60));
/** One log makes four planks, as in the game. */
export const craft = (n: Needs): Needs => ({ ...n, planks: n.planks + n.logs * 4, logs: 0 });

/** A starter house: five by five, three high, a door gap in front, a flat roof: bottom up, each block beside the last. */
export function house(): V3[] {
  const out: V3[] = [];
  for (let y = 0; y < 3; y++) for (let i = 0; i < 16; i++) {
    const side = Math.floor(i / 4), k = i % 4;
    const [x, z] = side === 0 ? [k - 2, -2] : side === 1 ? [2, k - 2] : side === 2 ? [2 - k, 2] : [-2, 2 - k];
    if (x === 0 && z === 2 && y < 2) continue;
    out.push([x!, y, z!]);
  }
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) out.push([x, 3, z]);
  return out;
}

/* --------------------------------------------------------------------------------------------- what he does with a thing */

/** 🌍 SANDWORLD (J, note 92: "the dude holding the ring is not wearing it right it shouldnt be a huge block it fits on my arm"): a ring is worn. */
export type Kind = "gun" | "lantern" | "glove" | "ring" | "food" | "block" | "thing";
export function kindOf(name: string, url = ""): Kind {
  const s = `${name} ${decodeURIComponent(url).split(/[\\/]/).pop() ?? ""}`.toLowerCase();
  if (/glove|gauntlet/.test(s)) return "glove";
  if (/(^|[^a-z])rings?([^a-z]|$)|ring_|_ring/.test(s)) return "ring";
  if (/gun(?!dam)|pistol|revolver|rifle|1911|deagle|an94|awm|fiveseven/.test(s)) return "gun";
  if (/lantern|torch|lamp/.test(s)) return "lantern";
  if (/apple|bread|berry|meat|steak|food|carrot|cookie/.test(s)) return "food";
  if (/\bblock\b|planks|stone|grass|dirt|glass/.test(s)) return "block";
  return "thing";
}
export const USES: Record<Kind, string> = { gun: "shooting at a target", lantern: "lighting the way", glove: "making a fist", ring: "showing the ring", food: "eating it", block: "putting it on the house", thing: "looking it over" };
/** How long he tries a thing before he goes back to his day (he keeps it). */
export const USE_FOR: Record<Kind, number> = { gun: 26, lantern: 14, glove: 12, ring: 10, food: 3.2, block: 2.5, thing: 8 };
/** The shots of a magazine, then a breath. */
export const SHOT_EVERY = 1.15;

/* ---------------------------------------------------------------------------------------------------- where his hands go */

/** A box of the model, in its own blocks (guns: +x the muzzle, +y up). */
export type Box = { min: V3; max: V3 };
export type Grips = { /** right hand */ main: V3; /** left hand, or null for one hand */ off: V3 | null; /** how many times its size it is in the hand */ scale: number };
/**
 * Where hands hold a thing. A gun: the right fist on the grip, right behind and under the trigger; the left under the
 * barrel of a long one, round the grip of a short one. A lantern: by its handle. Anything else: both hands under it.
 * A short gun is drawn bigger in the hand, as the game draws every held item (a fist is a quarter of a block wide).
 */
export function gripsOf(kind: Kind, box: Box, trigger: V3 | null): Grips {
  const [x0, y0, z0] = box.min, [x1, y1, z1] = box.max, long = x1 - x0, tall = y1 - y0, mz = (z0 + z1) / 2;
  if (kind === "gun") {
    const scale = Math.round(Math.max(1, Math.min(2.6, 0.56 / Math.max(0.05, long))) * 100) / 100;
    const t: V3 = trigger ?? [x0 + long * 0.35, y0 + tall * 0.6, mz];
    /* a fist's width behind the trigger, a finger under it */
    const main: V3 = [Math.max(x0 + 0.02, t[0] - 0.034), Math.max(y0 + 0.02, t[1] - 0.026), mz];
    const rifle = long > 0.5;
    return { main, off: rifle ? [Math.min(x1 - 0.1, t[0] + 0.26), t[1] + 0.012, mz] : [main[0] + 0.012, main[1] - 0.012, mz], scale };
  }
  if (kind === "lantern") return { main: [(x0 + x1) / 2, y1 - tall * 0.04, mz], off: null, scale: 0.32 / Math.max(tall, 1e-3) };
  if (kind === "food" || kind === "block") return { main: [(x0 + x1) / 2, y0 + tall * 0.3, mz], off: null, scale: 0.3 / Math.max(long, tall, z1 - z0, 1e-3) };
  const big = Math.max(long, tall, z1 - z0, 1e-3), scale = Math.min(1.6, 0.55 / big);
  return { main: [x0 + long * 0.08, y0 + tall * 0.1, mz], off: [x1 - long * 0.08, y0 + tall * 0.1, mz], scale };
}

/** The two bones of an arm reaching `d`: how far along the line the elbow is, and how far it bends off it. */
export function elbow(a: number, b: number, d: number): { along: number; off: number; reach: number } {
  const reach = Math.min(Math.max(d, Math.abs(a - b) + 1e-4), a + b - 1e-4), along = (a * a - b * b + reach * reach) / (2 * reach);
  return { along, off: Math.sqrt(Math.max(0, a * a - along * along)), reach };
}
