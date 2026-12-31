/** Shared by the coordinator strip and the panel. All token totals include output. */
import { isRealDesktopTitle, isSyntheticChatTitle } from "../desktopTitle.ts";

export const models = {
  neon: { name: "Neon", icon: "⚡", colour: "#34d399" },
  heliumLow: { name: "Helium (Low)", icon: "🎈", colour: "#67e8f9" },
  heliumMed: { name: "Helium (Med)", icon: "🎈", colour: "#22d3ee" },
  heliumHigh: { name: "Helium (High)", icon: "🎈", colour: "#c084fc" },
  medium: { name: "Astra (Med)", icon: "✦", colour: "#f59e0b" },
  high: { name: "Astra (High)", icon: "✦", colour: "#a855f7" },
  opus: { name: "Opus", icon: "🟠", colour: "#fb923c" },
  fable: { name: "Fable", icon: "🔵", colour: "#38bdf8" },
  other: { name: "Other", icon: "⚪", colour: "#cbd5e1" },
} as const;
export type Family = keyof typeof models;
export const filters = ["All", "Neon", "Helium", "Astra", "Opus", "Fable"] as const;
export type Filter = typeof filters[number];
export const usageWindows = ["10m", "1h", "Session", "All"] as const;
export type UsageWindow = typeof usageWindows[number];
/** The Usage page's comparison: folded until J opens it, then as he left it until the page is loaded again. */
export const comparison = { open: false };

export interface Session {
  id?: string | null; model?: string | null; effort?: string | null;
  name?: string | null; code?: string | null; emoji?: string | null; title?: string | null;
  desktopTitle?: string | null; appTitle?: string | null; sessionName?: string | null;
  /** When J typed its name himself; that name then beats the desktop app's title. */
  namedAt?: string | null;
  status?: string; state?: string; live?: boolean | { busy: boolean; doingAt?: number }; tokens?: number | null; total?: number;
  input?: number; cached?: number; out?: number;
  tokens10m?: number; tokens1h?: number; sessionTokens?: number;
  from?: string; inPanel?: boolean;
  turns?: number | readonly unknown[]; turnsJ?: number; wakes?: number;
  steps?: readonly { at: number; tokens: number; out?: number }[];
  contextPct?: number | null; contextPeak?: number | null;
  contextEnd?: number | null; contextWindow?: number | null;
  weeklyPct?: number | null;
}
/** What J's turns cost by how his words arrived. `mid*` is the middle turn: a few huge chats would swamp an average. */
export interface TalkCost { chats: number; turns: number; asks: number; calls: number; tokens: number; cost: number; midTokens: number; midCost: number; midCalls: number }
export type TalkVia = "voice" | "notes" | "typed";
export const talkWays: { via: TalkVia; name: string; colour: string }[] = [
  { via: "voice", name: "Voice", colour: "#ff8562" }, { via: "notes", name: "Notes", colour: "#ffd447" }, { via: "typed", name: "Typed", colour: "#4da3ff" },
];
/** Fewer turns than this is too few to judge a way by. */
export const TALK_ENOUGH = 10;
export function talkRows(talk: UsageFeed["talk"]) {
  const rows = talkWays.flatMap((w) => { const t = talk?.[w.via]; return t && valid(t.turns) && t.turns > 0 && valid(t.midTokens) ? [{ ...w, ...t, few: t.turns < TALK_ENOUGH }] : []; });
  const most = Math.max(1, ...rows.map((r) => r.midTokens));
  return rows.map((r) => ({ ...r, share: r.midTokens / most * 100 }));
}
export interface UsageFeed {
  talk?: Partial<Record<TalkVia, TalkCost>>;
  plan?: unknown; neon?: unknown; providers?: Session[]; chats?: Session[];
  astraLog?: {
    totals?: { runs: number; totalTokens: number; mediumRuns: number; highRuns: number;
      sweetSpot: number; tooHeavy: number; tooLight: number; avgElapsedSec: number };
    runs?: Array<{ id: string; code: string; title: string; effort: string; tokens: number;
      contextPct: number; elapsedSec: number; outcome: string; workloadClass: string; completedAt: string;
      diff?: { added: number; removed: number; files: number } }>;
  } | null;
  codex?: { sessions?: Session[] };
}
const word = (v: unknown) => typeof v === "string" ? v.trim().toLowerCase() : "";
export const valid = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const count = (n: unknown) => valid(n) ? n : 0;
export const pct = (n: unknown) => valid(n) ? Math.min(100, n) : null;

