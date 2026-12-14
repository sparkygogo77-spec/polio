/**
 * 🛰 WORKPEEK (J, 13 Dec 2026: "i should able to see the workflow agents"; "I like watching the backgrounds task implement
 * it"): one chat's background work, as the app's own Background tasks list shows it, read for the Builder at
 * GET /lanes/peek?chat=<its id>: each workflow with its phases and agents, the helpers it started, and its commands left
 * running. With &agent=<id> it is that one agent's last words and result instead.
 *
 * Nothing is read until the Builder asks, and it asks only for a chat whose box is open. Everything comes from files Claude
 * Code writes beside the chat's transcript:
 *   · `<session>/subagents/workflows/wf_x/journal.jsonl`: each agent as it starts (label, phase) and its result
 *   · `<session>/workflows/scripts/*-wf_x.js`: the workflow's `meta` (name, line, phases); read as text, never run
 *   · `<session>/workflows/wf_x.json`: written once, when it ends
 *   · `agent-<id>.jsonl`: an agent's own record, only its tail
 *   · the transcript: which commands went to the background, and the note each one ends with
 * The transcript is read on from where the last read stopped, and at most its last WINDOW bytes the first time.
 *
 * What never leaves this PC: a path, a prompt, a command line, a key-like word. A command goes by the chat's own words for
 * it, or its program's name; an agent's last words and result go through the same wash as the feed's (`plainWords`).
 */
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync } from "node:fs";
import { join } from "node:path";
import { plainWords, programOf, toolWords } from "../feeds/tokens.ts";
import { chatsNowFileFor, readChatsNow } from "./chatsNow.ts";
import type { WatchDirs } from "./watch.ts";

export type PeekState = "running" | "done" | "failed" | "stopped";
export interface PeekAgent { id: string; label: string; state: PeekState; doing: string; started: number; at: number }
export interface PeekPhase { title: string; agents: PeekAgent[] }
/** `next`: the phases no agent has begun; `ended` only once it is over. */
export interface PeekRun { id: string; kind: "workflow" | "helpers"; name: string; line: string; state: PeekState; started: number; ended?: number; phases: PeekPhase[]; next: string[] }
export interface PeekCommand { id: string; words: string; state: PeekState; started: number; ended?: number }
export interface PeekRead { ok: true; now: number; chat: string; runs: PeekRun[]; commands: PeekCommand[] }
export interface PeekWords { ok: true; agent: string; words: string; result: string }
export type PeekNo = { ok: false; error: string };

/** What is over stays listed this long, so its agents can still be pressed. */
export const OVER_KEEP_MS = 60 * 60_000;
/** Work with nothing written for this long is not running, whatever its files say (a closed app writes no ending). */
export const QUIET_MS = 30 * 60_000;
export const RUNS_MAX = 6;
export const COMMANDS_MAX = 12;
export const WORDS_MAX = 12_000;
const WINDOW = 32 << 20, CHUNK = 4 << 20, TAILS = [64 << 10, 1 << 20];

const CHAT = /^local_[0-9a-f-]{8,60}$/, AGENT = /^[A-Za-z0-9]{6,40}$/, RUN = /^wf_[A-Za-z0-9-]{4,40}$/, SESSION = /^[A-Za-z0-9_-]{6,80}$/;
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const parse = (s: string): Obj | null => { try { return obj(JSON.parse(s)); } catch { return null; } };
const file = (f: string): string => { try { return readFileSync(f, "utf8"); } catch { return ""; } };
const names = (d: string): string[] => { try { return readdirSync(d); } catch { return []; } };
const stat = (f: string) => { try { return statSync(f); } catch { return null; } };
const time = (v: unknown) => { const t = typeof v === "string" ? Date.parse(v) : NaN; return Number.isFinite(t) ? t : 0; };
const short = (v: unknown, max = 160) => (typeof v === "string" ? plainWords(v.replace(/\s+/g, " ").trim().slice(0, max * 2)).slice(0, max) : "");

