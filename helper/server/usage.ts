/**
 * 📈 GRAPHS (J, 28 Nov 2026: "a 3d x y graph that shows the peaks of coordinator chat lengths as its own trendline …
 * then … bar graphs of its chats and how many tokens those used"): what the graphs page reads, read-only.
 *
 * `handovers/usage.json` (the Stop hook refreshes it per chat, 📊 METER) gives each chat's numbers; `lanes.json` adds
 * the colour J gave a chat and the live context the hooks write on a row that usage.json has not caught yet. Only
 * names, codes, emoji, colours, times and token sums leave this PC: no transcript path, no `cli` id, no notes, no
 * "ate" breakdown, nothing shaped like a key. Both doors use it: the Builder's `/api/lanes/usage` where it runs on
 * this PC and the helper's `GET /lanes/usage` for the live Builder.
 *
 * 📈 USAGELIVE (J, 11 Dec 2026: "i want to see live how the coordinator delegates my notes into the chats in the usage
 * graph"; "i need the weekly usage difference logged for each change in %"): also J's turns and the wakes, the $, the first
 * words of each note of J's in the chat's brief, and `usage-week.json`.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { liveNumbersOf, runWords, runsOf, type RunLive } from "./lanes.ts";
import { watchDirsFor } from "./watch.ts";
import { readCodexTelemetry, type CodexPlan, type CodexTelemetry } from "./codexUsage.ts";
import { maskKeys, clipCodePoints, readAllDesktopTitles, type DesktopTitleDirs } from "./desktopTitles.ts";
import { isRealDesktopTitle, isSyntheticChatTitle } from "../../src/features/agents/desktopTitle.ts";

export type UsageChat = {
  id: string; kind: "coordinator" | "lane"; n: number | null; code: string; name: string; emoji: string; colour: string;
  /** Exact verbatim title from Antigravity / Claude Desktop / Codex Desktop when available. */
  desktopTitle?: string;
  /** Secondary descriptive title (e.g. from lanes.json or astra-usage-log.json). */
  title?: string;
  /** When J typed this chat's name himself: that name then beats the desktop app's title everywhere. */
  namedAt?: string;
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
  turnsJ: number; wakes: number; cost: number | null; notes: Note[];
  /** A headless run, read from its transcript as it works: what it does now (or why it is not working), its requests so far, its seconds. */
  statusLine?: string; steps?: number; elapsedSec?: number;
};
export type ProviderQuota = {
  id: string;
  name: string;
  icon: string;
  colour: string;
  model: string;
  window5hPct: number | null;
  weeklyPct: number | null;
  resetsAt: string | null;
  tokens: number;
  contextPct: number | null;
  activeCount: number;
  totalChats: number;
  status: "working" | "ready" | "near-limit" | "out" | "idle";
  note: string;
};
export type Note = { at: string; words: string };
/** What J's turns cost by how his words arrived: spoken on a call, left as Builder notes, or typed. `mid*` is the middle turn. */
export type TalkCost = { chats: number; turns: number; asks: number; calls: number; tokens: number; cost: number; midTokens: number; midCost: number; midCalls: number };
export type Talk = Partial<Record<"voice" | "notes" | "typed", TalkCost>>;
const TALK_KEYS = ["chats", "turns", "asks", "calls", "tokens", "cost", "midTokens", "midCost", "midCalls"] as const;
/** Numbers only: anything else the file holds stays on this PC. A way with no turns is left out. */
export function talkFrom(raw: unknown): Talk {
  const out: Talk = {};
  for (const via of ["voice", "notes", "typed"] as const) {
    const r = (raw as Record<string, Record<string, unknown>> | null | undefined)?.[via];
    if (!r || !num(r.turns)) continue;
    out[via] = Object.fromEntries(TALK_KEYS.map((k) => [k, num(r[k]) ?? 0])) as TalkCost;
  }
  return out;
}
export type UsageRead = {
  ok: true;
  updated: string | null;
  chats: UsageChat[];
  week: unknown;
  talk?: Talk;
  /** 🧭 FABLEPANEL: Claude's windows (handovers/usage-plan.json) and Neon's state. */
  plan?: unknown;
  neon?: unknown;
  /** Live Codex/Astra weekly rate_limits + recent Desktop/exec sessions. */
  codex?: CodexTelemetry;
  astraLog?: ReturnType<typeof readAstraLog>;
  /** Unified multi-model quota & live status summary across every model plugged into Builder. */
  providers?: ProviderQuota[];
} | { ok: false; error: string };

