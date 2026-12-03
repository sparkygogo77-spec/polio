/**
 * 👁️ WATCH (J, 22 Nov: "differentiating the type of agent the coordinator is using … token count will be a useful
 * metric while im watching them run … how live is it"): the words behind each row's watch line. Pure: no page, no
 * store.
 *
 * Which number is which (handovers/open/watch.md has the long form):
 *   · "context now"   `contextTokens` on the row: what the chat holds in its head at its last step (the hooks write
 *                     it on every tool call). Comes with the lanes feed: any Helper has it.
 *   · "spent so far"  every token of every request the chat has made, summed from its transcript by the Helper
 *                     (GET /lanes/watch). Mostly re-reading its own context, so it is far bigger than the context.
 *   · "wrote"         of that, what the chat itself wrote.
 *   · "last step"     the newest line of the row's log (one line per tool call), else when it was last heard from.
 */
import type { LaneChat } from "../lanes";

export type AgentType = "coordinator" | "chat" | "helper" | "job";

export const TYPE_WORD: Record<AgentType, string> = { coordinator: "coordinator", chat: "chat", helper: "helper", job: "background job" };
export const TYPE_MEANS: Record<AgentType, string> = {
  coordinator: "Coordinator: runs the others. It starts chats, answers them and asks you the questions.",
  chat: "Chat: its own session, does one job from a brief and reports to its coordinator.",
  helper: "Helper: a subagent inside a chat. Short, reads or checks one thing, reports back once.",
  job: "Background job: a script or server a chat left running. It does no thinking and spends no tokens.",
};
export const TYPE_TINT: Record<AgentType, string> = { coordinator: "#ffd76a", chat: "#7fd6ff", helper: "#c9b6ff", job: "#9fb0c8" };

/**
 * A row of the lanes feed is a coordinator or a chat; helpers and jobs come from the Helper's watch read.
 * 🪪 CARD (J, 24 Nov: "why is a coordinator in a coordinator it shouldnt be a coordinator then"): a coordinator row that
 * another coordinator started for one job (`runBy` set) and that holds no seat reads as a chat.
 */
export const typeOf = (x: Pick<LaneChat, "kind" | "name" | "realName"> & { runBy?: string; seat?: string }): AgentType =>
  (x.kind === "coordinator" || (!x.kind && /coordinator/i.test(x.realName ?? x.name))) && (!(x.runBy ?? "").trim() || !!(x.seat ?? "").trim()) ? "coordinator" : "chat";

/** 164463 → "164k", 8285220 → "8.3M", 950 → "950". */
export function tokens(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  if (n >= 999_500) return `${(n / 1e6).toFixed(n >= 9_950_000 ? 0 : 1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
}

/** "claude-opus-5-5" → "Opus 5.5"; words already written for a person ("Fable 5.2 medium") stay as they are. */
export function modelWords(model: string | undefined, effort?: string): string {
  const m = (model ?? "").trim();
  if (!m) return "";
  const id = /^claude-([a-z]+)-(\d+)-(\d+)/.exec(m);
  const fam = id?.[1] ?? "";
  const name = id ? `${fam.slice(0, 1).toUpperCase()}${fam.slice(1)} ${id[2]}.${id[3]}` : m;
  const e = (effort ?? "").trim();
  return e && !name.toLowerCase().includes(e.toLowerCase()) ? `${name} ${e}` : name;
}

export interface Line { at: number; text: string; kind: string }
/** The row's log, oldest first: one short line per tool call (kind "run" names the tool's job), as the Helper serves it. */
export function logOf(chat: Pick<LaneChat, "whole">): Line[] {
  const raw = chat.whole?.log;
  if (!Array.isArray(raw)) return [];
  return (raw as Record<string, unknown>[]).flatMap((l) => {
    const at = l && typeof l.at === "string" ? Date.parse(l.at) : NaN;
    return l && typeof l.text === "string" && l.text.trim() && Number.isFinite(at) ? [{ at, text: l.text.replace(/\s+/g, " ").trim(), kind: typeof l.kind === "string" ? l.kind : "" }] : [];
  }).sort((a, b) => a.at - b.at);
}

/** When the row last moved: its newest log line, else when it was last heard from. Null: never. */
export function lastStepAt(chat: Pick<LaneChat, "whole" | "lastSeen">, also: number | null = null): number | null {
  const log = logOf(chat);
  const seen = Date.parse(chat.lastSeen);
  const at = Math.max(log[log.length - 1]?.at ?? 0, Number.isFinite(seen) ? seen : 0, also ?? 0);
  return at > 0 ? at : null;
}

/** Past this with state working, the row says "quiet for N min". */
export const QUIET_MS = 2 * 60_000;

const ago = (ms: number): string => {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h} h` : `${Math.floor(h / 24)} days`;
};

