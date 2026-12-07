/**
 * 📈 GRAPHS (J, 28 Nov 2026): the numbers behind the graphs page, pure so tests/graphs.mjs reads them without a page.
 *
 * Measured only. A coordinator's peak is its recorded `contextPeak`; without one, its context at the end stands as the
 * peak only when it never compacted (a chat's context only grows until a compaction). A chat that compacted shows where
 * it ended, hollow, and stays out of the trendline: its real peak was higher and was not recorded.
 */
import { colourFor } from "../livework/live.ts";

export type UsageChat = {
  id: string; kind: "coordinator" | "lane"; n: number | null; code: string; name: string; emoji: string; colour: string;
  runBy: string | null; from: string | null; to: string | null; contextEnd: number | null; contextPeak: number | null;
  compactions: number; tokens: number | null; live: boolean;
  /** 📊 USAGEVIEW4: the kit(s) its lanes.json row names; missing from an older Helper. */
  kit?: string;
  /** 📊 USAGEKITS: its model, effort and last step (ISO); missing from an older Helper. */
  model?: string; effort?: string; lastSeen?: string;
};
export type UsageRead = { ok: true; updated: string | null; chats: UsageChat[] } | { ok: false; error: string };

export type Point = { id: string; label: string; emoji: string; colour: string; at: number; tokens: number; measured: boolean; compactions: number };
export type Trend = { slopePerDay: number; a: number; b: number; from: number; to: number; count: number; verdict: "falls" | "rises" | "flat" };
export type Bar = { id: string; label: string; emoji: string; colour: string; tokens: number };
export type Row = { id: string; label: string; emoji: string; colour: string; bars: Bar[]; unmeasured: number };

const DAY = 86_400_000;
export const coordLabel = (c: UsageChat) => (c.n !== null ? `C${c.n}` : c.code || c.name || "Coordinator");
export const chatLabel = (c: UsageChat) => c.code || c.name || "chat";
export const colourOfChat = (c: UsageChat) => colourFor(c.id, c.colour);

/** Each coordinator, oldest first: its peak (measured) or its end after a compaction (not a peak). */
export function peaks(chats: UsageChat[]): Point[] {
  return chats
    .filter((c) => c.kind === "coordinator" && c.from && Number.isFinite(Date.parse(c.from)))
    .flatMap((c) => {
      const measured = c.contextPeak !== null || c.compactions === 0;
      const tokens = c.contextPeak ?? c.contextEnd;
      return tokens === null ? [] : [{ id: c.id, label: coordLabel(c), emoji: c.emoji, colour: colourOfChat(c), at: Date.parse(c.from!), tokens, measured, compactions: c.compactions }];
    })
    .sort((p, q) => p.at - q.at);
}

/** A straight line through the measured peaks (least squares); "flat" when it moves under 1% of their mean a day. */
export function trend(points: Point[]): Trend | null {
  const ps = points.filter((p) => p.measured);
  if (ps.length < 2) return null;
  const mx = ps.reduce((s, p) => s + p.at, 0) / ps.length, my = ps.reduce((s, p) => s + p.tokens, 0) / ps.length;
  let num = 0, den = 0;
  for (const p of ps) { num += (p.at - mx) * (p.tokens - my); den += (p.at - mx) ** 2; }
  if (!den) return null;
  const b = num / den, a = my - b * mx, slopePerDay = b * DAY;
  const verdict = Math.abs(slopePerDay) < my * 0.01 ? "flat" : slopePerDay < 0 ? "falls" : "rises";
  return { slopePerDay, a, b, from: ps[0]!.at, to: ps[ps.length - 1]!.at, count: ps.length, verdict };
}

/** One row per coordinator that started chats, newest coordinator first; its chats oldest first, sized by tokens spent. */
export function rows(chats: UsageChat[]): Row[] {
  const coords = chats.filter((c) => c.kind === "coordinator").sort((p, q) => Date.parse(q.from ?? "") - Date.parse(p.from ?? ""));
  return coords.flatMap((k) => {
    const mine = chats.filter((c) => c.kind === "lane" && c.runBy === k.id).sort((p, q) => Date.parse(p.from ?? "") - Date.parse(q.from ?? ""));
    if (!mine.length) return [];
    const bars = mine.flatMap((c) => (c.tokens === null ? [] : [{ id: c.id, label: chatLabel(c), emoji: c.emoji, colour: colourOfChat(c), tokens: c.tokens }]));
    return [{ id: k.id, label: coordLabel(k), emoji: k.emoji, colour: colourOfChat(k), bars, unmeasured: mine.length - bars.length }];
  });
}

/** What the page cannot show, in plain words (empty when nothing is missing). */
export function missing(chats: UsageChat[]): string[] {
  const out: string[] = [];
  const pts = peaks(chats), hollow = pts.filter((p) => !p.measured).length;
  if (hollow) out.push(`${hollow} of ${pts.length} coordinators compacted: their peak was not recorded, so the hollow dot is where they ended and the line leaves them out.`);
  const ids = new Set(chats.filter((c) => c.kind === "coordinator").map((c) => c.id));
  const orphan = chats.filter((c) => c.kind === "lane" && (!c.runBy || !ids.has(c.runBy))).length;
  if (orphan) out.push(`${orphan} chat${orphan === 1 ? "" : "s"} name${orphan === 1 ? "s" : ""} no coordinator that was measured, so no row shows them.`);
  const unspent = chats.filter((c) => c.kind === "lane" && c.tokens === null).length;
  if (unspent) out.push(`${unspent} chat${unspent === 1 ? " has" : "s have"} not been read for tokens yet (they show once they stop a turn).`);
  return out;
}

/** "359k", "37.5M". */
export function short(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(Math.round(n));
}

/** The sentence over the graph: does the line fall? */
export function says(t: Trend | null): string {
  if (!t) return "Not enough measured peaks to draw a line yet.";
  const per = short(Math.abs(t.slopePerDay));
  if (t.verdict === "flat") return `Flat: peaks hold steady across ${t.count} coordinators whose peak was measured.`;
  return t.verdict === "falls"
    ? `Falling: peaks drop about ${per} tokens a day across ${t.count} coordinators whose peak was measured.`
    : `Rising: peaks grow about ${per} tokens a day across ${t.count} coordinators whose peak was measured.`;
}
