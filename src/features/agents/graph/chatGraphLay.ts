/**
 * 🕸 CHATGRAPH (J, 8 Dec 2026, on agent graphs and token graphs): who started or woke which chat, and what each wake
 * cost. Pure maths (tests/chatgraph.mjs reads it with no page): where every chat sits, every arrow's curve, its label
 * and its hover words.
 *
 * Every chat from the last day is a node sized by its tokens, coordinators on the top row, lanes below (wrapping into
 * more rows when the window is narrow). A start arrow runs from a lane's coordinator (`runBy` in lanes.json) to the
 * lane; a wake arrow runs from whoever woke a turn (a finished lane's report, a message, a merge) to the chat it woke,
 * labelled with that turn's tokens. A wake nobody else sent (the chat's own job ending, a note from the app) is a loop
 * on the chat itself. The costliest wake is lit.
 */
import { tok, type TokenTurn, type WakeKind } from "./tokenLay.ts";

export type GraphChat = {
  id: string; label: string; emoji: string; colour: string; kind: "coordinator" | "lane";
  runBy: string | null; from: number | null; total: number; turns: TokenTurn[];
};
export interface GNode { id: string; x: number; y: number; r: number; label: string; emoji: string; colour: string; kind: "coordinator" | "lane"; total: number; quiet: boolean }
export interface GArrow {
  key: string; type: "start" | "wake"; from: string; to: string; at: number; tokens: number; wake: WakeKind | null; turn: number | null;
  d: string; head: string; pts: { x: number; y: number }[]; mid: { x: number; y: number }; lit: boolean; colour: string;
}
export interface GLabel { key: string; x: number; y: number; w: number; h: number; text: string; arrow: string | null; hidden: boolean }
export interface ChatGraph { w: number; h: number; nodes: GNode[]; arrows: GArrow[]; labels: GLabel[]; lit: string | null; wakeTokens: number }

const PAD = 56, GAP = 108, ROW0 = 44, ROW1 = 168, ROWH = 92, LABEL_H = 12;
/** Width of a label in px at 10 px bold, near enough to keep labels apart (emoji count as two). */
export const textW = (s: string) => Math.ceil([...s].reduce((a, ch) => a + (ch.codePointAt(0)! > 0x2000 ? 11 : 6.2), 0));

