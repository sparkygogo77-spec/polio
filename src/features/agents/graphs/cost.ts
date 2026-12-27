/**
 * 📈 USAGEVIEW3 (J, 29 Nov 2026: "I want the coordinator relative chat to chat to represent the total and it be formatted
 * differently as maybe a dotted graph that shows the trendline and average per coordinator and if its getting more
 * efficient connecting the dots … make them chat skill trees that open and have a different almost like molecular
 * formation depending on the skills combinations it uses when hovering on the main graph, show me runtime for each chat
 * too, like uptime").
 *
 * Pure, so tests/usageview3.mjs reads it without a page. One dot per coordinator: everything it and its chats spent
 * (the now graph's stack total), oldest left; the dots joined, a flat line at their average and a least-squares line
 * through them, and a sentence on whether each coordinator costs less than the one before. Uptime is a chat's first
 * message to its last. The molecule: a coordinator's kits sit on an inner ring, each chat an atom bonded to the kits it
 * wears, placed between them, so a different mix of kits draws a different shape.
 */
import { lineAppearance } from "../../usage/live/chartEras.ts";
import type { NowStack } from "./now.ts";
import { short } from "./model.ts";

export type CostDot = { id: string; label: string; emoji: string; colour: string; live: boolean; tokens: number; chats: number; unread: number };
export type CostLine = { avg: number; a: number; b: number; verdict: "cheaper" | "dearer" | "flat"; change: number };

/** The dots, oldest coordinator first; a coordinator whose chats were all unread (total 0) still stands, at 0. */
export function costDots(stacks: NowStack[]): CostDot[] {
  return stacks.map((s) => ({
    id: s.id, label: s.label, emoji: s.emoji, colour: s.colour, live: s.live, tokens: s.tokens,
    chats: s.bars.length - 1, unread: s.bars.filter((b) => !b.measured).length,
  }));
}

/**
 * Average and trend over the dots by position (one step per coordinator: they run back to back, so the step is the
 * honest x). A live coordinator is still spending, so it is left out of both lines when there are older ones.
 * "flat" when the line moves under 3% of the average per coordinator; `change` is that move per coordinator.
 */
export function costLine(dots: CostDot[]): CostLine | null {
  const done = dots.map((d, i) => ({ x: i, y: d.tokens, live: d.live })).filter((p, _, all) => !p.live || all.every((q) => q.live));
  if (done.length < 2) return null;
  const n = done.length, mx = done.reduce((s, p) => s + p.x, 0) / n, avg = done.reduce((s, p) => s + p.y, 0) / n;
  let num = 0, den = 0;
  for (const p of done) { num += (p.x - mx) * (p.y - avg); den += (p.x - mx) ** 2; }
  const b = den ? num / den : 0, a = avg - b * mx;
  const verdict = Math.abs(b) < avg * 0.03 ? "flat" : b < 0 ? "cheaper" : "dearer";
  return { avg, a, b, verdict, change: b };
}

/** The graph's lines, pointed at like its dots. */
export const COST_LINES = { avg: "line:average", trend: "line:trend", joined: "line:joined" } as const;
/** A dot's or a line's look: its name and value only while it is hovered, else focused, else pinned; all alike while none is. One that has left the graph counts for nothing. */
export function costLook(dots: readonly Pick<CostDot, "id">[], id: string, on: { hover?: string | null; focus?: string | null; pin?: string | null }) {
  const there = (x?: string | null) => (x && (dots.some((d) => d.id === x) || Object.values(COST_LINES).some((l) => l === x)) ? x : undefined);
  return lineAppearance(id, there(on.hover), there(on.focus) ?? there(on.pin));
}

/** The sentence over the dots. */
export function costSays(l: CostLine | null, dots: CostDot[]): string {
  if (!l) return "Not enough finished coordinators to draw a line yet.";
  const n = dots.filter((d) => !d.live).length || dots.length;
  if (l.verdict === "flat") return `Holding steady: about ${short(l.avg)} tokens a coordinator across ${n}.`;
  return l.verdict === "cheaper"
    ? `Getting cheaper: each coordinator spends about ${short(-l.change)} fewer tokens than the one before (average ${short(l.avg)}).`
    : `Getting dearer: each coordinator spends about ${short(l.change)} more tokens than the one before (average ${short(l.avg)}).`;
}