export function classifyModel(c?: Session | null): Family {
  const id = word(c?.id), model = word(c?.model);
  const effort = word(c?.effort) || (/\b(high|xhigh|max|med|medium|low)\b/.test(model) ? model : id);
  if (/helium/.test(model) || (/^helium/.test(id) && !/astra|codex/.test(model))) {
    if (/\b(?:x?high|max)\b|high/.test(effort)) return "heliumHigh";
    if (/\blow\b/.test(effort)) return "heliumLow";
    return "heliumMed";
  }
  if (/astra|codex|gpt-?6\.3/.test(model) || /^(astra|codex)(?:[-_:]|$|high|med)/.test(id))
    return /high/.test(effort) ? "high" : "medium";
  if (/opus|\bo5\.\d/i.test(model) || /^opus[-_:]/.test(id)) return "opus";
  if (/fable|sonnet|\b[fs]5\.\d/i.test(model) || /^fable[-_:]/.test(id)) return "fable";
  if (/^(antigravity-neon|neon(?:[:_-]|$))/.test(id) || /neon|gemini/.test(model)) return "neon";
  if (/fable|sonnet/.test(id)) return "fable";
  if (/opus/.test(id) || (/^local_/.test(id) && !model)) return "opus";
  return "other";
}

export function matchesFilter(family: Family, filter: Filter) {
  return filter === "All" || models[family].name.startsWith(filter);
}

function unpackTokens(raw: unknown): { total: number | null; out: number | null } {
  if (valid(raw)) return { total: raw, out: null };
  if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    const out = valid(o.out) ? o.out : null;
    const total = valid(o.total) ? o.total : (valid(o.cacheRead) || valid(o.cacheWrite) || valid(o.fresh) || out !== null)
      ? count(o.cacheRead) + count(o.cacheWrite) + count(o.fresh) + (out ?? 0)
      : null;
    return { total, out };
  }
  return { total: null, out: null };
}

/** 🧯 C117: the Helper's usage answer, whatever came: a list that is not a list (an error's words, a 403's `{ok:false}`) is
 * no list, so nothing downstream calls `reduce` or `filter` on it. `chats` may be a map by id (`usageIndex` reads both). */
export function usageFeedOf(raw: unknown): UsageFeed {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const f = { ...(raw as Record<string, unknown>) };
  const rows = (v: unknown) => (v as unknown[]).filter((x) => !!x && typeof x === "object");
  if ("providers" in f) f.providers = Array.isArray(f.providers) ? rows(f.providers) : undefined;
  if ("chats" in f) f.chats = Array.isArray(f.chats) ? rows(f.chats) : f.chats && typeof f.chats === "object" ? f.chats : undefined;
  const log = f.astraLog as { runs?: unknown; totals?: unknown } | null | undefined;
  if ("astraLog" in f) f.astraLog = log && typeof log === "object" && !Array.isArray(log)
    ? { ...log, runs: Array.isArray(log.runs) ? rows(log.runs) : undefined, totals: log.totals && typeof log.totals === "object" ? log.totals : undefined } : null;
  if ("talk" in f && (!f.talk || typeof f.talk !== "object" || Array.isArray(f.talk))) f.talk = undefined;
  const codex = f.codex as { sessions?: unknown } | null | undefined;
  if ("codex" in f) f.codex = codex && typeof codex === "object" && Array.isArray(codex.sessions) ? { ...codex, sessions: rows(codex.sessions) } : undefined;
  return f as UsageFeed;
}

function mergeTitleFields(prior: Session | undefined, next: Session): Pick<Session, "desktopTitle" | "appTitle" | "name" | "title" | "code" | "emoji" | "namedAt"> {
  /* J's own name: neither the title kept from before his rename nor the Codex copy of the same chat goes over it. */
  const named = next.namedAt ? next : prior?.namedAt ? prior : null;
  if (named) {
    const other = named === next ? prior : next;
    return {
      desktopTitle: undefined, appTitle: undefined, namedAt: named.namedAt,
      name: named.name || named.code || other?.name || undefined,
      title: named.title || other?.title || undefined,
      code: named.code || other?.code || undefined,
      emoji: named.emoji || other?.emoji || undefined,
    };
  }
  const desktopTitle = [next.desktopTitle, prior?.desktopTitle, next.appTitle, prior?.appTitle].find(isRealDesktopTitle) ?? undefined;
  const nextName = typeof next.name === "string" ? next.name.trim() : "";
  const priorName = typeof prior?.name === "string" ? prior.name.trim() : "";
  const name = desktopTitle
    || (nextName && !isSyntheticChatTitle(nextName) ? nextName : "")
    || (priorName && !isSyntheticChatTitle(priorName) ? priorName : "")
    || nextName || priorName || undefined;
  return {
    desktopTitle,
    appTitle: next.appTitle || prior?.appTitle || undefined,
    name,
    title: next.title || prior?.title || undefined,
    code: next.code || prior?.code || undefined,
    emoji: next.emoji || prior?.emoji || undefined,
  };
}

