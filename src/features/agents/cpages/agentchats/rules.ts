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
}
export type Who = "prompt" | "agent" | "tool";
export interface Item { key: string; at: number; who: Who; text: string; tool: string | null; failed: boolean }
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
    });
  }
  return out.sort((a, b) => b.at - a.at);
}

export function readItems(raw: unknown): Item[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Record<string, unknown>[]).flatMap((x, i) => {
    const text = typeof x?.text === "string" ? x.text : "", tool = words(x?.tool) || null;
    if (!x || (!text.trim() && !tool)) return [];
    return [{ key: words(x.key) || `${num(x.at)}:${i}`, at: num(x.at), who: oneOf(x.who, ["prompt", "agent", "tool"] as const, "agent"), text, tool, failed: x.failed === true }];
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

export const STATE_WORD: Record<RunState, string> = { working: "Working", done: "Done", failed: "Failed", stopped: "Stopped", unknown: "Not known" };
export const STATE_TONE: Record<RunState, string> = { working: "#35c8ff", done: "#3dffae", failed: "#ff6b6b", stopped: "#ffc83d", unknown: "#9aa6b8" };
/** The row's live line: its words, and the turn's time only while it works ("12s", "4m 09s", "1h 05m"). Null when there is neither. */
export function statusOf(c: Pick<AgentChat, "state" | "statusLine" | "elapsedSec">): { words: string; time: string } | null {
  const s = c.state === "working" && c.elapsedSec !== undefined ? Math.floor(c.elapsedSec) : -1, two = (n: number) => String(n).padStart(2, "0");
  const time = s < 0 ? "" : s >= 3600 ? `${Math.floor(s / 3600)}h ${two(Math.floor((s % 3600) / 60))}m` : s >= 60 ? `${Math.floor(s / 60)}m ${two(s % 60)}s` : `${s}s`;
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
  !!a && a.older === b.older && a.items.length === b.items.length && a.items.every((x, i) => { const y = b.items[i]!; return x.key === y.key && x.text === y.text && x.failed === y.failed; });

/** J is at the bottom: new words may pull the page along. */
export const atBottom = (top: number, seen: number, whole: number): boolean => whole - top - seen <= 40;
/** Where to stand after older words came in above, so the line he reads does not move. */
export const keepPlace = (was: { top: number; whole: number }, whole: number): number => was.top + (whole - was.whole);
