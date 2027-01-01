/**
 * 📖 C129PAGE (J, 23 Dec 2026: "find out why the chats neon starts dont show up here in my desktop app … i cant read them
 * well enough anywhere", "I need my chats in the cpanel to match the names of the ones in the desktop apps amongst all 3
 * models"): the rules of the All chats page. Pure: `tests/agent-chats-page.mjs` runs it under Node.
 */
import { exactDesktopTitle, withoutLeadingEmoji } from "../../desktopTitle.ts";

export type App = "claude" | "codex" | "antigravity";
export type Starter = "neon" | "app" | "terminal" | "unknown";
export type RunState = "working" | "done" | "failed" | "stopped" | "unknown";
export interface AgentChat {
  id: string; app: App; title: string; titleFrom: "app" | "neon" | "words"; desktopId: string | null; startedBy: Starter;
  code: string | null; role: string | null; model: string; effort: string | null; state: RunState;
  startedAt: number; at: number; folder: string; readable: boolean; sessionId: string;
  /** What it does now, or did last, from the end of its own record; and how long this turn has run, while it works. */
  statusLine?: string; elapsedSec?: number;
  /** Its turn is over and its own timer wakes it then. */
  wakesAt?: number;
  /** What it holds in mind now, in tokens, by its own last step. */
  contextTokens?: number;
}
/** "153k", "1.2M"; under a thousand as it is. */
export const tokenWords = (n: number): string => (n >= 999_500 ? `${(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}`);
export type Who = "prompt" | "agent" | "tool";
export interface Item { key: string; at: number; who: Who; text: string; tool: string | null; failed: boolean; focus?: string }
export interface ReadPage { items: Item[]; older: string | null }

const words = (x: unknown) => (typeof x === "string" ? x.trim() : "");
const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
const oneOf = <T extends string>(x: unknown, all: readonly T[], or: T): T => (all.includes(x as T) ? (x as T) : or);
export const APPS = ["claude", "codex", "antigravity"] as const;

export const NO_NAME = "A chat with no name";
/** An app's own id ("local_1a2b…", a bare session id), which is never shown as a name. */
export const isRawId = (s: string): boolean => /^(?:(?:claude|codex|antigravity):)?(?:local_[\w-]*|[\da-f]{8}-[\da-f]{4}-[\da-f-]{8,})$/i.test(s.trim());
const said = (...names: string[]): string => names.find((n) => n && !isRawId(n)) ?? NO_NAME;
/** The Helper's list as the page may trust it: a row with no id is dropped, one with an odd field keeps the rest. Newest first. */
export function readChats(raw: unknown): AgentChat[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>(), out: AgentChat[] = [];
  for (const x of raw as Record<string, unknown>[]) {
    const id = words(x?.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const sessionId = words(x.sessionId) || id.slice(id.indexOf(":") + 1);
    out.push({
      id, sessionId, app: oneOf(x.app, APPS, oneOf(id.split(":")[0], APPS, "claude")),
      title: said(words(x.title), words(x.role), words(x.code)), titleFrom: oneOf(x.titleFrom, ["app", "neon", "words"] as const, "words"),
      desktopId: words(x.desktopId) || null, startedBy: oneOf(x.startedBy, ["neon", "app", "terminal", "unknown"] as const, "unknown"),
      code: words(x.code) || null, role: words(x.role) || null, model: words(x.model), effort: words(x.effort) || null,
      state: oneOf(x.state, ["working", "done", "failed", "stopped", "unknown"] as const, "unknown"),
      startedAt: num(x.startedAt), at: num(x.at), folder: words(x.folder), readable: x.readable !== false,
      ...(words(x.statusLine) ? { statusLine: words(x.statusLine).replace(/\s+/g, " ") } : {}),
      ...(typeof x.elapsedSec === "number" && Number.isFinite(x.elapsedSec) && x.elapsedSec >= 0 ? { elapsedSec: x.elapsedSec } : {}),
      ...(num(x.wakesAt) > 0 ? { wakesAt: num(x.wakesAt) } : {}),
      ...(num(x.contextTokens) > 0 ? { contextTokens: Math.round(num(x.contextTokens)) } : {}),
    });
  }
  return out.sort((a, b) => b.at - a.at);
}

export function readItems(raw: unknown): Item[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Record<string, unknown>[]).flatMap((x, i) => {
    const text = typeof x?.text === "string" ? x.text : "", tool = words(x?.tool) || null, focus = words(x?.focus);
    if (!x || (!text.trim() && !tool)) return [];
    return [{ key: words(x.key) || `${num(x.at)}:${i}`, at: num(x.at), who: oneOf(x.who, ["prompt", "agent", "tool"] as const, "agent"), text, tool, failed: x.failed === true, ...(focus ? { focus: focus.replace(/\s+/g, " ") } : {}) }];
  });
}

