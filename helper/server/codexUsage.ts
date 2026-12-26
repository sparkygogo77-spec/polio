/**
 * Live Codex (Astra / GPT-6.3) session & weekly rate-limit reader for Polio Helper.
 * Scans ~/.codex/sessions/YYYY/MM/DD/*.jsonl (last 7 days, cached by mtime+size) so
 * Codex Desktop threads AND background `codex.exe exec` runs appear alongside Opus,
 * Fable, and Gemini Neon with real tokens, context window %, coordinator role detection,
 * live status, and OpenAI/Codex weekly quota %.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { readCodexDesktopTitles, type TitleEntry } from "./desktopTitles.ts";

export type CodexPlan = {
  usedPercent: number | null;
  windowMinutes: number | null;
  resetsAt: string | null;
  planType: string;
  readAt: string | null;
};

export type CodexSession = {
  id: string;
  code: string;
  name: string;
  /** Exact verbatim sidebar title from Codex Desktop (`session_index.jsonl` / `state_5.sqlite`), when present. */
  desktopTitle?: string;
  kind: "coordinator" | "lane";
  model: string;
  live: boolean;
  tokens: number | null;
  contextEnd: number | null;
  contextWindow: number | null;
  contextPct: number | null;
  lastSeen: string;
  from: string | null;
  roleNote: string;
};

export type CodexTelemetry = {
  plan: CodexPlan | null;
  sessions: CodexSession[];
  activeCount: number;
  totalTokensRecent: number;
};

type ParsedFile = {
  stamp: string;
  session: CodexSession | null;
  plan: CodexPlan | null;
  planMs: number;
};

const cache = new Map<string, ParsedFile>();
const LIVE_MS = 3 * 60_000;
const DAYS_BACK = 7;

export function labelCodexSession(
  id: string,
  matchedName: string,
  trigger: string,
  firstUserText: string,
  isSeat: boolean,
  desktopTitle = "",
): Pick<CodexSession, "code" | "name" | "desktopTitle"> {
  const lane = matchedName || firstUserText.match(/\b(?:C\d+_[A-Z0-9_]{3,}|ASTRA_[A-Z0-9_]{3,})\b/)?.[0]
    || firstUserText.match(/brief-([A-Za-z0-9_-]+)\.md/)?.[1];
  const tail = id.slice(-6);
  const dt = desktopTitle.trim();
  if (dt) {
    const code = isSeat ? "C96" : lane || `CDX-${tail.toUpperCase()}`;
    return { code, name: dt, desktopTitle: dt };
  }
  if (isSeat) return { code: "C96", name: "Astra C96" };
  if (lane) return { code: lane, name: lane };
  return { code: `CDX-${tail.toUpperCase()}`, name: `${trigger === "exec" ? "Astra Worker" : "Codex"} · ${tail}` };
}