/** "last step 5 s ago", or for a working row silent past two minutes "quiet for 3 min". */
export function liveWords(at: number | null, now: number, working: boolean): { words: string; quiet: boolean } {
  if (at === null) return { words: "no step yet", quiet: false };
  const d = Math.max(0, now - at);
  if (working && d > QUIET_MS) return { words: `quiet for ${ago(d)}`, quiet: true };
  return { words: `last step ${ago(d)} ago`, quiet: false };
}

/* ------------------------------------------------------------ what the Helper adds (GET /lanes/watch) */

export interface Spent { total: number; out: number; calls: number; at: number; compactions?: number; /** 📟 TICKER: the parts, when the Helper is new enough to say them. */ in?: number; cacheRead?: number; cacheMade?: number }
export interface HelperRow { id: string; what: string; type: string; model: string; tokens: number; out: number; at: number; finished: boolean; /** 📡 FEEDLINE 3: its steps (requests) so far; missing from an older Helper. */ calls?: number }
/** 🌡 PCLOAD: kind, memory (MB) and share of the whole PC (%) come from the tray's load file through the Helper; absent from an older Helper. */
export interface JobRow { chat: string | null; lane: string; purpose: string; port: number | null; created: number | null; kind?: "server" | "test" | "job"; mb?: number | null; cpu?: number | null }
/** 🔤 CHATTEXT Part 2: the question a chat ended its turn on and its answer buttons, open until a message reaches it. */
export interface TurnAsk { ask: string; recap: string; options: string[]; at: number }
export interface WatchRead { now: number; chats: Record<string, { spent: Spent | null; helpers: HelperRow[]; ask?: TurnAsk | null }>; jobs: JobRow[] }

const n0 = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
const s0 = (v: unknown) => (typeof v === "string" ? v : "");