/** Kept between asks, oldest out first, so a Helper that runs for weeks does not grow. */
function kept<V>(map: Map<string, V>, key: string, v: V, max = 400): V {
  map.delete(key); map.set(key, v);
  if (map.size > max) map.delete(map.keys().next().value!);
  return v;
}

/* ------------------------------------------------------------ which transcript is the chat's */

const homes = new Map<string, { session: string; transcript: string; at: number }>();
/** The hooks note each session's chat (agents/hooks/sessions/<session>.json); the newest one is the chat now. Looked up again after a minute. */
function homeOf(dirs: WatchDirs, chat: string, now: number) {
  const had = homes.get(`${dirs.projects}|${chat}`);
  if (had && now - had.at < 60_000) return had;
  const dir = join(dirs.pleo, "agents", "hooks", "sessions");
  let best: { session: string; seen: number } | null = null;
  for (const n of names(dir)) {
    if (!n.endsWith(".json")) continue;
    const text = file(join(dir, n));
    if (!text.includes(chat)) continue;
    const s = parse(text), session = typeof s?.session_id === "string" ? s.session_id : n.slice(0, -5);
    if (s?.hostId !== chat || !SESSION.test(session)) continue;
    const seen = time(s.lastSeen);
    if (!best || seen > best.seen) best = { session, seen };
  }
  if (!best) return null;
  for (const d of names(dirs.projects)) {
    const transcript = join(dirs.projects, d, `${best.session}.jsonl`);
    if (existsSync(transcript)) return kept(homes, `${dirs.projects}|${chat}`, { session: best.session, transcript, at: now });
  }
  return null;
}

/* ------------------------------------------------------------ the transcript: what went to the background, what ended */

interface Task { id: string; words: string; started: number; ended?: number; state: PeekState; run?: string }
interface Fold { offset: number; rest: string; calls: Map<string, { words: string; at: number; stops?: string }>; tasks: Map<string, Task> }
const folds = new Map<string, Fold>();

