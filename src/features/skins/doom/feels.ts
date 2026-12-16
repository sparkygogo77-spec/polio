/**
 * 🎭 DOOMBEAM (J, 15-16 Dec 2026: "give me dooms beams look hyper realistic … they look kind of like paper on a game";
 * "I want the most physically devastating beam that you can create that splits the ground"; "give me multiple feels
 * that play with the aspects of the animation in real time in my sandbox"): the beam's feels, and six live dials over
 * whichever is on. V in sandbox Play (holding a Doom power) goes to the next feel; the hand panel (B) shows them all.
 * Kept in this browser. Every number here is in blocks or seconds.
 */
export interface Feel {
  id: string; name: string; emoji: string; note: string;
  /** light: core and glow half widths, how bright each is, how fast the energy runs down it, pulses along it */
  core: number; glow: number; coreI: number; glowI: number; flow: number; pulse: number;
  /** colours: the glow (body), the hot middle, molten stone, cooling stone, soot (smoke colour) */
  body: string; hot: string; molten: string; warm: string; soot: string;
  /** how much of J's hand-drawn crackle skin rides on the beam (0 none, 1 whole) */
  skin: number;
  /** real lights cast on the world, and how they flicker */
  light: number; flicker: number;
  /** ruin: ravine half width (1 = three blocks wide), deepest cut, cut at least this deep before a cave stops it,
   * how far the split runs ahead of the beam, blocks broken a second, chips thrown per broken top block, chance a lip
   * block crumbles in, smoke and embers per hit, lightning, seconds the cut stone glows */
  width: number; depth: number; least: number; ahead: number; rate: number; chips: number; crumble: number; smoke: number; embers: number; bolts: number; cool: number;
  shake: number;
}

export const FEELS: Feel[] = [
  { id: "rift", name: "Rift", emoji: "🌋", note: "The most devastating: a white-hot core that splits the ground into a glowing ravine; the lips crumble in after it.",
    core: 0.1, glow: 0.42, coreI: 3.4, glowI: 0.6, flow: 9, pulse: 0.55, body: "#1fd65a", hot: "#f4ffe0", molten: "#ffb347", warm: "#ff3d12", soot: "#2b2a28", skin: 1,
    light: 1, flicker: 0.35, width: 1, depth: 34, least: 6, ahead: 7, rate: 520, chips: 2.2, crumble: 0.5, smoke: 2.2, embers: 7, bolts: 0.6, cool: 7, shake: 1 },
  { id: "plasma", name: "Plasma", emoji: "🔆", note: "Smooth and clean: a thick column of light, blue-white in the middle, that melts a neat trench.",
    core: 0.15, glow: 0.55, coreI: 3.6, glowI: 0.5, flow: 5, pulse: 0.2, body: "#22e07a", hot: "#e6fbff", molten: "#9ff7ff", warm: "#1f8cff", soot: "#3a4148", skin: 0.55,
    light: 0.9, flicker: 0.12, width: 1, depth: 22, least: 5, ahead: 3, rate: 380, chips: 1, crumble: 0.18, smoke: 1, embers: 4, bolts: 0.15, cool: 5, shake: 0.6 },
  { id: "storm", name: "Storm", emoji: "⚡", note: "Braided with lightning: it pulses, arcs into the ground round where it hits and cracks the earth in bursts.",
    core: 0.08, glow: 0.34, coreI: 3.2, glowI: 0.7, flow: 15, pulse: 1, body: "#3dff7a", hot: "#ffffff", molten: "#d6ff6a", warm: "#2fa84f", soot: "#25292b", skin: 1,
    light: 1.15, flicker: 1, width: 1, depth: 28, least: 6, ahead: 9, rate: 450, chips: 1.8, crumble: 0.4, smoke: 1.4, embers: 10, bolts: 3, cool: 4, shake: 1.1 },
  { id: "inferno", name: "Inferno", emoji: "🔥", note: "Heavy and molten: the cut stays lava-hot for a long time, thick smoke rolls off and embers rain.",
    core: 0.13, glow: 0.48, coreI: 3, glowI: 0.55, flow: 6, pulse: 0.35, body: "#2bd94e", hot: "#fff3c4", molten: "#ff9a1f", warm: "#c2180a", soot: "#1c1916", skin: 0.8,
    light: 1.1, flicker: 0.5, width: 2, depth: 26, least: 5, ahead: 5, rate: 420, chips: 1.5, crumble: 0.6, smoke: 4, embers: 14, bolts: 0.3, cool: 14, shake: 0.9 },
  { id: "classic", name: "Classic", emoji: "🖌️", note: "As it was: J's hand-drawn beam alone, breaking a block or two.",
    core: 0, glow: 0, coreI: 0, glowI: 0, flow: 5, pulse: 0, body: "#1fd65a", hot: "#f2ffd0", molten: "#ffb347", warm: "#ff3d12", soot: "#2b2a28", skin: 1,
    light: 0, flicker: 0, width: 0, depth: 0, least: 0, ahead: 0, rate: 0, chips: 0, crumble: 0, smoke: 0, embers: 0, bolts: 0, cool: 0, shake: 0.5 },
];

