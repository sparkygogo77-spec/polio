/**
 * 📈 TOKENGRAPH (J, 8 Dec 2026: "i want the bumps in the line to be associated with thinking and the tokens regarding a
 * specific part of thinking in a turn or the entirety of a turn and the entirety of the chats graph line and tokens
 * used in the point in the end, aligned with other chats … extend from each chat pane so i can watch them live all as
 * one graph in the coordinator panel"): each chat's tokens step by step, read for the Builder at GET /lanes/tokens.
 *
 * One step is one API request (a message id, counted once, like watch.ts's "spent so far"): when it was made, every
 * token it cost (fresh input, cache written, cache read, what it wrote), what it wrote, whether it thought first, and
 * what it did next in the chat's own short words (the tool's description, the file it read, the first words of its
 * reply). Steps are grouped into turns: a turn starts at J's message or at a wake (a note, a job ending).
 *
 * Read side only: the transcript is read a little further each time it grows, never from the start again.
 * What never leaves this PC: a path, a prompt, J's words, thinking, a command line. Sums, times, tool names and the
 * short words a chat wrote for a person to read.
 */
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { readAnswers, readNotes, type NoteAnswer, type NoteRead } from "./notesRead.ts";

export type StepKind = "think" | "tool" | "reply";
/** 📊 USAGELINES: a file a step changed, by its short name, with its lines in and out. */
export interface StepFile { f: string; add: number; gone: number }
export interface TokenStep { at: number; tokens: number; out: number; kind: StepKind; what: string; turn: number; files?: StepFile[] }
/** 🕸 CHATGRAPH: what woke a turn: a finished lane's report, a message from another chat, a merge, the chat's own job. */
/** ⏰ WAKEWHY: "alarm" is the chat's own ScheduleWakeup, "start" the chat that started it writing its first message. */
export type WakeKind = "report" | "message" | "merge" | "job" | "alarm" | "start" | "other";
export type WakeJob = "build" | "test" | "wait" | "watch" | "helper" | "command";
export type WakeEnd = "ok" | "failed" | "stopped";
/** `job`: what kind of command ended; `cmd`: which one, in the chat's own short words, never its command line. */
export interface TurnWake { kind: WakeKind; from: string[]; job?: WakeJob; cmd?: string; ended?: WakeEnd }
/** ⏰ WAKEWHY: `first` is what its first request read again (the whole chat so far), `read` what all its requests read, `idle` a wake that changed nothing. */
export interface TokenTurn { n: number; at: number; by: "J" | "wake"; tokens: number; steps: number; wake?: TurnWake; first?: number; read?: number; idle?: boolean }
/** 🧭 COORDFLOW: one line of a chat's own task list (its update_plan calls), in its own short words. */
export type PlanState = "pending" | "in_progress" | "completed";
export interface PlanItem { content: string; status: PlanState }
export interface ChatPlan { at: number; items: PlanItem[]; done: boolean }
/**
 * 💬 COORDCHAT (J, 12 Dec 2026: "give me this view in the coordinator chat so the active shifting of text makes it seem
 * more live"): what the chat wrote last, whole, what it is doing now, and whether its turn is still running.
 */
export interface ChatNow { said: string; saidAt: number; doing: string; doingAt: number; turnAt: number; busy: boolean }
export interface TokenChat { id: string; total: number; out: number; at: number; turns: TokenTurn[]; steps: TokenStep[]; plan?: ChatPlan; live?: ChatNow }
export type TokensRead = { ok: true; now: number; chats: TokenChat[]; notes?: NoteRead[]; /** ⭐ RATEPANEL */ answers?: NoteAnswer[] } | { ok: false; error: string };
export type TokenDirs = { pleo: string; projects: string };

/** How many steps one chat sends at most: older ones in the same turn are joined in pairs until it fits. */
export const STEPS_MAX = 400;
/** A chat is on the graph while it did a step in the last day. */
export const TOKENS_KEEP_MS = 24 * 3600_000;
const READ_MAX = 64 * 1024 * 1024;