const commandWords = (name: string, i: Obj) => short(i.description, 120) || (typeof i.command === "string" ? programOf(i.command.slice(0, 2000)) : "") || (name === "Monitor" ? "Watching something" : "A command");
/** One transcript line. Only what the chat called, what came back, and the app's own ending notes count: never words about them. */
export function foldPeek(f: Pick<Fold, "calls" | "tasks">, line: string): void {
  const called = line.includes('"tool_use"') && /"name":"(?:Bash|PowerShell|Monitor|TaskStop|KillShell)"/.test(line);
  const back = line.includes('"backgroundTaskId"') || line.includes('"async_launched"') || line.includes('"toolUseResult"');
  const note = line.includes("<task-notification>");
  if (!called && !back && !note) return;
  const row = parse(line);
  if (!row || (row.type !== "assistant" && row.type !== "user" && row.type !== "queue-operation")) return;
  const at = time(row.timestamp), content = obj(row.message)?.content ?? row.content;
  if (typeof content === "string") {
    if (!content.trimStart().startsWith("<task-notification>")) return;
    const id = content.match(/<task-id>([\w-]+)</)?.[1], status = content.match(/<status>(\w+)</)?.[1], t = id ? f.tasks.get(id) : undefined;
    if (t && status && t.state === "running") { t.state = status === "completed" ? "done" : status === "failed" ? "failed" : "stopped"; t.ended = at; }
    return;
  }
  for (const b of Array.isArray(content) ? (content as Obj[]) : []) {
    if (b?.type === "tool_use" && row.type === "assistant" && typeof b.id === "string" && typeof b.name === "string") {
      const i = obj(b.input) ?? {};
      if (/^(?:TaskStop|KillShell)$/.test(b.name)) kept(f.calls, b.id, { words: "", at, stops: String(i.task_id ?? i.shell_id ?? "") });
      else if (/^(?:Bash|PowerShell|Monitor)$/.test(b.name)) kept(f.calls, b.id, { words: commandWords(b.name, i), at });
    }
    if (b?.type !== "tool_result" || row.type !== "user" || typeof b.tool_use_id !== "string") continue;
    const r = obj(row.toolUseResult), call = f.calls.get(b.tool_use_id);
    if (call?.stops) { const t = f.tasks.get(call.stops); if (t && t.state === "running" && b.is_error !== true) { t.state = "stopped"; t.ended = at; } }
    if (typeof r?.runId === "string" && RUN.test(r.runId) && typeof r.taskId === "string") kept(f.tasks, r.taskId, { id: r.taskId, words: "", started: at, state: "running", run: r.runId });
    else {
      const id = typeof r?.backgroundTaskId === "string" ? r.backgroundTaskId : call && !call.stops && typeof r?.taskId === "string" ? r.taskId : "";
      if (id) kept(f.tasks, id, { id, words: call?.words || "A command", started: call?.at || at, state: "running" });
    }
    f.calls.delete(b.tool_use_id);
  }
}
function tasksOf(transcript: string): Task[] {
  const st = stat(transcript);
  if (!st) return [];
  let f = folds.get(transcript);
  if (!f || st.size < f.offset) f = { offset: Math.max(0, st.size - WINDOW), rest: "", calls: new Map(), tasks: new Map() };
  kept(folds, transcript, f, 40);
  let fd: number | null = null;
  try {
    if (st.size > f.offset) fd = openSync(transcript, "r");
    while (fd !== null && st.size > f.offset) {
      const buf = Buffer.alloc(Math.min(CHUNK, st.size - f.offset)), got = readSync(fd, buf, 0, buf.length, f.offset);
      if (!got) break;
      /* Only whole lines are folded; the bytes of an unfinished one are read again next time, so no letter is ever cut in two. */
      const end = buf.lastIndexOf(10, got - 1);
      if (end < 0 && got === CHUNK) { f.offset += got; f.rest = "skip"; continue; }
      if (end < 0) break;
      const lines = buf.toString("utf8", 0, end).split("\n");
      if (f.rest) { lines.shift(); f.rest = ""; }
      f.offset += end + 1;
      for (const l of lines) foldPeek(f, l);
    }
  } catch { /* the next ask reads on */ } finally { if (fd !== null) closeSync(fd); }
  return [...f.tasks.values()];
}

/* ------------------------------------------------------------ an agent's own record: its tail */

interface Tail { key: string; doing: string; words: string; at: number; over: boolean }
const tails = new Map<string, Tail>();
/** What an agent does now and said last, from the end of its record; read again only when the file grew. */
function tailOf(f: string): Tail | null {
  const st = stat(f);
  if (!st) return null;
  const key = `${st.size}:${st.mtimeMs}`, had = tails.get(f);
  if (had?.key === key) return had;
  const t: Tail = { key, doing: "", words: "", at: Math.round(st.mtimeMs), over: false };
  for (const want of TAILS) {
    const from = Math.max(0, st.size - want), buf = Buffer.alloc(st.size - from);
    let fd: number | null = null;
    try { fd = openSync(f, "r"); readSync(fd, buf, 0, buf.length, from); } catch { return had ?? null; } finally { if (fd !== null) closeSync(fd); }
    const lines = buf.toString("utf8").split("\n");
    if (from) lines.shift();
    t.doing = ""; t.words = ""; t.over = false;
    for (let k = lines.length - 1; k >= 0 && !(t.doing && t.words); k--) {
      if (!lines[k]!.includes('"assistant"')) continue;
      const row = parse(lines[k]!), m = obj(row?.message);
      if (row?.type !== "assistant" || !Array.isArray(m?.content)) continue;
      for (const b of [...(m.content as Obj[])].reverse()) {
        if (b?.type === "text" && typeof b.text === "string" && b.text.trim()) { if (!t.doing) { t.doing = "said"; t.over = m.stop_reason === "end_turn"; } t.words ||= b.text.trim(); }
        else if (b?.type === "tool_use" && typeof b.name === "string") t.doing ||= b.name === "StructuredOutput" ? "Writing its result" : toolWords(b.name, obj(b.input) ?? {});
        else if (b?.type === "thinking" || b?.type === "redacted_thinking") t.doing ||= "think";
      }
    }
    if ((t.doing && t.words) || !from) break;
  }
  if (t.doing === "said") t.doing = "think";
  return kept(tails, f, t);
}