const str = (v: unknown) => (typeof v === "string" ? clipCodePoints(v, 240) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const KEYISH = /(?:sk-[a-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|vc[pk]_[A-Za-z0-9]{20,}|AIza[\w-]{30,}|(?:AKIA|ASIA)[A-Z0-9]{16}|(?=[A-Za-z0-9_-]*[a-z])(?=[A-Za-z0-9_-]*[A-Z])(?=(?:[A-Za-z_-]*\d){3})[A-Za-z0-9_-]{36,})/i;
const SAFE_ID = /^(?:(?:local|cli)_[\w-]{6,}|(?:claude|codex|antigravity|neon|opus|c\d+):[\w:.-]+|(?:helium|neon-worker|antigravity-neon)-[\w-]+|[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i;
const clean = (s: string) => (KEYISH.test(s) ? "" : s);
const safeId = (id: string) => !!id && maskKeys(id) === id && !/sk-[a-z0-9_-]{8,}/i.test(id) && (SAFE_ID.test(id) || !KEYISH.test(id));
const cleanTitle = (v: unknown) => {
  const s = clean(str(typeof v === "string" ? maskKeys(v) : "")).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  return s;
};

/** A row's model and effort: "Opus 5.5 medium" is split, an `effort` field wins; the note after a bracket ("(J, 24 Nov)") is dropped. */
export function meta(row: Record<string, unknown>): { model: string; effort: string; lastSeen: string } {
  const words = clean(str(row.model)).replace(/\s*\(.*$/, "").trim();
  const m = /^(.*?)(?:\s+(low|medium|high|xhigh|max))?$/i.exec(words);
  const seen = str(row.lastSeen);
  return { model: (m?.[1] ?? words).trim(), effort: clean(str(row.effort)).toLowerCase() || (m?.[2] ?? "").toLowerCase(), lastSeen: Number.isFinite(Date.parse(seen)) ? seen : "" };
}

/** A working chat writes to its row all the time: one quiet for this long is not working now, whatever its state says. */
export const LIVE_MS = 30 * 60_000;
/** Is this lanes.json row a chat working right now: its state says so, it is not archived, and it moved in the last 30 minutes. */
export function isLiveRow(row: Record<string, unknown>, now = Date.now()): boolean {
  if (!/^work(?:ing)?$/i.test(str(row.state).trim()) || row.archived === true) return false;
  return now - Date.parse(str(row.lastSeen) || str(row.started)) < LIVE_MS; // no date, or a bad one, is NaN: not live
}

export const usageFilesFor = (handovers: string) => ({ usage: join(handovers, "usage.json"), lanes: join(handovers, "lanes.json") });

/** J's notes in a brief: "Mark up (2026-12-11T19:20:15.360Z):" or "Said (…):", then his words on "> " lines. The first words of each. */
export function notesOf(brief: string): Note[] {
  const out: Note[] = [];
  for (const m of brief.matchAll(/^(?:Mark up|Said) \((\d{4}-\d\d-\d\dT[\d:.]+Z)\):\s*\n((?:>.*\n?)+)/gm)) {
    const words = m[2]!.replace(/^> ?/gm, "").replace(/\[(?:picture|the Builder's part)[^\]]*\]/g, " ").replace(/\s+/g, " ").trim();
    if (words) out.push({ at: m[1]!, words: words.length > 90 ? words.slice(0, 89).trimEnd() + "…" : words });
  }
  return out;
}
/* A brief is read once for as long as it is unchanged; only chats of the last two days have theirs read. */
const briefs = new Map<string, { m: number; notes: Note[] }>();
const NOTES_MS = 2 * 86_400_000;
function briefNotes(handovers: string, brief: unknown, since: string): Note[] {
  const b = /^handovers\/(open\/[\w.-]+\.md)$/.exec(str(brief))?.[1];
  if (!b || !(Date.now() - Date.parse(since) < NOTES_MS)) return [];
  try {
    const f = join(handovers, b), m = statSync(f).mtimeMs, was = briefs.get(f);
    if (was?.m === m) return was.notes;
    const notes = notesOf(readFileSync(f, "utf8").replace(/\r\n/g, "\n")).map((n) => ({ ...n, words: n.words.split(" ").map((w) => clean(w) || "…").join(" ") }));
    briefs.set(f, { m, notes });
    return notes;
  } catch { return []; }
}

// Two large inputs are shared by all open usage views. Recheck both files on every
// read. Keep live session numbers, account readings and sanitisation per request.
const snapshots = new Map<string, { stamp: string; value: unknown }>();
function snapshot(file: string) {
  const stat = statSync(file, { bigint: true });
  const stamp = [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join("/");
  const hit = snapshots.get(file);
  if (hit?.stamp === stamp) return hit.value;
  const value: unknown = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  if (stat.size >= 65536n) {
    if (snapshots.size >= 2 && !hit) snapshots.clear();
    snapshots.set(file, { stamp, value });
  }
  return value;
}

// Only expose usage fields, never arbitrary metadata saved alongside a run.
function readAstraLog(handovers: string) {
  try {
    const log = snapshot(join(handovers, "astra-usage-log.json")) as Record<string, unknown>;
    const t = log.totals as Record<string, unknown> | undefined;
    const totals = t && {
      runs: num(t.runs) ?? 0, totalTokens: num(t.totalTokens) ?? 0,
      mediumRuns: num(t.mediumRuns) ?? 0, highRuns: num(t.highRuns) ?? 0,
      sweetSpot: num(t.sweetSpot) ?? 0, tooHeavy: num(t.tooHeavy) ?? 0,
      tooLight: num(t.tooLight) ?? 0, avgElapsedSec: num(t.avgElapsedSec) ?? 0,
    };
    const runs = (Array.isArray(log.runs) ? log.runs : []).flatMap(run => {
      const id = str(run?.id).trim();
      if (!safeId(id)) return [];
      const d = run.diff;
      return [{ id, code: clean(str(run.code)), title: cleanTitle(run.title), effort: clean(str(run.effort)),
        tokens: num(run.tokens) ?? 0, contextPct: num(run.contextPct), elapsedSec: num(run.elapsedSec) ?? 0,
        outcome: clean(str(run.outcome)), workloadClass: clean(str(run.workloadClass)),
        completedAt: clean(str(run.completedAt)),
        diff: d ? { added: num(d.added) ?? 0, removed: num(d.removed) ?? 0, files: num(d.files) ?? 0 } : undefined }];
    });
    return { totals, runs };
  } catch { return null; }
}

export function readUsage(
  handovers: string,
  opts?: { desktopDirs?: Partial<DesktopTitleDirs>; codexHome?: string; projects?: string },
): UsageRead {
  const at = usageFilesFor(handovers);
  const astraLog = readAstraLog(handovers);
  const desktopTitles = readAllDesktopTitles(handovers, opts?.desktopDirs);
  let u: { updated?: unknown; talk?: unknown; chats?: Record<string, Record<string, unknown>> };
  try { u = (snapshot(at.usage) ?? {}) as typeof u; } catch {
    if (!astraLog) return { ok: false, error: "no usage.json on this PC yet" };
    u = {};
  }
  /* lanes.json rows: a colour J picked, coordinator metadata, and the live context of a chat usage.json has not read yet. */
  const canonical = (id: string) => id.replace(/^codex:(?=[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$)/i, "");
  const rows = new Map<string, Record<string, unknown>>();
  try {
    const l = snapshot(at.lanes) as {
      coordinators?: {
        id?: string; name?: unknown; code?: unknown; emoji?: unknown; title?: unknown;
        desktopTitle?: unknown; appTitle?: unknown; colour?: unknown; model?: unknown;
        effort?: unknown; lastSeen?: unknown; chats?: Record<string, unknown>[];
      }[];
    };
    for (const c of Array.isArray(l.coordinators) ? l.coordinators : []) {
      if (!c || typeof c !== "object") continue;
      if (typeof c.id === "string" && safeId(c.id)) {
        const prev = rows.get(c.id) ?? {};
        rows.set(c.id, {
          ...prev,
          /* A name J typed sits on the coordinator's own chat row, and stays. */
          ...(c.name !== undefined && !prev.namedAt ? { name: c.name } : {}),
          ...(c.code !== undefined && !prev.namedAt ? { code: c.code } : {}),
          ...(c.emoji !== undefined && !prev.namedAt ? { emoji: c.emoji } : {}),
          ...(c.title !== undefined ? { title: c.title } : {}),
          ...(c.desktopTitle !== undefined ? { desktopTitle: c.desktopTitle } : {}),
          ...(c.appTitle !== undefined ? { appTitle: c.appTitle } : {}),
          ...(c.model !== undefined ? { model: c.model } : {}),
          ...(c.effort !== undefined ? { effort: c.effort } : {}),
          ...(c.lastSeen !== undefined ? { lastSeen: c.lastSeen } : {}),
          colour: c.colour ?? prev.colour,
          kind: "coordinator",
        });
      }
      for (const x of Array.isArray(c.chats) ? c.chats : []) {
        if (typeof x?.id !== "string" || !safeId(x.id)) continue;
        const id = canonical(x.id);
        if (!rows.get(id)?.namedAt || x.namedAt) rows.set(id, { ...x, runBy: x.runBy ?? c.id });
      }
    }
  } catch { /* no lanes.json: usage.json alone */ }
  /* 🧺 SWEEPUP: a live chat's context from the hooks' session file first; the row's copy can lag. */
  for (const [id, n] of liveNumbersOf(join(dirname(handovers), "agents", "hooks", "sessions"))) {
    const r = rows.get(id);
    if (r && n.contextTokens !== undefined) rows.set(id, { ...r, contextTokens: n.contextTokens });
  }
  /* Headless runs: their rows are written only at the start and the end, so what they do now comes from their transcripts. */
  let runs = new Map<string, RunLive>();
  try { runs = runsOf([...rows].map(([id, r]) => ({ ...r, id })), opts?.projects ?? watchDirsFor(at.lanes).projects); } catch { /* the rows stand as written */ }
  for (const [id, r] of runs) {
    const row = rows.get(id)!;
    rows.set(id, { ...row, lastSeen: new Date(r.at).toISOString(), ...(r.contextTokens !== null ? { contextTokens: r.contextTokens } : {}), ...(r.effort && !row.effort ? { effort: r.effort } : {}) });
  }
  const liveOf = (id: string, row: Record<string, unknown>) => { const r = runs.get(id); return r ? r.state === "live" : isLiveRow(row); };
  const runFields = (id: string): Pick<UsageChat, "statusLine" | "steps" | "elapsedSec"> => {
    const r = runs.get(id);
    if (!r) return {};
    const said = runWords(r);
    return { ...(said ? { statusLine: said } : {}), ...(r.steps !== null ? { steps: r.steps } : {}), elapsedSec: r.elapsedSec };
  };
  /** A chat's row; Codex threads may stand on the list as `codex:<uuid>`. */
  const rowOf = (id: string): Record<string, unknown> => rows.get(id) ?? rows.get(`codex:${id}`) ?? {};
  const presentSeats = new Set<string>();
  for (const c of Object.values(u.chats ?? {})) {
    const id = canonical(str(c?.id).trim());
    if (id && desktopTitles.seatConversationIds.has(id)) presentSeats.add(id);
  }
  const resolveTitles = (id: string, c: Record<string, unknown>, row: Record<string, unknown>) => {
    const liveDesktop = desktopTitles.resolve(id, {
      cli: [c.cli, row.cliSessionId, row.cli].find((v): v is string => typeof v === "string"),
      desktopId: typeof row.desktopId === "string" ? row.desktopId : undefined,
      sessionId: typeof row.sessionId === "string" ? row.sessionId : undefined,
      conversationId: typeof c.conversationId === "string" ? c.conversationId : typeof row.conversationId === "string" ? row.conversationId : undefined,
    });
    const explicitDesktop = [
      liveDesktop,
      cleanTitle(c.desktopTitle),
      cleanTitle(c.appTitle),
      cleanTitle(row.desktopTitle),
      cleanTitle(row.appTitle),
    ].find((v) => isRealDesktopTitle(v)) ?? "";
    const rowTitle = cleanTitle(c.title) || cleanTitle(row.title);
    const rawName = cleanTitle(c.name) || cleanTitle(row.name);
    const namedAt = cleanTitle(row.namedAt) || cleanTitle(c.namedAt), manualNamed = !!namedAt;
    /* usage.json can still carry the code from before J's rename. */
    const code = row.namedAt ? clean(str(row.code)) || clean(str(c.code)) : clean(str(c.code)) || clean(str(row.code));
    const emoji = str(row.namedAt ? row.emoji || c.emoji : c.emoji || row.emoji).slice(0, 8);
    const name = manualNamed
      ? (code || rawName || explicitDesktop)
      : (explicitDesktop || (!isSyntheticChatTitle(rawName) ? rawName : "") || (isRealDesktopTitle(rowTitle) ? rowTitle : "") || rawName);
    return { desktopTitle: manualNamed ? "" : explicitDesktop, title: rowTitle, code, name, emoji, namedAt };
  };

  const chats: UsageChat[] = [];
  const seen = new Set<string>();
  for (const c of Object.values(u.chats ?? {})) {
    const id = canonical(str(c?.id).trim());
    if (!safeId(id) || seen.has(id)) continue;
    // Skip duplicate fake helium-<8hex> / neon-worker-<8hex> rows when their seated coordinator is already present.
    const dupPrefix = /^(?:helium|neon-worker)-([0-9a-f]{8})$/i.exec(id)?.[1]?.toLowerCase();
    if (dupPrefix) {
      const seatOwner = desktopTitles.seatedConvPrefixes.get(dupPrefix);
      if (seatOwner && presentSeats.has(seatOwner)) continue;
    }
    seen.add(id);
    const row = rowOf(id);
    const t = c.tokens as { total?: unknown } | undefined;
    /* The model and effort its calls really ran win over what its row asked for. */
    const asked = meta(row), seenMeta = { ...asked, model: clean(str(c.model)) || asked.model, effort: clean(str(c.effortUsed)) || asked.effort };
    const resolved = resolveTitles(id, c, row), run = runs.get(id);
    chats.push({
      id, kind: c.kind === "coordinator" ? "coordinator" : "lane", n: num(c.n), code: resolved.code, name: resolved.name, emoji: resolved.emoji,
      ...(resolved.namedAt ? { namedAt: resolved.namedAt } : {}),
      ...(resolved.desktopTitle ? { desktopTitle: resolved.desktopTitle } : {}),
      ...(resolved.title ? { title: resolved.title } : {}),
      colour: str(row.colour) || str(c.colour), runBy: str(c.runBy) || str(row.runBy) || null, from: str(c.from) || null, to: str(c.to) || null,
      contextEnd: run?.contextTokens ?? num(c.contextEnd), contextPeak: num(c.contextPeak), compactions: num(c.compactions) ?? 0, tokens: run?.tokens ?? num(t?.total), live: liveOf(id, row), kit: clean(str(row.kit)), ...seenMeta,
      turnsJ: num(c.jMessages) ?? 0, wakes: num((c.wakes as { total?: unknown } | undefined)?.total) ?? 0, cost: num((c.cost as { total?: unknown } | undefined)?.total), notes: briefNotes(handovers, row.brief, str(c.to)), ...runFields(id),
    });
  }
  /* A chat on lanes.json that usage.json has not read yet (all models: Opus, Fable, Codex/Astra, Neon, Dot). */
  for (const [id, r] of rows) {
    if (seen.has(id)) continue;
    const prefix = /^(?:helium|neon-worker)-([0-9a-f]{8})$/i.exec(id)?.[1]?.toLowerCase();
    if (prefix && presentSeats.has(desktopTitles.seatedConvPrefixes.get(prefix) ?? "")) continue;
    const isTracked = id.startsWith("local_") || id.startsWith("antigravity-") || id.startsWith("neon:") || id.startsWith("helium-") || id.startsWith("neon-worker-") || id.startsWith("cli_") || id.startsWith("claude:") || id.startsWith("antigravity:") || /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id);
    if (!isTracked) continue;
    const ctx = num(r.contextTokens);
    const recentMs = Date.parse(str(r.lastSeen) || str(r.started));
    const isRecent = Number.isFinite(recentMs) && Date.now() - recentMs < 48 * 3600_000;
    if (ctx === null && !isRecent) continue;
    seen.add(id);
    const isCoord = r.kind === "coordinator" || /\bcoordinator\b/i.test(str(r.role) + " " + str(r.area) + " " + str(r.note));
    const resolved = resolveTitles(id, {}, r);
    chats.push({
      id, kind: isCoord ? "coordinator" : "lane", n: num(r.num), code: resolved.code, name: resolved.name, emoji: resolved.emoji,
      ...(resolved.namedAt ? { namedAt: resolved.namedAt } : {}),
      ...(resolved.desktopTitle ? { desktopTitle: resolved.desktopTitle } : {}),
      ...(resolved.title ? { title: resolved.title } : {}),
      colour: str(r.colour), runBy: str(r.runBy) || null, from: str(r.started) || null, to: str(r.lastSeen) || null, contextEnd: ctx, contextPeak: null, compactions: 0, tokens: runs.get(id)?.tokens ?? null, live: liveOf(id, r), kit: clean(str(r.kit)), ...meta(r),
      turnsJ: 0, wakes: 0, cost: null, notes: briefNotes(handovers, r.brief, str(r.lastSeen) || str(r.started)), ...runFields(id),
    });
  }
  /* Live Codex (Astra / GPT-6.3) Desktop & background exec sessions from ~/.codex/sessions */
  const ownCodexFiles = !opts?.codexHome || !!(opts.desktopDirs?.codexIndex && opts.desktopDirs.codexDb);
  const codex = readCodexTelemetry(handovers, Date.now(), {
    codexHome: opts?.codexHome,
    codexIndex: opts?.desktopDirs?.codexIndex,
    codexDb: opts?.desktopDirs?.codexDb,
    ...(ownCodexFiles ? { codexTitles: desktopTitles.codex } : {}),
    seatIds: desktopTitles.seatIds,
  });
  const sessionIds = new Set(codex.sessions.map(s => s.id));
  let archivedTokens = 0;
  for (const run of astraLog?.runs ?? []) {
    if (sessionIds.has(run.id)) continue;
    sessionIds.add(run.id);
    archivedTokens += run.tokens;
    const runDesktop = desktopTitles.resolve(run.id);
    codex.sessions.push({
      id: run.id, code: run.code, name: runDesktop || run.title || "Astra",
      ...(runDesktop ? { desktopTitle: runDesktop } : {}),
      kind: "lane",
      model: "Astra " + run.effort, live: false, tokens: run.tokens, contextPct: run.contextPct,
      contextEnd: null, contextWindow: null, from: null, lastSeen: run.completedAt, roleNote: run.workloadClass,
    });
  }
  const chatById = new Map(chats.map((c) => [c.id, c]));
  for (const cs of codex.sessions) {
    const csDesktop = cs.desktopTitle || desktopTitles.resolve(cs.id);
    if (seen.has(cs.id)) {
      const existing = chatById.get(cs.id);
      if (existing) {
        if (cs.tokens != null && existing.tokens == null) existing.tokens = cs.tokens;
        if (cs.contextEnd != null) existing.contextEnd = cs.contextEnd;
        if (cs.live) existing.live = true;
        if (cs.kind === "coordinator") existing.kind = "coordinator";
        if (existing.namedAt) {
          /* J typed its name: no title from the app goes over it. */
        } else if (csDesktop) {
          existing.desktopTitle = csDesktop;
          if (!existing.name || isSyntheticChatTitle(existing.name) || existing.name === existing.code) existing.name = csDesktop;
        } else if (cs.name && (!existing.name || isSyntheticChatTitle(existing.name))) {
          existing.name = cs.name;
        }
      }
      continue;
    }
    seen.add(cs.id);
    const csRow = rowOf(cs.id), named = cleanTitle(csRow.namedAt) ? resolveTitles(cs.id, {}, csRow) : null;
    chats.push({
      id: cs.id,
      kind: cs.kind,
      n: null,
      code: named?.code || cs.code,
      name: named?.name || csDesktop || cs.name,
      ...(named ? { namedAt: named.namedAt } : csDesktop ? { desktopTitle: csDesktop } : {}),
      emoji: named?.emoji || (cs.kind === "coordinator" ? "👑" : "🟢"),
      colour: str(csRow.colour) || "#34e3a2",
      runBy: cs.kind === "coordinator" ? null : "antigravity-neon-1",
      from: cs.from,
      to: cs.lastSeen,
      contextEnd: cs.contextEnd,
      contextPeak: cs.contextEnd,
      compactions: 0,
      tokens: cs.tokens,
      live: cs.live,
      kit: clean(str(csRow.kit)) || cs.roleNote,
      model: cs.model,
      effort: "",
      lastSeen: cs.lastSeen,
      turnsJ: 0,
      wakes: 0,
      cost: null,
      notes: [],
    });
  }
  let week: unknown = null;
  try { week = JSON.parse(readFileSync(join(handovers, "usage-week.json"), "utf8")); } catch { /* no reading of the weekly % yet */ }
  /* 🧭 FABLEPANEL: Claude's windows, live Codex weekly rate limits, and live Neon prompt telemetry. */
  const json = (p: string): unknown => { try { return JSON.parse(readFileSync(p, "utf8").replace(/^\uFEFF/, "")); } catch { return null; } };
  const plan = json(join(handovers, "usage-plan.json")) as Record<string, unknown> | null;
  let neon = json(join(handovers, "..", "agents", "ext", "nano", "usage.json")) as Record<string, unknown> | null;
  const neonPromptsFile = join(handovers, "neon-prompts.json");
  let neonActive = 0, neonTotal = 0, neonLast = "";
  if (existsSync(neonPromptsFile)) {
    try {
      const np = JSON.parse(readFileSync(neonPromptsFile, "utf8")) as { items?: { status?: string; at?: string; completedAt?: string }[] };
      const items = Array.isArray(np.items) ? np.items : [];
      neonTotal = items.length;
      neonActive = items.filter((x) => x.status === "running").length;
      const latest = items[items.length - 1];
      neonLast = latest?.completedAt || latest?.at || "";
      if (neonLast) {
        neon = {
          ...(neon ?? {}),
          state: neonActive > 0 ? "working" : "ok",
          status: neonActive > 0 ? "working" : "ready",
          why: neonActive > 0 ? `Neon running ${neonActive} live job(s)` : `Neon online · ${neonTotal} dispatches`,
          outOfUsage: false,
          checkedAt: neonLast,
          readAt: neonLast,
          promptsTotal: neonTotal,
          activeRuns: neonActive,
        };
      }
    } catch { /* ignore */ }
  }
  const winList = Array.isArray((plan as { windows?: unknown } | null)?.windows)
    ? ((plan as { windows: { label?: string; pct?: number; resetsAt?: string }[] }).windows)
    : [];
  const winBy = (re: RegExp) => winList.find((w) => typeof w?.label === "string" && re.test(w.label));
  const opus5h = typeof winBy(/5-?hour/i)?.pct === "number" ? winBy(/5-?hour/i)!.pct! : null;
  const opusWk = typeof winBy(/weekly.*all|weekly\s*$/i)?.pct === "number" ? winBy(/weekly.*all|weekly\s*$/i)!.pct! : null;
  const opusReset = winBy(/weekly.*all|weekly\s*$/i)?.resetsAt ?? null;
  const fableWk = typeof winBy(/fable|sonnet/i)?.pct === "number" ? winBy(/fable|sonnet/i)!.pct! : null;
  const codexPlan: CodexPlan | null = codex.plan;
  const providers: ProviderQuota[] = [
    {
      id: "opus", name: "Opus 5.5", icon: "🟠", colour: "#ff8562", model: "Claude Opus 5.5",
      window5hPct: opus5h, weeklyPct: opusWk, resetsAt: opusReset,
      tokens: chats.filter((c) => /opus|claude/i.test(c.model)).reduce((s, c) => s + (c.tokens ?? 0), 0),
      contextPct: null,
      activeCount: chats.filter((c) => /opus|claude/i.test(c.model) && c.live).length,
      totalChats: chats.filter((c) => /opus|claude/i.test(c.model)).length,
      status: (opusWk ?? 0) >= 95 ? "out" : (opusWk ?? 0) >= 85 ? "near-limit" : "ready",
      note: opusWk != null ? `5h ${opus5h ?? "—"}% · Week ${opusWk}%` : "Claude Code plan",
    },
    {
      id: "codex", name: "Astra / Codex", icon: "🟢", colour: "#34e3a2", model: "GPT-6.3 Astra",
      window5hPct: null, weeklyPct: codexPlan?.usedPercent ?? null, resetsAt: codexPlan?.resetsAt ?? null,
      tokens: codex.totalTokensRecent + archivedTokens,
      contextPct: codex.sessions[0]?.contextPct ?? null,
      activeCount: codex.activeCount,
      totalChats: codex.sessions.length,
      status: codex.activeCount > 0 ? "working" : (codexPlan?.usedPercent ?? 0) >= 98 ? "out" : (codexPlan?.usedPercent ?? 0) >= 85 ? "near-limit" : "ready",
      note: codexPlan?.usedPercent != null ? `Week ${codexPlan.usedPercent}% (${codexPlan.planType}) · ${codex.sessions.length} chats` : `${codex.sessions.length} sessions`,
    },
    {
      id: "neon", name: "Gemini Neon", icon: "🔵", colour: "#4da3ff", model: "Gemini 4 Neon",
      window5hPct: null, weeklyPct: null, resetsAt: null,
      tokens: 0, contextPct: null,
      activeCount: neonActive,
      totalChats: neonTotal,
      status: neonActive > 0 ? "working" : "ready",
      note: neonTotal ? `${neonTotal} coordinator dispatches · active now` : "Coordinator live",
    },
    {
      id: "fable", name: "Fable 5.2", icon: "🟡", colour: "#ffd447", model: "Fable 5.2",
      window5hPct: null, weeklyPct: fableWk ?? 0, resetsAt: null,
      tokens: chats.filter((c) => /fable|sonnet/i.test(c.model)).reduce((s, c) => s + (c.tokens ?? 0), 0),
      contextPct: null,
      activeCount: chats.filter((c) => /fable|sonnet/i.test(c.model) && c.live).length,
      totalChats: chats.filter((c) => /fable|sonnet/i.test(c.model)).length,
      status: "ready",
      note: `Week ${fableWk ?? 0}% · Audit & heavy code ready`,
    },
    {
      id: "dot", name: "Dot Local", icon: "⚪", colour: "#d6deeb", model: "Local Desk 39883",
      window5hPct: null, weeklyPct: 0, resetsAt: null,
      tokens: 0, contextPct: null,
      activeCount: 1, totalChats: 1,
      status: "ready",
      note: "Local desk & notes intake",
    },
  ];
  return { ok: true, updated: new Date().toISOString(), chats, week, talk: talkFrom(u.talk), plan, neon, codex, astraLog, providers };
}