function firstPrompt(lines: string[]): string {
  for (const line of lines) {
    if (!line.includes('"user"') && !line.includes('"user_message"')) continue;
    try {
      const { type, payload } = JSON.parse(line);
      if (type === "event_msg" && payload?.type === "user_message" && typeof payload.message === "string") return payload.message;
      if (type !== "response_item" || payload?.role !== "user") continue;
      const text = typeof payload.content === "string" ? payload.content : Array.isArray(payload.content)
        ? payload.content.map((part: { text?: string }) => part?.text ?? "").join("\n") : "";
      // Codex can insert repository instructions and environment context before the prompt.
      if (text && !/^\s*(?:# AGENTS\.md instructions|<environment_context>)/.test(text)) return text;
    } catch { /* skip incomplete rows */ }
  }
  return "";
}

function parseSessionFile(
  file: string,
  seatIds: ReadonlySet<string>,
  promptNames: ReadonlyMap<string, string>,
  codexTitles: ReadonlyMap<string, TitleEntry>,
  now: number,
): ParsedFile {
  let st;
  try { st = statSync(file); } catch { return { stamp: "", session: null, plan: null, planMs: 0 }; }
  const stampFor = (id: string) => JSON.stringify([
    st.size, st.mtimeMs, codexTitles.get(id)?.title, codexTitles.get(id)?.generic, seatIds.has(id), promptNames.get(id),
  ]);
  const hit = cache.get(file);
  if (hit?.session && hit.stamp === stampFor(hit.session.id)) {
    return { ...hit, session: { ...hit.session, live: now - st.mtimeMs < LIVE_MS } };
  }

  let id = "";
  let firstTs: string | null = null;
  let lastTs = new Date(st.mtimeMs).toISOString();
  let model = "GPT-6.3 Astra";
  let tokens: number | null = null;
  let contextEnd: number | null = null;
  let contextWindow: number | null = 258400;
  let plan: CodexPlan | null = null;
  let planMs = 0;
  let coordSignals = 0;
  let trigger = "";
  let firstUserText = "";

  try {
    const raw = readFileSync(file, "utf8");
    const lines = raw.split(/\r?\n/);
    firstUserText = firstPrompt(lines);
    // Read header metadata from first 8 lines
    for (let i = 0; i < Math.min(8, lines.length); i++) {
      const line = lines[i];
      if (!line) continue;
      try {
        const row = JSON.parse(line) as { timestamp?: string; type?: string; payload?: Record<string, unknown> };
        if (!firstTs && typeof row.timestamp === "string") firstTs = row.timestamp;
        if (row.type === "session_meta" && row.payload) {
          if (typeof row.payload.session_id === "string") id = row.payload.session_id;
          else if (typeof row.payload.id === "string") id = row.payload.id;
          if (typeof row.payload.model === "string" && row.payload.model) model = row.payload.model;
        }
        if (row.type === "event_msg" && row.payload?.type === "task_started") {
          const attr = row.payload.turn_attribution as { turn_trigger?: string } | undefined;
          if (attr?.turn_trigger) trigger = attr.turn_trigger;
        }
      } catch { /* ignore */ }
    }
    // Scan from the tail for newest token_count + rate_limits and coordinator signals
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      if (!line) continue;
      if (coordSignals < 2 && (line.includes("groupchat.mjs") || line.includes("handovers/lanes.json") || line.includes("C96") || line.includes("coordinator"))) {
        coordSignals++;
      }
      if (!line.includes("token_count")) continue;
      try {
        const row = JSON.parse(line) as { timestamp?: string; payload?: { type?: string; info?: Record<string, unknown>; rate_limits?: Record<string, unknown> } };
        if (row.payload?.type !== "token_count") continue;
        if (typeof row.timestamp === "string") lastTs = row.timestamp;
        const info = row.payload.info;
        if (tokens === null && info && typeof info === "object") {
          const tot = info.total_token_usage as { total_tokens?: unknown } | undefined;
          const last = info.last_token_usage as { total_tokens?: unknown } | undefined;
          if (typeof tot?.total_tokens === "number" && Number.isFinite(tot.total_tokens) && tot.total_tokens >= 0) tokens = tot.total_tokens;
          if (typeof last?.total_tokens === "number" && Number.isFinite(last.total_tokens) && last.total_tokens >= 0) contextEnd = last.total_tokens;
          if (typeof info.model_context_window === "number" && Number.isFinite(info.model_context_window) && info.model_context_window > 0) contextWindow = info.model_context_window;
        }
        const rl = row.payload.rate_limits;
        if (!plan && rl && typeof rl === "object") {
          const primary = rl.primary as { used_percent?: unknown; window_minutes?: unknown; resets_at?: unknown } | undefined;
          if (primary && typeof primary.used_percent === "number" && Number.isFinite(primary.used_percent) && primary.used_percent >= 0) {
            const resets = typeof primary.resets_at === "number" && primary.resets_at > 0 && Number.isFinite(new Date(primary.resets_at * 1000).getTime()) ? new Date(primary.resets_at * 1000).toISOString() : null;
            plan = {
              usedPercent: Math.round(primary.used_percent * 10) / 10,
              windowMinutes: typeof primary.window_minutes === "number" && Number.isFinite(primary.window_minutes) && primary.window_minutes > 0 ? primary.window_minutes : null,
              resetsAt: resets,
              planType: typeof rl.plan_type === "string" ? rl.plan_type : "codex",
              readAt: typeof row.timestamp === "string" ? row.timestamp : lastTs,
            };
            planMs = Date.parse(plan.readAt || "") || st.mtimeMs;
          }
        }
        if (tokens !== null && plan) break;
      } catch { /* ignore */ }
    }
  } catch { return { stamp: "", session: null, plan: null, planMs: 0 }; }

  if (!id) {
    const m = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(file);
    id = m ? m[1]! : file;
  }

  const isSeat = seatIds.has(id);
  const isCoord = isSeat || coordSignals >= 2;
  const matchedName = promptNames.get(id) || "";
  const titleEntry = codexTitles.get(id);
  // Real Codex Desktop thread titles always win; generic "Guardian review" only applies when no explicit lane/seat label exists.
  const desktopTitle = titleEntry && !titleEntry.generic ? titleEntry.title : "";
  const labeled = labelCodexSession(id, matchedName, trigger, firstUserText, isSeat, desktopTitle);
  const finalLabel = !labeled.desktopTitle && titleEntry?.generic && !isSeat && !matchedName && labeled.code.startsWith("CDX-")
    ? { ...labeled, name: titleEntry.title, desktopTitle: titleEntry.title }
    : labeled;
  const contextPct = contextEnd != null && contextWindow ? Math.min(100, Math.round((contextEnd / contextWindow) * 1000) / 10) : null;

  const session: CodexSession = {
    id,
    ...finalLabel,
    kind: isCoord ? "coordinator" : "lane",
    model,
    live: now - st.mtimeMs < LIVE_MS,
    tokens,
    contextEnd,
    contextWindow,
    contextPct,
    lastSeen: lastTs,
    from: firstTs,
    roleNote: isSeat ? "Seated Coordinator" : isCoord ? "Assumed Coordinator" : trigger === "exec" ? "Background Codex Run" : "Codex Thread",
  };

  const parsed: ParsedFile = { stamp: stampFor(id), session, plan, planMs };
  if (cache.size >= 128 && !cache.has(file)) cache.delete(cache.keys().next().value!);
  cache.set(file, parsed);
  return parsed;
}

export function readCodexTelemetry(
  handoversDir?: string,
  now = Date.now(),
  opts?: {
    codexHome?: string; codexIndex?: string; codexDb?: string;
    /** Already read by the caller (`readUsage`), so one answer never reads them twice. */
    codexTitles?: ReadonlyMap<string, TitleEntry>; seatIds?: ReadonlySet<string>;
  },
): CodexTelemetry {
  const codexHome = opts?.codexHome ?? join(homedir(), ".codex");
  const root = join(codexHome, "sessions");
  if (!existsSync(root)) return { plan: null, sessions: [], activeCount: 0, totalTokensRecent: 0 };

  const codexTitles = opts?.codexTitles ?? readCodexDesktopTitles({
    codexIndex: opts?.codexIndex ?? join(codexHome, "session_index.jsonl"),
    codexDb: opts?.codexDb ?? join(codexHome, "state_5.sqlite"),
  });

  const seatIds = new Set<string>(opts?.seatIds);
  const promptNames = new Map<string, string>();
  if (handoversDir) {
    if (!opts?.seatIds) try {
      const seats = JSON.parse(readFileSync(join(handoversDir, "seats.json"), "utf8")) as {
        seats?: { id?: string; conversationId?: string }[];
      };
      for (const s of seats.seats ?? []) {
        if (typeof s.id === "string" && s.id) seatIds.add(s.id);
        if (typeof s.conversationId === "string" && s.conversationId) seatIds.add(s.conversationId);
      }
    } catch { /* ignore */ }
    try {
      const np = JSON.parse(readFileSync(join(handoversDir, "neon-prompts.json"), "utf8")) as { items?: { code?: string; to?: string; sessionId?: string }[] };
      for (const it of np.items ?? []) {
        if (typeof it.code === "string" && it.code) {
          if (typeof it.to === "string" && it.to.startsWith("codex:")) promptNames.set(it.to.slice(6), it.code);
          if (typeof it.sessionId === "string" && it.sessionId) promptNames.set(it.sessionId, it.code);
        }
      }
    } catch { /* ignore */ }
  }

  const files: { path: string; mtimeMs: number }[] = [];
  const cutoff = now - DAYS_BACK * 86_400_000;
  try {
    for (const year of readdirSync(root)) {
      const yp = join(root, year);
      let months: string[] = [];
      try { months = readdirSync(yp); } catch { continue; }
      for (const month of months) {
        const mp = join(yp, month);
        let days: string[] = [];
        try { days = readdirSync(mp); } catch { continue; }
        for (const day of days) {
          const dp = join(mp, day);
          let entries: string[] = [];
          try { entries = readdirSync(dp); } catch { continue; }
          for (const f of entries) {
            if (!f.endsWith(".jsonl")) continue;
            const full = join(dp, f);
            try {
              const st = statSync(full);
              if (st.mtimeMs >= cutoff) files.push({ path: full, mtimeMs: st.mtimeMs });
            } catch { /* ignore */ }
          }
        }
      }
    }
  } catch { /* ignore */ }

  files.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const sessions: CodexSession[] = [];
  let bestPlan: CodexPlan | null = null;
  let bestPlanMs = 0;

  for (const f of files.slice(0, 35)) {
    const parsed = parseSessionFile(f.path, seatIds, promptNames, codexTitles, now);
    if (parsed.session) sessions.push({ ...parsed.session });
    if (parsed.plan && parsed.planMs >= bestPlanMs) {
      bestPlan = parsed.plan;
      bestPlanMs = parsed.planMs;
    }
  }

  return {
    plan: bestPlan,
    sessions,
    activeCount: sessions.filter((s) => s.live).length,
    totalTokensRecent: sessions.reduce((sum, s) => sum + (s.tokens ?? 0), 0),
  };
}