/* ------------------------------------------------------------ a workflow */

/** The words of `key: '…'` in a script's meta block: read, never run. */
const quoted = (s: string, key: string): string[] => [...s.matchAll(new RegExp(`\\b${key}\\s*:\\s*(?:'((?:\\\\.|[^'\\\\])*)'|"((?:\\\\.|[^"\\\\])*)"|\`((?:\\\\.|[^\`\\\\])*)\`)`, "g"))].map((m) => (m[1] ?? m[2] ?? m[3] ?? "").replace(/\\(.)/g, "$1"));
export function metaOf(script: string): { name: string; line: string; phases: string[] } {
  const from = script.indexOf("export const meta"), head = from < 0 ? "" : script.slice(from, from + 8000);
  const block = head.slice(0, /\n\}/.exec(head)?.index ?? head.length), at = block.search(/\bphases\s*:/);
  const top = at < 0 ? block : block.slice(0, at);
  return { name: short(quoted(top, "name")[0], 80), line: short(quoted(top, "description")[0], 200), phases: at < 0 ? [] : quoted(block.slice(at), "title").map((t) => short(t, 60)).filter(Boolean) };
}
interface Entry { id: string; label: string; phase: string; state: PeekState }
interface Journal { key: string; agents: Entry[] }
const journals = new Map<string, Journal>();
function journalOf(f: string): Journal {
  const st = stat(f), key = st ? `${st.size}:${st.mtimeMs}` : "", had = journals.get(f);
  if (had?.key === key) return had;
  const agents = new Map<string, Entry>();
  for (const l of file(f).split("\n")) {
    const r = l ? parse(l) : null;
    if (!r || typeof r.agentId !== "string" || !AGENT.test(r.agentId)) continue;
    const had = agents.get(r.agentId);
    if (r.type === "started") agents.set(r.agentId, { id: r.agentId, label: short(r.label, 80) || "An agent", phase: short(r.phase, 60), state: "running" });
    else if (had) had.state = r.type === "result" ? "done" : /error|fail/i.test(String(r.type)) ? "failed" : had.state;
  }
  return kept(journals, f, { key, agents: [...agents.values()] }, 60);
}
const metas = new Map<string, ReturnType<typeof metaOf>>();
const ends = new Map<string, { state: PeekState; ended: number; started: number }>();

