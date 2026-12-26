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
import { basename, dirname, join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { toolWords } from "../feeds/tokens.ts";
import { watchDirsFor } from "./watch.ts";
import { clipCodePoints, readAntigravityAnnotations, readCodexSessionIndex, type TitleEntry } from "./desktopTitles.ts";

export type ChatApp = "claude" | "codex" | "antigravity";
export type ChatState = "working" | "done" | "failed" | "stopped" | "unknown";
export interface AgentChat {
  id: string; app: ChatApp; title: string; titleFrom: "app" | "neon" | "words"; desktopId: string | null;
  startedBy: "neon" | "app" | "terminal" | "unknown"; code: string | null; role: string | null; model: string | null; effort: string | null;
  state: ChatState; startedAt: number; at: number; folder: string; readable: boolean; sessionId: string;
}
export interface ChatItem { key: string; at: number; who: "prompt" | "agent" | "tool"; text: string; tool: string | null; failed: boolean }
export interface AgentChatsRead { ok: true; now: number; chats: AgentChat[] }
export interface ChatPage { ok: true; id: string; title: string; at: number; items: ChatItem[]; older: string | null }
export type ChatNo = { ok: false; error: string };
export interface ChatDirs {
  projects: string; desktop: string[]; neonLog: string; codexHome: string; codexDb: string; antigravityDb: string;
  /** Optional Antigravity `~/.gemini/antigravity/annotations` folder (primary `.pbtxt` title source). */
  antigravityAnnotations?: string;
  /** Optional Codex `~/.codex/session_index.jsonl` lock-free title index. */
  codexIndex?: string;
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
    projects, desktop: roaming.map((r) => join(r, "Claude", "claude-code-sessions")), neonLog: join(pleo, "handovers", "neon-prompts.json"),
    codexHome, codexDb: join(codexHome, "state_5.sqlite"), codexIndex: join(codexHome, "session_index.jsonl"),
    antigravityDb: join(agyHome, "conversation_summaries.db"), antigravityAnnotations: join(agyHome, "annotations"),
  };
}

/* ------------------------------------------------------------ words that may be shown */

