/**
 * 📈 GRAPHS (J, 28 Nov 2026: "a 3d x y graph that shows the peaks of coordinator chat lengths as its own trendline …
 * then … bar graphs of its chats and how many tokens those used"): what the graphs page reads, read-only.
 *
 * `handovers/usage.json` (the Stop hook refreshes it per chat, 📊 METER) gives each chat's numbers; `lanes.json` adds
 * the colour J gave a chat and the live context the hooks write on a row that usage.json has not caught yet. Only
 * names, codes, emoji, colours, times and token sums leave this PC: no transcript path, no `cli` id, no notes, no
 * "ate" breakdown, nothing shaped like a key. Both doors use it: the Builder's `/api/lanes/usage` where it runs on
 * this PC and the helper's `GET /lanes/usage` for the live Builder.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type UsageChat = {
  id: string; kind: "coordinator" | "lane"; n: number | null; code: string; name: string; emoji: string; colour: string;
  runBy: string | null; from: string | null; to: string | null;
  /** Context at the chat's end (tokens), as usage.json measured it. */
  contextEnd: number | null;
  /** The highest context it reached, when recorded (`contextPeak`); null when it is not. */
  contextPeak: number | null;
  compactions: number; tokens: number | null; live: boolean;
  /** 📊 USAGEVIEW4: the kit(s) its lanes.json row names ("builder-lane + drawing-loop"); "" when it is not on the list. */
  kit: string;
  /** 📊 USAGEKITS: the model its row names ("Opus 5.5"), its effort ("medium"), and when it last did a step (ISO); "" when the row has none. */
  model: string; effort: string; lastSeen: string;
};
export type UsageRead = { ok: true; updated: string | null; chats: UsageChat[] } | { ok: false; error: string };

const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 120) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const KEYISH = /(sk-[a-z0-9_-]{8,}|[A-Za-z0-9_-]{32,})/;
const clean = (s: string) => (KEYISH.test(s) ? "" : s);

/** A row's model and effort: "Opus 5.5 medium" is split, an `effort` field wins; the note after a bracket ("(J, 24 Nov)") is dropped. */
export function meta(row: Record<string, unknown>): { model: string; effort: string; lastSeen: string } {
  const words = clean(str(row.model)).replace(/\s*\(.*$/, "").trim();
  const m = /^(.*?)(?:\s+(low|medium|high|xhigh|max))?$/i.exec(words);
  const seen = str(row.lastSeen);
  return { model: (m?.[1] ?? words).trim(), effort: clean(str(row.effort)).toLowerCase() || (m?.[2] ?? "").toLowerCase(), lastSeen: Number.isFinite(Date.parse(seen)) ? seen : "" };
}

export const usageFilesFor = (handovers: string) => ({ usage: join(handovers, "usage.json"), lanes: join(handovers, "lanes.json") });

export function readUsage(handovers: string): UsageRead {
  const at = usageFilesFor(handovers);
  let u: { updated?: unknown; chats?: Record<string, Record<string, unknown>> };
  try { u = JSON.parse(readFileSync(at.usage, "utf8")); } catch { return { ok: false, error: "no usage.json on this PC yet" }; }
  /* lanes.json rows: a colour J picked, and the live context of a chat usage.json has not read yet. */
  const rows = new Map<string, Record<string, unknown>>();
  try {
    const l = JSON.parse(readFileSync(at.lanes, "utf8")) as { coordinators?: { id?: string; colour?: unknown; chats?: Record<string, unknown>[] }[] };
    for (const c of l.coordinators ?? []) {
      if (c.id) rows.set(c.id, { ...(rows.get(c.id) ?? {}), colour: c.colour, kind: "coordinator" });
      for (const x of c.chats ?? []) if (typeof x.id === "string") rows.set(x.id, { ...x, runBy: x.runBy ?? c.id });
    }
  } catch { /* no lanes.json: usage.json alone */ }
  const chats: UsageChat[] = [];
  const seen = new Set<string>();
  for (const c of Object.values(u.chats ?? {})) {
    const id = str(c.id);
    if (!id.startsWith("local_")) continue;
    seen.add(id);
    const row = rows.get(id) ?? {};
    const t = c.tokens as { total?: unknown } | undefined;
    chats.push({
      id, kind: c.kind === "coordinator" ? "coordinator" : "lane", n: num(c.n), code: clean(str(c.code)), name: clean(str(c.name)), emoji: str(c.emoji).slice(0, 8),
      colour: str(row.colour) || str(c.colour), runBy: str(c.runBy) || str(row.runBy) || null, from: str(c.from) || null, to: str(c.to) || null,
      contextEnd: num(c.contextEnd), contextPeak: num(c.contextPeak), compactions: num(c.compactions) ?? 0, tokens: num(t?.total), live: false, kit: clean(str(row.kit)), ...meta(row),
    });
  }
  /* A chat on lanes.json that usage.json has not read yet: its live context only (no spend measured). */
  for (const [id, r] of rows) {
    if (seen.has(id) || !id.startsWith("local_") || num(r.contextTokens) === null) continue;
    chats.push({
      id, kind: r.kind === "coordinator" ? "coordinator" : "lane", n: num(r.num), code: clean(str(r.code)), name: clean(str(r.name)), emoji: str(r.emoji).slice(0, 8),
      colour: str(r.colour), runBy: str(r.runBy) || null, from: null, to: null, contextEnd: num(r.contextTokens), contextPeak: null, compactions: 0, tokens: null, live: true, kit: clean(str(r.kit)), ...meta(r),
    });
  }
  return { ok: true, updated: str(u.updated) || null, chats };
}