/** Codex sessions also occur in chats. Keep their window size and percentage, and the lane's effort. */
export function usageIndex(feed: UsageFeed) {
  const index = new Map<string, Session>();
  const rawChats = Array.isArray(feed.chats) ? feed.chats : feed.chats && typeof feed.chats === "object" ? Object.entries(feed.chats as Record<string, Session>).map(([id, c]) => ({ ...c, id: c?.id || id })) : [];
  for (const list of [rawChats, feed.codex?.sessions]) {
    if (!Array.isArray(list)) continue;
    for (const chat of list) {
      if (typeof chat?.id !== "string" || !chat.id.trim()) continue;
      const prior = index.get(chat.id);
      const unpacked = unpackTokens(chat.tokens);
      const normTokens = unpacked.total ?? prior?.tokens;
      const normOut = valid(chat.out) ? chat.out : unpacked.out ?? prior?.out;
      index.set(chat.id, { ...prior, ...chat, ...mergeTitleFields(prior, chat), model: chat.model || prior?.model,
        effort: chat.effort || prior?.effort, tokens: normTokens, out: normOut,
        total: valid(chat.total) ? chat.total : prior?.total, contextEnd: valid(chat.contextEnd) ? chat.contextEnd : prior?.contextEnd });
    }
  }
  const runs = feed.astraLog?.runs;
  if (Array.isArray(runs)) for (const run of runs) {
    if (!word(run?.id)) continue;
    const prior = index.get(run.id);
    const total = Math.max(count(prior?.total), count(prior?.tokens), count(run.tokens));
    const mergedTitles = mergeTitleFields(prior, { code: run.code, title: run.title, name: run.title || run.code });
    index.set(run.id, { ...prior, ...mergedTitles, id: run.id, model: "Astra", effort: run.effort || prior?.effort,
      state: "returned", live: false, total, tokens: total, contextPct: pct(run.contextPct) ?? prior?.contextPct });
  }
  return index;
}

/** An Antigravity chat with no seat: the usage list and its transcript both count it, so the larger count is the whole one. */
const TWIN = /^(?:helium|neon-worker)-[0-9a-f]{8}$/i;
/** The live steps of each chat laid over its usage row, one row per chat. */
export function addLiveTokens(records: Map<string, Session>, chats: readonly (Session & { id: string; total: number })[]) {
  for (const chat of chats) {
    if (!chat?.id) continue;
    const row = records.get(chat.id), known = Math.max(count(row?.tokens), count(row?.total));
    records.set(chat.id, { ...row, ...chat, total: TWIN.test(chat.id) ? Math.max(chat.total || 0, known) : chat.total || row?.tokens || 0 });
  }
  return records;
}