type P = { x: number; y: number };
const quad = (a: P, c: P, b: P, t: number): P => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
const cubic = (a: P, c1: P, c2: P, b: P, t: number): P => {
  const u = 1 - t;
  return { x: u ** 3 * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * b.x, y: u ** 3 * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * b.y };
};
const f1 = (n: number) => n.toFixed(1);
/** A small arrow head at `tip`, pointing along `from` → `tip`. */
function headAt(from: P, tip: P): string {
  const dx = tip.x - from.x, dy = tip.y - from.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  const bx = tip.x - ux * 7, by = tip.y - uy * 7;
  return `M${f1(tip.x)} ${f1(tip.y)} L${f1(bx - uy * 3.5)} ${f1(by + ux * 3.5)} L${f1(bx + uy * 3.5)} ${f1(by - ux * 3.5)} Z`;
}
const boxHit = (a: GLabel, b: GLabel) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Lay out every node, arrow and label in a box `w` wide; the height follows from how many rows the lanes need. */
export function chatGraph(all: GraphChat[], w: number, includeLabels = true): ChatGraph {
  const byId = new Map(all.map((c) => [c.id, c]));
  /* Who is on the graph: every chat that spent tokens, plus the coordinators and wakers they point at. */
  const keep = new Set(all.filter((c) => c.total > 0).map((c) => c.id));
  for (const id of [...keep]) {
    const c = byId.get(id)!;
    if (c.runBy && byId.has(c.runBy)) keep.add(c.runBy);
    for (const t of c.turns) for (const f of t.wake?.from ?? []) if (byId.has(f)) keep.add(f);
  }
  const chats = all.filter((c) => keep.has(c.id));
  const coords = chats.filter((c) => c.kind === "coordinator").sort((a, b) => (a.from ?? 0) - (b.from ?? 0));
  const order = new Map(coords.map((c, i) => [c.id, i]));
  const lanes = chats.filter((c) => c.kind !== "coordinator")
    .sort((a, b) => (order.get(a.runBy ?? "") ?? 1e9) - (order.get(b.runBy ?? "") ?? 1e9) || (a.from ?? 0) - (b.from ?? 0));
  const top = Math.max(1, ...chats.map((c) => c.total));
  const per = Math.max(1, Math.floor((w - 2 * PAD) / GAP) + 1);
  const rowX = (i: number, n: number) => (n <= 1 ? w / 2 : PAD + (i * (w - 2 * PAD)) / (n - 1));
  const node = (c: GraphChat, x: number, y: number): GNode => ({
    id: c.id, x, y, r: 7 + 15 * Math.sqrt(c.total / top), label: c.label, emoji: c.emoji, colour: c.colour, kind: c.kind, total: c.total, quiet: c.total <= 0,
  });
  const nodes: GNode[] = [];
  /* Coordinators share the top row (more than fit wrap too, rare). */
  coords.forEach((c, i) => { const row = Math.floor(i / per), n = Math.min(per, coords.length - row * per); nodes.push(node(c, rowX(i % per, n), ROW0 + row * ROWH)); });
  const coordRows = Math.max(1, Math.ceil(coords.length / per));
  const laneTop = ROW1 + (coordRows - 1) * ROWH;
  /* Lanes below, in their coordinator's order. */
  lanes.forEach((c, i) => { const row = Math.floor(i / per), n = Math.min(per, lanes.length - row * per); nodes.push(node(c, rowX(i % per, n), laneTop + row * ROWH)); });
  const at = new Map(nodes.map((n) => [n.id, n]));
  const lanesRows = Math.max(0, Math.ceil(lanes.length / per));
  const h = (lanesRows ? laneTop + (lanesRows - 1) * ROWH : ROW0 + (coordRows - 1) * ROWH) + 72;

  /* Every arrow before its curve: starts, then each woken turn (one per waker it names). */
  type Raw = { type: "start" | "wake"; from: string; to: string; at: number; tokens: number; wake: WakeKind | null; turn: number | null };
  const raw: Raw[] = [];
  for (const c of chats) {
    if (c.runBy && at.has(c.runBy) && c.runBy !== c.id) raw.push({ type: "start", from: c.runBy, to: c.id, at: c.from ?? 0, tokens: 0, wake: null, turn: null });
    for (const t of c.turns) {
      if (t.by !== "wake" || t.wake?.kind === "start") continue;
      const from = (t.wake?.from ?? []).filter((f) => at.has(f) && f !== c.id);
      for (const f of from.length ? from : [c.id]) raw.push({ type: "wake", from: f, to: c.id, at: t.at, tokens: t.tokens, wake: t.wake?.kind ?? null, turn: t.n });
    }
  }
  const lit = raw.filter((r) => r.type === "wake").reduce<Raw | null>((b, r) => (!b || r.tokens > b.tokens ? r : b), null);
  /* Arrows between the same two chats fan out side by side; loops on one chat stack upwards. */
  const pairKey = (r: Raw) => [r.from, r.to].sort().join("|");
  const groups = new Map<string, Raw[]>();
  for (const r of raw) { const k = pairKey(r); groups.set(k, [...(groups.get(k) ?? []), r]); }
  const arrows: GArrow[] = [];
  for (const [k, rs] of groups) {
    rs.sort((a, b) => a.at - b.at);
    rs.forEach((r, i) => {
      const a = at.get(r.from)!, b = at.get(r.to)!;
      const key = `${r.type}:${r.from}>${r.to}:${r.turn ?? "s"}:${i}`;
      const colour = r.type === "start" ? a.colour : (at.get(r.from) ?? b).colour;
      let d: string, head: string, pts: P[], mid: P;
      if (r.from === r.to) {
        const lift = 26 + 13 * i, spread = 12 + 5 * i;
        const p0 = { x: a.x - a.r * 0.7, y: a.y - a.r * 0.7 }, p3 = { x: a.x + a.r * 0.7, y: a.y - a.r * 0.7 };
        const c1 = { x: a.x - spread, y: a.y - a.r - lift }, c2 = { x: a.x + spread, y: a.y - a.r - lift };
        d = `M${f1(p0.x)} ${f1(p0.y)} C${f1(c1.x)} ${f1(c1.y)} ${f1(c2.x)} ${f1(c2.y)} ${f1(p3.x)} ${f1(p3.y)}`;
        pts = Array.from({ length: 17 }, (_, j) => cubic(p0, c1, c2, p3, j / 16));
        mid = cubic(p0, c1, c2, p3, 0.5);
        head = headAt(cubic(p0, c1, c2, p3, 0.9), p3);
      } else {
        /* The offset is taken in one direction per pair, so arrows both ways between two chats never sit on each other. */
        const [s, e] = k.startsWith(`${r.from}|`) ? [a, b] : [b, a];
        const dx = e.x - s.x, dy = e.y - s.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        const off = (i - (rs.length - 1) / 2) * 30;
        const cx = (a.x + b.x) / 2 + nx * off, cy = (a.y + b.y) / 2 + ny * off;
        const cut = (n: GNode, toward: P): P => { const vx = toward.x - n.x, vy = toward.y - n.y, m = Math.hypot(vx, vy) || 1; return { x: n.x + (vx / m) * (n.r + 2), y: n.y + (vy / m) * (n.r + 2) }; };
        const c = { x: cx, y: cy }, p0 = cut(a, c), p2 = cut(b, c);
        d = `M${f1(p0.x)} ${f1(p0.y)} Q${f1(c.x)} ${f1(c.y)} ${f1(p2.x)} ${f1(p2.y)}`;
        pts = Array.from({ length: 17 }, (_, j) => quad(p0, c, p2, j / 16));
        mid = quad(p0, c, p2, 0.5);
        head = headAt(quad(p0, c, p2, 0.88), p2);
      }
      arrows.push({ key, type: r.type, from: r.from, to: r.to, at: r.at, tokens: r.tokens, wake: r.wake, turn: r.turn, d, head, pts, mid, lit: r === lit, colour });
    });
  }

  const graph: ChatGraph = { w, h, nodes, arrows, labels: [], lit: arrows.find(a => a.lit)?.key ?? null,
    wakeTokens: arrows.reduce((sum, a) => sum + a.tokens, 0) };
  if (!includeLabels) return graph;

  /* Labels: each node's name and total under it first, then each wake's tokens at its middle, biggest first, nudged
   * up or down until it sits clear of every other label; one that cannot is hidden (its arrow still names it on hover). */
  const labels = graph.labels;
  /* The nodes themselves are kept clear too (as boxes that are never drawn). */
  const discs: GLabel[] = nodes.map((n) => ({ key: `d:${n.id}`, x: n.x - n.r, y: n.y - n.r, w: 2 * n.r, h: 2 * n.r, text: "", arrow: null, hidden: true }));
  const clear = (l: GLabel) => !labels.some((o) => !o.hidden && boxHit(o, l)) && !discs.some((o) => boxHit(o, l));
  for (const n of nodes) {
    const text = `${n.emoji} ${n.label} ${tok(n.total)}`.trim(), tw = textW(text);
    const base: GLabel = { key: `n:${n.id}`, x: Math.max(0, Math.min(w - tw, n.x - tw / 2)), y: n.y + n.r + 4, w: tw, h: LABEL_H, text, arrow: null, hidden: false };
    /* Neighbours with long names take turns one line lower. */
    labels.push([0, 12, 24].map((dy) => ({ ...base, y: base.y + dy })).find(clear) ?? base);
  }
  for (const a of [...arrows].filter((x) => x.type === "wake").sort((p, q) => Number(q.lit) - Number(p.lit) || q.tokens - p.tokens)) {
    const text = tok(a.tokens), tw = textW(text) + 6;
    const base: GLabel = { key: `a:${a.key}`, x: Math.max(0, Math.min(w - tw, a.mid.x - tw / 2)), y: a.mid.y - LABEL_H / 2, w: tw, h: LABEL_H, text, arrow: a.key, hidden: true };
    for (const dy of [0, -13, 13, -26, 26, -39, 39]) {
      const l = { ...base, y: base.y + dy };
      if (l.y >= 0 && l.y + l.h <= h && clear(l)) { l.hidden = false; labels.push(l); break; }
    }
    if (!labels.some((o) => o.arrow === a.key)) labels.push(base);
  }
  return graph;
}

