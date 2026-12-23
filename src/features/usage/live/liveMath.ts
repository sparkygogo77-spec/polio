/**
 * 📈 USAGELIVE (J, 11 Dec 2026: "instead of it being time in general we will put all active chats general uptime graph (so we
 * dont get the flat lines of in between prompting …)"; "make godzilla turn into gozilla 2 the same line"): the numbers behind
 * the live chart, pure, so tests/usagelive-math.mjs reads them with no page.
 *
 * x is UPTIME: milliseconds in which at least one chat was running. Time when nothing ran is squeezed to a small join, so
 * chats started together start at one x and nothing stretches into a flat line. y is a line's running total of tokens.
 * A line is one chat, or a chat and the ones that carried it on (GODZILLA, GODZILLA2), one total after the other.
 */
import { toolOf, type FactStep } from "../usageFacts.ts";
import { statusOf, type LineStatus } from "./lineStatus.ts";
import type { WakeTurn } from "./wakes.ts";

export type LiveTurn = WakeTurn;
export interface LiveChat {
  id: string; label: string; emoji: string; colour: string; kind: "coordinator" | "lane"; runBy: string | null;
  steps: FactStep[]; turns: LiveTurn[];
}
/** A chat is running while its last step is this recent; a longer gap is a rest. */
export const RUN_MS = 3 * 60_000;
/** Chats started within this of each other by the same one start at the same x. */
export const TOGETHER_MS = 90_000;
/** What a stretch with nothing running is squeezed to, and how long before its first step a chat started. */
export const JOIN_MS = 15_000, FIRST_MS = 15_000;

/* ── the clock ── */
export interface Clock { spans: { from: number; to: number; u: number }[]; end: number }
export function clockOf(chats: Pick<LiveChat, "steps">[], now: number): Clock {
  const raw: [number, number][] = [];
  for (const c of chats) {
    let prev = -Infinity;
    for (const s of c.steps) { raw.push([s.at - prev > RUN_MS ? s.at - FIRST_MS : prev, s.at]); prev = s.at; }
    if (now - prev < RUN_MS) raw.push([prev, Math.max(prev, now)]);
  }
  raw.sort((a, b) => a[0] - b[0]);
  const spans: Clock["spans"] = [];
  for (const [from, to] of raw) {
    const last = spans[spans.length - 1];
    if (last && from <= last.to + JOIN_MS) last.to = Math.max(last.to, to);
    else spans.push({ from, to, u: 0 });
  }
  let u = 0;
  for (const s of spans) { s.u = u; u += s.to - s.from + JOIN_MS; }
  const z = spans[spans.length - 1];
  return { spans, end: z ? z.u + (z.to - z.from) : 0 };
}
/** Real time → uptime; a time when nothing ran is the end of the stretch before it. */
export function uAt(c: Clock, t: number): number {
  let lo = 0, hi = c.spans.length - 1, at = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (c.spans[m]!.from <= t) { at = m; lo = m + 1; } else hi = m - 1; }
  if (at < 0) return 0;
  const s = c.spans[at]!;
  return s.u + Math.min(t, s.to) - s.from;
}

/* ── the lines ── */
export interface LivePt { at: number; u: number; cum: number; chat: string; i: number }
/** `rest`: a flat stretch where the chat was not running. */
export interface Seg { from: number; to: number; rest: boolean }
/** Where a line picks up again: woken after a rest, or carried on by the next chat. Pressing it goes back to `back`. */
export interface Pickup { u: number; cum: number; back: number; kind: "woke" | "next"; chat: string }
export interface LiveMark {
  u: number; cum: number; chat: string; i: number; kind: "J" | "wake" | "run" | "week";
  /** A wake's kind (job, message, report …), a run's tool, or the weekly % it passed. */
  what: string; turn: number; tokens: number; n: number;
}
/** 📊 USAGELINES: a length of the line one status fills (point `from` to point `to`). */
export interface Length { from: number; to: number; status: LineStatus }
export interface LiveLine { id: string; chats: string[]; pts: LivePt[]; segs: Seg[]; pickups: Pickup[]; marks: LiveMark[]; lengths: Length[]; total: number; running: boolean; lastAt: number }

