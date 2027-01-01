/**
 * 🚪 C129DOOR (J, 23 Dec 2026: "find out why the chats neon starts dont show up here in my desktop app"; "I need my chats in the
 * cpanel to match the names of the ones in the desktop apps amongst all 3 models"): every chat on this PC, and one chat's words.
 *
 *   GET /lanes/agent-chats?hours=48            the chats of Claude, Codex and Antigravity, newest first
 *   GET /lanes/agent-chats/read?id=&limit=&before=   one page of a chat: prompts, the agent's words, one line per tool
 *
 * Neon runs Claude hidden (`claude.exe -p`), and the desktop app lists only chats it started itself; the whole conversation is
 * on disk all the same (`~/.claude/projects/<folder>/<session>.jsonl`). A transcript can be tens of MB, so the list reads only
 * its head and tail, kept until its size or time changes, and a page is read backwards from its cursor.
 *
 * Reading only, for this PC only: never the phone door, the feed or the cloud. No thinking, no tool output, no system
 * reminders; anything shaped like a key or password is masked. An id is a plain session id and is looked for, never a path.
 */
import { closeSync, fstatSync, openSync, readdirSync, readFileSync, readSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { plainWords, toolWords } from "../feeds/tokens.ts";
import { watchDirsFor } from "./watch.ts";
export { maskKeys } from "./desktopTitles.ts";
import { isRealDesktopTitle } from "../../src/features/agents/desktopTitle.ts";
import { maskKeys, clipCodePoints, readAntigravityAnnotations, readCodexSessionIndex, type TitleEntry } from "./desktopTitles.ts";

export type ChatApp = "claude" | "codex" | "antigravity";
export type ChatState = "working" | "done" | "failed" | "stopped" | "unknown";
export interface AgentChat {
  id: string; app: ChatApp; title: string; titleFrom: "app" | "neon" | "words"; desktopId: string | null;
  startedBy: "neon" | "app" | "terminal" | "unknown"; code: string | null; role: string | null; model: string | null; effort: string | null;
  state: ChatState; startedAt: number; at: number; folder: string; readable: boolean; sessionId: string;
  /** What it does now (or did last), in plain words: only on a chat that works or was heard from in the last two hours. */
  statusLine?: string;
  /** How long its present turn has run: only while it works, and only when its start was found. */
  elapsedSec?: number;
  /** An Antigravity chat whose turn is over and whose own timer wakes it then. It is not working until it does. */
  wakesAt?: number;
  /** What it holds in mind now, in tokens, by its own last step. Absent when its record says none. */
  contextTokens?: number;
}
export interface ChatItem { key: string; at: number; who: "prompt" | "agent" | "tool"; text: string; tool: string | null; failed: boolean; focus?: string }
export interface AgentChatsRead { ok: true; now: number; chats: AgentChat[] }
export interface ChatPage { ok: true; id: string; title: string; at: number; items: ChatItem[]; older: string | null }
export type ChatNo = { ok: false; error: string };
export interface ChatDirs {
  projects: string; desktop: string[]; neonLog: string; codexHome: string; codexDb: string; antigravityDb: string;
  /** Optional Antigravity `~/.gemini/antigravity/annotations` folder (primary `.pbtxt` title source). */
  antigravityAnnotations?: string;
  /** Optional Antigravity `~/.gemini/antigravity/brain` folder: each chat's own record is inside it. */
  antigravityBrain?: string;
  /** Optional Codex `~/.codex/session_index.jsonl` lock-free title index. */
  codexIndex?: string;
  /** Claude's `~/.claude/sessions`: one `<pid>.json` per running program. Without it nothing is said about programs. */
  sessions?: string;
}

/** Nothing written for this long is not working, whatever its last line says (a closed program writes no ending). */
export const QUIET_MS = 30 * 60_000;
const HOURS = 48, HOURS_MAX = 24 * 30, LIMIT = 40, LIMIT_MAX = 200;
const HEADS = [64 << 10, 1 << 20], TAILS = [64 << 10, 1 << 20, 8 << 20], CHUNK = 1 << 20;
const SESSION = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter((x): x is Obj => !!obj(x)) : []);
const parse = (s: string): Obj | null => { try { return obj(JSON.parse(s)); } catch { return null; } };
const names = (d: string): string[] => { try { return readdirSync(d); } catch { return []; } };
const stat = (f: string) => { try { return statSync(f); } catch { return null; } };
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const time = (v: unknown): number => { const t = typeof v === "string" ? Date.parse(v) : NaN; return Number.isFinite(t) ? t : 0; };
const last = (p: string) => p.replace(/[\\/]+$/, "").split(/[\\/]/).pop() ?? "";

export function chatDirsFor(lanesFile: string): ChatDirs {
  const home = homedir(), local = process.env.LOCALAPPDATA || join(home, "AppData", "Local"), packages = join(local, "Packages");
  const roaming = [process.env.APPDATA || join(home, "AppData", "Roaming"), ...names(packages).filter((n) => /^(?:AnthropicPBC\.)?Claude_/i.test(n)).map((n) => join(packages, n, "LocalCache", "Roaming"))];
  const { pleo, projects } = watchDirsFor(lanesFile), codexHome = join(home, ".codex");
  const agyHome = join(home, ".gemini", "antigravity");
  return {
    projects, sessions: sessionsBeside(projects), desktop: roaming.map((r) => join(r, "Claude", "claude-code-sessions")), neonLog: join(pleo, "handovers", "neon-prompts.json"),
    codexHome, codexDb: join(codexHome, "state_5.sqlite"), codexIndex: join(codexHome, "session_index.jsonl"),
    antigravityDb: join(agyHome, "conversation_summaries.db"), antigravityAnnotations: join(agyHome, "annotations"), antigravityBrain: join(agyHome, "brain"),
  };
}

/* ------------------------------------------------------------ is its program still there */

/** Is this program running. One Windows will not let us ask about is running. */
export function pidAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === "EPERM"; }
}
/** A session with no program on the list is taken as ended only after this long quiet: one starting or ending has none for a moment. */
export const GONE_MS = 2 * 60_000;
export const sessionsBeside = (projects: string) => join(dirname(projects), "sessions");
export interface ClaudeRun { pid: number; alive: boolean; startedAt: number }
/**
 * Every session with a `<pid>.json` in Claude's own folder. A program that ends takes its file away; one that crashed leaves it,
 * and its pid is dead. Null when that cannot be told: no such folder, or a running program's file caught half written.
 */
export function claudeRuns(dir: string | undefined, alive: (pid: number) => boolean = pidAlive): Map<string, ClaudeRun> | null {
  if (!dir || !stat(dir)?.isDirectory()) return null;
  const out = new Map<string, ClaudeRun>();
  for (const n of names(dir)) {
    const pid = Number(/^(\d+)\.json$/.exec(n)?.[1]);
    if (!pid) continue;
    const up = alive(pid);
    let j: Obj | null = null;
    try { j = parse(readFileSync(join(dir, n), "utf8")); } catch { /* gone since, or being written */ }
    if (!j) { if (up) return null; continue; }
    const session = str(j.sessionId);
    if (session && (up || !out.has(session))) out.set(session, { pid, alive: up, startedAt: typeof j.startedAt === "number" ? j.startedAt : 0 });
  }
  return out;
}

/* ------------------------------------------------------------ words that may be shown */