/** The arrow nearest a point, within `r` px of its curve; null when none is that close. */
export function nearestArrow(g: ChatGraph, x: number, y: number, r = 8): GArrow | null {
  let best: GArrow | null = null, d = r * r;
  // Measure along each segment so long curves have no dead spots between samples.
  for (const a of g.arrows) for (let i = 1; i < a.pts.length; i++) {
    const p = a.pts[i - 1]!, q = a.pts[i]!;
    const dx = q.x - p.x, dy = q.y - p.y;
    const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / (dx * dx + dy * dy || 1)));
    const distance = (p.x + t * dx - x) ** 2 + (p.y + t * dy - y) ** 2;
    if (distance < d) { d = distance; best = a; }
  }
  return best;
}

export const WAKE_WORDS: Record<WakeKind, string> = {
  report: "a finished lane's report",
  message: "a message",
  merge: "a merge",
  job: "its own job ending",
  alarm: "its own alarm",
  start: "the chat that started it",
  other: "a note from the app",
};

/** A chat's dot in words: its tip, and what a screen reader says for it. */
export const nodeWords = (n: Pick<GNode, "emoji" | "label" | "total">) => `${`${n.emoji} ${n.label}`.trim()} · ${tok(n.total)} tokens`;
/** Escape with a tip open closes the tip and goes no further (the page under it closes on Escape too); with none it passes on. */
export function tipEscape(e: { key: string; stopPropagation(): void }, open: boolean, close: () => void) {
  if (e.key !== "Escape" || !open) return;
  e.stopPropagation();
  close();
}

/** What an arrow is, in words: from → to, when, its tokens, and what woke it. */
export function arrowWords(a: GArrow, name: (id: string) => string, clock: (t: number) => string): string {
  const head = a.from === a.to ? `${name(a.to)} woke itself` : `${name(a.from)} → ${name(a.to)}`;
  if (a.type === "start") return [head, `started it${a.at ? ` at ${clock(a.at)}` : ""}`].join("\n");
  const what = a.wake === "report" && a.from !== a.to ? `${name(a.from)}'s report` : a.wake ? WAKE_WORDS[a.wake] : "a wake";
  return [head, `woke turn ${a.turn ?? "?"}${a.at ? ` at ${clock(a.at)}` : ""}`, `${tok(a.tokens)} tokens that turn${a.lit ? " · the costliest wake" : ""}`, `what woke it: ${what}`].join("\n");
}
