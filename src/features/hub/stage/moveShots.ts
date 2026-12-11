/**
 * 🏠 HOMEHUB2 (J, 10 Dec 03:41: "i want the most optimal camera angles for each individual animation, a swing, a bite,
 * a walk, new teeth, I need perfect camera angles now"; 06:27: "the camera should be locked in position relative to it
 * an overhead view of this stomping would have been good with the possibility of rotating the model in center").
 *
 * One camera shot per kind of move, as plain numbers, so a Node test reads them. The stage (`MoveGrid.tsx`) keeps the
 * shot's direction fixed and moves the camera with the body: the model stays in the middle while it walks.
 *
 * No imports: tests/homehub2.mjs runs this file as it is.
 */

/** `az`: degrees round from the model's front toward its side. `el`: degrees above the ground. `fill`: how much of the
 *  square the move's reach fills (1 = edge to edge). `aim`: the body's middle, or toward the head (a bite, a roar). */
export type Shot = { id: string; label: string; az: number; el: number; fill: number; aim: "body" | "head" };

/* 🦕 MODELFLOOR (J, 11 Dec: "the angles are inconsistent i want to see the front of the mob usually these are
   unnecessary behind it"): every shot stands in the front half (at most 45° round from its nose). */
const SHOTS: readonly [RegExp, Shot][] = [
  /* The order matters: "death_roll" is a death, "stomp walk" a walk, "claw swipe" a swing. */
  [/death|die|dead/i, { id: "fall", label: "From above the fall", az: 42, el: 36, fill: 0.8, aim: "body" }],
  [/sleep|rest_lie|nap/i, { id: "rest", label: "From above, resting", az: 40, el: 34, fill: 0.84, aim: "body" }],
  [/hurt|hit|flinch|stagger/i, { id: "flinch", label: "Front quarter, the flinch", az: 30, el: 12, fill: 0.82, aim: "body" }],
  [/swim/i, { id: "swim", label: "Front quarter, the whole stroke", az: 44, el: 10, fill: 0.84, aim: "body" }],
  [/run|sprint|gallop|charge|ram/i, { id: "run", label: "Front quarter, the stride", az: 42, el: 9, fill: 0.84, aim: "body" }],
  [/walk|crawl|step|stalk/i, { id: "walk", label: "Front quarter, the feet", az: 38, el: 10, fill: 0.86, aim: "body" }],
  [/bite|lunge|snap|jaw|teeth|(^|[_\s])eat|feed|drink/i, { id: "bite", label: "Low at the jaws", az: 26, el: 4, fill: 1.25, aim: "head" }],
  [/roar|threat|rear|trumpet|hiss|display/i, { id: "roar", label: "Low in front, looking up", az: 18, el: 2, fill: 1.05, aim: "head" }],
  [/stomp|slam/i, { id: "stomp", label: "High quarter, the feet land", az: 40, el: 30, fill: 0.84, aim: "body" }],
  [/swipe|claw|slash|strike|attack|tusk|swing/i, { id: "swing", label: "Front quarter, the whole swing", az: 38, el: 16, fill: 0.8, aim: "body" }],
  [/grab|squeeze|strangle|coil|constrict/i, { id: "grab", label: "High quarter, the hold", az: 45, el: 30, fill: 0.82, aim: "body" }],
  [/throw|spit|web|silk/i, { id: "throw", label: "Front quarter, the throw", az: 36, el: 12, fill: 0.78, aim: "body" }],
  [/jump|leap|pounce|bound/i, { id: "leap", label: "Front quarter, the whole leap", az: 44, el: 8, fill: 0.7, aim: "body" }],
  [/turn/i, { id: "turn", label: "High quarter, the turn", az: 40, el: 32, fill: 0.8, aim: "body" }],
  [/idle|breath/i, { id: "idle", label: "Front quarter", az: 40, el: 14, fill: 0.88, aim: "body" }],
];
const PLAIN: Shot = { id: "quarter", label: "Front quarter", az: 40, el: 14, fill: 0.86, aim: "body" };

/** Straight down, the head at the top of the square. */
export const OVERHEAD: Shot = { id: "overhead", label: "Overhead", az: 0, el: 84, fill: 0.84, aim: "body" };

