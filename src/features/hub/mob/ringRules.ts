/**
 * 🐂 SANDLAB (J, 10 Dec: "i want a ring or grid of all the animations a model has a screen of that and i will map out
 * and go into drag mode to recreate the animation map interface with it and draw lines for you"): the rules of the
 * animation ring, kept apart from the drawing so a test can run them in node. One layout per model: where each clip
 * stands (J drags them), and the lines he draws between them, each in one of the animation map's relations.
 */
import type { Relation } from "../../animmap/mapRules.ts";

export type Spot = { x: number; y: number };
export type RingLine = { from: string; to: string; type: Relation };
export type RingLayout = { at: Record<string, Spot>; lines: RingLine[] };
export const RING_KEY = "polio.sandlab.ring.v1";
const RELS: Relation[] = ["follows", "can-follow", "variant", "never"];

/** Clips on a ring (a grid past 14: a ring that many is too tight to press), in a box `w`×`h`, as fractions 0..1. */
export function ringSpots(names: readonly string[]): Record<string, Spot> {
  const n = names.length, out: Record<string, Spot> = {};
  if (n > 14) {
    const cols = Math.ceil(Math.sqrt(n * 1.8)), rows = Math.ceil(n / cols);
    names.forEach((c, i) => { out[c] = { x: (0.5 + (i % cols)) / cols, y: (0.5 + Math.floor(i / cols)) / rows }; });
    return out;
  }
  names.forEach((c, i) => { const a = -Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2; out[c] = n === 1 ? { x: 0.5, y: 0.5 } : { x: 0.5 + 0.4 * Math.cos(a), y: 0.5 + 0.4 * Math.sin(a) }; });
  return out;
}

/** Where every clip stands: J's own spot where he dragged it, the ring's otherwise. */
export function spotsOf(names: readonly string[], lay: RingLayout | undefined): Record<string, Spot> {
  const ring = ringSpots(names), out: Record<string, Spot> = {};
  for (const n of names) out[n] = lay?.at[n] ?? ring[n]!;
  return out;
}

export const clampSpot = (s: Spot): Spot => ({ x: Math.max(0.04, Math.min(0.96, s.x)), y: Math.max(0.06, Math.min(0.94, s.y)) });

/** A line from one clip to another: a new one "follows directly"; drawn again over the same pair, it steps on to the
 *  next relation, and after "never connects" it goes (four presses round). */
export function drawLine(lines: readonly RingLine[], from: string, to: string): RingLine[] {
  if (from === to) return [...lines];
  const i = lines.findIndex((l) => (l.from === from && l.to === to) || (l.from === to && l.to === from));
  if (i < 0) return [...lines, { from, to, type: "follows" }];
  const next = RELS.indexOf(lines[i]!.type) + 1;
  return next >= RELS.length ? lines.filter((_, j) => j !== i) : lines.map((l, j) => (j === i ? { ...l, type: RELS[next]! } : l));
}

/** Which of the animation map's icons a clip wears, from its name ("Rage_Charge" → charge). */
export function iconFor(name: string, icons: readonly string[]): string {
  const n = name.toLowerCase().replace(/[^a-z]+/g, " ");
  const hit = [...icons].sort((a, b) => b.length - a.length).find((k) => n.includes(k.replace(/-/g, " ")));
  return hit ?? (/\b(stand|breath|rest)\b/.test(n) ? "idle" : /\b(die|dead)\b/.test(n) ? "death" : /\b(hit|damage)\b/.test(n) ? "hurt" : "move");
}

/** A clip's name in plain words: "Armature|Rage_Charge.001" → "Rage charge". */
export function clipLabel(name: string): string {
  const s = (name.split("|").at(-1) ?? name).replace(/\.\d+$/, "").replace(/[_-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim().toLowerCase();
  return s ? s[0]!.toUpperCase() + s.slice(1) : name;
}

/** The lines as words for the chat ("Walk → Run (follows directly)"), what J hands over after drawing. */
export function linesText(model: string, lines: readonly RingLine[]): string {
  const words: Record<Relation, string> = { follows: "follows directly", "can-follow": "can follow", variant: "variant of", never: "never connects" };
  return [`Animation map for ${model}:`, ...lines.map((l) => `${clipLabel(l.from)} → ${clipLabel(l.to)} (${words[l.type]})`)].join("\n");
}