/** The Helper's answer, checked field by field; anything else is no read. */
export function readWatch(raw: unknown): WatchRead | null {
  const r = raw as { ok?: unknown; now?: unknown; chats?: unknown; jobs?: unknown } | null;
  if (!r || r.ok !== true || !r.chats || typeof r.chats !== "object") return null;
  const chats: WatchRead["chats"] = {};
  for (const [id, v] of Object.entries(r.chats as Record<string, { spent?: Record<string, unknown> | null; helpers?: unknown; ask?: Record<string, unknown> | null }>)) {
    if (!v || typeof v !== "object") continue;
    const sp = v.spent;
    chats[id] = {
      spent: sp && typeof sp === "object" ? { total: n0(sp.total), out: n0(sp.out), calls: n0(sp.calls), at: n0(sp.at), ...(typeof sp.compactions === "number" ? { compactions: n0(sp.compactions) } : {}), ...(typeof sp.in === "number" ? { in: n0(sp.in), cacheRead: n0(sp.cacheRead), cacheMade: n0(sp.cacheMade) } : {}) } : null,
      helpers: Array.isArray(v.helpers) ? (v.helpers as Record<string, unknown>[]).flatMap((h) => (h && typeof h.id === "string" ? [{ id: h.id, what: s0(h.what), type: s0(h.type), model: s0(h.model), tokens: n0(h.tokens), out: n0(h.out), at: n0(h.at), finished: h.finished === true, ...(typeof h.calls === "number" ? { calls: n0(h.calls) } : {}) }] : [])) : [],
      ...(v.ask && typeof v.ask === "object" && typeof v.ask.ask === "string" && v.ask.ask ? { ask: { ask: s0(v.ask.ask), recap: s0(v.ask.recap), options: Array.isArray(v.ask.options) ? (v.ask.options as unknown[]).filter((o): o is string => typeof o === "string" && !!o).slice(0, 4) : [], at: n0(v.ask.at) } } : {}),
    };
  }
  const jobs = Array.isArray(r.jobs) ? (r.jobs as Record<string, unknown>[]).flatMap((j) => (j && typeof j === "object" ? [{ chat: typeof j.chat === "string" ? j.chat : null, lane: s0(j.lane), purpose: s0(j.purpose), port: typeof j.port === "number" ? j.port : null, created: typeof j.created === "number" ? j.created : null, kind: j.kind === "server" || j.kind === "test" || j.kind === "job" ? (j.kind as "server" | "test" | "job") : undefined, mb: typeof j.mb === "number" ? j.mb : null, cpu: typeof j.cpu === "number" ? j.cpu : null }] : [])) : [];
  return { now: n0(r.now), chats, jobs };
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** The background jobs a chat left running: labelled with its row, else with its lane or code word. */
export function jobsOf(read: WatchRead | null, chat: Pick<LaneChat, "id" | "lane" | "code">): JobRow[] {
  if (!read) return [];
  const mine = [chat.lane, chat.code ?? ""].map(plain).filter(Boolean);
  return read.jobs.filter((j) => (j.chat ? j.chat === chat.id : !!plain(j.lane) && mine.includes(plain(j.lane))));
}

/* ------------------------------------------------------------ 🪪 CARD (J's Builder marks, 24 Nov 2026) */

/** Times compacted: the row's own count, else the Helper's read of the transcript. Null: nothing records it yet. */
export function compactionsOf(chat: Pick<LaneChat, "compactions">, spent: Spent | null): number | null {
  if (typeof chat.compactions === "number") return chat.compactions;
  if (spent && typeof spent.compactions === "number") return spent.compactions;
  return null;
}

/** Mark 9 ("delete the start date line"): a note that only says when and by whom the chat was started. */
export const isStartLine = (s: string | undefined): boolean => /^\s*started\b[^.]*\bby\b[^.]*\.?\s*$/i.test(s ?? "");

export interface TermLine { at: number; text: string; kind: "message" | "step" | "timeline"; /** 📡 FEEDLINE 3: a step's own kind from the log ("edit", "run"). */ log?: string }
/**
 * Marks 1 and 7: the chat's own terminal, oldest first: its messages, its timeline and its steps ("Edited header.md")
 * in one list, newest at the foot. The box scrolls; nothing here is cut.
 */
export function terminalOf(chat: Pick<LaneChat, "messages" | "history" | "whole">): TermLine[] {
  const out: TermLine[] = [];
  const rawMsgs = Array.isArray(chat.whole?.messages) ? (chat.whole!.messages as Record<string, unknown>[]) : (chat.messages ?? []) as unknown as Record<string, unknown>[];
  for (const m of rawMsgs) {
    const at = m && typeof m.at === "string" ? Date.parse(m.at) : NaN;
    if (m && typeof m.text === "string" && m.text.trim() && Number.isFinite(at)) out.push({ at, text: m.text.trim(), kind: "message" });
  }
  for (const h of chat.history ?? []) {
    const at = Date.parse(h.at);
    if (h.text?.trim() && Number.isFinite(at) && !out.some((o) => o.at === at && o.text === h.text.trim())) out.push({ at, text: h.text.trim(), kind: "timeline" });
  }
  for (const l of logOf(chat)) out.push({ at: l.at, text: l.text, kind: "step", log: l.kind });
  return out.sort((a, b) => a.at - b.at);
}

/**
 * Mark 2 ("on hover I want the best general description card summary small and short"): who it is and its job in a
 * sentence, then one short line of how it stands. Never more than two lines.
 */
export function summaryOf(chat: Pick<LaneChat, "name" | "code" | "emoji" | "title" | "note" | "state" | "model" | "effort" | "area">): { head: string; job: string; stand: string } {
  const head = [chat.emoji, chat.code || chat.name].filter((x) => (x ?? "").trim()).join(" ");
  const raw = (chat.title || (isStartLine(chat.note) ? "" : chat.note) || "").replace(/\s+/g, " ").trim();
  const job = raw.length > 90 ? `${raw.slice(0, raw.lastIndexOf(" ", 87) > 50 ? raw.lastIndexOf(" ", 87) : 87)}…` : raw;
  const state = ({ work: "working", need: "waits on you", done: "finished", park: "parked", rest: "idle" } as Record<string, string>)[chat.state] ?? chat.state;
  const stand = [state, chat.area, modelWords(chat.model, chat.effort)].filter(Boolean).join(" · ");
  return { head, job, stand };
}
