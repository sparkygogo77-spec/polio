/**
 * 🌋 GODWALK (J, 13 Dec 2026: "they should be able to flatten things smaller than godzillas [feet] so id want to se
 * everything that godzilla can crush and i want animations for how they are crushed"): what fits under his foot, worked
 * out from the size chart, and how each kind goes. Plain numbers, no three.js: the sandbox only wears the pose, on the
 * model's own blocks.
 */
import { kindFor } from "../smart/kinds";

export type Dims = { h: number; l: number; w: number };
/** His foot, from his own size: about a sixth of his height long and a ninth wide. */
export const footOf = (d: Dims): { l: number; w: number } => ({ l: d.h / 6, w: d.h / 9 });
export const fitsUnder = (d: Dims, foot: { l: number; w: number }): boolean => d.l <= foot.l && Math.min(d.w, d.l) <= foot.w && d.h <= foot.l;

export type Way = "pancake" | "shell" | "bug" | "crumple" | "strip" | "sprawl" | "pinned";
/** How each way looks, in words, and how long it takes (seconds). */
export const WAYS: Record<Way, { says: string; takes: number; /** blocks that burst off it */ bits: number }> = {
  pancake: { says: "squashed flat in one step, spreading out", takes: 0.45, bits: 6 },
  shell: { says: "holds for a moment, cracks, then its shell bursts", takes: 0.9, bits: 16 },
  bug: { says: "pops flat, legs flung out", takes: 0.25, bits: 10 },
  crumple: { says: "knees give way, folds up, then goes flat", takes: 0.8, bits: 5 },
  strip: { says: "pressed into a long strip, its ends flick up", takes: 0.6, bits: 6 },
  sprawl: { says: "legs slide apart, belly down, then flat", takes: 0.7, bits: 8 },
  pinned: { says: "pinned and shaking, sinks slowly, gives out", takes: 2.6, bits: 24 },
};
const BY_KIND: Record<string, Way> = { grazer: "pancake", fish: "pancake", crab: "shell", spider: "bug", wasp: "bug", villager: "crumple", zombie: "crumple", lizardman: "crumple", snake: "strip", croc: "strip", wolf: "sprawl", bigcat: "sprawl", grizzly: "sprawl", theropod: "sprawl", trex: "pinned", mammoth: "pinned", megalodon: "pinned", kraken: "pinned", other: "pancake" };
export const wayOf = (name: string, url = ""): Way => (/turtle|armou?r/i.test(name) ? "shell" : BY_KIND[kindFor(name, url).id] ?? "pancake");

/** The game's animals that live on the sandbox's land, at the game's sizes (the size chart holds J's own models only). */
export const FARM = ([["cow", 1.4, 1.4, 0.9], ["pig", 0.9, 1.3, 0.9], ["sheep", 1.3, 1.3, 0.9], ["chicken", 0.7, 0.6, 0.4], ["horse", 1.6, 1.9, 1.4]] as const).map(([id, h, l, w]) => ({ id: `farm:${id}`, name: id[0]!.toUpperCase() + id.slice(1), dims: { h, l, w } }));

/** Every mob of the chart that fits under his foot, smallest first, and how it goes. */
export function crushList(mobs: readonly { id: string; name: string; dims: Dims }[], godzilla: Dims): { id: string; name: string; way: Way; says: string }[] {
  const foot = footOf(godzilla);
  return mobs.filter((m) => m.id !== "godzilla" && fitsUnder(m.dims, foot)).sort((a, b) => a.dims.l - b.dims.l).map((m) => { const way = wayOf(m.name); return { id: m.id, name: m.name, way, says: WAYS[way].says }; });
}

/** How a body is drawn `t` seconds into it: times its own height, length and width, its tilt, and a shake (blocks). */
export type Pose = { h: number; l: number; w: number; roll: number; shake: number; done: boolean };
const FLAT = 0.07, step = (a: number, b: number, k: number) => { const v = Math.max(0, Math.min(1, (k - a) / (b - a))); return v * v * (3 - 2 * v); };
export function crushPose(way: Way, t: number): Pose {
  const k = Math.min(1, t / WAYS[way].takes), mix = (a: number, b: number, v: number) => a + (b - a) * v, done = k >= 1;
  let h = 1, l = 1, w = 1, roll = 0, shake = 0;
  if (way === "pancake") { const v = step(0, 0.7, k), back = Math.sin(step(0.7, 1, k) * Math.PI) * 0.05; h = mix(1, FLAT, v) + back; l = w = mix(1, 1.45, v); }
  else if (way === "shell") { const give = step(0.15, 0.5, k), pop = step(0.62, 0.8, k); h = mix(mix(1, 0.72, give), FLAT, pop); l = w = mix(mix(1, 1.08, give), 1.6, pop); shake = k < 0.62 ? 0.05 * give : 0; }
  else if (way === "bug") { const v = step(0, 0.4, k); h = mix(1, FLAT, v); w = mix(1, 1.8, v); l = mix(1, 1.3, v); }
  else if (way === "crumple") { const knees = step(0, 0.35, k), fold = step(0.4, 0.7, k), v = step(0.72, 0.95, k); h = mix(mix(mix(1, 0.7, knees), 0.35, fold), FLAT, v); l = mix(mix(1, 1.35, fold), 1.8, v); w = mix(1, 1.7, v); roll = fold * 0.25 * (1 - v); }
  else if (way === "strip") { const v = step(0, 0.5, k); h = mix(1, FLAT, v) + Math.sin(step(0.5, 1, k) * Math.PI) * 0.18; l = mix(1, 1.12, v); w = mix(1, 1.7, v); }
  else if (way === "sprawl") { const legs = step(0, 0.4, k), v = step(0.45, 0.8, k); h = mix(mix(1, 0.55, legs), FLAT, v); w = mix(mix(1, 1.35, legs), 1.75, v); l = mix(1, 1.25, v); }
  else { const press = step(0, 0.2, k), sink = step(0.2, 0.8, k), v = step(0.82, 0.95, k); h = mix(mix(mix(1, 0.8, press), 0.5, sink), 0.16, v); w = mix(mix(1, 1.15, sink), 1.4, v); l = mix(1, 1.1, v); shake = k < 0.82 ? 0.25 * (1 - sink * 0.6) : 0; roll = Math.sin(k * 22) * 0.06 * (1 - step(0.6, 0.82, k)); }
  return { h, l, w, roll, shake, done };
}