/** One message at most: past this it is cut, and says so. */
export const TEXT_MAX = 100_000;
const shown = (s: string) => (s.length > TEXT_MAX ? `${maskKeys(s.slice(0, TEXT_MAX))}\n\n(The rest of this very long message is left out here.)` : maskKeys(s));
/** Without the app's own notes, found by hand: a search pattern slows down badly on many that never close. */
function withoutReminders(s: string): string {
  const A = "<system-reminder>", Z = "</system-reminder>"; let out = "", at = 0;
  for (;;) {
    const a = s.indexOf(A, at), z = a < 0 ? -1 : s.indexOf(Z, a);
    if (z < 0) return out + s.slice(at);
    out += s.slice(at, a); at = z + Z.length;
  }
}
/** What a person or Neon wrote: without what the app put around it. Empty when nothing of it was theirs. */
function promptWords(s: string): string {
  let t = withoutReminders(s).trim();
  const cmd = /^<command-(?:name|message)>/.test(t) ? t.match(/<command-name>\s*([^<]+)/)?.[1]?.trim() : "";
  if (cmd) t = `${cmd} ${t.match(/<command-args>([\s\S]*?)<\/command-args>/)?.[1] ?? ""}`.trim();
  if (/^<(?:system-reminder|task-notification|local-command-\w+|command-\w+|environment_context|user_instructions|turn_aborted|permissions|skill)\b/.test(t)) return "";
  if (/^\[Request interrupted by user/.test(t) || /^# AGENTS\.md instructions/.test(t) || /^Caveat: The messages below/.test(t)) return "";
  return t;
}
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();
const cut = (s: string, max: number) => clipCodePoints(s, max);
/** A name made of a prompt's first words, without its marks or the standing reminder many of Neon's open with. */
const firstWords = (s: string) => cut(oneLine(maskKeys(s.slice(0, 2000)).replace(/^\s*Reminder:[^\n]*\n+(?=\s*\S)/i, "").replace(/^[\s>#*"“-]+/gm, "").replace(/\*\*|`/g, "")), 80);
const named = (s: string) => cut(oneLine(maskKeys(s.slice(0, 2000))), 240);

/* ------------------------------------------------------------ one line of a Claude transcript */

const blocks = (row: Obj): Obj[] => { const c = obj(row.message)?.content; return typeof c === "string" ? [{ type: "text", text: c }] : list(c); };
/** The words of a prompt line, or "" when the line is a tool's answer or the app's own note. */
function promptOf(row: Obj): string {
  if (row.isSidechain === true) return "";
  if (row.type === "attachment") {
    /* What J typed while the chat was busy is kept as an attachment. */
    const a = obj(row.attachment);
    if (a?.type !== "queued_command" || a.isMeta === true) return "";
    return promptWords(typeof a.prompt === "string" ? a.prompt : list(a.prompt).map((b) => str(b.text)).filter(Boolean).join("\n\n"));
  }
  if (row.type !== "user" || row.isMeta === true || row.isCompactSummary === true || row.isVisibleInTranscriptOnly === true) return "";
  const own = blocks(row).filter((b) => b.type !== "tool_result");
  const words = own.filter((b) => b.type === "text").map((b) => promptWords(str(b.text))).filter(Boolean).join("\n\n");
  return words || (own.some((b) => b.type === "image") ? "(a picture)" : "");
}
type Bare = Omit<ChatItem, "key">;
const TOOL_MAX = 4000;
/** Formats tool details for All chats: line 1 is the summary shown collapsed, remaining lines show the full command/args when expanded. */
function toolBody(head: string, detail: string): string {
  const h = cut(oneLine(maskKeys(head.slice(0, 2000))), 160);
  const d = detail.trim() ? maskKeys(detail.trim().slice(0, TOOL_MAX)) + (detail.trim().length > TOOL_MAX ? "\n…(truncated)" : "") : "";
  if (!d) return h;
  if (!h) return d;
  return oneLine(d) === h ? h : `${h}\n${d}`;
}
function formatArgsObj(a: Obj, decode: (v: unknown) => string): string {
  const parts: string[] = [];
  for (const [k, raw] of Object.entries(a)) {
    if (k === "toolSummary" || raw === undefined || raw === null || raw === "") continue;
    const v = decode(raw);
    if (!v) continue;
    parts.push(v.includes("\n") ? `${k}:\n${v}` : `${k}: ${v}`);
  }
  return parts.join("\n");
}
function claudeToolText(name: string, input: Obj): string {
  const head = toolWords(name, input);
  const cmd = str(input.command) || str(input.cmd);
  if (cmd) return toolBody(head || cmd, cmd);
  const path = str(input.file_path) || str(input.path);
  if (path && (str(input.old_string) || str(input.new_string))) {
    const body = [`File: ${path}`, str(input.old_string) ? `--- old\n${str(input.old_string)}` : "", str(input.new_string) ? `+++ new\n${str(input.new_string)}` : ""].filter(Boolean).join("\n");
    return toolBody(head || path, body);
  }
  if (path) {
    const extra = formatArgsObj(input, (v) => (typeof v === "string" ? v : JSON.stringify(v)));
    return toolBody(head || path, extra);
  }
  const extra = formatArgsObj(input, (v) => (typeof v === "string" ? v : JSON.stringify(v)));
  return toolBody(head || name, extra);
}
function claudeItems(line: string, failed: Set<string>): Bare[] {
  const row = parse(line), at = time(row?.timestamp), out: Bare[] = [];
  if (!row || row.isSidechain === true) return out;
  if (row.type === "assistant") {
    for (const b of blocks(row)) {
      if (b.type === "text" && str(b.text).trim()) out.push({ at, who: "agent", text: shown(str(b.text).trim()), tool: null, failed: row.isApiErrorMessage === true });
      else if (b.type === "tool_use" && typeof b.name === "string") out.push({ at, who: "tool", text: claudeToolText(b.name, obj(b.input) ?? {}), tool: b.name.replace(/^mcp__.*?__/, ""), failed: failed.has(str(b.id)) });
    }
    return out;
  }
  if (row.type === "user") for (const b of blocks(row)) if (b.type === "tool_result" && b.is_error === true) failed.add(str(b.tool_use_id));
  const words = promptOf(row);
  if (words) out.push({ at, who: "prompt", text: shown(words), tool: null, failed: false });
  return out;
}
/** Most of a transcript is the app's own bookkeeping, some of it megabytes a line: told by its first letters, never parsed. */
const claudeLine = (head: string) => !head.startsWith('{"type":"') || /^\{"type":"(?:user|assistant|attachment)"/.test(head);

/* ------------------------------------------------------------ Antigravity's own record */

const brainOf = (dirs: ChatDirs) => dirs.antigravityBrain ?? join(dirname(dirs.antigravityDb), "brain");
export const antigravityBrain = () => join(homedir(), ".gemini", "antigravity", "brain");
/** A chat's record, only when it really is inside Antigravity's own folder. */
export function antigravityTranscript(brain: string, session: string): string | null {
  if (!SESSION.test(session)) return null;
  try {
    const file = realpathSync(join(brain, session, ".system_generated", "logs", "transcript.jsonl"));
    return file.startsWith(realpathSync(brain) + sep) && statSync(file).isFile() ? file : null;
  } catch { return null; }
}
const geminiFile = (dirs: ChatDirs, session: string) => antigravityTranscript(brainOf(dirs), session);
const GEMINI_TOOLS: Record<string, string> = { run_command: "Ran a command", read_file: "Read a file", write_file: "Wrote a file", edit_file: "Edited a file", update_steps: "Updated its steps" };
/** Formats an Antigravity tool call with its real command/path/edits so expanding reveals the full depth (keys masked). */
function geminiToolText(c: Obj): string {
  const tool = str(c.name), a = obj(c.args) ?? {};
  const summary = geminiArg(a.toolSummary);
  if (tool === "run_command") {
    const cmd = geminiArg(a.CommandLine);
    const head = summary && cmd ? `${summary} — ${oneLine(cmd)}` : summary || oneLine(cmd) || "Ran a command";
    const detail = [summary ? `# ${summary}` : "", cmd].filter(Boolean).join("\n");
    return toolBody(head, detail);
  }
  if (tool === "read_file") {
    const p = geminiArg(a.Path), s = geminiArg(a.StartLine), e = geminiArg(a.EndLine);
    const range = s || e ? ` (L${s || 1}-${e || "end"})` : "";
    const head = p ? `${last(p)}${range}` : "Read a file";
    return toolBody(head, p ? `${p}${range}` : "");
  }
  if (tool === "edit_file") {
    const p = geminiArg(a.Path), t = geminiArg(a.Target), r = geminiArg(a.Replacement), editsRaw = geminiArg(a.Edits);
    const head = p ? `${last(p)}${editsRaw ? " (multi-edit)" : ""}` : "Edited a file";
    const detail = [p ? `File: ${p}` : "", t ? `--- target\n${t}` : "", r ? `+++ replacement\n${r}` : "", !t && editsRaw ? editsRaw : ""].filter(Boolean).join("\n");
    return toolBody(head, detail);
  }
  if (tool === "write_file") {
    const p = geminiArg(a.Path), content = geminiArg(a.Content);
    const lines = content ? content.split("\n").length : 0;
    const head = p ? `${last(p)}${lines ? ` (${lines} lines)` : ""}` : "Wrote a file";
    const detail = [p ? `File: ${p}` : "", content].filter(Boolean).join("\n");
    return toolBody(head, detail);
  }
  const detail = formatArgsObj(a, geminiArg);
  const firstVal = summary || geminiArg(a.query) || geminiArg(a.Role) || geminiArg(a.Action) || geminiArg(a.Prompt) || geminiArg(a.Path);
  const head = firstVal ? oneLine(firstVal) : GEMINI_TOOLS[tool] ?? tool.replace(/_/g, " ");
  return toolBody(head, detail);
}
/** Prompts, the agent's words and detailed tool steps (command, path, edits — never thinking, raw answers or secrets). */
function geminiItems(line: string): Bare[] {
  const row = parse(line), at = time(row?.created_at), content = str(row?.content).trim();
  if (row?.type === "USER_INPUT" && row.source === "USER_EXPLICIT") {
    /* The words sit in a tag, with the time and the settings in tags of their own after it. */
    const words = promptWords(content.match(/<USER_REQUEST>([\s\S]*)<\/USER_REQUEST>/)?.[1] ?? content.replace(/<(ADDITIONAL_METADATA|USER_SETTINGS_CHANGE)>[\s\S]*?<\/\1>/g, ""));
    return words ? [{ at, who: "prompt", text: shown(words), tool: null, failed: false }] : [];
  }
  if (row?.type !== "PLANNER_RESPONSE" || row.source !== "MODEL") return [];
  const out: Bare[] = content ? [{ at, who: "agent", text: shown(content), tool: null, failed: row.status === "ERROR" }] : [];
  const calls = list(row.tool_calls);
  const focus = calls.filter((c) => str(c.name) === "update_focus").map((c) => statusWords(geminiArg(obj(c.args)?.focus))).find(Boolean) || "";
  for (const c of calls) {
    const tool = str(c.name);
    /* Its focus line is a caption for the calls beside it, not a tool. */
    if (tool && tool !== "update_focus") out.push({ at, who: "tool", text: geminiToolText(c), tool, failed: false, ...(focus ? { focus } : {}) });
  }
  return out;
}
const geminiLine = (head: string) => !head.startsWith('{"step_index":') || /"type":"(?:USER_INPUT|PLANNER_RESPONSE)"/.test(head);

/* ------------------------------------------------------------ Codex's own record */

const CODEX_TOOLS: Record<string, string> = { exec: "Ran a command", exec_command: "Ran a command", shell: "Ran a command", wait: "Waited for a command", write_stdin: "Typed into a command", apply_patch: "Changed files", update_plan: "Updated its plan", view_image: "Looked at a picture" };
function codexToolText(tool: string, p: Obj): string {
  const rawArgs = typeof p.arguments === "string" ? parse(p.arguments) : obj(p.arguments);
  const rawInput = typeof p.input === "string" ? p.input : rawArgs ? "" : str(p.arguments);
  if (rawArgs) {
    const cmd = str(rawArgs.cmd) || str(rawArgs.command) || (Array.isArray(rawArgs.command) ? rawArgs.command.map(String).join(" ") : "");
    if (cmd) {
      const wd = str(rawArgs.workdir) || str(rawArgs.cwd);
      return toolBody(cmd, wd ? `cwd: ${wd}\n${cmd}` : cmd);
    }
    const patch = str(rawArgs.patch) || str(rawArgs.input);
    if (tool === "apply_patch" && patch) {
      const files = [...patch.matchAll(/^\*\*\* (?:Update|Add|Delete) File:\s*(.+)$/gm)].map((m) => last(m[1]!.trim()));
      return toolBody(files.length ? `Patched ${files.join(", ")}` : CODEX_TOOLS[tool]!, patch);
    }
    const detail = formatArgsObj(rawArgs, (v) => (typeof v === "string" ? v : JSON.stringify(v)));
    const head = str(rawArgs.path) || str(rawArgs.query) || str(rawArgs.explanation) || CODEX_TOOLS[tool] || tool.replace(/_/g, " ");
    return toolBody(head, detail);
  }
  if (rawInput.trim()) {
    if (tool === "apply_patch") {
      const files = [...rawInput.matchAll(/^\*\*\* (?:Update|Add|Delete) File:\s*(.+)$/gm)].map((m) => last(m[1]!.trim()));
      return toolBody(files.length ? `Patched ${files.join(", ")}` : CODEX_TOOLS[tool]!, rawInput);
    }
    return toolBody(oneLine(rawInput), rawInput);
  }
  return CODEX_TOOLS[tool] ?? cut(tool.replace(/_/g, " "), 80);
}
function codexItems(line: string): Bare[] {
  const row = parse(line), p = row?.type === "response_item" ? obj(row.payload) : null, at = time(row?.timestamp);
  if (!p) return [];
  if (p.type === "message" && (p.role === "user" || p.role === "assistant")) {
    const parts = list(p.content).map((b) => (p.role === "user" ? promptWords(str(b.text)) : str(b.text).trim())).filter(Boolean);
    return parts.length ? [{ at, who: p.role === "user" ? "prompt" : "agent", text: shown(parts.join("\n\n")), tool: null, failed: false }] : [];
  }
  if (/_call$/.test(str(p.type))) {
    const tool = str(p.name) || str(p.type).replace(/_call$/, "");
    return [{ at, who: "tool", text: codexToolText(tool, p), tool, failed: p.status === "failed" || p.status === "incomplete" }];
  }
  return [];
}
const codexLine = (head: string) => head.includes('"type":"response_item"');

/* ------------------------------------------------------------ files, read in parts */

function part(fd: number, from: number, size: number): Buffer {
  const buf = Buffer.alloc(Math.max(0, size));
  let got = 0;
  while (got < buf.length) { const n = readSync(fd, buf, got, buf.length - got, from + got); if (!n) break; got += n; }
  return buf.subarray(0, got);
}
/** Whole lines going back from `end`: `see` gets each with the byte it starts at, and says when to stop. */
function backwards(fd: number, end: number, see: (line: Buffer, at: number) => boolean): void {
  let pos = end, carry: Buffer = Buffer.alloc(0), step = CHUNK;
  while (pos > 0) {
    const n = Math.min(step, pos), buf = Buffer.concat([part(fd, pos - n, n), carry]);
    pos -= n;
    let stop = buf.length;
    for (;;) {
      const nl = stop > 0 ? buf.lastIndexOf(10, stop - 1) : -1;
      if (nl < 0) break;
      if (nl + 1 < stop && see(buf.subarray(nl + 1, stop), pos + nl + 1)) return;
      stop = nl;
    }
    /* One line longer than a step (a picture): bigger steps, so it is not copied over and over. */
    step = stop === buf.length ? step * 2 : CHUNK;
    carry = buf.subarray(0, stop);
  }
  if (carry.length) see(carry, 0);
}
const headOf = (b: Buffer) => b.toString("latin1", 0, Math.min(b.length, 200));

/* ------------------------------------------------------------ the status line: what a chat does now */

export const STATUS_MAX = 120;
/** A chat quiet for longer than this has no status line: what it did then is not news. */
export const STATUS_RECENT_MS = 2 * 3_600_000;
/** The end of the file is enough, unless one big answer of a tool fills it: then one wider look. */
const STATUS_TAILS = [16 << 10, 256 << 10], TURN_BACK = 8 << 20;
/** Masked before it is cut, so no half of a key is left; paths and long ids go too. */
const statusWords = (s: string) => clipCodePoints(oneLine(plainWords(maskKeys(s.slice(0, 2000)))), STATUS_MAX);
const firstLine = (s: string) => s.split("\n").map((l) => l.replace(/^[\s>#*•-]+/, "").replace(/\*\*|`/g, "").trim()).find(Boolean) ?? "";
/** Antigravity writes each argument as JSON inside a string: `"\"Check the build\""`. */
function geminiArg(v: unknown): string {
  const s = str(v).trim();
  if (!s.startsWith('"')) return s;
  try { return str(JSON.parse(s)).trim(); } catch { return s.replace(/^"|"$/g, ""); }
}
const GEMINI_FILES: Record<string, string> = { read_file: "Reading", write_file: "Writing", edit_file: "Editing" };
function geminiToolStatus(c: Obj): string {
  const tool = str(c.name), a = obj(c.args) ?? {}, said = geminiArg(a.toolSummary);
  if (said) return said;
  const file = last(geminiArg(a.Path));
  if (GEMINI_FILES[tool]) return file ? `${GEMINI_FILES[tool]} ${file}` : GEMINI_TOOLS[tool] ?? "Editing a file";
  return tool === "run_command" ? "Running a command" : GEMINI_TOOLS[tool] ?? tool.replace(/_/g, " ");
}
/** Its focus is what it says it is doing; else its newest tool; else its newest words. */
function geminiStatus(lines: string[]): string {
  let tool = "", words = "";
  for (let k = lines.length - 1; k >= 0; k--) {
    const row = geminiLine(lines[k]!.slice(0, 200)) ? parse(lines[k]!) : null;
    if (row?.type !== "PLANNER_RESPONSE" || row.source !== "MODEL") continue;
    const calls = list(row.tool_calls).reverse();
    const focus = calls.filter((c) => c.name === "update_focus").map((c) => statusWords(geminiArg(obj(c.args)?.focus))).find(Boolean);
    if (focus) return focus;
    tool ||= calls.filter((c) => c.name !== "update_focus" && str(c.name)).map((c) => statusWords(geminiToolStatus(c))).find(Boolean) ?? "";
    words ||= statusWords(firstLine(str(row.content)));
  }
  return tool || words;
}
const turnOver = (row: Obj | null) => row?.type === "PLANNER_RESPONSE" && row.source === "MODEL" && row.status === "DONE" && !list(row.tool_calls).length;
/** When a chat that ended its turn by setting a timer wakes. 0 while it works, and when the turn set no timer. */
function geminiWakesAt(lines: string[]): number {
  let over = false;
  for (let k = lines.length - 1; k >= 0; k--) {
    const row = parse(lines[k]!);
    if (!row) continue;
    if (!over) { if (!turnOver(row)) return 0; over = true; continue; }
    if (row.type === "USER_INPUT" || row.type === "SYSTEM_MESSAGE" || turnOver(row)) return 0;
    const timer = list(row.tool_calls).find((c) => c.name === "schedule"), sec = timer ? Number(geminiArg(obj(timer.args)?.DurationSeconds)) : 0;
    if (sec > 0) return time(row.created_at) + sec * 1000;
  }
  return 0;
}
/** The newest thing it did or said. */
function newestStatus(lines: string[], items: (line: string) => Bare[]): string {
  for (let k = lines.length - 1; k >= 0; k--) {
    const said = items(lines[k]!).reverse().filter((i) => i.who !== "prompt").map((i) => statusWords(firstLine(i.text))).find(Boolean);
    if (said) return said;
  }
  return "";
}
const itemsOf = (app: ChatApp, line: string): Bare[] => (app === "claude" ? claudeItems(line, new Set()) : app === "codex" ? codexItems(line) : geminiItems(line));
const wantedOf: Record<ChatApp, (head: string) => boolean> = { claude: (h) => claudeLine(h), codex: (h) => codexLine(h), antigravity: (h) => geminiLine(h) };

export interface LiveStatus { statusLine: string; /** When its newest line was written. */ at: number; /** When its present turn was asked for; 0 when not found. */ turnAt: number; /** When the timer it set at the end of its turn goes off; 0 when it set none. */ wakesAt?: number }
const statuses = new Map<string, LiveStatus & { key: string; size: number }>();
/** What a transcript's end says it does now, read again only when the file changes. Null when it cannot be read. */
export function statusOf(app: ChatApp, file: string): LiveStatus | null {
  const st = stat(file), had = statuses.get(file);
  if (!st?.isFile()) return null;
  const key = `${st.size}:${st.mtimeMs}`;
  if (had?.key === key) return had;
  let fd: number | null = null;
  try {
    fd = openSync(file, "r");
    let statusLine = "", at = 0, wakesAt = 0;
    for (const want of STATUS_TAILS) {
      const from = Math.max(0, st.size - want), lines = part(fd, from, st.size - from).toString("utf8").split("\n");
      if (from) lines.shift();
      for (let k = lines.length - 1; k >= 0 && !at; k--) { const row = parse(lines[k]!); at = time(row?.timestamp) || time(row?.created_at); }
      statusLine = app === "antigravity" ? geminiStatus(lines) : newestStatus(lines.filter((l) => wantedOf[app](l.slice(0, 200))), (l) => itemsOf(app, l));
      if (app === "antigravity") wakesAt = geminiWakesAt(lines);
      if (statusLine || !from) break;
    }
    /* The turn's start is looked for once, then only in what was written since. */
    const since = had && st.size >= had.size ? had.size : 0;
    let turnAt = 0, oldest = 0;
    backwards(fd, st.size, (line, pos) => {
      /* A timer or a message wakes an Antigravity chat with no prompt: its turn began just after the last one ended. */
      if (app === "antigravity") {
        const row = parse(line.toString("utf8"));
        if (oldest && turnOver(row)) { turnAt = oldest; return true; }
        oldest = time(row?.created_at) || oldest;
      }
      if (wantedOf[app](headOf(line))) turnAt = itemsOf(app, line.toString("utf8")).find((i) => i.who === "prompt")?.at ?? 0;
      return !!turnAt || pos < since || st.size - pos > TURN_BACK;
    });
    return kept(statuses, file, { key, size: st.size, statusLine, at: at ? Math.min(at, Math.round(st.mtimeMs)) : Math.round(st.mtimeMs), turnAt: turnAt || (since ? had!.turnAt : 0), wakesAt }, 1000);
  } catch { return had ?? null; } finally { if (fd !== null) closeSync(fd); }
}
/** The tokens one line says its chat holds: all that step read (the kept part too) and wrote. 0 when it says none. */
function tokensIn(app: ChatApp, line: string): number {
  if (!line.includes(app === "claude" ? '"usage"' : app === "codex" ? '"token_count"' : '"input_tokens"')) return 0;
  const row = parse(line);
  if (!row) return 0;
  if (app === "codex") { const p = obj(row.payload); return p?.type === "token_count" ? num(obj(obj(p.info)?.last_token_usage)?.total_tokens) : 0; }
  if (app === "claude" && (row.type !== "assistant" || row.isSidechain === true)) return 0;
  const u = app === "claude" ? obj(obj(row.message)?.usage) : row.source === "MODEL" ? row : null;
  return u ? num(u.input_tokens) + num(u.cache_creation_input_tokens) + num(u.cache_read_input_tokens) + num(u.cache_read_tokens) + num(u.output_tokens) : 0;
}
const tokenCounts = new Map<string, { key: string; tokens: number }>();
/** Read again only when the file changes. */
export function tokensOf(app: ChatApp, file: string): number {
  const st = stat(file), had = tokenCounts.get(file);
  if (!st?.isFile()) return 0;
  const key = `${st.size}:${st.mtimeMs}`;
  if (had?.key === key) return had.tokens;
  let fd: number | null = null, tokens = 0;
  try {
    fd = openSync(file, "r");
    for (const want of TAILS.slice(0, 2)) {
      const from = Math.max(0, st.size - want), lines = part(fd, from, st.size - from).toString("utf8").split("\n");
      if (from) lines.shift();
      for (let k = lines.length - 1; k >= 0 && !tokens; k--) tokens = tokensIn(app, lines[k]!);
      if (tokens || !from) break;
    }
  } catch { return had?.tokens ?? 0; } finally { if (fd !== null) closeSync(fd); }
  return kept(tokenCounts, file, { key, tokens: tokens || (had?.tokens ?? 0) }, 3000).tokens;
}
/** The chat with its tokens, and its status line when it works or was heard from lately. */
function withStatus(chat: AgentChat | null, file: () => string | null, now: number): AgentChat | null {
  const at = chat ? file() : null, held = chat && at ? tokensOf(chat.app, at) : 0;
  const c = chat && held ? { ...chat, contextTokens: held } : chat;
  if (!c || (c.state !== "working" && now - c.at > STATUS_RECENT_MS)) return c;
  const s = at ? statusOf(c.app, at) : null;
  if (!s) return c;
  /* A minute's grace: past that the timer did not wake it, and it is shown as it was. */
  if (c.state === "working" && s.wakesAt && now < s.wakesAt + 60_000) return { ...c, wakesAt: s.wakesAt, statusLine: `Asleep, checks again at ${new Date(s.wakesAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` };
  return { ...c, ...(s.statusLine ? { statusLine: s.statusLine } : {}), ...(c.state === "working" && s.turnAt ? { elapsedSec: Math.max(0, Math.round((now - s.turnAt) / 1000)) } : {}) };
}

/* ------------------------------------------------------------ the list: each file's head and tail */

type Ending = "over" | "open" | "failed" | "stopped" | "";
interface Head { startedAt: number; cwd: string; entry: string; prompt: string; custom: string; summary: string }
/** `at`: when something last happened in the chat. The app touches old files for its own notes, so the file's time says too much. */
interface Tail { custom: string; summary: string; model: string; effort: string; ending: Ending; at: number }
export interface Facts extends Head, Tail { key: string; size: number; at: number }
const facts = new Map<string, Facts>(), endings = new Map<string, { key: string; ending: Ending }>();
function kept<V>(map: Map<string, V>, key: string, v: V, max: number): V {
  map.delete(key); map.set(key, v);
  if (map.size > max) map.delete(map.keys().next().value!);
  return v;
}

function readHead(fd: number, size: number): Head {
  const h: Head = { startedAt: 0, cwd: "", entry: "", prompt: "", custom: "", summary: "" };
  for (const want of HEADS) {
    const lines = part(fd, 0, Math.min(want, size)).toString("utf8").split("\n");
    if (want < size) lines.pop();
    for (const l of lines) {
      if (l.startsWith('{"type":"custom-title"')) { h.custom = str(parse(l)?.customTitle) || h.custom; continue; }
      if (l.startsWith('{"type":"summary"')) { h.summary = str(parse(l)?.summary) || h.summary; continue; }
      if (!claudeLine(l)) { h.startedAt ||= time(l.match(/"timestamp":"([^"]{10,40})"/)?.[1]); continue; }
      const row = parse(l);
      if (!row) continue;
      h.startedAt ||= time(row.timestamp); h.cwd ||= str(row.cwd); h.entry ||= str(row.entrypoint);
      h.prompt ||= promptOf(row).slice(0, 2000);
      if (h.prompt && h.cwd && h.entry && h.startedAt) return h;
    }
    if (want >= size) break;
  }
  return h;
}
function readTail(fd: number, size: number): Tail {
  let t: Tail = { custom: "", summary: "", model: "", effort: "", ending: "", at: 0 };
  for (const want of TAILS) {
    const from = Math.max(0, size - want), lines = part(fd, from, size - from).toString("utf8").split("\n");
    if (from) lines.shift();
    t = { custom: "", summary: "", model: "", effort: "", ending: "", at: 0 };
    let printed = false;
    for (let k = lines.length - 1; k >= 0 && !(t.custom && t.model && t.ending); k--) {
      const l = lines[k]!;
      if (!t.custom && l.startsWith('{"type":"custom-title"')) { t.custom = str(parse(l)?.customTitle); continue; }
      if (!t.summary && l.startsWith('{"type":"summary"')) { t.summary = str(parse(l)?.summary); continue; }
      if (!claudeLine(l)) { if (!t.at && !l.startsWith('{"type":"system"')) t.at = time(l.slice(0, 400).match(/"timestamp":"([^"]{10,40})"/)?.[1]); continue; }
      if (t.model && t.ending) continue;
      const row = parse(l), m = obj(row?.message);
      if (row && row.type !== "system") t.at ||= time(row.timestamp);
      if (!row || row.isSidechain === true) continue;
      if (row.type === "assistant") {
        const model = str(m?.model);
        if (!t.model && model && model !== "<synthetic>") { t.model = model; t.effort = str(row.effort); }
        t.ending ||= row.isApiErrorMessage === true ? "failed" : m?.stop_reason === "end_turn" || m?.stop_reason === "stop_sequence" ? "over" : "open";
      } else if (row.type === "user" && row.isMeta !== true && !t.ending) {
        const bs = blocks(row), said = str(bs.find((b) => b.type === "text")?.text).trim();
        if (bs.some((b) => /^\[Request interrupted by user/.test(str(b.text)))) { t.ending = "stopped"; continue; }
        /* The app's own notes are no new step: a summary, a background job's word, a local command's print and the command that printed it. */
        if (!bs.some((b) => b.type === "tool_result") && !promptOf(row)) { printed ||= said.startsWith("<local-command-"); continue; }
        if (printed && /^<command-(?:name|message)>/.test(said)) { printed = false; continue; }
        t.ending = "open";
      }
    }
    if ((t.model && t.ending) || !from) break;
  }
  return t;
}
/** The newest transcript of a session: one resumed from another folder has a second file. */
export function newestTranscript(projects: string, session: string): string | null {
  if (!SESSION.test(session)) return null;
  let best: { file: string; at: number } | null = null;
  for (const d of names(projects)) { const file = join(projects, d, `${session}.jsonl`), at = stat(file)?.mtimeMs ?? 0; if (at > (best?.at ?? 0)) best = { file, at }; }
  return best?.file ?? null;
}
/** What a transcript's head and tail say, read again only when its size or time changes. A last line still being written is skipped. */
export function factsOf(file: string): Facts | null {
  const st = stat(file);
  if (!st?.isFile()) return null;
  const key = `${st.size}:${st.mtimeMs}`, had = facts.get(file);
  if (had?.key === key) return had;
  let fd: number | null = null;
  try {
    fd = openSync(file, "r");
    /* A transcript only grows, so a head that was whole once stays right. */
    const head = had && st.size >= had.size && had.prompt && had.entry ? { startedAt: had.startedAt, cwd: had.cwd, entry: had.entry, prompt: had.prompt, custom: had.custom, summary: had.summary } : readHead(fd, st.size);
    const tail = readTail(fd, st.size);
    return kept(facts, file, { ...head, ...tail, custom: tail.custom || head.custom, summary: tail.summary || head.summary, key, size: st.size, at: Math.round(tail.at ? Math.min(tail.at, st.mtimeMs) : st.mtimeMs), startedAt: head.startedAt || Math.round(st.birthtimeMs) }, 4000);
  } catch { return had ?? null; } finally { if (fd !== null) closeSync(fd); }
}

/* ------------------------------------------------------------ names: the desktop app's, Neon's log */

interface Desk { id: string; cli: string; title: string; effort: string; key: string; at: number }
const desks = new Map<string, Desk>();
/** The app's own files are near a MB each and there are hundreds: one last written a day before `since` belongs to no chat asked for, so it is left unread. */
function desktopChats(roots: string[], since: number): Map<string, Desk> {
  const by = new Map<string, Desk>();
  for (const root of roots) for (const a of names(root)) for (const b of names(join(root, a))) for (const n of names(join(root, a, b))) {
    if (!/^local_[\w-]+\.json$/.test(n)) continue;
    const f = join(root, a, b, n), st = stat(f);
    if (!st) continue;
    const key = `${st.size}:${st.mtimeMs}`;
    let d = desks.get(f);
    if (d?.key !== key) {
      if (st.mtimeMs < since - 24 * 3_600_000) continue;
      let j: Obj | null = null;
      try { j = parse(readFileSync(f, "utf8")); } catch { /* being written: what it said before stands */ }
      if (j) {
        const act = typeof j.lastActivityAt === "number" && Number.isFinite(j.lastActivityAt) && j.lastActivityAt > 0 ? j.lastActivityAt : st.mtimeMs;
        d = kept(desks, f, { id: str(j.sessionId), cli: str(j.cliSessionId), title: str(j.title).trim(), effort: str(j.effort), key, at: act }, 6000);
      }
    }
    if (d?.cli && (by.get(d.cli)?.at ?? -1) <= d.at) by.set(d.cli, d);
  }
  deskHad = { roots: roots.join("|"), madeAt: Date.now(), since, by };
  return by;
}
/** For one chat's page, asked every few seconds: the last walk of those hundreds of files serves for ten, when it reached back far enough. */
let deskHad: { roots: string; madeAt: number; since: number; by: Map<string, Desk> } | null = null;
const deskNear = (roots: string[], since: number): Map<string, Desk> =>
  deskHad && deskHad.roots === roots.join("|") && Date.now() - deskHad.madeAt < 10_000 && deskHad.since <= since ? deskHad.by : desktopChats(roots, since);

interface Neon { at: number; ended: number; code: string; role: string; state: string; session: string; start: string }
let neonHad: { key: string; items: Neon[] } = { key: "", items: [] };
const startOf = (s: string) => oneLine(s.slice(0, 1200)).slice(0, 200);
function neonItems(file: string): Neon[] {
  const st = stat(file), key = st ? `${file}:${st.size}:${st.mtimeMs}` : "";
  if (!st) return [];
  if (neonHad.key === key) return neonHad.items;
  try {
    const items = list(obj(JSON.parse(readFileSync(file, "utf8")))?.items).map((i): Neon => ({
      at: time(i.at), ended: time(i.finishedAt) || time(i.completedAt), code: str(i.code).trim(), role: str(i.role).trim(), state: str(i.status) || str(i.state), session: str(i.sessionId), start: startOf(str(i.prompt)),
    })).sort((a, b) => b.at - a.at);
    neonHad = { key, items };
  } catch { /* half written: the last good read stands */ }
  return neonHad.items;
}
/** Neon's entry for a chat: by session, else begun within two minutes with the same prompt, else with its code in the prompt and no other app's agent in its role. */
function neonFor(items: Neon[], session: string, prompt: string, startedAt: number, others: RegExp): Neon | null {
  const own = items.find((i) => i.session === session);
  if (own) return own;
  const near = items.filter((i) => !i.session && Math.abs(startedAt - i.at) < 120_000).sort((a, b) => Math.abs(startedAt - a.at) - Math.abs(startedAt - b.at)), start = startOf(prompt);
  return near.find((i) => i.start && start && (i.start.startsWith(start) || start.startsWith(i.start))) ?? near.find((i) => i.code.length > 3 && prompt.includes(i.code) && !others.test(i.role)) ?? null;
}
const neonName = (n: Neon) => (n.role && n.code && !n.role.includes(n.code) ? `${n.code}: ${n.role}` : n.role || n.code);

/** The first of these that is a name someone gave the chat: never an id or an app's placeholder ("New Chat"). */
const realTitle = (...all: (string | undefined)[]) => all.find((t) => isRealDesktopTitle(t)) ?? "";

const stateOf = (ending: Ending, at: number, now: number): ChatState =>
  ending === "over" ? "done" : ending === "failed" || ending === "stopped" ? ending : ending === "open" ? (now - at < QUIET_MS ? "working" : "stopped") : "unknown";

function claudeChat(session: string, f: Facts, desk: Desk | undefined, neon: Neon[], now: number, runs: ReadonlyMap<string, ClaudeRun> | null): AgentChat | null {
  if (!f.prompt && !f.ending) return null; // opened and never used
  const hidden = f.entry === "sdk-cli" && !desk, n = hidden ? neonFor(neon, session, f.prompt, f.startedAt, /\b(?:astra|codex|gpt)/i) : null;
  const app = realTitle(desk?.title, f.custom, f.summary), fromNeon = n ? neonName(n) : "";
  let state = stateOf(f.ending, f.at, now);
  /* Stopped mid-step and its program is gone: it crashed or was closed. */
  const run = runs?.get(session);
  if (state === "working" && runs && (run ? !run.alive : now - f.at > GONE_MS)) state = "stopped";
  /* Neon's launcher knows how a run ended when the transcript stops mid-step; what was written after that wins. */
  if (n?.ended && f.at < n.ended + 60_000 && state !== "done") state = /error|fail/i.test(n.state) ? "failed" : /done|complete/i.test(n.state) ? "done" : state;
  return {
    id: `claude:${session}`, app: "claude", title: named(app || fromNeon) || firstWords(f.prompt) || "Untitled chat", titleFrom: app ? "app" : fromNeon ? "neon" : "words",
    desktopId: desk?.id || null, startedBy: hidden ? "neon" : desk || f.entry === "claude-desktop" ? "app" : f.entry === "cli" ? "terminal" : "unknown",
    code: named(n?.code ?? "") || null, role: named(n?.role ?? "") || null, model: f.model || null, effort: f.effort || desk?.effort || null, state, startedAt: f.startedAt, at: f.at, folder: last(f.cwd), readable: true, sessionId: session,
  };
}

/* ------------------------------------------------------------ Codex and Antigravity: their own databases, read only */

/** A write-ahead database (byte 18 of its header) with no -wal beside it: its app is shut and nothing holds it. Any other kind keeps its locks in the file itself. */
function atRest(file: string): boolean {
  if (stat(`${file}-wal`)) return false;
  const fd = openSync(file, "r");
  try { const b = Buffer.alloc(20); return readSync(fd, b, 0, 20, 0) === 20 && b[18] === 2; } finally { closeSync(fd); }
}
/** Rows, or none: a missing, locked or changed file only leaves its chats out. */
function rows(file: string, sql: string, ...args: (string | number)[]): Obj[] {
  if (!stat(file)) return [];
  let db: { close(): void } | null = null;
  try {
    const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
    /* With its app shut, a plain read-only open leaves two new files beside the database; "immutable" leaves none. */
    const d = new DatabaseSync(atRest(file) ? `${pathToFileURL(file).href}?immutable=1` : file, { readOnly: true, timeout: 150 });
    db = d;
    return d.prepare(sql).all(...args) as Obj[];
  } catch { return []; } finally { try { db?.close(); } catch { /* already shut */ } }
}
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "bigint" ? Number(v) : 0);

/** Codex's record of a chat, only when it is a real file under its own folder. */
function codexFile(dirs: ChatDirs, path: string): string | null {
  if (!path.endsWith(".jsonl")) return null;
  try { const real = realpathSync(path); return real.toLowerCase().startsWith(realpathSync(dirs.codexHome).toLowerCase() + sep) ? real : null; } catch { return null; }
}
function codexEnding(file: string): Ending {
  const st = stat(file), key = st ? `${st.size}:${st.mtimeMs}` : "", had = endings.get(file);
  if (!st) return "";
  if (had?.key === key) return had.ending;
  let ending: Ending = "", fd: number | null = null;
  try {
    fd = openSync(file, "r");
    backwards(fd, st.size, (line, at) => {
      const h = headOf(line), m = /"type":"(event_msg|response_item)","payload":\{"type":"(\w+)"/.exec(h);
      if (m) ending = m[2] === "task_complete" ? "over" : m[2] === "turn_aborted" ? "stopped" : m[1] === "response_item" || m[2] === "task_started" ? "open" : "";
      return !!ending || st.size - at > TAILS[1]!;
    });
  } catch { return ""; } finally { if (fd !== null) closeSync(fd); }
  return kept(endings, file, { key, ending }, 1000).ending;
}
const CODEX = "SELECT id, rollout_path, created_at, updated_at, source, cwd, title, first_user_message, name, model, reasoning_effort, thread_source FROM threads";
function codexChat(dirs: ChatDirs, r: Obj, neon: Neon[], now: number, codexIndex: ReadonlyMap<string, TitleEntry>): AgentChat | null {
  const session = str(r.id), source = str(r.source);
  /* Its reviewers and helpers are not chats. */
  if (!SESSION.test(session) || source.startsWith("{") || (r.thread_source && r.thread_source !== "user")) return null;
  const file = codexFile(dirs, str(r.rollout_path)), startedAt = num(r.created_at) * 1000, at = num(r.updated_at) * 1000;
  const prompt = str(r.first_user_message), title = str(r.title).trim(), hidden = source === "exec", n = hidden ? neonFor(neon, session, prompt || title, startedAt, /\b(?:opus|fable|sonnet|haiku)/i) : null;
  /* Prefer Codex Desktop's exact sidebar name (`session_index.jsonl` or `threads.name`), the index first: `updated_at` moves on every message, so it cannot say which name is newer. */
  const idx = codexIndex.get(session), sqlName = str(r.name).trim();
  const idxName = idx && !idx.generic ? idx.title : "";
  const desktopName = realTitle(idxName, sqlName);
  /* Until a chat is named, Codex keeps the whole prompt as its title. */
  const own = desktopName || (title && !oneLine(prompt).startsWith(oneLine(title).slice(0, 60)) ? title : ""), fromNeon = n ? neonName(n) : "";
  return {
    id: `codex:${session}`, app: "codex", title: named(own || fromNeon) || firstWords(prompt || title) || "Untitled chat", titleFrom: own ? "app" : fromNeon ? "neon" : "words", desktopId: null,
    startedBy: hidden ? "neon" : source === "cli" ? "terminal" : source ? "app" : "unknown", code: named(n?.code ?? "") || null, role: named(n?.role ?? "") || null, model: str(r.model) || null, effort: str(r.reasoning_effort) || null,
    state: file ? stateOf(codexEnding(file), at, now) : "unknown", startedAt, at, folder: last(str(r.cwd)), readable: !!file, sessionId: session,
  };
}
const GEMINI = "SELECT conversation_id, title, preview, last_modified_time, workspace_uris, status, not_fully_idle, killed FROM conversation_summaries WHERE nesting_depth = 0 AND parent_conversation_id = ''";
const sqlTime = (v: unknown) => time(str(v).replace(" ", "T").replace(/(\.\d{3})\d+/, "$1"));
function geminiChat(dirs: ChatDirs, r: Obj, pbtxt: ReadonlyMap<string, TitleEntry>, now: number): AgentChat | null {
  const session = str(r.conversation_id), at = sqlTime(r.last_modified_time), dbTitle = str(r.title).trim();
  if (!SESSION.test(session) || !at) return null;
  const title = realTitle(pbtxt.get(session)?.title, dbTitle);
  let folder = "";
  try { folder = last(decodeURIComponent(str((JSON.parse(str(r.workspace_uris)) as unknown[])[0]))); } catch { /* no folder */ }
  const state: ChatState = num(r.killed) ? "stopped" : num(r.not_fully_idle) || /RUNNING/.test(str(r.status)) ? (now - at < QUIET_MS ? "working" : "stopped") : /IDLE/.test(str(r.status)) ? "done" : "unknown";
  /* Its table has no start time, so the last change stands in for it. */
  return { id: `antigravity:${session}`, app: "antigravity", title: named(title) || firstWords(str(r.preview)) || "Untitled chat", titleFrom: title ? "app" : "words", desktopId: session, startedBy: "app", code: null, role: null, model: null, effort: null, state, startedAt: at, at, folder, readable: !!geminiFile(dirs, session), sessionId: session };
}

/** A relay chat is titled before it takes its seat, so its title can carry another coordinator's name: the seat's own wins. */
function seatNames(dirs: ChatDirs): Map<string, string> {
  const out = new Map<string, string>();
  try {
    for (const s of list(obj(JSON.parse(readFileSync(join(dirname(dirs.neonLog), "seats.json"), "utf8")))?.seats)) if (str(s.conversationId) && str(s.name) && num(s.number)) out.set(str(s.conversationId), `${str(s.name)} (C${num(s.number)})`);
  } catch { /* no seats: the titles stay */ }
  return out;
}
const seated = (c: AgentChat | null, seats: ReadonlyMap<string, string>): AgentChat | null => {
  const name = c && seats.get(c.sessionId);
  return name ? { ...c, title: c.title.replace(/Neon \w+ \(C\d+\)/, () => name) } : c;
};

/* ------------------------------------------------------------ the two doors */

const within = (v: unknown, usual: number, max: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(1, Math.round(n))) : usual; };

export function readAgentChats(dirs: ChatDirs, hours?: unknown, now = Date.now()): AgentChatsRead {
  const since = now - within(hours, HOURS, HOURS_MAX) * 3_600_000, neon = neonItems(dirs.neonLog), desk = desktopChats(dirs.desktop, since), by = new Map<string, AgentChat>();
  const codexIndex = readCodexSessionIndex(dirs.codexIndex ?? join(dirs.codexHome, "session_index.jsonl"));
  const runs = claudeRuns(dirs.sessions), seats = seatNames(dirs);
  const agyPbtxt = readAntigravityAnnotations(dirs.antigravityAnnotations ?? join(dirname(dirs.antigravityDb), "annotations"));
  const add = (c: AgentChat | null) => { if (c && c.at >= since && (by.get(c.id)?.at ?? -1) < c.at) by.set(c.id, c); };
  /* Only the files right inside a project's folder: helpers live deeper, under `<session>/subagents/`. */
  for (const d of names(dirs.projects)) for (const n of names(join(dirs.projects, d))) {
    const session = n.endsWith(".jsonl") ? n.slice(0, -6) : "", file = join(dirs.projects, d, n);
    if (!SESSION.test(session) || (stat(file)?.mtimeMs ?? 0) < since) continue;
    const f = factsOf(file);
    if (f) add(withStatus(claudeChat(session, f, desk.get(session), neon, now, runs), () => file, now));
  }
  for (const r of rows(dirs.codexDb, `${CODEX} WHERE updated_at >= ? ORDER BY updated_at DESC LIMIT 500`, Math.floor(since / 1000))) add(withStatus(codexChat(dirs, r, neon, now, codexIndex), () => codexFile(dirs, str(r.rollout_path)), now));
  for (const r of rows(dirs.antigravityDb, `${GEMINI} ORDER BY last_modified_time DESC LIMIT 500`)) add(withStatus(seated(geminiChat(dirs, r, agyPbtxt, now), seats), () => geminiFile(dirs, str(r.conversation_id)), now));
  /* Primary Antigravity annotations (.pbtxt) also populate chats not yet indexed in conversation_summaries.db. */
  for (const [session, entry] of agyPbtxt) {
    if (by.has(`antigravity:${session}`)) continue;
    if (!entry.at || entry.at < since) continue;
    add(withStatus(seated({
      id: `antigravity:${session}`, app: "antigravity", title: named(entry.title) || "Untitled chat", titleFrom: "app",
      desktopId: session, startedBy: "app", code: null, role: null, model: null, effort: null,
      state: "unknown", startedAt: entry.at, at: entry.at, folder: "", readable: !!geminiFile(dirs, session), sessionId: session,
    }, seats), () => geminiFile(dirs, session), now));
  }
  return { ok: true, now, chats: [...by.values()].sort((a, b) => b.at - a.at) };
}

/** `older` is the byte the oldest line given starts at: the next page is what came before it. */
function page(file: string, limit: number, before: number | null, wanted: (head: string) => boolean, items: (line: string, failed: Set<string>) => Bare[]): Pick<ChatPage, "items" | "older"> {
  const fd = openSync(file, "r");
  try {
    const size = fstatSync(fd).size, end = before === null ? size : Math.min(before, size), failed = new Set<string>(), out: ChatItem[] = [];
    let first = end, older: string | null = null;
    /* A tool's answer comes after its call, so the answers just past this page say which of its calls failed. */
    if (end < size) for (const l of part(fd, end, Math.min(CHUNK, size - end)).toString("utf8").split("\n")) if (l.includes('"is_error":true')) items(l, failed);
    backwards(fd, end, (line, at) => {
      if (!wanted(headOf(line))) return false;
      const got = items(line.toString("utf8"), failed);
      if (!got.length) return false;
      if (out.length >= limit) { older = String(first); return true; }
      for (let k = got.length - 1; k >= 0; k--) out.push({ key: `${at}-${k}`, ...got[k]! });
      first = at;
      return false;
    });
    return { items: out.reverse(), older };
  } finally { closeSync(fd); }
}

export function readAgentChat(dirs: ChatDirs, ask: { id: string; limit?: unknown; before?: string | null }, now = Date.now()): ChatPage | ChatNo {
  const m = /^(claude|codex|antigravity):(.+)$/.exec(ask.id), session = m?.[2] ?? "";
  if (!m || !SESSION.test(session)) return { ok: false, error: "That is not a chat's id." };
  if (ask.before && !/^\d{1,15}$/.test(ask.before)) return { ok: false, error: "That is not a place in this chat." };
  const before = ask.before ? Number(ask.before) : null, limit = within(ask.limit, LIMIT, LIMIT_MAX), neon = neonItems(dirs.neonLog);
  try {
    if (m[1] === "antigravity") {
      const file = geminiFile(dirs, session);
      if (!file) return { ok: false, error: "Antigravity's record of this chat is not on this PC. Open it in Antigravity to read it." };
      const pbtxt = readAntigravityAnnotations(dirs.antigravityAnnotations ?? join(dirname(dirs.antigravityDb), "annotations"));
      const row = rows(dirs.antigravityDb, "SELECT title, preview FROM conversation_summaries WHERE conversation_id = ?", session)[0];
      const title = named(realTitle(pbtxt.get(session)?.title, str(row?.title).trim())) || firstWords(str(row?.preview)) || "Untitled chat";
      return { ok: true, id: `antigravity:${session}`, title, at: Math.round(statSync(file).mtimeMs), ...page(file, limit, before, geminiLine, geminiItems) };
    }
    if (m[1] === "codex") {
      const codexIndex = readCodexSessionIndex(dirs.codexIndex ?? join(dirs.codexHome, "session_index.jsonl"));
      const row = rows(dirs.codexDb, `${CODEX} WHERE id = ?`, session)[0], chat = row ? codexChat(dirs, row, neon, now, codexIndex) : null, file = chat && codexFile(dirs, str(row!.rollout_path));
      if (!chat) return { ok: false, error: "No such chat on this PC." };
      if (!file) return { ok: false, error: "Codex's record of this chat is not on this PC any more." };
      return { ok: true, id: chat.id, title: chat.title, at: chat.at, ...page(file, limit, before, codexLine, codexItems) };
    }
    const file = newestTranscript(dirs.projects, session), f = file ? factsOf(file) : null;
    if (!file || !f) return { ok: false, error: "No such chat on this PC." };
    const chat = claudeChat(session, f, deskNear(dirs.desktop, f.at).get(session), neon, now, claudeRuns(dirs.sessions));
    return { ok: true, id: `claude:${session}`, title: chat?.title ?? "Untitled chat", at: f.at, ...page(file, limit, before, claudeLine, claudeItems) };
  } catch { return { ok: false, error: "This chat could not be read just now. Try again in a moment." }; }
}