/** A chat's uptime in ms, first message to last; a live chat with no record yet has none (null). */
export function uptimeMs(from: string | null, to: string | null, live = false, now = Date.now()): number | null {
  const a = Date.parse(from ?? "");
  if (!Number.isFinite(a)) return null;
  const z = Date.parse(to ?? "");
  const end = Number.isFinite(z) ? z : live ? now : NaN;
  return Number.isFinite(end) && end >= a ? end - a : null;
}

/** "4 min", "1 h 20", "2 d 3 h"; "—" when unknown. */
export function uptimeWords(ms: number | null): string {
  if (ms === null) return "—";
  const m = Math.round(ms / 60_000);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  if (h < 48) return r ? `${h} h ${r}` : `${h} h`;
  const d = Math.floor(h / 24), hh = h % 24;
  return hh ? `${d} d ${hh} h` : `${d} d`;
}

export type Atom = { id: string; label: string; emoji: string; colour: string; tokens: number; kits: string[]; x: number; y: number; r: number; uptime: number | null };
export type KitNode = { id: string; count: number; x: number; y: number };
export type Molecule = { kits: KitNode[]; atoms: Atom[]; bonds: { atom: string; kit: string }[]; links: { from: string; to: string }[]; shape: string };

/**
 * A coordinator's molecule in a box of radius 1 (centre 0,0). Kits worn by its chats sit on an inner ring (most worn
 * first, from the top, clockwise); each chat sits out from the mean direction of its kits, farther the fewer it wears,
 * and nudged apart from chats with the same mix. The coordinator's own chat sits in the middle; a chat whose kit is not
 * known (an old chat no longer on the lanes list) is bonded to it instead. `shape` names the mix (sorted kit sets), so two coordinators with the
 * same combinations draw the same shape and different ones differ.
 */
export function molecule(stack: NowStack, uptime: (id: string) => number | null = () => null): Molecule {
  const count = new Map<string, number>();
  for (const b of stack.bars) for (const k of b.kits) count.set(k, (count.get(k) ?? 0) + 1);
  const order = [...count].sort((p, q) => q[1] - p[1] || p[0].localeCompare(q[0]));
  const ring = order.length === 1 ? 0 : 0.34;
  const kits: KitNode[] = order.map(([id, n], i) => {
    const t = -Math.PI / 2 + (i / Math.max(1, order.length)) * Math.PI * 2;
    return { id, count: n, x: ring * Math.cos(t), y: ring * Math.sin(t) };
  });
  const at = new Map(kits.map((k) => [k.id, k]));
  const most = Math.max(1, ...stack.bars.map((b) => b.tokens));
  const sameMix = new Map<string, number>();
  const atoms: Atom[] = stack.bars.map((b, i) => {
    if (b.id === stack.id) return { id: b.id, label: b.label, emoji: b.emoji, colour: b.colour, tokens: b.tokens, kits: b.kits, x: 0, y: 0, r: 0.06 + 0.07 * Math.sqrt(b.tokens / most), uptime: uptime(b.id) };
    const mix = [...b.kits].sort().join("+");
    const nth = sameMix.get(mix) ?? 0;
    sameMix.set(mix, nth + 1);
    const ks = b.kits.map((k) => at.get(k)!).filter(Boolean);
    let dx = ks.reduce((s, k) => s + k.x, 0), dy = ks.reduce((s, k) => s + k.y, 0);
    if (Math.hypot(dx, dy) < 1e-6) { const t = -Math.PI / 2 + ((i + 0.5) / stack.bars.length) * Math.PI * 2; dx = Math.cos(t); dy = Math.sin(t); }
    const base = Math.atan2(dy, dx) + (nth ? (nth % 2 ? 1 : -1) * Math.ceil(nth / 2) * 0.42 : 0);
    const dist = ks.length >= 3 ? 0.62 : ks.length === 2 ? 0.74 : 0.86;
    return {
      id: b.id, label: b.label, emoji: b.emoji, colour: b.colour, tokens: b.tokens, kits: b.kits,
      x: dist * Math.cos(base), y: dist * Math.sin(base), r: 0.06 + 0.07 * Math.sqrt(b.tokens / most), uptime: uptime(b.id),
    };
  });
  const bonds = atoms.flatMap((a) => a.kits.filter((k) => at.has(k)).map((kit) => ({ atom: a.id, kit })));
  const links = atoms.some((a) => a.id === stack.id) ? atoms.filter((a) => a.id !== stack.id && !a.kits.some((k) => at.has(k))).map((a) => ({ from: stack.id, to: a.id })) : [];
  const shape = [...new Set(atoms.map((a) => [...a.kits].sort().join("+") || "none"))].sort().join(" | ");
  return { kits, atoms, bonds, links, shape };
}