// Keep the coordinator strip's all-time default. The comparison selects its own window.
export function aggregateUsage(chats: readonly (Session | null | undefined)[], now: number, providers: Session[] = [], period: UsageWindow = "All") {
  const duration = period === "10m" ? 600_000 : period === "1h" ? 3_600_000 : 0;
  const quotas = new Map<Family, number>();
  if (Array.isArray(providers)) for (const p of providers) {
    const key = classifyModel(p), weekly = pct(p?.weeklyPct);
    if (weekly === null || key === "other") continue;
    quotas.set(key, weekly);
    if (word(p.id) === "codex") quotas.set("high", weekly);
  }
  const groups = (Object.keys(models) as Family[]).map(key => ({
    key, ...models[key], active: 0, idle: 0, returned: 0, total: 0, out: 0, turns: 0,
    recent: 0, contextSum: 0, readings: 0, peak: null as number | null,
    weekly: quotas.get(key) ?? null, splitKnown: true,
  }));
  let total = 0;
  for (const c of chats) {
    if (!c || typeof c !== "object") continue;
    const key = classifyModel(c);
    const g = groups.find(row => row.key === key)!;
    let spent = 0, output = 0, last = 0, recent = 0, timed = false, split = true;
    const steps = Array.isArray(c.steps) ? c.steps : [];
    for (const s of steps) {
      if (valid(s?.at) && s.at <= now) {
        timed ||= valid(s.tokens);
        last = Math.max(last, s.at);
        if (s.at > now - 600_000) recent += count(s.tokens);
      }
      if (duration && !(valid(s?.at) && s.at > now - duration && s.at <= now)) continue;
      spent += count(s?.tokens);
      output += count(s?.out);
      if (count(s?.tokens) && !valid(s?.out)) split = false;
    }
    g.recent += timed ? recent : count(c.tokens10m);
    const unpacked = unpackTokens(c.tokens);
    let out = valid(c.out) ? c.out : unpacked.out ?? output;
    let tokens = valid(c.total) ? c.total : unpacked.total ?? (spent || count(c.input) + count(c.cached) + out);
    if (duration) {
      // A whole chat fits only when its start is inside the selected interval.
      const start = Date.parse(c.from ?? "");
      const bucket = period === "10m" ? c.tokens10m : c.tokens1h;
      tokens = timed ? spent : valid(bucket) ? bucket : start > now - duration && start <= now ? tokens : 0;
      out = output;
      if (tokens && (!timed || !split)) g.splitKnown = false;
    } else if (period === "Session" && valid(c.sessionTokens)) {
      if (tokens !== c.sessionTokens) g.splitKnown = false;
      tokens = c.sessionTokens;
    } else if (period === "Session" && !(c.inPanel ?? isRunning(c))) {
      continue;
    }
    if (tokens && !valid(c.out) && unpacked.out === null && !steps.length && !valid(c.input)) g.splitKnown = false;
    total += tokens;
    g.total += tokens;
    g.out += Math.min(out, tokens);
    if (!duration) g.turns += Array.isArray(c.turns) ? c.turns.length : valid(c.turns) ? c.turns : count(c.turnsJ) + count(c.wakes);
    const state = word(c.state || c.status);
    const busy = typeof c.live === "object" && c.live
      ? c.live.busy && Math.max(last, count(c.live.doingAt)) > now - 900_000
      : c.live ?? (last > 0 && last > now - 600_000);
    if (/^(done|returned|merge)$/.test(state)) g.returned++;
    else if (isRunning(c, !!busy)) g.active++;
    else g.idle++;
    const window = count(c.contextWindow);
    const context = pct(c.contextPct) ?? (window && valid(c.contextEnd) ? pct(100 * c.contextEnd / window) : null);
    if (context !== null) { g.contextSum += context; g.readings++; }
    const peak = window && valid(c.contextPeak) ? pct(100 * c.contextPeak / window) : null;
    if (peak !== null || context !== null) g.peak = Math.max(g.peak ?? 0, peak ?? 0, context ?? 0);
    g.weekly ??= pct(c.weeklyPct);
  }
  return { total, rows: groups.filter(g => g.key !== "other" || g.active + g.idle + g.returned).map(g => ({
    ...g, input: g.splitKnown ? g.total - g.out : null, out: g.splitKnown ? g.out : null,
    share: total ? 100 * g.total / total : 0,
    outputShare: g.splitKnown && g.total ? 100 * g.out / g.total : null,
    perTurn: g.turns ? g.total / g.turns : null, perActive: g.active ? g.total / g.active : null,
    average: g.readings ? g.contextSum / g.readings : null,
  })) };
}

export function isRunning(c: Session, busy = c.live === true || (typeof c.live === "object" && !!c.live?.busy)) {
  const state = word(c.state || c.status);
  if (/^(done|returned|merge)$/.test(state)) return false;
  return /^(active|work|working|running|busy)$/.test(state) || busy;
}

// Keep missing lanes through short, partial Helper snapshots, then retire them.
export function recentUsage(previous: UsageFeed, next: UsageFeed, seen: Map<string, number>, now: number): UsageFeed {
  const rows = usageIndex({ chats: previous.chats });
  for (const [id, chat] of usageIndex({ chats: next.chats, codex: next.codex })) {
    const prior = rows.get(id);
    rows.set(id, { ...prior, ...chat, ...mergeTitleFields(prior, chat), model: chat.model || prior?.model, effort: chat.effort || prior?.effort,
      tokens: chat.tokens ?? prior?.tokens, contextEnd: chat.contextEnd ?? prior?.contextEnd });
    seen.set(id, now);
  }
  for (const id of rows.keys()) if (now - (seen.get(id) ?? 0) > 15_000) {
    seen.delete(id);
    rows.delete(id);
  }
  return { ...previous, ...next, codex: undefined, chats: [...rows.values()],
    providers: next.providers?.length ? next.providers : previous.providers,
    astraLog: next.astraLog ?? previous.astraLog };
}