/** The six live dials, each a multiplier (1 = the feel as made). */
export interface Dials { width: number; glow: number; light: number; ruin: number; speed: number; shake: number }
export const DIALS: { id: keyof Dials; label: string; min: number; max: number }[] = [
  { id: "width", label: "Beam width", min: 0.4, max: 2.5 }, { id: "glow", label: "Glow", min: 0, max: 2.5 }, { id: "light", label: "Light on the world", min: 0, max: 3 },
  { id: "ruin", label: "Destruction", min: 0, max: 2 }, { id: "speed", label: "Energy speed", min: 0.2, max: 3 }, { id: "shake", label: "Shake", min: 0, max: 2 },
];
const ONE: Dials = { width: 1, glow: 1, light: 1, ruin: 1, speed: 1, shake: 1 };

/* 🔦 LABFIX (J, 16 Dec 2026: "why do i only have settings for the beam instead of the power im on?"): each power keeps its
   own feel and dials; the one in hand (hands.ts `take`) is the one V, the panel and the light use. The old single feel
   (v1) becomes the beams' starting feel. */
const OLD = "polio.doom.feel.v1", KEY = "polio.doom.feel.v2";
type Kept = { id: string; dials: Dials };
const START: Record<string, string> = { gauntlet: "rift", twin: "rift", sphere: "storm", nova: "inferno" };
const one = (v: Partial<Kept> | null | undefined, id: string): Kept => ({ id: FEELS.some((f) => f.id === v?.id) ? v!.id! : id, dials: { ...ONE, ...(v?.dials ?? {}) } });
function read(): Record<string, Kept> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Record<string, Partial<Kept>> | null;
    if (v) return Object.fromEntries(Object.entries(v).map(([p, k]) => [p, one(k, START[p] ?? "rift")]));
    const old = JSON.parse(localStorage.getItem(OLD) ?? "null") as Partial<Kept> | null;
    return old ? { gauntlet: one(old, "rift"), twin: one(old, "rift") } : {};
  } catch { return {}; }
}
let kept: Record<string, Kept> | null = null, on = "gauntlet";
const listeners = new Set<() => void>();
const now = (): Kept => { const k = (kept ??= typeof window === "undefined" ? {} : read()); return (k[on] ??= one(null, START[on] ?? "rift")); };
const tell = () => { for (const l of listeners) l(); };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(kept ?? {})); } catch { /* this visit */ } tell(); };
/** The power in hand: its own feel and dials from now on. */
export function feelPower(p: string) { if (on === p) return; on = p; tell(); }
export const feelPowerNow = () => on;

export const feelNow = (): Feel => FEELS.find((f) => f.id === now().id) ?? FEELS[0]!;
export const dialsNow = (): Dials => now().dials;
export function setFeel(id: string) { if (!FEELS.some((f) => f.id === id)) return; now().id = id; save(); }
export function nextFeel(): Feel { const i = FEELS.findIndex((f) => f.id === now().id); setFeel(FEELS[(i + 1) % FEELS.length]!.id); return feelNow(); }
export function setDial(id: keyof Dials, v: number) { now().dials = { ...now().dials, [id]: v }; save(); }
export function resetDials() { now().dials = { ...ONE }; save(); }
export function onFeel(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }
