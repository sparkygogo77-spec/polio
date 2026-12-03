/**
 * 👁️ WATCH (J, 22 Nov: "token count will be a useful metric while im watching them run … background tasks maybe or
 * how live is it"): what the lanes feed does not carry, read for the Builder at GET /lanes/watch.
 *
 * The feed already has each row's kind, model, context and log. This adds, per chat row:
 *   · spent: tokens spent so far, summed from the chat's own transcript (every API request once: fresh input, cache
 *     written, cache read, and what it wrote), read a little further each time the file grows, never from the start
 *     again. `out` is what it wrote; `calls` how many requests; `at` when the file last grew.
 *   · helpers: the subagents the chat started (`<transcript>/subagents/agent-*.jsonl`, written line by line while a
 *     helper runs, with a `.meta.json` beside it): what it is for (the few words the chat gave it), its kind and
 *     model, its tokens so far, when it last wrote, and whether it has finished.
 *   · ask (🔤 CHATTEXT Part 2): the question the chat ended its last turn on, with its answer buttons, while no
 *     message has reached it since (turnAsk.ts); null when there is none.
 * And once: jobs, the labels in `agents/running/` (a server or script a chat left running): whose it is, its
 * purpose in the chat's own words, its port and when it started.
 *
 * What never leaves this PC: a path, a pid, a command line, a prompt, a line of a transcript, thinking. Sums, times
 * and the short words a chat wrote for a person to read, nothing else.
 */
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { turnAskOf, type TurnAsk } from "./turnAsk.ts";

export interface Spent { total: number; out: number; calls: number; at: number; in: number; cacheRead: number; cacheMade: number }
export interface HelperRow { id: string; what: string; type: string; model: string; tokens: number; out: number; at: number; finished: boolean; calls: number }
export interface JobRow { chat: string | null; lane: string; purpose: string; port: number | null; created: number | null }
export interface WatchRead { ok: true; now: number; chats: Record<string, { spent: Spent | null; helpers: HelperRow[]; ask?: TurnAsk | null }>; jobs: JobRow[] }
export type WatchDirs = { pleo: string; projects: string };

/** A chat is read while its hooks wrote this recently; an older one keeps what the Builder last knew. */
export const WATCH_KEEP_MS = 24 * 3600_000;
/** A finished helper stays listed this long after its last line. */
export const HELPER_KEEP_MS = 30 * 60_000;
export const HELPERS_MAX = 8;
const READ_MAX = 8 << 20;

/** Claude Code keeps every chat's transcript under `~/.claude/projects`; a test names another folder. */
export const watchDirsFor = (lanesFile: string): WatchDirs => ({ pleo: dirname(dirname(lanesFile)), projects: process.env.POLIO_CLAUDE_PROJECTS || join(homedir(), ".claude", "projects") });

const json = (file: string): Record<string, unknown> | null => {
  try { const v = JSON.parse(readFileSync(file, "utf8")) as unknown; return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null; } catch { return null; }
};
const names = (dir: string): string[] => { try { return readdirSync(dir); } catch { return []; } };
const str = (v: unknown, max = 120) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
/** Words a person wrote for a person: a path or an address in them is cut, so no folder name rides out. */
const plainWords = (s: string) => s.replace(/[A-Za-z]:\\[^\s"']+|(?:\/[\w.-]+){2,}/g, "…");

/** One transcript's running sums: only the bytes after `offset` are read next time. */
interface Tally { offset: number; total: number; out: number; calls: number; in: number; cacheRead: number; cacheMade: number; seen: Set<string>; rest: string; model: string }
const tallies = new Map<string, Tally>();

/** Sum a transcript's usage, each API request (message id) once, reading only what was appended since the last call. */
export function tallyOf(file: string): { tally: Tally; at: number } | null {
  let st;
  try { st = statSync(file); } catch { return null; }
  let t = tallies.get(file);
  if (!t || st.size < t.offset) { t = { offset: 0, total: 0, out: 0, calls: 0, in: 0, cacheRead: 0, cacheMade: 0, seen: new Set(), rest: "", model: "" }; tallies.set(file, t); }
  if (st.size > t.offset) {
    const want = Math.min(st.size - t.offset, READ_MAX);
    const buf = Buffer.alloc(want);
    let fd: number | null = null;
    try { fd = openSync(file, "r"); readSync(fd, buf, 0, want, t.offset); } catch { return { tally: t, at: st.mtimeMs }; } finally { if (fd !== null) closeSync(fd); }
    t.offset += want;
    const lines = (t.rest + buf.toString("utf8")).split("\n");
    t.rest = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.includes('"usage"')) continue;
      let row: { type?: unknown; message?: { id?: unknown; model?: unknown; usage?: Record<string, unknown> } };
      try { row = JSON.parse(line) as typeof row; } catch { continue; }
      const u = row.type === "assistant" ? row.message?.usage : undefined;
      const id = str(row.message?.id, 80);
      if (!u || !id || t.seen.has(id)) continue;
      t.seen.add(id);
      const out = num(u.output_tokens);
      t.total += num(u.input_tokens) + num(u.cache_creation_input_tokens) + num(u.cache_read_input_tokens) + out;
      t.out += out;
      /* 📟 TICKER: the parts, for the one token picture on hover. */
      t.in += num(u.input_tokens); t.cacheRead += num(u.cache_read_input_tokens); t.cacheMade += num(u.cache_creation_input_tokens);
      t.calls += 1;
      if (typeof row.message?.model === "string" && !row.message.model.startsWith("<")) t.model = row.message.model;
    }
  }
  return { tally: t, at: Math.round(st.mtimeMs) };
}

/** Where a session's transcript is: `<projects>/<any folder>/<session>.jsonl`. */
function transcriptOf(projects: string, session: string): string | null {
  for (const d of names(projects)) { const f = join(projects, d, `${session}.jsonl`); if (existsSync(f)) return f; }
  return null;
}

function helpersOf(transcript: string, now: number): HelperRow[] {
  const dir = join(transcript.slice(0, -".jsonl".length), "subagents");
  const out: HelperRow[] = [];
  for (const n of names(dir)) {
    const id = /^agent-([A-Za-z0-9]+)\.jsonl$/.exec(n)?.[1];
    if (!id) continue;
    const got = tallyOf(join(dir, n));
    if (!got) continue;
    const meta = json(join(dir, `agent-${id}.meta.json`)) ?? {};
    const finished = meta.finished === true;
    if (finished && now - got.at > HELPER_KEEP_MS) continue;
    out.push({ id, what: plainWords(str(meta.description, 80)), type: str(meta.agentType, 40), model: str(meta.model, 60) || got.tally.model, tokens: got.tally.total, out: got.tally.out, at: got.at, finished, calls: got.tally.calls }); // 📡 FEEDLINE 3: its step count, beside its tokens
  }
  return out.sort((a, b) => b.at - a.at).slice(0, HELPERS_MAX);
}

export function readWatch(dirs: WatchDirs, now = Date.now()): WatchRead {
  const chats: WatchRead["chats"] = {};
  /** session id → the row it writes, from the hooks' own notes (agents/hooks/sessions/<session>.json). */
  const rowOf = new Map<string, string>();
  const sessions = join(dirs.pleo, "agents", "hooks", "sessions");
  for (const n of names(sessions)) {
    if (!n.endsWith(".json")) continue;
    const s = json(join(sessions, n));
    const row = str(s?.hostId, 80), session = str(s?.session_id, 80) || n.slice(0, -5);
    if (!s || !row || !/^[A-Za-z0-9_-]+$/.test(session)) continue;
    rowOf.set(session, row);
    const seen = Date.parse(str(s.lastSeen, 40));
    if (!Number.isFinite(seen) || now - seen > WATCH_KEEP_MS) continue;
    const file = transcriptOf(dirs.projects, session);
    const got = file ? tallyOf(file) : null;
    chats[row] = { spent: got ? { total: got.tally.total, out: got.tally.out, calls: got.tally.calls, at: got.at, in: got.tally.in, cacheRead: got.tally.cacheRead, cacheMade: got.tally.cacheMade } : null, helpers: file ? helpersOf(file, now) : [], ask: file ? turnAskOf(file) : null };
  }
  const jobs: JobRow[] = [];
  const running = join(dirs.pleo, "agents", "running");
  for (const n of names(running)) {
    if (!n.endsWith(".json")) continue;
    const j = json(join(running, n));
    if (!j) continue;
    const port = typeof j.port === "number" && Number.isInteger(j.port) ? j.port : null;
    const created = typeof j.created === "number" && j.created > 0 ? j.created : null;
    jobs.push({ chat: rowOf.get(str(j.session_id, 80)) ?? null, lane: str(j.session, 60), purpose: plainWords(str(j.purpose, 160)), port, created });
  }
  return { ok: true, now, chats, jobs };
}