const split = (label: string) => { const m = /^(.*[^\d\s])\s*(\d{1,2})$/.exec(label.trim().toUpperCase()); return m ? { base: m[1]!, n: Number(m[2]) } : { base: label.trim().toUpperCase(), n: 1 }; };
/** The chat each chat carries on: GODZILLA2 ← GODZILLA, C85 ← C84. Only one that had already started, the newest such. */
export function chains(chats: LiveChat[]): LiveChat[][] {
  const by = [...chats].filter((c) => c.steps.length).sort((a, b) => a.steps[0]!.at - b.steps[0]!.at);
  const out: LiveChat[][] = [];
  for (const c of by) {
    const me = split(c.label);
    const before = me.n < 2 ? undefined : [...out].reverse().find((l) => { const p = l[l.length - 1]!, s = split(p.label); return p.kind === c.kind && s.base === me.base && s.n === me.n - 1; });
    if (before) before.push(c); else out.push([c]);
  }
  return out;
}

export interface WeekStep { pct: number; at: number; id: string }
export function linesOf(chats: LiveChat[], clock: Clock, now: number, week: WeekStep[] = []): LiveLine[] {
  /* Chats one coordinator (or J) started together share the earliest one's start. */
  const firsts = chats.filter((c) => c.steps.length).map((c) => ({ by: c.runBy ?? "J", at: c.steps[0]!.at - FIRST_MS })).sort((a, b) => a.at - b.at);
  const startOf = (c: LiveChat) => { const at = c.steps[0]!.at - FIRST_MS; return firsts.find((f) => f.by === (c.runBy ?? "J") && at - f.at <= TOGETHER_MS && f.at <= at)?.at ?? at; };
  return chains(chats).map((chain) => {
    const l: LiveLine = { id: chain[0]!.id, chats: chain.map((c) => c.id), pts: [], segs: [], pickups: [], marks: [], lengths: [], total: 0, running: false, lastAt: 0 };
    let cum = 0;
    chain.forEach((c, nth) => {
      const prevEnd = l.pts[l.pts.length - 1];
      const start: LivePt = { at: startOf(c), u: uAt(clock, startOf(c)), cum, chat: c.id, i: -1 };
      if (prevEnd && start.u < prevEnd.u) start.u = prevEnd.u;
      l.pts.push(start);
      if (nth && prevEnd) {
        l.segs.push({ from: l.pts.length - 2, to: l.pts.length - 1, rest: true });
        l.pickups.push({ u: start.u, cum, back: prevEnd.u, kind: "next", chat: c.id });
      }
      let open = l.pts.length - 1, prev = c.steps[0]!.at, turn = -1, run: LiveMark | null = null;
      const turns = new Map(c.turns.map((t) => [t.n, t]));
      c.steps.forEach((s, i) => {
        if (s.at - prev > RUN_MS) {
          if (l.pts.length - 1 > open) l.segs.push({ from: open, to: l.pts.length - 1, rest: false });
          const was = l.pts[l.pts.length - 1]!;
          l.pts.push({ at: s.at - FIRST_MS, u: Math.max(was.u, uAt(clock, s.at - FIRST_MS)), cum, chat: c.id, i });
          l.segs.push({ from: l.pts.length - 2, to: l.pts.length - 1, rest: true });
          open = l.pts.length - 1;
          l.pickups.push({ u: l.pts[open]!.u, cum, back: was.u, kind: "woke", chat: c.id });
        }
        prev = s.at;
        const u = Math.max(l.pts[l.pts.length - 1]!.u, uAt(clock, s.at));
        if (s.turn !== turn) {
          turn = s.turn; run = null;
          const t = turns.get(s.turn), p = l.pts[l.pts.length - 1]!;
          l.marks.push({ u: p.u, cum, chat: c.id, i, kind: t?.by === "J" ? "J" : "wake", what: t?.wake?.kind ?? "", turn: s.turn, tokens: 0, n: 0 });
        }
        cum += s.tokens;
        l.pts.push({ at: s.at, u, cum, chat: c.id, i });
        const k = l.pts.length - 1;
        /* Every step colours its own piece of the line; thinking makes no mark, it is in the length it led to. */
        const status = statusOf(s), last = l.lengths[l.lengths.length - 1];
        if (last && last.to === k - 1 && last.status === status) last.to = k; else l.lengths.push({ from: k - 1, to: k, status });
        const tool = toolOf(s);
        if (tool !== "Step" && (!run || run.what !== tool)) { run = { u, cum, chat: c.id, i, kind: "run", what: tool, turn: s.turn, tokens: 0, n: 0 }; l.marks.push(run); }
        if (run) { run.tokens += s.tokens; run.n += 1; }
      });
      if (l.pts.length - 1 > open) l.segs.push({ from: open, to: l.pts.length - 1, rest: false });
      for (const w of week) if (w.id === c.id && w.at >= c.steps[0]!.at - RUN_MS) { const p = at(l, uAt(clock, w.at)); l.marks.push({ ...p, chat: c.id, i: -1, kind: "week", what: String(w.pct), turn: 0, tokens: 0, n: 0 }); }
      l.lastAt = prev;
    });
    l.total = cum;
    l.running = now - l.lastAt < RUN_MS;
    return l;
  });
}
/** A line's height at an uptime (straight between its points). */
export function at(l: Pick<LiveLine, "pts">, u: number): { u: number; cum: number } {
  const p = l.pts;
  if (!p.length || u <= p[0]!.u) return { u: p[0]?.u ?? 0, cum: p[0]?.cum ?? 0 };
  let lo = 0, hi = p.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (p[m]!.u <= u) lo = m; else hi = m - 1; }
  const a = p[lo]!, b = p[lo + 1];
  return !b || b.u === a.u ? { u: Math.min(u, a.u), cum: a.cum } : { u, cum: a.cum + ((u - a.u) / (b.u - a.u)) * (b.cum - a.cum) };
}
/** The length of the line an uptime falls in; past the last one, the last. */
export function lengthAt(l: LiveLine, u: number): Length | null {
  let best: Length | null = null;
  for (const s of l.lengths) { if (best && l.pts[s.from]!.u >= u) break; best = s; }
  return best;
}
/** The last real step at or before an uptime. */
export function stepAt(l: LiveLine, u: number): LivePt | null {
  let best: LivePt | null = null;
  for (const p of l.pts) { if (p.u > u + 1 && best) break; if (p.i >= 0) best = p; }
  return best;
}

