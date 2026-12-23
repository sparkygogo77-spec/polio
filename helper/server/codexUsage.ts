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

export function labelCodexSession(id: string, matchedName: string, trigger: string, firstUserText: string, isSeat: boolean): Pick<CodexSession, "code" | "name"> {
  if (isSeat) return { code: "C96", name: "Astra C96" };
  const lane = matchedName || firstUserText.match(/\b(?:C\d+_[A-Z0-9_]{3,}|ASTRA_[A-Z0-9_]{3,})\b/)?.[0]
    || firstUserText.match(/brief-([A-Za-z0-9_-]+)\.md/)?.[1];
  if (lane) return { code: lane, name: lane };
  const tail = id.slice(-6);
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

function parseSessionFile(file: string, seatIds: ReadonlySet<string>, promptNames: ReadonlyMap<string, string>, now: number): ParsedFile {
  const st = statSync(file);
  const stamp = `${st.size}:${Math.round(st.mtimeMs)}`;
  const hit = cache.get(file);
  if (hit && hit.stamp === stamp) {
    if (hit.session) hit.session.live = now - st.mtimeMs < LIVE_MS;
    return hit;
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
          if (typeof tot?.total_tokens === "number") tokens = tot.total_tokens;
          if (typeof last?.total_tokens === "number") contextEnd = last.total_tokens;
          if (typeof info.model_context_window === "number" && info.model_context_window > 0) contextWindow = info.model_context_window;
        }
        const rl = row.payload.rate_limits;
        if (!plan && rl && typeof rl === "object") {
          const primary = rl.primary as { used_percent?: unknown; window_minutes?: unknown; resets_at?: unknown } | undefined;
          if (primary && typeof primary.used_percent === "number") {
            const resets = typeof primary.resets_at === "number" ? new Date(primary.resets_at * 1000).toISOString() : null;
            plan = {
              usedPercent: Math.round(primary.used_percent * 10) / 10,
              windowMinutes: typeof primary.window_minutes === "number" ? primary.window_minutes : null,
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
  } catch { /* unreadable mid-write */ }

  if (!id) {
    const m = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(file);
    id = m ? m[1]! : file;
  }

  const isSeat = seatIds.has(id);
  const isCoord = isSeat || coordSignals >= 2;
  const matchedName = promptNames.get(id) || "";
  const contextPct = contextEnd != null && contextWindow ? Math.min(100, Math.round((contextEnd / contextWindow) * 1000) / 10) : null;

  const session: CodexSession = {
    id,
    ...labelCodexSession(id, matchedName, trigger, firstUserText, isSeat),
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

  const parsed: ParsedFile = { stamp, session, plan, planMs };
  cache.set(file, parsed);
  return parsed;
}

export function readCodexTelemetry(handoversDir?: string, now = Date.now()): CodexTelemetry {
  const root = join(homedir(), ".codex", "sessions");
  if (!existsSync(root)) return { plan: null, sessions: [], activeCount: 0, totalTokensRecent: 0 };

  const seatIds = new Set<string>();
  const promptNames = new Map<string, string>();
  if (handoversDir) {
    try {
      const seats = JSON.parse(readFileSync(join(handoversDir, "seats.json"), "utf8")) as { seats?: { id?: string }[] };
      for (const s of seats.seats ?? []) if (typeof s.id === "string") seatIds.add(s.id);
    } catch { /* ignore */ }
    try {
      const np = JSON.parse(readFileSync(join(handoversDir, "neon-prompts.json"), "utf8")) as { items?: { code?: string; to?: string }[] };
      for (const it of np.items ?? []) {
        if (typeof it.to === "string" && it.to.startsWith("codex:") && typeof it.code === "string") {
          promptNames.set(it.to.slice(6), it.code);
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
    const parsed = parseSessionFile(f.path, seatIds, promptNames, now);
    if (parsed.session) sessions.push(parsed.session);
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