/** A workflow from its files; `task` is its launch and ending in the transcript, `live` whether its chat's program runs. */
function runOf(home: string, id: string, task: Task | undefined, live: boolean, now: number): PeekRun | null {
  const dir = join(home, "subagents", "workflows", id), endFile = join(home, "workflows", `${id}.json`);
  const made = stat(join(dir, "journal.jsonl")) ?? stat(dir);
  if (!made) return null;
  let end = ends.get(endFile);
  if (!end) {
    const st = stat(endFile);
    /* An old one is left unread: nothing over for an hour is listed. */
    if (st && now - st.mtimeMs > OVER_KEEP_MS) return null;
    const j = st ? parse(file(endFile)) : null;
    if (st && j) end = kept(ends, endFile, { state: j.status === "completed" ? "done" : j.status === "failed" ? "failed" : "stopped", ended: time(j.timestamp) || Math.round(st.mtimeMs), started: typeof j.startTime === "number" ? j.startTime : 0 });
  }
  const scripts = join(home, "workflows", "scripts"), script = metas.has(dir) ? "" : names(scripts).find((n) => n.endsWith(`-${id}.js`));
  const meta = metas.get(dir) ?? (script ? kept(metas, dir, metaOf(file(join(scripts, script)))) : { name: "", line: "", phases: [] });
  const found = journalOf(join(dir, "journal.jsonl")).agents.map((a) => ({ a, t: tailOf(join(dir, `agent-${a.id}.jsonl`)), began: Math.round(stat(join(dir, `agent-${a.id}.meta.json`))?.birthtimeMs ?? 0) }));
  const newest = Math.max(made.mtimeMs, ...found.map((x) => x.t?.at ?? 0));
  const state: PeekState = end?.state ?? (task && task.state !== "running" ? task.state : live && now - newest < QUIET_MS ? "running" : "stopped");
  const ended = state === "running" ? undefined : end?.ended ?? task?.ended ?? Math.round(newest);
  if (ended && now - ended > OVER_KEEP_MS) return null;
  const started = end?.started || task?.started || Math.min(...found.map((x) => x.began).filter(Boolean), Math.round(made.birthtimeMs || made.mtimeMs));
  const phases = new Map<string, PeekAgent[]>();
  for (const { a, t, began } of found) {
    const own = a.state === "running" && state !== "running" ? "stopped" : a.state;
    /* "check:caps-hooks" under Check is "caps-hooks", as the app shows it. */
    const bare = a.phase && a.label.toLowerCase().startsWith(`${a.phase.toLowerCase()}:`) ? a.label.slice(a.phase.length + 1).trim() : "";
    const label = /[a-z]/i.test(bare) ? bare : a.label;
    const list = phases.get(a.phase) ?? [];
    list.push({ id: a.id, label, state: own, doing: own === "running" ? t?.doing || "think" : "", started: began || started, at: t?.at ?? 0 });
    phases.set(a.phase, list);
  }
  const order = [...meta.phases.filter((p) => phases.has(p)), ...[...phases.keys()].filter((p) => !meta.phases.includes(p))];
  return { id, kind: "workflow", name: meta.name || "A workflow", line: meta.line, state, started, ...(ended ? { ended } : {}), phases: order.map((title) => ({ title, agents: phases.get(title)! })), next: state === "running" ? meta.phases.filter((p) => !phases.has(p)) : [] };
}

/** The helpers a chat started one by one (its Agent calls), as one group. */
function helpersRun(home: string, live: boolean, now: number): PeekRun | null {
  const dir = join(home, "subagents"), agents: PeekAgent[] = [];
  for (const n of names(dir)) {
    const id = /^agent-([A-Za-z0-9]+)\.jsonl$/.exec(n)?.[1], st = id ? stat(join(dir, n)) : null;
    if (!id || !st || now - st.mtimeMs > OVER_KEEP_MS) continue;
    const metaFile = join(dir, `agent-${id}.meta.json`), meta = parse(file(metaFile)) ?? {}, t = tailOf(join(dir, n));
    const state: PeekState = meta.finished === true || t?.over ? "done" : live && now - st.mtimeMs < QUIET_MS ? "running" : "stopped";
    agents.push({ id, label: short(meta.description, 80) || short(meta.agentType, 40) || "A helper", state, doing: state === "running" ? t?.doing || "think" : "", started: Math.round(stat(metaFile)?.birthtimeMs ?? st.birthtimeMs), at: Math.round(st.mtimeMs) });
  }
  if (!agents.length) return null;
  agents.sort((a, b) => Number(b.state === "running") - Number(a.state === "running") || b.started - a.started);
  const on = agents.some((a) => a.state === "running");
  return { id: "helpers", kind: "helpers", name: "Helpers", line: "", state: on ? "running" : "done", started: Math.min(...agents.filter((a) => !on || a.state === "running").map((a) => a.started)), ...(on ? {} : { ended: Math.max(...agents.map((a) => a.at)) }), phases: [{ title: "", agents: agents.slice(0, 24) }], next: [] };
}

/** Whether the chat's program runs: from the idle watch's list; a list that is old or not there says nothing against it. */
function isLive(dirs: WatchDirs, chat: string, now: number): boolean {
  const r = readChatsNow(chatsNowFileFor(join(dirs.pleo, "handovers", "lanes.json")), "on", now);
  return r.stale || !r.chats.length || r.chats.some((c) => c.chat === chat);
}