/** The best shot for a clip, by its name ("theropod_claw_swipe" → the swing's). */
export function shotFor(clip: string): Shot {
  for (const [re, shot] of SHOTS) if (re.test(clip)) return shot;
  return PLAIN;
}

export type Turn = { az: number; el: number };
/** A shot after J's drag: round as far as he likes, never under the ground nor past straight down. */
export function turned(shot: Shot, turn: Turn): { az: number; el: number } {
  return { az: shot.az + turn.az, el: Math.max(-10, Math.min(89, shot.el + turn.el)) };
}

/** The camera's direction from the body, for a front of (fx, fz) on the ground (unit length). Y is up. */
export function shotDir(az: number, el: number, fx: number, fz: number): [number, number, number] {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  /* sideways = the front turned a quarter to its right. */
  const sx = -fz, sz = fx;
  const gx = fx * Math.cos(a) + sx * Math.sin(a), gz = fz * Math.cos(a) + sz * Math.sin(a);
  return [gx * Math.cos(e), Math.sin(e), gz * Math.cos(e)];
}

/** How far back the camera stands so a reach of `radius` fills `fill` of a square view `fov` degrees tall. */
export function shotDistance(radius: number, fov: number, fill: number): number {
  return radius / Math.sin((fov * Math.PI) / 360) / Math.max(0.2, fill);
}

/* ---- the first-person frame ---- */
/** Minecraft's widest view ("Quake Pro"). */
export const QUAKE_PRO = 110;
/** J: "a slightly 5+ degree lower fov than quake pro, but quake pro needs to look good too". */
export const FP_FRAME_FOV = QUAKE_PRO - 5;
export const FP_VIEWS: readonly { id: string; label: string; fov: number }[] = [
  { id: "frame", label: `${FP_FRAME_FOV}°`, fov: FP_FRAME_FOV },
  { id: "quake", label: `Quake Pro ${QUAKE_PRO}°`, fov: QUAKE_PRO },
];

/* ---- the sizing box ---- */
export type BoxSize = { w: number; h: number; d: number };
export const BOX_START: BoxSize = { w: 2, h: 2, d: 4 };
export const clampSide = (v: number) => (Number.isFinite(v) ? Math.max(0.25, Math.min(64, Math.round(v * 4) / 4)) : 1);
const n = (v: number) => String(Math.round(v * 100) / 100);
/** "2 wide × 2 tall × 4 long blocks". */
export const boxWords = (b: BoxSize) => `${n(b.w)} wide × ${n(b.h)} tall × ${n(b.d)} long blocks`;
/** The line a new model's prompt starts with, so its animations are made for that size the first time. */
export const boxPrompt = (b: BoxSize, like?: string) =>
  `Make a new model sized to fit a box ${boxWords(b)} (1 block = 1 m; feet on the floor, the long side is its length)${like ? `, judged beside ${like}` : ""}, and make its animations for that size: `;

/* ---- which clip of a model a round's option or a map's step means (🏠 HOMEHUB3) ---- */
const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
/**
 * The clip of `names` that `wants` means, the first want first: the same name, then a name that holds it (or that it
 * holds), then its last word that only some clips carry ("bull-run" → "rage_bull_run"; "bull" is in all of them, so it
 * says nothing). `strict`: null when none fits (a step with no move on this model keeps its flat box); else the first clip.
 */
export function findClip(names: readonly string[], wants: readonly string[], strict = false): string | null {
  const w = wants.map((x) => x.trim()).filter(Boolean);
  for (const x of w) { const hit = names.find((n) => flat(n) === flat(x)); if (hit !== undefined) return hit; }
  for (const x of w) { if (flat(x).length < 3) continue; const hit = names.find((n) => flat(n).includes(flat(x)) || (flat(n).length >= 3 && flat(x).includes(flat(n)))); if (hit !== undefined) return hit; }
  for (const x of w) for (const word of words(x).reverse()) {
    const hits = names.filter((n) => words(n).includes(word));
    if (hits.length && (hits.length < names.length || names.length === 1)) return hits[0]!;
  }
  return strict ? null : names[0] ?? null;
}