/** Whose part of the line an uptime (or a mark on it) is: a line can be several chats, each carrying the last one on. */
export const chatAt = (l: LiveLine, u: number, mark?: { chat: string }): string => mark?.chat ?? stepAt(l, u)?.chat ?? l.chats[0]!;

/** The marks with room on screen: J's turns first, then the weekly %, wakes, then the runs that cost most. */
const RANK = { J: 0, week: 1, wake: 2, run: 3 } as const;
export function roomy(marks: LiveMark[], x: (u: number) => number, gap = 24, runs = true): LiveMark[] {
  const kept: LiveMark[] = [];
  for (const m of [...marks].sort((a, b) => RANK[a.kind] - RANK[b.kind] || b.tokens - a.tokens)) {
    if (m.kind === "run" && !runs) continue;
    if (kept.every((k) => Math.abs(x(k.u) - x(m.u)) >= gap)) kept.push(m);
  }
  return kept.sort((a, b) => a.u - b.u);
}

/** ⏰ WAKEWHY: the turns (J's and wakes) `roomy` left out, so every one can still be pointed at (a dot instead of an icon). */
export const unshown = (marks: LiveMark[], kept: LiveMark[]): LiveMark[] => marks.filter((m) => (m.kind === "wake" || m.kind === "J") && !kept.includes(m));

/** Work handed over: a chat started by another, or a message from one chat that woke another. */
export interface Handoff { key: string; at: number; from: string; to: string; kind: "new" | "message" }
export function handoffs(chats: LiveChat[]): Handoff[] {
  const ids = new Set(chats.map((c) => c.id)), out: Handoff[] = [];
  for (const c of chats) {
    if (!c.steps.length) continue;
    if (c.runBy && c.runBy !== c.id && ids.has(c.runBy)) out.push({ key: `new:${c.id}`, at: c.steps[0]!.at - FIRST_MS, from: c.runBy, to: c.id, kind: "new" });
    for (const t of c.turns) if (t.wake?.kind === "message") for (const f of t.wake.from) if (ids.has(f) && f !== c.id) out.push({ key: `msg:${c.id}:${t.n}`, at: t.at, from: f, to: c.id, kind: "message" });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** "O5.5M": the model's letter and number, the effort's letter. */
export function modelCode(model: string, effort: string): string {
  const m = /([A-Za-z])[a-z]*[ -]+(\d+)[.-](\d+)/.exec(model.replace(/^claude-/i, ""));
  return m ? `${m[1]!.toUpperCase()}${m[2]}.${m[3]}${effort ? effort[0]!.toUpperCase() : ""}` : model;
}
export const weekWords = (pct: number | null | undefined) => (pct == null ? "" : pct > 0 && pct < 0.1 ? "<0.1% of the week" : `${Math.round(pct * 10) / 10}% of the week`);