const str = (v: unknown, max = 120) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
/** Words a person wrote for a person: a path or an address in them is cut, and anything shaped like a key. */
export const plainWords = (s: string) => s.replace(/[A-Za-z]:[\\/][^\s"']+|(?:\/[\w.-]+){2,}/g, "…").replace(/(sk-[a-z0-9_-]{8,}|[A-Za-z0-9_-]{32,})/g, "…");
/** Bookkeeping calls: they name a step only when it did nothing else. */
const QUIET = /^(?:mcp__\w+__)?(?:update_plan|wrap_up|TodoWrite|ToolSearch|mark_chapter)$/;
const base = (p: unknown) => str(p, 300).split(/[\\/]/).pop() ?? "";

/* ------------------------------------------------------------ one transcript, folded line by line */

export interface Fold {
  steps: TokenStep[]; turns: TokenTurn[]; byId: Map<string, number>; turn: number; mid?: boolean; plan?: ChatPlan; live?: ChatNow;
  /** ⏰ WAKEWHY: each command by its call id (what a job's note names); the last alarm set; turns that did something; what each request read. */
  jobs?: Map<string, { job: WakeJob; cmd: string }>; alarm?: { prompt: string; why: string }; did?: Set<number>; reads?: Map<string, number>;
}
export const newFold = (): Fold => ({ steps: [], turns: [], byId: new Map(), turn: 0 });

const ID = "local_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
/**
 * 🕸 CHATGRAPH: who opened a turn, read from the whole message (the app's notes included). J's own typing, a slash
 * command or a paste is J; a tag the app puts there is a wake, and the wake says what it was and which chats (their
 * `local_` ids) it came from. Only the kind and the ids leave the PC, never the words.
 */
export function wakeOf(text: string, jobs?: Fold["jobs"]): { by: "J" | "wake"; wake?: TurnWake } {
  const body = text.replace(/<system-reminder>[^]*?<\/system-reminder>/g, "").trimStart();
  if (body.startsWith("Background (from the session that started this one)")) return { by: "wake", wake: { kind: "start", from: [] } };
  if (/^(?:[^<]{0,80})<agent-message\b/.test(body)) return { by: "wake", wake: { kind: "job", from: [], job: "helper", ended: "ok" } };
  const msg = body.match(/^(?:[^<]{0,80})<cross-session-message\b([^>]*)>([^]*?)(?:<\/cross-session-message>|$)/);
  if (msg) {
    const from = msg[1]!.match(new RegExp(`from="(${ID})"`))?.[1];
    const name = msg[1]!.match(/from-name="([^"]*)"/)?.[1] ?? "";
    const merge = /\bmerge\b/i.test(name) || /\bmerged\b|\bMerges \d+\b|\bmerge (?:is )?(?:live|done|sent|landed)\b/i.test(msg[2]!);
    return { by: "wake", wake: { kind: merge ? "merge" : "message", from: from ? [from] : [] } };
  }
  if (!body.startsWith("<") || /^<(?:command-name|command-message|local-command|pasted_content)\b/.test(body)) return { by: "J" };
  if (body.startsWith("<side-sessions-event")) {
    const from = [...new Set([...text.matchAll(new RegExp(`\\((${ID})\\) finished a turn`, "g"))].map((m) => m[1]!))];
    return { by: "wake", wake: { kind: "report", from } };
  }
  if (body.startsWith("<ci-monitor-event")) return { by: "wake", wake: { kind: "merge", from: [] } };
  if (body.startsWith("<task-notification")) return { by: "wake", wake: { kind: "job", from: [], ...jobOf(body, jobs) } };
  return { by: "wake", wake: { kind: "other", from: [] } };
}

/* ------------------------------------------------------------ ⏰ WAKEWHY: which command woke it, and whether it was worth it */

/** A command line's program, the only part of it that leaves the PC: its script, its npm script, else its first word. */
export function programOf(line: string): string {
  const s = line.replace(/\b[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|\S*)\s*;?/g, " ").replace(/\bcd\s+(?:"[^"]*"|'[^']*'|\S+)\s*(?:&&|;)?/g, " ").trim();
  const npm = s.match(/\bnpm run ([\w:-]+)/)?.[1] ?? s.match(/\b((?:next|gradlew?|tsc)\b(?:\.bat)?(?: (?:build|dev))?)/)?.[1];
  const script = s.replace(/--(?:import|require|loader)[ =]\S+/g, " ").match(/([\w.-]+\.(?:mjs|cjs|js|ts|ps1|sh|py))\b/)?.[1];
  return plainWords(script ?? npm ?? s.match(/^(?!(?:for|while|until|if|do)\b)[\w.-]+/)?.[0] ?? "").slice(0, 60);
}
const lineLike = (s: string) => /[;&|=$]|[\\/]\w|^\w+ ["'-]/.test(s);
export function jobKind(words: string, line = ""): WakeJob {
  for (const s of [words, line]) {
    if (/^(?:wait|poll|sleep)\b/i.test(s.trim()) || (s === line && /\bsleep \d/.test(s))) return "wait";
    if (/\b(?:tests?|type ?-?check|tsc|playwright|lint)\b/i.test(s)) return "test";
    if (/\b(?:(?:re)?builds?|building|compiles?|gradlew?)\b/i.test(s)) return "build";
  }
  return "command";
}
/** What a job's note says ended: the chat's own words for that command when the call is known, else the note's. */
function jobOf(body: string, jobs?: Fold["jobs"]): Pick<TurnWake, "job" | "cmd" | "ended"> {
  const known = jobs?.get(body.match(/<tool-use-id>([\w-]+)</)?.[1] ?? "");
  const sum = body.match(/<summary>([^]*?)<\/summary>/)?.[1] ?? "", status = body.match(/<status>(\w+)</)?.[1] ?? "";
  const q = (sum.match(/"([^]*)"/)?.[1] ?? "").replace(/&quot;/g, '"').replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&").trim();
  const ended: WakeEnd | undefined = status === "completed" ? "ok" : status === "failed" ? "failed" : status ? "stopped" : undefined;
  const cmd = known?.cmd || (lineLike(q) ? programOf(q) : plainWords(str(q, 80)));
  const job: WakeJob = /^Monitor/.test(sum) ? "watch" : /^Agent/.test(sum) ? "helper" : known?.job ?? jobKind(lineLike(q) ? "" : q, lineLike(q) ? q : "");
  return { job, ...(cmd ? { cmd } : {}), ...(ended ? { ended } : {}) };
}

const LOOKS = /^(?:Read|Grep|Glob|LS|TaskOutput|TaskList|TaskGet|ScheduleWakeup|Monitor|CronCreate|read_terminal|list_sessions|get_session|get_status)$/;
const LOOK_WORDS = /^(?:wait|poll|sleep|check|read|show|list|see|look|print|view|tail|count|inspect|grep|find)\b/i;
const LOOK_PROGRAMS = /^(?:cd|cat|tail|head|grep|rg|ls|wc|echo|printf|cut|sort|uniq|find|stat|date|sleep|ps|tasklist|netstat|jq|for|do|done|while|until|if|then|else|fi|test|\[|\[\[|true|break|sed -n|curl -s\S*|git (?:-C \S+ )?(?:status|log|diff|show|fetch|rev-parse|branch)|node \S*heavy-lock\.mjs status)(?:\s|$)/;
/** A command line whose every part only reads: nothing unknown in it, and nothing written to a file. */
export function looksOnly(line: string): boolean {
  const s = line.replace(/\\\n/g, " ").replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, "Q").replace(/\d?>{1,2}\s*(?:\/dev\/null|&\d)/g, " ");
  if (!s.trim() || s.includes(">") || s.includes("$(") || s.includes("`")) return false;
  return s.split(/[;\n|&]+/).map((x) => x.trim().replace(/^(?:do|then|else|if|while|until|!)\s+/, "").replace(/^(?:[A-Za-z_]\w*=\S*\s*)+/, "")).filter(Boolean).every((x) => LOOK_PROGRAMS.test(x));
}
/**
 * A call that only looked, or went back to waiting (a command left running in the background, the next alarm). J (12 Dec)
 * asks which wakes nobody needed: the ones where a chat reads its whole self again to say "still in line".
 */
export function onlyLooks(name: string, input: Record<string, unknown> | undefined): boolean {
  const tool = name.replace(/^mcp__.*?__/, "");
  return QUIET.test(name) || LOOKS.test(tool) || (/^(?:Bash|PowerShell)$/.test(tool) && (input?.run_in_background === true || LOOK_WORDS.test(str(input?.description, 80)) || (typeof input?.command === "string" && looksOnly(input.command))));
}
/** A wake with at most this many requests, each one only looking or answering, changed nothing. */
export const IDLE_STEPS = 6;
/** The turns as they are sent: a wake that changed nothing is marked, except the chat's newest turn (it may still run, and its last word is wanted). */
export function turnsOf(f: Fold): TokenTurn[] {
  const t = f.turns.filter((x) => x.steps > 0);
  return t.map((x, k) => ({ ...x, ...(x.by === "wake" && x.wake?.kind !== "start" && k < t.length - 1 && x.steps <= IDLE_STEPS && !f.did?.has(x.n) ? { idle: true } : {}) }));
}

/** What a tool call did, in the chat's own short words (its description), else the file or skill it names. */
export function toolWords(name: string, input: Record<string, unknown> | undefined): string {
  const tool = name.replace(/^mcp__.*?__/, "");
  const i = input ?? {};
  const said = str(i.description, 80) || str(i.action_summary, 80) || base(i.file_path) || str(i.skill, 60) || str(i.title, 60) || str(i.query, 60) || str(i.pattern, 40);
  return plainWords(said ? `${tool}: ${said}` : tool);
}

/**
 * 📊 USAGELINES (J, 12 Dec 2026: "i want my dropdown of changed files as a summary of everthing that happened, in order of
 * along the line"): the file an editing call changed and how many lines went in and came out (the lines both texts share at
 * their start and end are not a change). The short name only, as the step's words already carry it.
 */
export function fileOf(name: string, input: Record<string, unknown> | undefined): StepFile | null {
  const i = input ?? {}, f = plainWords(base(i.file_path ?? i.notebook_path)).slice(0, 80);
  if (!f || !/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(name)) return null;
  const lines = (v: unknown) => (typeof v === "string" && v ? v.replace(/\r/g, "").replace(/\n$/, "").split("\n") : []);
  const diff = (a: string[], b: string[]) => {
    let s = 0, e = 0;
    while (s < a.length && s < b.length && a[s] === b[s]) s++;
    while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
    return { add: b.length - s - e, gone: a.length - s - e };
  };
  const one = (x: Record<string, unknown>) => diff(lines(x.old_string), lines(x.new_string ?? x.content ?? x.new_source));
  return (Array.isArray(i.edits) ? (i.edits as Record<string, unknown>[]).filter((x) => x && typeof x === "object").map(one) : [one(i)])
    .reduce<StepFile>((a, d) => ({ f, add: a.add + d.add, gone: a.gone + d.gone }), { f, add: 0, gone: 0 });
}
/** The same file twice is one, its lines added up. */
export function joinFiles(a: StepFile[] = [], b: StepFile[] = []): StepFile[] {
  const out = a.map((x) => ({ ...x }));
  for (const x of b) { const had = out.find((y) => y.f === x.f); if (had) { had.add += x.add; had.gone += x.gone; } else out.push({ ...x }); }
  return out;
}

type Row = { wakeupSource?: unknown; turnOrigin?: unknown; type?: unknown; isMeta?: unknown; isSidechain?: unknown; timestamp?: unknown; message?: { id?: unknown; content?: unknown; usage?: Record<string, unknown> } };

/**
 * 🧭 COORDFLOW (J, 8 Dec: "I want to see this list of thinking in the coordinator pane … as a floating dotted list of
 * its tasks to complete"): the task list the app pins under a chat's message, rebuilt from its update_plan calls
 * (items = a new list; advance = the next step; done / start = by number) and closed by wrap_up. Only the short step
 * words the chat wrote for a person leave the PC.
 */
export function foldPlan(f: Fold, name: string, input: Record<string, unknown> | undefined, at: number): void {
  const tool = name.replace(/^mcp__.*?__/, "");
  const i = input ?? {};
  if (tool === "wrap_up") { if (f.plan) f.plan = { at, done: true, items: f.plan.items.map((x) => ({ ...x, status: "completed" })) }; return; }
  if (tool !== "update_plan") return;
  if (Array.isArray(i.items)) {
    const items = (i.items as unknown[]).slice(0, 12).flatMap((x) => {
      const o = x as { content?: unknown; status?: unknown } | null;
      const content = plainWords(str(o?.content, 90));
      const status: PlanState = o?.status === "completed" || o?.status === "in_progress" ? o.status : "pending";
      return content ? [{ content, status }] : [];
    });
    f.plan = { at, done: false, items };
    return;
  }
  if (!f.plan) return;
  const items = f.plan.items.map((x) => ({ ...x }));
  const cur = items.findIndex((x) => x.status === "in_progress");
  if (i.advance === true) {
    if (cur >= 0) items[cur]!.status = "completed";
    const next = items.findIndex((x, k) => k > cur && x.status === "pending");
    if (next >= 0) items[next]!.status = "in_progress";
  }
  for (const n of Array.isArray(i.done) ? (i.done as unknown[]) : []) if (typeof n === "number" && items[n - 1]) items[n - 1]!.status = "completed";
  if (typeof i.start === "number" && items[i.start - 1]) {
    for (const x of items) if (x.status === "in_progress") x.status = "completed";
    items[i.start - 1]!.status = "in_progress";
  }
  f.plan = { at, done: f.plan.done, items };
}

/** The words a chat wrote, its lines kept, at most this long. */
const SAID_MAX = 1200;
/** 💬 COORDCHAT: fold one assistant line into what the chat said last and is doing now. Bookkeeping calls change neither. */
export function foldNow(f: Fold, content: unknown, at: number, ended: boolean): void {
  const n: ChatNow = f.live ? { ...f.live } : { said: "", saidAt: 0, doing: "", doingAt: at, turnAt: at, busy: true };
  for (const c of Array.isArray(content) ? (content as Record<string, unknown>[]) : []) {
    if (c.type === "text" && typeof c.text === "string" && c.text.trim()) { n.said = plainWords(c.text.trim().slice(0, SAID_MAX)); n.saidAt = at; n.doing = ""; n.doingAt = at; }
    else if (c.type === "thinking" || c.type === "redacted_thinking") { n.doing = "think"; n.doingAt = at; }
    else if (c.type === "tool_use" && !QUIET.test(str(c.name, 80))) { n.doing = toolWords(str(c.name, 80), c.input as Record<string, unknown> | undefined); n.doingAt = at; }
  }
  n.busy = !ended;
  f.live = n;
}

/** ⏰ WAKEWHY: remember what a later note may name (a command, an alarm), and whether the turn did more than look. */
function noteCall(f: Fold, turn: number, name: string, id: string, i: Record<string, unknown> = {}): void {
  if (!onlyLooks(name, i)) (f.did ??= new Set()).add(turn);
  if (name === "ScheduleWakeup" && typeof i.prompt === "string") f.alarm = { prompt: i.prompt.trim(), why: plainWords(str(i.reason, 100)) };
  if (!id || !/^(?:Bash|PowerShell|Monitor|Agent|Task)$/.test(name)) return;
  const said = plainWords(str(i.description, 80)), line = typeof i.command === "string" ? i.command.slice(0, 2000) : "";
  (f.jobs ??= new Map()).set(id, { job: name === "Monitor" ? "watch" : /^(?:Agent|Task)$/.test(name) ? "helper" : jobKind(said, line), cmd: said || programOf(line) });
}

/** Fold one transcript line into the steps and turns. */
export function foldLine(f: Fold, line: string): void {
  if (!line.includes('"type":"user"') && !line.includes('"type":"assistant"')) return;
  let row: Row;
  try { row = JSON.parse(line) as Row; } catch { return; }
  if (row.isSidechain === true) return;
  const at = Date.parse(str(row.timestamp, 40)) || 0;
  const content = row.message?.content;
  if (row.type === "user") {
    const text = typeof content === "string" ? content : Array.isArray(content) && content.length && content.every((c) => c && (c as { type?: unknown }).type === "text") ? content.map((c) => String((c as { text?: unknown }).text ?? "")).join("\n") : null;
    if (text === null) return;
    /* 🕸 CHATGRAPH: another chat's message arrives as a meta line; it opens a turn unless it lands mid-turn (a tool call waiting). */
    /* ⏰ WAKEWHY: so do a helper's hand-back and the chat's own alarm, whose words are the ones it set. */
    const rings = !!f.alarm && text.trim() === f.alarm.prompt;
    const alarm = row.wakeupSource !== undefined || row.turnOrigin === "scheduled" || rings;
    if (row.isMeta === true && ((!alarm && !/<(?:cross-session|agent)-message\b/.test(text)) || f.mid)) return;
    /* The summary after a full chat is the same turn going on, not a new one. */
    if (f.turns.length && text.startsWith("This session is being continued from a previous conversation")) return;
    /* A wake is a turn no person started: it opens on a tag (a session's note, a job ending), once the system notes are set aside. */
    const who: ReturnType<typeof wakeOf> = alarm ? { by: "wake", wake: { kind: "alarm", from: [], ...(f.alarm?.why ? { cmd: f.alarm.why } : {}) } } : wakeOf(text, f.jobs);
    f.turn += 1;
    f.mid = false;
    f.turns.push({ n: f.turn, at, by: who.by, tokens: 0, steps: 0, ...(who.wake ? { wake: who.wake } : {}) });
    f.live = { said: f.live?.said ?? "", saidAt: f.live?.saidAt ?? 0, doing: "", doingAt: at, turnAt: at, busy: true };
    return;
  }
  if (row.type !== "assistant") return;
  const stop = (row.message as { stop_reason?: unknown } | undefined)?.stop_reason;
  f.mid = stop === "tool_use";
  foldNow(f, content, at, typeof stop === "string" && stop !== "tool_use");
  const id = str(row.message?.id, 80), u = row.message?.usage;
  if (!id || !u) return;
  if (!f.turns.length) { f.turn = 1; f.turns.push({ n: 1, at, by: "J", tokens: 0, steps: 0 }); }
  const tokens = num(u.input_tokens) + num(u.cache_creation_input_tokens) + num(u.cache_read_input_tokens) + num(u.output_tokens);
  let i = f.byId.get(id);
  if (i === undefined) {
    i = f.steps.length;
    f.byId.set(id, i);
    f.steps.push({ at, tokens: 0, out: 0, kind: "reply", what: "", turn: f.turn });
    const t = f.turns[f.turns.length - 1]!;
    t.steps += 1;
  }
  const s = f.steps[i]!;
  /* One request is split over several lines (a line a block), each carrying its usage: keep the largest. */
  const t = f.turns.find((x) => x.n === s.turn);
  if (tokens > s.tokens) { if (t) t.tokens += tokens - s.tokens; s.tokens = tokens; }
  const reads = (f.reads ??= new Map()), read = tokens - num(u.output_tokens), had = reads.get(id) ?? 0;
  if (t && read > had) { reads.set(id, read); t.read = (t.read ?? 0) + read - had; if (f.steps[i - 1]?.turn !== s.turn) t.first = read; }
  s.out = Math.max(s.out, num(u.output_tokens));
  for (const c of Array.isArray(content) ? (content as Record<string, unknown>[]) : []) {
    if (c.type === "thinking" || c.type === "redacted_thinking") s.kind = "think";
    else if (c.type === "tool_use") {
      if (s.kind !== "think") s.kind = "tool";
      const name = str(c.name, 80), w = toolWords(name, c.input as Record<string, unknown> | undefined);
      foldPlan(f, name, c.input as Record<string, unknown> | undefined, at);
      noteCall(f, s.turn, name, str(c.id, 80), c.input as Record<string, unknown> | undefined);
      const file = fileOf(name, c.input as Record<string, unknown> | undefined);
      if (file) s.files = joinFiles(s.files, [file]);
      const quiet = QUIET.test(name), wasQuiet = QUIET.test(s.what.split(":")[0]!.split(" + ")[0]!);
      const more = (x: string) => (x.includes(" + ") ? x.replace(/\+ (\d+) more$/, (_, n) => `+ ${Number(n) + 1} more`) : `${x} + 1 more`);
      /* The step is named by what it did: bookkeeping (the plan, the wrap-up, loading a tool) only when nothing else. */
      s.what = !s.what || s.what.startsWith("said: ") ? w : wasQuiet && !quiet ? more(w) : more(s.what);
    } else if (c.type === "text" && !s.what) {
      const w = plainWords(str(c.text, 70));
      if (w) s.what = `said: ${w}`;
    }
  }
}

/** Join neighbouring steps of the same turn, smallest pairs first, until at most `max` are left. */
export function thin(steps: TokenStep[], max = STEPS_MAX): TokenStep[] {
  let out = steps.slice();
  while (out.length > max) {
    const next: TokenStep[] = [];
    for (let i = 0; i < out.length; i++) {
      const a = out[i]!, b = out[i + 1];
      if (b && b.turn === a.turn && next.length + (out.length - i) > max) {
        const big = b.tokens > a.tokens ? b : a;
        next.push({ at: b.at, tokens: a.tokens + b.tokens, out: a.out + b.out, kind: a.kind === "think" || b.kind === "think" ? "think" : big.kind, what: big.what, turn: a.turn, ...(a.files || b.files ? { files: joinFiles(a.files, b.files) } : {}) });
        i++;
      } else next.push(a);
    }
    if (next.length === out.length) break;
    out = next;
  }
  return out;
}

/** A transcript read so far: only the bytes after `offset` are read next time. */
interface Kept { offset: number; rest: string; fold: Fold }
const kept = new Map<string, Kept>();

export function foldFile(file: string): { fold: Fold; at: number } | null {
  let st;
  try { st = statSync(file); } catch { return null; }
  let k = kept.get(file);
  if (!k || st.size < k.offset) { k = { offset: 0, rest: "", fold: newFold() }; kept.set(file, k); }
  if (st.size > k.offset) {
    const want = Math.min(st.size - k.offset, READ_MAX);
    const buf = Buffer.alloc(want);
    let fd: number | null = null;
    try { fd = openSync(file, "r"); readSync(fd, buf, 0, want, k.offset); } catch { return { fold: k.fold, at: st.mtimeMs }; } finally { if (fd !== null) closeSync(fd); }
    k.offset += want;
    const lines = (k.rest + buf.toString("utf8")).split("\n");
    k.rest = lines.pop() ?? "";
    for (const line of lines) foldLine(k.fold, line);
  }
  return { fold: k.fold, at: Math.round(st.mtimeMs) };
}

/* ------------------------------------------------------------ every chat seen in the last day */

const names = (dir: string): string[] => { try { return readdirSync(dir); } catch { return []; } };
const json = (file: string): Record<string, unknown> | null => {
  try { const v = JSON.parse(readFileSync(file, "utf8")) as unknown; return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null; } catch { return null; }
};
function transcriptOf(projects: string, session: string): string | null {
  for (const d of names(projects)) { const f = join(projects, d, `${session}.jsonl`); if (existsSync(f)) return f; }
  return null;
}

/** Fold an Antigravity Neon transcript (`transcript.jsonl`) into a 1-to-1 TokenChat with live steps, turns & tasklist dots (`update_steps`). */
export function foldNeonTranscript(file: string, rowId = "antigravity-neon-1"): TokenChat | null {
  let raw: string, mtimeMs: number;
  try {
    const st = statSync(file);
    mtimeMs = Math.round(st.mtimeMs);
    raw = readFileSync(file, "utf8");
  } catch { return null; }
  const steps: TokenStep[] = [];
  const turns: TokenTurn[] = [];
  let turn = 0;
  let plan: ChatPlan | undefined;
  let live: ChatNow | undefined;
  let total = 0, outTotal = 0;

  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    let o: Record<string, unknown>;
    try { o = JSON.parse(line) as Record<string, unknown>; } catch { continue; }
    const at = Date.parse(str(o.created_at, 40)) || mtimeMs;
    const type = str(o.type, 40);
    if (type === "USER_INPUT") {
      turn++;
      const text = str(o.content, 400);
      const isWake = text.includes("<SYSTEM_MESSAGE>");
      turns.push({ n: turn, at, by: isWake ? "wake" : "J", tokens: 0, steps: 0 });
      live = { said: live?.said ?? "", saidAt: live?.saidAt ?? at, doing: "Reading J's message", doingAt: at, turnAt: at, busy: true };
      continue;
    }
    if (type === "PLANNER_RESPONSE") {
      if (!turn) { turn = 1; turns.push({ n: 1, at, by: "J", tokens: 0, steps: 0 }); }
      const inp = num(o.input_tokens) + num(o.cache_read_tokens);
      const out = num(o.output_tokens);
      const tok = inp + out;
      const content = str(o.content, 240);
      const thinking = str(o.thinking, 120);
      const kind: StepKind = content ? "reply" : thinking ? "think" : "tool";
      const what = plainWords(content || thinking || "Planning next action").slice(0, 96);
      steps.push({ at, tokens: tok, out, kind, what, turn });
      total += tok; outTotal += out;
      const curTurn = turns[turns.length - 1];
      if (curTurn) { curTurn.tokens += tok; curTurn.steps++; }
      const calls = Array.isArray(o.tool_calls) ? (o.tool_calls as Record<string, unknown>[]) : [];
      for (const tc of calls) {
        const name = str(tc?.name || (tc?.function as Record<string, unknown>)?.name, 60);
        if (name === "update_steps" || name.endsWith(":update_steps")) {
          const argRaw = tc?.arguments ?? (tc?.function as Record<string, unknown>)?.arguments;
          let args: Record<string, unknown> | null = null;
          if (typeof argRaw === "string") { try { args = JSON.parse(argRaw) as Record<string, unknown>; } catch {} }
          else if (argRaw && typeof argRaw === "object") args = argRaw as Record<string, unknown>;
          const rawSteps = Array.isArray(args?.steps) ? (args.steps as Record<string, unknown>[]) : [];
          if (rawSteps.length) {
            const items: PlanItem[] = rawSteps.map((s) => ({
              content: plainWords(str(s?.title || s?.content, 100)),
              status: (s?.status === "done" || s?.status === "completed" ? "completed" : s?.status === "in_progress" ? "in_progress" : "pending") as PlanState,
            })).filter((x) => x.content);
            if (items.length) plan = { at, items, done: items.every((x) => x.status === "completed") };
          }
        }
      }
      live = {
        said: content ? plainWords(content) : (live?.said ?? ""),
        saidAt: content ? at : (live?.saidAt ?? at),
        doing: what,
        doingAt: at,
        turnAt: curTurn?.at ?? at,
        busy: calls.length > 0 || !content,
      };
    }
  }
  if (!steps.length && !plan) return null;
  return { id: rowId, at: mtimeMs, total, out: outTotal, turns, steps: thin(steps), ...(plan ? { plan } : {}), ...(live ? { live } : {}) };
}

/** 🏷 CPANELNAMES: each Antigravity conversation's seat, or null when there is no seats file to say. */
function seatsByConversation(pleo: string): Map<string, string> | null {
  const seats = json(join(pleo, "handovers", "seats.json"))?.seats;
  if (!Array.isArray(seats)) return null;
  const out = new Map<string, string>();
  for (const s of seats as Record<string, unknown>[]) {
    const id = str(s?.id, 80), conversation = str(s?.conversationId, 80).toLowerCase();
    if (id && conversation) out.set(conversation, id);
  }
  return out;
}
/** The usage list's own row for an Antigravity chat with no seat (`helium-1a2b3c4d`, `neon-worker-…`), by those 8 characters. */
const TWIN = /^(?:helium|neon-worker)-([0-9a-f]{8})$/i;
const twinReads = new Map<string, { stamp: string; ids: string[] }>();
function twinRows(handovers: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const name of ["usage.json", "lanes.json"]) {
    const file = join(handovers, name);
    let ids: string[] = [];
    try {
      const st = statSync(file), stamp = `${st.mtimeMs}:${st.size}`, kept = twinReads.get(file);
      if (kept?.stamp === stamp) ids = kept.ids;
      else {
        const v = json(file) as { chats?: unknown; coordinators?: unknown } | null;
        const rows = [...Object.values((v?.chats ?? {}) as object), ...(Array.isArray(v?.coordinators) ? v.coordinators.flatMap((c: { chats?: unknown } | null) => (Array.isArray(c?.chats) ? c.chats : [])) : [])];
        ids = rows.map((x: { id?: unknown } | null) => str(x?.id, 80).trim()).filter((id) => TWIN.test(id));
        /* A file caught mid-write is read again next time. */
        if (v) twinReads.set(file, { stamp, ids });
      }
    } catch { /* not there */ }
    for (const id of ids) { const key = TWIN.exec(id)![1]!.toLowerCase(); if (!out.has(key)) out.set(key, id); }
  }
  return out;
}
/** A transcript folded once for each time it changed. */
const neonFolds = new Map<string, { mtimeMs: number; size: number; row: string; chat: TokenChat | null }>();

/** Every chat row (Claude `local_`, Neon `antigravity-neon-1`, and Astra `neon:*`) active in the last day, with live steps, turns & tasklist dots. */
export function readTokens(dirs: TokenDirs, now = Date.now(), only: string[] | null = null): TokensRead {
  const sessions = join(dirs.pleo, "agents", "hooks", "sessions");
  const byRow = new Map<string, TokenChat>();
  for (const n of names(sessions)) {
    if (!n.endsWith(".json")) continue;
    const s = json(join(sessions, n));
    const row = str(s?.hostId, 80), session = str(s?.session_id, 80) || n.slice(0, -5);
    if (!s || !row) continue;
    if (only && !only.includes(row)) continue;
    const seen = Date.parse(str(s.lastSeen, 40));
    if (!Number.isFinite(seen) || now - seen > TOKENS_KEEP_MS) continue;
    // Direct live feed written by Neon/Astra dispatchers (steps, turns, plan tasklist, live ticker)
    if ((row === "antigravity-neon-1" || row.startsWith("neon:")) && s.liveFeed && typeof s.liveFeed === "object") {
      const lf = s.liveFeed as TokenChat;
      const had = byRow.get(row);
      if (!had || lf.at >= had.at) byRow.set(row, { ...lf, id: row });
      continue;
    }
    if (!row.startsWith("local_") || !/^[A-Za-z0-9_-]+$/.test(session)) continue;
    const file = transcriptOf(dirs.projects, session);
    const got = file ? foldFile(file) : null;
    if (!got || !got.fold.steps.length) continue;
    const had = byRow.get(row);
    if (had && had.at >= got.at) continue;
    const steps = got.fold.steps;
    byRow.set(row, {
      id: row, at: got.at, total: steps.reduce((a, s) => a + s.tokens, 0), out: steps.reduce((a, s) => a + s.out, 0),
      turns: turnsOf(got.fold), steps: thin(steps),
      ...(got.fold.plan ? { plan: { ...got.fold.plan, items: got.fold.plan.items.map((x) => ({ ...x })) } } : {}),
      ...(got.fold.live ? { live: { ...got.fold.live } } : {}),
    });
  }
  // Automatically surface active Antigravity Neon transcripts (tokens + update_steps dotted tasklist!), each under its own
  // seat by its conversation id; one with no seat keeps its own id. With no seats file the newest is the coordinator's.
  const seats = seatsByConversation(dirs.pleo);
  {
    const brainDir = process.env.NEON_BRAIN_DIR || join(process.env.USERPROFILE || process.env.HOME || "", ".gemini", "antigravity", "brain");
    let found: { file: string; row: string; mtimeMs: number; size: number }[] = [];
    for (const d of names(brainDir)) {
      const f = join(brainDir, d, ".system_generated", "logs", "transcript.jsonl");
      try {
        const st = statSync(f);
        if (now - st.mtimeMs <= TOKENS_KEEP_MS && st.size <= READ_MAX) found.push({ file: f, row: seats ? seats.get(d.toLowerCase()) ?? d : "antigravity-neon-1", mtimeMs: st.mtimeMs, size: st.size });
      } catch { /* ignore */ }
    }
    /* One chat, one row: a chat with no seat goes by the row the usage list has for it, unless two chats share those 8 characters. */
    if (seats) {
      const twins = twinRows(join(dirs.pleo, "handovers")), first8 = (id: string) => id.slice(0, 8).toLowerCase(), many = new Map<string, number>();
      const all = new Set([...seats.keys(), ...found.map((f) => basename(join(f.file, "..", "..", "..")).toLowerCase())]);
      for (const id of all) many.set(first8(id), (many.get(first8(id)) ?? 0) + 1);
      for (const f of found) if (/^[0-9a-f]{8}-/i.test(f.row) && many.get(first8(f.row)) === 1) f.row = twins.get(first8(f.row)) ?? f.row;
    }
    found.sort((a, b) => b.mtimeMs - a.mtimeMs);
    if (!seats) found = found.slice(0, 1);
    for (const f of neonFolds.keys()) if (!found.some((x) => x.file === f)) neonFolds.delete(f);
    for (const { file, row, mtimeMs, size } of found) {
      if (only && !only.includes(row)) continue;
      let kept = neonFolds.get(file);
      if (!kept || kept.mtimeMs !== mtimeMs || kept.size !== size || kept.row !== row) neonFolds.set(file, (kept = { mtimeMs, size, row, chat: foldNeonTranscript(file, row) }));
      const had = byRow.get(row);
      if (kept.chat && (!had || kept.chat.at >= had.at)) byRow.set(row, kept.chat);
    }
  }
  const notes = only ? [] : readNotes(dirs.pleo, now);
  const answers = only ? [] : readAnswers(dirs.pleo);
  return { ok: true, now, chats: [...byRow.values()].sort((a, b) => (a.steps[0]?.at ?? 0) - (b.steps[0]?.at ?? 0)), ...(notes.length ? { notes } : {}), ...(answers.length ? { answers } : {}) };
}