const HID = "•••";
const KEYS = [
  /* With its END line, all of it; without one, the BEGIN line and the key-like lines under it, so a message that only names one keeps its words. */
  /-----BEGIN [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----(?:[\s\S]{0,8000}?-----END [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----|(?:(?:\r?\n|\\n)[ \t>]*(?:[A-Za-z0-9+/=]{16,}|[A-Za-z-]{1,40}: [^\n]*)?)*)/g,
  /\btskey-[\w-]{10,}/g,
  /\b(?:sk|pk|rk)[-_][A-Za-z0-9_-]{16,}/g,
  /\b(?:gh[pousr]_|github_pat_|glpat-|npm_|hf_|whsec_|vcp_|vck_|vercel_blob_rw_|xox[abeoprs]-|ya29\.|sbp_|dop_v1_)[A-Za-z0-9_.-]{10,}/g,
  /\bAIza[\w-]{30,}/g, /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
  /\beyJ[\w-]{8,4000}\.[\w-]{8,4000}(?:\.[\w-]{0,4000})?/g,
  /\b[0-9a-f]{64,}\b/gi,
  /\b(?=[A-Za-z0-9]*[a-z])(?=[A-Za-z0-9]*[A-Z])(?=(?:[A-Za-z]*\d){3})[A-Za-z0-9]{32,}\b/g,
];
const SECRET = "(?:pass(?:word|wd|phrase|code)|pwd|secret|api[-_ ]?key|access[-_ ]?key|private[-_ ]?key|client[-_ ]?secret|auth[-_ ]?token|token|credential)";
/* Every open run below has a limit: without one, a long line of dashes or a pasted blob took seconds and held up every read. */
const MARKS = "(?:\\\\?[\"'`]|\\*{1,2}|_{1,2})?";
const VALUE = "(\\\\\"[^\"\\n]{3,}\"|\"[^\"\\n]{3,}\"|'[^'\\n]{3,}'|`[^`\\n]{3,}`|[^\\s\"'`,;)}\\]|]{3,})";
/** `password: x`, `"apiKey": "x"`, `MY_TOKEN=x`, `**Password:** x`, or the value in a code block under it: the name stays, the value goes. A plain number (a token count) stays. */
const NAMED = new RegExp(`(${SECRET}${MARKS}\\s{0,20}(?:=|:)(?:\\*{1,2}|_{1,2})?\\s{0,20}(?:\`\`\`[\\w-]{0,20}[ \\t]{0,20}\\r?\\n\\s{0,20})?(?:\\*{1,2})?)${VALUE}`, "gi");
/** A table row: `| Password | x |`. Passwords and secrets only: "Token" heads many a table of counts. */
const CELL = new RegExp(`(\\|[^|\\n]{0,60}(?:pass(?:word|wd|phrase|code)|pwd|secret|api[-_ ]?key)[^|\\n]{0,30}\\|\\s{0,20})([^|\\n]{3,300}?)(?=\\s{0,20}\\|)`, "gi");
const FLAG = new RegExp(`(--[\\w-]{0,40}?(?:${SECRET}|key)(?:\\s{1,20}|=))("[^"\\n]+"|'[^'\\n]+'|[^\\s"'-][^\\s"']*)`, "gi");
/** `STRIPE_KEY=x`, `DB_PASS=x`, `GITHUB_TOKEN_VALUE=x`: a setting in capitals. */
const SETTING = /(_(?:KEY|PASS|PASSWD|PW|SIG|SIGNATURE|TOKEN|SECRET)(?:_[A-Z0-9]{1,20}){0,3}\s{0,5}=\s{0,5})(\S{3,})/g;
export function maskKeys(s: string): string {
  let t = s;
  for (const k of KEYS) t = t.replace(k, HID);
  return t
    .replace(/(\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s:/@]{0,200}:)[^\s/@]{1,500}(?=@)/gi, `$1${HID}`)
    .replace(/(\b(?:Bearer|Basic)\s+)[A-Za-z0-9._~+/=-]{12,}/g, `$1${HID}`)
    .replace(NAMED, (all, name: string, v: string) => (/^["'`]?[\d.,]+["'`]?$/.test(v) && !/pass|pwd|secret/i.test(name) ? all : `${name}${HID}`))
    .replace(SETTING, (all, name: string, v: string) => (v.startsWith(HID) || (/^\d+$/.test(v) && !name.startsWith("_PASS")) ? all : `${name}${HID}`))
    .replace(/(\b(?:Set-)?Cookie:\s{0,5}[^\s=;]{1,100}=)[^\n]+/g, `$1${HID}`)
    .replace(/([?&](?:sig|signature|token|key)=)[^&\s"'<>)]{6,}/gi, `$1${HID}`)
    .replace(CELL, (all, name: string, v: string) => (/^[-: ]+$/.test(v) ? all : `${name}${HID}`))
    .replace(FLAG, `$1${HID}`);
}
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
function claudeItems(line: string, failed: Set<string>): Bare[] {
  const row = parse(line), at = time(row?.timestamp), out: Bare[] = [];
  if (!row || row.isSidechain === true) return out;
  if (row.type === "assistant") {
    for (const b of blocks(row)) {
      if (b.type === "text" && str(b.text).trim()) out.push({ at, who: "agent", text: shown(str(b.text).trim()), tool: null, failed: row.isApiErrorMessage === true });
      else if (b.type === "tool_use" && typeof b.name === "string") out.push({ at, who: "tool", text: cut(oneLine(maskKeys(toolWords(b.name, obj(b.input) ?? {}).slice(0, 2000))), 160), tool: b.name.replace(/^mcp__.*?__/, ""), failed: failed.has(str(b.id)) });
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

/* ------------------------------------------------------------ Codex's own record */

const CODEX_TOOLS: Record<string, string> = { exec: "Ran a command", exec_command: "Ran a command", shell: "Ran a command", wait: "Waited for a command", write_stdin: "Typed into a command", apply_patch: "Changed files", update_plan: "Updated its plan", view_image: "Looked at a picture" };
function codexItems(line: string): Bare[] {
  const row = parse(line), p = row?.type === "response_item" ? obj(row.payload) : null, at = time(row?.timestamp);
  if (!p) return [];
  if (p.type === "message" && (p.role === "user" || p.role === "assistant")) {
    const parts = list(p.content).map((b) => (p.role === "user" ? promptWords(str(b.text)) : str(b.text).trim())).filter(Boolean);
    return parts.length ? [{ at, who: p.role === "user" ? "prompt" : "agent", text: shown(parts.join("\n\n")), tool: null, failed: false }] : [];
  }
  if (/_call$/.test(str(p.type))) {
    const tool = str(p.name) || str(p.type).replace(/_call$/, "");
    return [{ at, who: "tool", text: CODEX_TOOLS[tool] ?? cut(tool.replace(/_/g, " "), 80), tool, failed: p.status === "failed" || p.status === "incomplete" }];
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

/* ------------------------------------------------------------ the list: each file's head and tail */

type Ending = "over" | "open" | "failed" | "stopped" | "";
interface Head { startedAt: number; cwd: string; entry: string; prompt: string; custom: string; summary: string }
/** `at`: when something last happened in the chat. The app touches old files for its own notes, so the file's time says too much. */
interface Tail { custom: string; summary: string; model: string; effort: string; ending: Ending; at: number }
interface Facts extends Head, Tail { key: string; size: number; at: number }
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
function factsOf(file: string): Facts | null {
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

const stateOf = (ending: Ending, at: number, now: number): ChatState =>
  ending === "over" ? "done" : ending === "failed" || ending === "stopped" ? ending : ending === "open" ? (now - at < QUIET_MS ? "working" : "stopped") : "unknown";

function claudeChat(session: string, f: Facts, desk: Desk | undefined, neon: Neon[], now: number): AgentChat | null {
  if (!f.prompt && !f.ending) return null; // opened and never used
  const hidden = f.entry === "sdk-cli" && !desk, n = hidden ? neonFor(neon, session, f.prompt, f.startedAt, /\b(?:astra|codex|gpt)/i) : null;
  const app = desk?.title || f.custom || f.summary, fromNeon = n ? neonName(n) : "";
  let state = stateOf(f.ending, f.at, now);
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
  /* Prefer Codex Desktop's exact sidebar name (`session_index.jsonl` or `threads.name`), choosing the fresher one when both exist. */
  const idx = codexIndex.get(session), sqlName = str(r.name).trim();
  const idxName = idx && !idx.generic ? idx.title : "";
  const desktopName = idxName && (!sqlName || idx!.at >= at) ? idxName : (sqlName || idxName);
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
function geminiChat(r: Obj, pbtxt: ReadonlyMap<string, TitleEntry>): AgentChat | null {
  const session = str(r.conversation_id), at = sqlTime(r.last_modified_time), dbTitle = str(r.title).trim();
  if (!SESSION.test(session) || !at) return null;
  const title = pbtxt.get(session)?.title || dbTitle;
  let folder = "";
  try { folder = last(decodeURIComponent(str((JSON.parse(str(r.workspace_uris)) as unknown[])[0]))); } catch { /* no folder */ }
  const state: ChatState = num(r.killed) ? "stopped" : num(r.not_fully_idle) || /RUNNING/.test(str(r.status)) ? "working" : /IDLE/.test(str(r.status)) ? "done" : "unknown";
  /* Its table has no start time, so the last change stands in for it. */
  return { id: `antigravity:${session}`, app: "antigravity", title: named(title) || firstWords(str(r.preview)) || "Untitled chat", titleFrom: title ? "app" : "words", desktopId: session, startedBy: "app", code: null, role: null, model: null, effort: null, state, startedAt: at, at, folder, readable: false, sessionId: session };
}

/* ------------------------------------------------------------ the two doors */

const within = (v: unknown, usual: number, max: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(1, Math.round(n))) : usual; };

export function readAgentChats(dirs: ChatDirs, hours?: unknown, now = Date.now()): AgentChatsRead {
  const since = now - within(hours, HOURS, HOURS_MAX) * 3_600_000, neon = neonItems(dirs.neonLog), desk = desktopChats(dirs.desktop, since), by = new Map<string, AgentChat>();
  const codexIndex = readCodexSessionIndex(dirs.codexIndex ?? join(dirs.codexHome, "session_index.jsonl"));
  const agyPbtxt = readAntigravityAnnotations(dirs.antigravityAnnotations ?? join(dirname(dirs.antigravityDb), "annotations"));
  const add = (c: AgentChat | null) => { if (c && c.at >= since && (by.get(c.id)?.at ?? -1) < c.at) by.set(c.id, c); };
  /* Only the files right inside a project's folder: helpers live deeper, under `<session>/subagents/`. */
  for (const d of names(dirs.projects)) for (const n of names(join(dirs.projects, d))) {
    const session = n.endsWith(".jsonl") ? n.slice(0, -6) : "", file = join(dirs.projects, d, n);
    if (!SESSION.test(session) || (stat(file)?.mtimeMs ?? 0) < since) continue;
    const f = factsOf(file);
    if (f) add(claudeChat(session, f, desk.get(session), neon, now));
  }
  for (const r of rows(dirs.codexDb, `${CODEX} WHERE updated_at >= ? ORDER BY updated_at DESC LIMIT 500`, Math.floor(since / 1000))) add(codexChat(dirs, r, neon, now, codexIndex));
  for (const r of rows(dirs.antigravityDb, `${GEMINI} ORDER BY last_modified_time DESC LIMIT 500`)) add(geminiChat(r, agyPbtxt));
  /* Primary Antigravity annotations (.pbtxt) also populate chats not yet indexed in conversation_summaries.db. */
  for (const [session, entry] of agyPbtxt) {
    if (by.has(`antigravity:${session}`)) continue;
    if (!entry.at || entry.at < since) continue;
    add({
      id: `antigravity:${session}`, app: "antigravity", title: named(entry.title) || "Untitled chat", titleFrom: "app",
      desktopId: session, startedBy: "app", code: null, role: null, model: null, effort: null,
      state: "unknown", startedAt: entry.at, at: entry.at, folder: "", readable: false, sessionId: session,
    });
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
  if (m[1] === "antigravity") return { ok: false, error: "Antigravity keeps this chat in its own format. Open it in Antigravity to read it." };
  if (ask.before && !/^\d{1,15}$/.test(ask.before)) return { ok: false, error: "That is not a place in this chat." };
  const before = ask.before ? Number(ask.before) : null, limit = within(ask.limit, LIMIT, LIMIT_MAX), neon = neonItems(dirs.neonLog);
  try {
    if (m[1] === "codex") {
      const codexIndex = readCodexSessionIndex(dirs.codexIndex ?? join(dirs.codexHome, "session_index.jsonl"));
      const row = rows(dirs.codexDb, `${CODEX} WHERE id = ?`, session)[0], chat = row ? codexChat(dirs, row, neon, now, codexIndex) : null, file = chat && codexFile(dirs, str(row!.rollout_path));
      if (!chat) return { ok: false, error: "No such chat on this PC." };
      if (!file) return { ok: false, error: "Codex's record of this chat is not on this PC any more." };
      return { ok: true, id: chat.id, title: chat.title, at: chat.at, ...page(file, limit, before, codexLine, codexItems) };
    }
    let best: { file: string; at: number } | null = null;
    for (const d of names(dirs.projects)) { const file = join(dirs.projects, d, `${session}.jsonl`), at = stat(file)?.mtimeMs ?? 0; if (at > (best?.at ?? 0)) best = { file, at }; }
    const f = best && basename(best.file) === `${session}.jsonl` ? factsOf(best.file) : null;
    if (!best || !f) return { ok: false, error: "No such chat on this PC." };
    const chat = claudeChat(session, f, deskNear(dirs.desktop, f.at).get(session), neon, now);
    return { ok: true, id: `claude:${session}`, title: chat?.title ?? "Untitled chat", at: f.at, ...page(best.file, limit, before, claudeLine, claudeItems) };
  } catch { return { ok: false, error: "This chat could not be read just now. Try again in a moment." }; }
}