const homeDir = (transcript: string) => transcript.slice(0, -".jsonl".length);

export function readPeek(dirs: WatchDirs, chat: string, now = Date.now()): PeekRead | PeekNo {
  if (!CHAT.test(chat)) return { ok: false, error: "no such chat" };
  const at = homeOf(dirs, chat, now);
  if (!at) return { ok: true, now, chat, runs: [], commands: [] };
  const home = homeDir(at.transcript), live = isLive(dirs, chat, now), tasks = tasksOf(at.transcript);
  const runs = names(join(home, "subagents", "workflows")).filter((n) => RUN.test(n)).map((id) => runOf(home, id, tasks.find((t) => t.run === id), live, now)).filter((r): r is PeekRun => !!r);
  const helpers = helpersRun(home, live, now);
  if (helpers) runs.push(helpers);
  const first = <T extends { state: PeekState; started: number }>(a: T, b: T) => Number(b.state === "running") - Number(a.state === "running") || b.started - a.started;
  const commands = tasks.filter((t) => !t.run).map((t): PeekCommand => ({ id: t.id, words: t.words, state: t.state === "running" && !live ? "stopped" : t.state, started: t.started, ...(t.ended ? { ended: t.ended } : {}) }))
    .filter((c) => c.state === "running" || (!!c.ended && now - c.ended < OVER_KEEP_MS));
  return { ok: true, now, chat, runs: runs.sort(first).slice(0, RUNS_MAX), commands: commands.sort(first).slice(0, COMMANDS_MAX) };
}

/** A result as words: a text as it is, an object as its names and values, a list as its lines. */
export function resultWords(v: unknown, depth = 0): string {
  if (v === null || v === undefined) return "";
  if (typeof v !== "object") return String(v);
  const pad = "  ".repeat(depth);
  if (Array.isArray(v)) return v.map((x) => { const w = resultWords(x, depth + 1).trim(); return w ? `${pad}- ${w}` : ""; }).filter(Boolean).join("\n");
  return Object.entries(v as Obj).map(([k, x]) => { const w = resultWords(x, depth + 1); return !w.trim() ? "" : x && typeof x === "object" ? `${pad}${k}:\n${w}` : `${pad}${k}: ${w}`; }).filter(Boolean).join("\n");
}
const washed = (s: string) => { const w = plainWords(s.slice(0, WORDS_MAX)); return s.length > WORDS_MAX ? `${w}\n…` : w; };

/** One agent's last words and result. The id is looked for among this chat's own agents, never joined into a path unseen. */
export function readPeekAgent(dirs: WatchDirs, chat: string, agent: string, now = Date.now()): PeekWords | PeekNo {
  const at = CHAT.test(chat) && AGENT.test(agent) ? homeOf(dirs, chat, now) : null;
  if (!at) return { ok: false, error: "no such agent" };
  const sub = join(homeDir(at.transcript), "subagents"), name = `agent-${agent}.jsonl`;
  if (existsSync(join(sub, name))) {
    const t = tailOf(join(sub, name));
    return { ok: true, agent, words: t?.over ? "" : washed(t?.words ?? ""), result: t?.over ? washed(t.words) : "" };
  }
  for (const id of names(join(sub, "workflows"))) {
    const dir = join(sub, "workflows", id);
    if (!RUN.test(id) || !existsSync(join(dir, name))) continue;
    const row = file(join(dir, "journal.jsonl")).split("\n").filter((l) => l.includes(agent) && l.includes('"result"')).map(parse).find((r) => r?.type === "result" && r.agentId === agent);
    const words = tailOf(join(dir, name))?.words ?? "", result = row ? resultWords(row.result) : "";
    return { ok: true, agent, words: result.trim() === words.trim() ? "" : washed(words), result: washed(result) };
  }
  return { ok: false, error: "no such agent" };
}