/* ------------------------------------------------------------ the list */
export const FILTERS = ["all", "neon", "claude", "codex", "antigravity"] as const;
export type Filter = (typeof FILTERS)[number];
export const FILTER_NAME: Record<Filter, string> = { all: "Everyone", neon: "Neon", claude: "Claude app", codex: "Codex", antigravity: "Antigravity" };
export const FILTER_COLOUR: Record<Filter, string> = { all: "#a78bfa", neon: "#3dffae", claude: "#ff9d6b", codex: "#7db8ff", antigravity: "#ff7ad1" };
export const passes = (c: AgentChat, f: Filter): boolean =>
  f === "all" || (f === "neon" ? c.startedBy === "neon" : f === "claude" ? c.app === "claude" && c.startedBy === "app" : c.app === f);

/** Every word typed must be somewhere on the row, in any order. */
export function finds(c: AgentChat, search: string, name = c.title): boolean {
  const hay = [name, c.title, c.code, c.role, c.model, modelWords(c.model, c.effort), c.effort, c.folder, starterWords(c), STATE_WORD[c.state]].filter(Boolean).join(" ").toLowerCase();
  return search.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

/** One row of the list: the chat, and the runs of the same job it stands for. */
export interface ChatRow { chat: AgentChat; earlier: AgentChat[] }
/**
 * One row per chat, in the list's own order. Neon starts a job again under the same code word, which left a row for every
 * try, and one session can be listed under two ids. The newest stands for them all, or the one still working. Two tries
 * working at once are both shown.
 */
export function onePerChat(list: readonly AgentChat[]): ChatRow[] {
  const rows: ChatRow[] = [], byKey = new Map<string, ChatRow>();
  for (const c of list) {
    const session = `${c.app}:${c.sessionId}`, job = c.startedBy === "neon" && c.code ? `${c.app}:job:${c.code.toUpperCase()}` : "";
    const same = byKey.get(session), row = same ?? (job ? byKey.get(job) : undefined);
    if (row && (same || c.state !== "working" || row.chat.state !== "working")) {
      if (c.state === "working" && row.chat.state !== "working") { row.earlier.unshift(row.chat); row.chat = c; }
      else row.earlier.push(c);
      byKey.set(session, row);
      continue;
    }
    const next: ChatRow = { chat: c, earlier: [] };
    rows.push(next);
    byKey.set(session, next);
    if (job && !row) byKey.set(job, next);
  }
  return rows;
}

export const STATE_WORD: Record<RunState, string> = { working: "Working", done: "Done", failed: "Failed", stopped: "Stopped", unknown: "Not known" };
export const STATE_TONE: Record<RunState, string> = { working: "#35c8ff", done: "#3dffae", failed: "#ff6b6b", stopped: "#ffc83d", unknown: "#9aa6b8" };
export function formatElapsed(sec: number): string {
  const s = Math.max(0, Math.floor(sec)), two = (n: number) => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}h ${two(Math.floor((s % 3600) / 60))}m` : s >= 60 ? `${Math.floor(s / 60)}m ${two(s % 60)}s` : `${s}s`;
}
/** The row's live line: its words, and the turn's time only while it works ("12s", "4m 09s", "1h 05m"). Null when there is neither. */
export function statusOf(c: Pick<AgentChat, "state" | "statusLine" | "elapsedSec">): { words: string; time: string } | null {
  const time = c.state === "working" && c.elapsedSec !== undefined ? formatElapsed(c.elapsedSec) : "";
  return c.statusLine || time ? { words: c.statusLine ?? "", time } : null;
}
const APP_NAME: Record<App, string> = { claude: "Claude", codex: "Codex", antigravity: "Antigravity" };
export const starterWords = (c: Pick<AgentChat, "startedBy" | "app">): string =>
  c.startedBy === "neon" ? "Neon" : c.startedBy === "app" ? `${APP_NAME[c.app]} app` : c.startedBy === "terminal" ? "A terminal" : APP_NAME[c.app];
export const starterColour = (c: Pick<AgentChat, "startedBy" | "app">): string => (c.startedBy === "neon" ? FILTER_COLOUR.neon : FILTER_COLOUR[c.app]);
/** "claude-opus-5-6" → "Opus 5.6"; a name already in words stays; the effort after it. */
export function modelWords(model: string, effort: string | null): string {
  const m = /^(?:[\w.]+\.)?claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?(?:\[.*\])?$/i.exec(model);
  const name = m ? `${m[1]![0]!.toUpperCase()}${m[1]!.slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ""}` : model;
  return [name, effort].filter(Boolean).join(" ");
}

/* ------------------------------------------------------------ names */
export interface PanelName { id: string; code?: string; name: string }
/** A name J typed in the panel, for the chat it belongs to: by the app's own id, else by the code word Neon gave it. */
export function typedName(c: AgentChat, typed: readonly PanelName[]): string | null {
  const byId = typed.find((t) => t.id === c.desktopId || t.id === c.sessionId || t.id === c.id);
  if (byId) return byId.name;
  const code = c.code?.toLowerCase();
  return (code && c.startedBy === "neon" && typed.find((t) => t.id.startsWith("neon:") && t.code?.toLowerCase() === code)?.name) || null;
}
export const nameOf = (c: AgentChat, typed: readonly PanelName[]): string => { const t = typedName(c, typed); return t && !isRawId(t) ? t : c.title; };

/** The desktop apps' own titles, by every id the panel may know the chat by. Titles made from Neon's or the chat's words are no app's. */
export function deskTitles(chats: readonly AgentChat[]): Record<string, string> {
  const out: Record<string, string> = {};
  const agySessions = new Map<string, Set<string>>();
  for (const c of chats) {
    if (c?.app === "antigravity" && /^[0-9a-f]{8}-/i.test(c.sessionId)) {
      const pfx = c.sessionId.slice(0, 8).toLowerCase();
      const ids = agySessions.get(pfx) ?? new Set<string>();
      agySessions.set(pfx, ids.add(c.sessionId.toLowerCase()));
    }
  }
  for (const c of chats) {
    if (c?.titleFrom !== "app" || c.title === NO_NAME) continue;
    for (const id of [c.id, c.sessionId, c.desktopId]) if (id) out[id] ??= c.title;
    if (c.app === "claude" && c.sessionId) out[`cli_${c.sessionId}`] ??= c.title;
    if (c.app === "antigravity" && /^[0-9a-f]{8}-/i.test(c.sessionId)) {
      const pfx = c.sessionId.slice(0, 8).toLowerCase();
      if (agySessions.get(pfx)?.size === 1) {
        out[`helium-${pfx}`] ??= c.title;
        out[`neon-worker-${pfx}`] ??= c.title;
      }
    }
  }
  return out;
}
/** The desktop title for one of the panel's own rows; none when J typed its name himself (`namedAt`). */
export const deskTitleFor = (x: { id: string; namedAt?: string; desktopTitle?: string }, titles: Record<string, string>): string | null => {
  if (x.namedAt) return null;
  // The lane is polled much more often than the All Chats list.
  const live = exactDesktopTitle(x);
  if (live) return live;
  if (Object.hasOwn(titles, x.id) && titles[x.id]) return titles[x.id]!;
  if (x.id.startsWith("cli_") && Object.hasOwn(titles, x.id.slice(4)) && titles[x.id.slice(4)]) return titles[x.id.slice(4)]!;
  const low = x.id.toLowerCase();
  if (/^(?:helium|neon-worker)-[0-9a-f]{8}$/.test(low) && titles[low]) return titles[low]!;
  return null;
};
/** A title that starts with the chat's own emoji, without it (the panel draws the emoji itself). */
export function withoutEmoji(title: string, emoji: string | undefined): string {
  return withoutLeadingEmoji(title, emoji) ?? title;
}

/* ------------------------------------------------------------ what the Helper said */
export type Trouble = { k: "off" } | { k: "old" } | { k: "says"; words: string };
/** One answer, sorted. `status` 0: nothing answered, -1: too slow; `up`: the shared watch asked the Helper again and it answered;
 * `door`: whether that Helper says it has this page's door (null: not known). An older one refuses in words meant for others. */
export function troubleOf(status: number, body: unknown, up: boolean, has: (b: Record<string, unknown>) => boolean, door: boolean | null = null): Trouble | null {
  if (status < 0) return { k: "says", words: "The Helper is slow to answer. It tries again by itself." };
  if (!status) return !up ? { k: "off" } : door ? { k: "says", words: "The Helper did not answer. It tries again by itself." } : { k: "old" };
  const b = body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  if (b?.ok === true && has(b)) return null;
  if (words(b?.error) === "not from the phone") return { k: "says", words: "All chats can only be read at your PC." };
  if (door === false) return { k: "old" };
  if (words(b?.error) === "Open Builder for this action.") return { k: "says", words: "This panel window is older than the Helper. Close it and open it again." };
  if (status === 404 || !b || b.ok === true || !words(b.error)) return status >= 500 ? { k: "says", words: "The Helper had a problem reading the chats. It tries again by itself." } : { k: "old" };
  return { k: "says", words: words(b.error) };
}
export const troubleWords = (t: Trouble): string =>
  t.k === "off" ? "The Polio Helper on your PC is off, so no chats can be read. Start it and they come back by themselves."
    : t.k === "old" ? "Your Polio Helper is too old for this page: double-click Update Polio Helper on your desktop." : t.words;
/** A chat's own read: a 404 with a reason is about that chat, not about the Helper's age. */
export function readTrouble(status: number, body: unknown, up: boolean, door: boolean | null = null): Trouble | null {
  const e = words((body as { error?: unknown } | null)?.error);
  if (status === 404 && e && !/no such (door|route|path)|not found/i.test(e)) return { k: "says", words: e };
  return troubleOf(status, body, up, (b) => Array.isArray(b.items), door);
}

/** Why the list is empty, in plain words. */
export function emptyWords(total: number, f: Filter, working: boolean, search: string): string {
  if (!total) return "No chats in the last two days.";
  const who = f === "all" ? "" : ` from ${FILTER_NAME[f]}`;
  if (search.trim()) return `Nothing found for "${search.trim()}"${who}${working ? " among the ones working now" : ""}.`;
  return working ? `No chat${who} is working now.` : `No chats${who} in the last two days.`;
}

/* ------------------------------------------------------------ Neon's own */
export const neonWords = (c: Pick<AgentChat, "app">): string => `Neon ran this in the background, so the ${APP_NAME[c.app]} app doesn't list it`;
/** Why a chat the Helper marks as not readable stays shut. */
export const shutWords = (c: Pick<AgentChat, "app">): string =>
  `This chat can't be read: its words are not on this PC any more. Look for it in the ${APP_NAME[c.app]} app.`;
/** What J pastes in a terminal to carry the chat on; none for another app, or for an id that is not a plain one. */
export const resumeWords = (c: Pick<AgentChat, "app" | "startedBy" | "sessionId">): string | null =>
  c.app === "claude" && c.startedBy === "neon" && /^[\w-]{8,80}$/.test(c.sessionId) && !c.sessionId.startsWith("-") ? `claude --resume ${c.sessionId}` : null;

/* ------------------------------------------------------------ the reader's pages */
/** The newest page over what is held. `gap`: none of it is held yet, so the words between are still to be read. */
export function joinNewest(held: ReadPage | null, page: ReadPage): { page: ReadPage; gap: boolean } {
  if (!held?.items.length) return { page, gap: false };
  if (!page.items.length) return { page: held, gap: false };
  const first = new Set(page.items.map((i) => i.key)), at = held.items.findIndex((i) => first.has(i.key));
  if (at < 0) return { page, gap: page.older !== null };
  /* The held words before the first one both have, then the page from that word on: a grown message is replaced by its new self. */
  const from = page.items.findIndex((i) => i.key === held.items[at]!.key);
  return { page: { items: at === 0 ? page.items : [...held.items.slice(0, at), ...page.items.slice(from)], older: at === 0 ? page.older : held.older }, gap: false };
}
/** An older page before what is held, each message once. */
export function joinOlder(held: ReadPage, page: ReadPage): ReadPage {
  const have = new Set(held.items.map((i) => i.key));
  return { items: [...page.items.filter((i) => !have.has(i.key)), ...held.items], older: page.older };
}
export const samePage = (a: ReadPage | null, b: ReadPage): boolean =>
  !!a && a.older === b.older && a.items.length === b.items.length && a.items.every((x, i) => { const y = b.items[i]!; return x.key === y.key && x.text === y.text && x.failed === y.failed && x.focus === y.focus; });

/* ------------------------------------------------------------ collapsed tool runs & nested child agents */
export type ReaderBlock =
  | { kind: "item"; key: string; item: Item }
  | { kind: "tools"; key: string; items: Item[]; label: string; time: string; failed: number; active: boolean; agents: AgentChat[] };

function toolKind(name: string | null): "cmd" | "read" | "edit" | "write" | "agent" | "step" {
  const n = (name ?? "").toLowerCase();
  if (/^(?:run_command|bash|exec|exec_command|shell|terminal)$/.test(n)) return "cmd";
  if (/^(?:read_file|read|view_file|grep|glob|grep_search|find_by_name|list_dir|search_web)$/.test(n)) return "read";
  if (/^(?:edit_file|edit|multi_edit|replace_file_content|apply_patch)$/.test(n)) return "edit";
  if (/^(?:write_file|write|create_file)$/.test(n)) return "write";
  if (/^(?:invoke_subagent|send_message|manage_subagents|swarm)$/.test(n)) return "agent";
  return "step";
}
const KIND_SINGLE: Record<ReturnType<typeof toolKind>, [string, string]> = {
  cmd: ["Ran 1 command", "Ran {n} commands"], read: ["Read 1 file", "Read {n} files"],
  edit: ["Edited 1 file", "Edited {n} files"], write: ["Wrote 1 file", "Wrote {n} files"],
  agent: ["1 agent step", "{n} agent steps"], step: ["1 step", "{n} steps"],
};
const KIND_SHORT: Record<ReturnType<typeof toolKind>, [string, string]> = {
  cmd: ["1 command", "{n} commands"], read: ["1 read", "{n} reads"],
  edit: ["1 edit", "{n} edits"], write: ["1 write", "{n} writes"],
  agent: ["1 agent", "{n} agents"], step: ["1 step", "{n} steps"],
};
function summarizeToolRun(items: readonly Item[], fallbackFocus?: string): string {
  for (let i = items.length - 1; i >= 0; i--) if (items[i]!.focus) return items[i]!.focus!;
  if (fallbackFocus) return fallbackFocus;
  if (items.length === 1) {
    const it = items[0]!, head = it.text.trim().split("\n")[0]?.trim() ?? "";
    if (!head) return it.tool ?? "Tool";
    if (!it.tool || head.toLowerCase().startsWith(`${it.tool.toLowerCase()}:`) || /^(?:run_command|read_file|edit_file|write_file)$/i.test(it.tool)) return head;
    return `${it.tool}: ${head}`;
  }
  const counts = new Map<ReturnType<typeof toolKind>, number>();
  for (const it of items) { const k = toolKind(it.tool); counts.set(k, (counts.get(k) ?? 0) + 1); }
  const entries = [...counts.entries()];
  if (entries.length === 1) {
    const [k, n] = entries[0]!;
    return (n === 1 ? KIND_SINGLE[k][0] : KIND_SINGLE[k][1]).replace("{n}", String(n));
  }
  return entries.slice(0, 3).map(([k, n]) => (n === 1 ? KIND_SHORT[k][0] : KIND_SHORT[k][1]).replace("{n}", String(n))).join(" · ");
}

function codesMentioned(items: readonly Item[]): { codes: Set<string>; spawnsAgents: boolean } {
  const codes = new Set<string>();
  let spawnsAgents = false;
  for (const it of items) {
    if (toolKind(it.tool) !== "cmd") continue;
    if (/(?:dispatch-opus|run-opus-swarm|astra-review|dispatch-fable|night-swarm)/i.test(it.text)) spawnsAgents = true;
    for (const m of it.text.matchAll(/--code\s+["']?([A-Za-z0-9_-]{3,48})["']?/gi)) codes.add(m[1]!.toUpperCase());
  }
  return { codes, spawnsAgents };
}
/** Short readable name for a nested child-agent row (respects J's typed name first). */
export function childAgentLabel(c: AgentChat, typed: readonly PanelName[]): string {
  const custom = typedName(c, typed);
  if (custom && !isRawId(custom)) return custom;
  if (c.role) {
    const clean = c.role.replace(/^(?:Opus|Fable|Astra|Sonnet|Helium)\s+\d+(?:\.\d+)?\s+(?:Low|Med(?:ium)?|High|Max)\s+/i, "").trim();
    return clean || c.role;
  }
  return c.title;
}
function dedupeAgents(list: readonly AgentChat[]): AgentChat[] {
  const rank = (s: RunState) => (s === "working" ? 0 : s === "done" ? 1 : s === "failed" ? 2 : 3);
  const sorted = [...list].sort((a, b) => rank(a.state) - rank(b.state) || b.at - a.at);
  const seenCode = new Set<string>(), seenId = new Set<string>(), out: AgentChat[] = [];
  for (const c of sorted) {
    if (seenId.has(c.id)) continue;
    const ck = c.code?.toUpperCase();
    if (ck && seenCode.has(ck)) continue;
    seenId.add(c.id);
    if (ck) seenCode.add(ck);
    out.push(c);
  }
  return out;
}

/**
 * Collapses consecutive tool calls into one Antigravity-style status pill and attaches any spawned child agents underneath.
 * `stableKeys` keeps a tool group's React key unchanged when `Older` prepends earlier steps into the same run.
 */
export function groupReaderItems(
  items: readonly Item[],
  chat?: Pick<AgentChat, "id" | "app" | "state" | "statusLine" | "elapsedSec">,
  allChats: readonly AgentChat[] = [],
  stableKeys?: Map<string, string>,
): { blocks: ReaderBlock[]; trailingAgents: AgentChat[]; trailingHeading?: string } {
  const neonWorkers = chat ? allChats.filter((c) => c.id !== chat.id && c.startedBy === "neon") : [];
  const blocks: ReaderBlock[] = [];
  const attachedIds = new Set<string>(), attachedCodes = new Set<string>();
  let i = 0;
  while (i < items.length) {
    const it = items[i]!;
    if (it.who !== "tool") {
      blocks.push({ kind: "item", key: it.key, item: it });
      i++;
      continue;
    }
    const run: Item[] = [];
    while (i < items.length && items[i]!.who === "tool") run.push(items[i++]!);
    const isLast = i === items.length;
    const active = Boolean(isLast && chat?.state === "working");
    const firstAt = run[0]!.at, lastAt = run.at(-1)!.at;
    const elapsed = active && chat?.elapsedSec !== undefined
      ? formatElapsed(chat.elapsedSec)
      : firstAt && lastAt > firstAt ? formatElapsed((lastAt - firstAt) / 1000) : "";
    const { codes, spawnsAgents } = codesMentioned(run);
    const matched = (codes.size || spawnsAgents) && neonWorkers.length
      ? dedupeAgents(neonWorkers.filter((c) =>
          (c.code && codes.has(c.code.toUpperCase())) ||
          (spawnsAgents && !codes.size && firstAt > 0 && c.startedAt >= firstAt - 15_000 && c.startedAt <= (lastAt || firstAt) + 120_000)
        ))
      : [];
    for (const m of matched) { attachedIds.add(m.id); if (m.code) attachedCodes.add(m.code.toUpperCase()); }
    let key = stableKeys ? run.map((x) => stableKeys.get(x.key)).find(Boolean) : undefined;
    key ||= `tools:${run[0]!.key}`;
    if (stableKeys) for (const x of run) stableKeys.set(x.key, key);
    blocks.push({
      kind: "tools",
      key,
      items: run,
      label: summarizeToolRun(run, isLast ? chat?.statusLine : undefined),
      time: elapsed,
      failed: run.filter((x) => x.failed).length,
      active,
      agents: matched,
    });
  }
  /* Live Neon agents running under the active Antigravity coordinator that weren't matched on this page yet. */
  const workingAgy = allChats.filter((c) => c.app === "antigravity" && c.state === "working");
  const isLeadAgy = chat?.app === "antigravity" && (chat.state === "working" || allChats.find((c) => c.app === "antigravity")?.id === chat.id);
  const liveUnmatched = isLeadAgy
    ? dedupeAgents(neonWorkers.filter((c) => c.state === "working" && !attachedIds.has(c.id) && !(c.code && attachedCodes.has(c.code.toUpperCase()))))
    : [];
  if (liveUnmatched.length) {
    const lastBlock = blocks.at(-1);
    if (lastBlock?.kind === "tools" && workingAgy.length <= 1) {
      lastBlock.agents = dedupeAgents([...lastBlock.agents, ...liveUnmatched]);
      return { blocks, trailingAgents: [] };
    }
    return { blocks, trailingAgents: liveUnmatched, trailingHeading: workingAgy.length > 1 ? "Neon agents working now" : undefined };
  }
  return { blocks, trailingAgents: [] };
}

/** J is at the bottom: new words may pull the page along. */
export const atBottom = (top: number, seen: number, whole: number): boolean => whole - top - seen <= 40;
/** Where to stand after older words came in above, so the line he reads does not move. */
export const keepPlace = (was: { top: number; whole: number }, whole: number): number => was.top + (whole - was.whole);
