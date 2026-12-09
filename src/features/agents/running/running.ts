/**
 * 🧹 SWEEP (J, 25 Nov: "i need these to be always identifiable in my builder if these are running"): the words of
 * "Running on this PC". Pure: what the Helper's GET /lanes/chats says (helper/server/chatsNow.ts), read into plain
 * rows, and every line the list draws. On 25 Nov J found 19 idle chat programs (about 6 GB) in Task Manager; the
 * list is where he sees them first now, with when each one stops.
 */

/** 🛑 RUNSTOP: `since` = when its last step began or ended (ms; null from an older Helper), `coord` = a coordinator's program. */
export type RunChat = { pid: number; chat: string | null; name: string; status: string; idleMin: number; mb: number; running: string[]; stopsAt: number | null; since?: number | null; coord?: boolean };
/**
 * 🧹 SWEEP3 (J, 27 Nov: "Yes, group them"): one test server is one row: its starter, the server and its build workers,
 * `mb` all of them. `owner` = the chat program's pid when the watch knows whose it is; `stopsAt` = when the watch stops it.
 */
export type RunServer = { pid: number; port: number | null; ageMin: number; orphan: boolean; mb: number; parts: number; owner: number | null; session: string | null; inUse: boolean; unusedMin: number; keep: boolean; stopsAt: number | null };
export type Watcher = "on" | "started" | "off" | "rest";
/**
 * 🛡 PCGUARD (J, 8 Dec: "i need an automated system that stops these processes at appropraite times and routes my processes"):
 * the Helper's own guard. Free memory and its floor, heavy jobs running against the limit, who waits for a turn, and
 * the last few things it stopped. Null from a Helper without the guard.
 */
export type GuardNow = { freeMb: number; totalMb: number; floorMb: number; paused: boolean; slots: number; used: number; waiting: { kind: string; what: string; waitedMin: number }[]; stopped: { at: number; why: string }[] };
/** 🛑 RUNSTOP: `live` = the chats' states were read just now; `updated` = when the file under it was written (ms). */
export type RunningNow = { now: number; stale: boolean; live?: boolean; updated?: number | null; watcher: Watcher; idleLimitMin: number; idleWithWorkLimitMin: number; chats: RunChat[]; servers: RunServer[]; guard?: GuardNow | null };

/** Who a chat program is on the lanes board: its badge and its coordinator's colour. */
export type Who = { emoji: string; code: string; name: string; colour: string; /** 🛑 RUNSTOP: a coordinator: never stopped here. */ coord?: boolean; /** finished, archived or retired on the board. */ done?: boolean };

export const TITLE = "Running on this PC";
export const NO_HELPER_WORDS = "Start the Polio Helper to see what runs on this PC";
export const OLD_HELPER_WORDS = "Update the Polio Helper to see what runs on this PC";
export const NOTHING_WORDS = "No Claude chat program is running";
export const STOPPED_WORDS = "stopped";
export const GONE_WORDS = "already gone";

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
const pid = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null);
const text = (v: unknown) => (typeof v === "string" ? v : "");

export function readRunning(raw: unknown): RunningNow | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || !Array.isArray(r.chats) || !Array.isArray(r.servers)) return null;
  const chats: RunChat[] = [];
  for (const x of r.chats as Record<string, unknown>[]) {
    const p = pid(x?.pid);
    if (p === null) continue;
    const stops = Date.parse(text(x.stopsAt)), since = Date.parse(text(x.since));
    chats.push({ pid: p, chat: text(x.chat) || null, name: text(x.name) || "(unnamed)", status: text(x.status) || "unknown", idleMin: Math.floor(num(x.idleMin)), mb: num(x.mb), running: Array.isArray(x.running) ? x.running.filter((n): n is string => typeof n === "string" && !!n) : [], stopsAt: Number.isFinite(stops) ? stops : null, since: Number.isFinite(since) ? since : null, coord: x.coord === true || isCoordName(text(x.name)) });
  }
  const servers: RunServer[] = [];
  for (const x of r.servers as Record<string, unknown>[]) {
    const p = pid(x?.pid);
    if (p === null) continue;
    const stops = Date.parse(text(x.stopsAt));
    servers.push({
      pid: p, port: pid(x.port), ageMin: Math.floor(num(x.ageMin)), orphan: x.orphan === true, mb: num(x.mb), parts: Math.max(1, Math.floor(num(x.parts))),
      owner: pid(x.owner), session: text(x.session) || null, inUse: x.inUse === true, unusedMin: Math.floor(num(x.unusedMin)), keep: x.keep === true,
      stopsAt: Number.isFinite(stops) ? stops : null,
    });
  }
  const w = text(r.watcher);
  const updated = Date.parse(text(r.updated));
  return { now: num(r.now) || Date.now(), stale: r.stale === true, live: r.live === true, updated: Number.isFinite(updated) ? updated : null, watcher: w === "on" || w === "started" || w === "rest" ? w : "off", idleLimitMin: num(r.idleLimitMin) || 10, idleWithWorkLimitMin: num(r.idleWithWorkLimitMin) || 60, chats, servers, guard: readGuard(r.guard) };
}

function readGuard(raw: unknown): GuardNow | null {
  const g = raw as Record<string, unknown> | null;
  if (!g || typeof g !== "object" || !g.queue || typeof g.queue !== "object") return null;
  const q = g.queue as Record<string, unknown>;
  const rows = (v: unknown) => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Record<string, unknown>[]) : []);
  return {
    freeMb: num(g.freeMb), totalMb: num(g.totalMb), floorMb: num(g.floorMb) || 3072, paused: g.paused === true, slots: Math.max(1, num(q.slots)), used: num(q.used),
    waiting: rows(q.waiting).map((x) => ({ kind: text(x.kind), what: text(x.what).slice(0, 80), waitedMin: Math.floor(num(x.waitedMin)) })),
    stopped: rows(g.stopped).map((x) => ({ at: Date.parse(text(x.at)) || 0, why: text(x.why).slice(0, 160) })).filter((x) => x.why),
  };
}

/** "339 MB", "1.8 GB". */
export function mbWords(mb: number): string {
  return mb >= 1000 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`;
}
const span = (min: number) => (min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} d`);

/** The line at the top: "3 programs · 1.4 GB". Chat programs and test servers alike. */
export function totalWords(r: Pick<RunningNow, "chats" | "servers">): string {
  const n = r.chats.length + r.servers.length;
  if (!n) return NOTHING_WORDS;
  const mb = [...r.chats, ...r.servers].reduce((a, x) => a + x.mb, 0);
  return `${n} ${n === 1 ? "program" : "programs"} · ${mbWords(mb)}`;
}
/** The key's few letters: "3 · 1.4 GB"; nothing running is "0". */
export function keyWords(r: Pick<RunningNow, "chats" | "servers">): string {
  const n = r.chats.length + r.servers.length;
  return n ? `${n} · ${mbWords([...r.chats, ...r.servers].reduce((a, x) => a + x.mb, 0))}` : "0";
}

/** "busy", "idle 4 min", "waiting": the program's own word, with how long for an idle one. */
export function stateWords(c: Pick<RunChat, "status" | "idleMin">): string {
  return c.status === "idle" ? `idle ${span(c.idleMin)}` : c.status;
}
/** "stops in 6 min" for an idle one; due or overdue is "stops within a minute". Nothing for one that is not idle. */
export function stopsWords(c: Pick<RunChat, "status" | "stopsAt">, now: number): string {
  if (c.status !== "idle" || c.stopsAt === null) return "";
  const min = Math.ceil((c.stopsAt - now) / 60_000);
  return min <= 0 ? "stops within a minute" : `stops in ${span(min)}`;
}
/** "still running: bash.exe ×2, node.exe": what is left under an idle or busy chat; nothing when nothing is. */
export function underWords(running: string[]): string {
  if (!running.length) return "";
  const count = new Map<string, number>();
  for (const n of running) count.set(n, (count.get(n) ?? 0) + 1);
  return `still running: ${[...count].map(([n, k]) => (k > 1 ? `${n} ×${k}` : n)).join(", ")}`;
}
/** "Test server · port 3131": the port is what tells two apart. */
export function serverName(s: Pick<RunServer, "port">): string {
  return s.port ? `Test server · port ${s.port}` : "Test server";
}
/** Under its chat: "test server · port 3114". */
export function childName(s: Pick<RunServer, "port">): string {
  return s.port ? `test server · port ${s.port}` : "test server";
}
/** "stops in 3 min", "stops within a minute", or nothing when the watch will not stop it (J's own). */
export function serverStops(s: Pick<RunServer, "stopsAt">, now: number): string {
  if (s.stopsAt === null) return "";
  const min = Math.ceil((s.stopsAt - now) / 60_000);
  return min <= 0 ? "stops within a minute" : `stops in ${span(min)}`;
}
/**
 * "in use", "not used for 2 min", and for one whose chat has gone "its chat is gone · on 12 min". With `now`, the
 * watch's stop is added: "not used for 2 min · stops in 3 min". An old watch (no stopsAt) keeps the old words.
 */
export function serverWords(s: Pick<RunServer, "ageMin" | "orphan"> & Partial<Pick<RunServer, "inUse" | "unusedMin" | "stopsAt">>, limitMin = 10, now?: number): string {
  const use = s.inUse ? "in use" : s.unusedMin ? `not used for ${span(s.unusedMin)}` : `on ${span(s.ageMin)}`;
  const first = s.orphan ? `its chat is gone · on ${span(s.ageMin)}` : use;
  if (now !== undefined && s.stopsAt !== undefined) { const st = serverStops({ stopsAt: s.stopsAt ?? null }, now); return st ? `${first} · ${st}` : first; }
  if (!s.orphan) return first;
  const left = limitMin - s.ageMin;
  return `${first} · ${left > 0 ? `stops in ${span(left)}` : "stops within a minute"}`;
}

/** A chat program with its own test servers under it, and the memory of all of them. */
export type ChatGroup = { chat: RunChat; servers: RunServer[]; mb: number };
/** The list's rows: each chat with its servers (P2.1), then servers no chat on the list owns (P2.3, at the bottom). */
export function groupRunning(r: Pick<RunningNow, "chats" | "servers">): { chats: ChatGroup[]; loose: RunServer[] } {
  const chats = r.chats.map((chat) => {
    const servers = r.servers.filter((s) => s.owner === chat.pid);
    return { chat, servers, mb: chat.mb + servers.reduce((a, s) => a + s.mb, 0) };
  });
  const owned = new Set(chats.flatMap((g) => g.servers.map((s) => s.pid)));
  return { chats, loose: r.servers.filter((s) => !owned.has(s.pid)) };
}
/** The foot's one line: what stops idle programs, and whether it is running. */
export function watcherWords(r: Pick<RunningNow, "watcher" | "idleLimitMin" | "idleWithWorkLimitMin" | "guard">): string {
  if (r.guard) {
    if (r.watcher === "started") return "The Helper's stopper had stopped: started again just now";
    return `The Helper stops a test server nobody used for ${r.idleLimitMin} min (1 min once its chat is gone), and shells, builds and browsers a finished chat left. Chats are never stopped on their own: an idle one stops here, at once.`;
  }
  if (r.watcher === "started") return "The idle-stopper wasn't running: the Helper has started it";
  // 🪶 HELPERLIGHT (J, 8 Dec): the Helper no longer runs the idle-stopper; nothing to fix, so said quietly.
  if (r.watcher === "rest") return "The idle-stopper is off: the Helper no longer runs it (you asked, 8 Dec)";
  if (r.watcher === "off") return "The idle-stopper isn't running, and the Helper can't find it to start it";
  return `An idle program stops after ${r.idleLimitMin} min (${r.idleWithWorkLimitMin} with something still running under it). The chat stays; it starts again when you type in it.`;
}
/** Anything J would want to see without opening the list: an idle program, a server left behind, low memory or a job waiting. */
export const worthALook = (r: Pick<RunningNow, "chats" | "servers" | "watcher" | "guard">) => r.watcher === "off" || r.chats.some((c) => c.status === "idle") || r.servers.some((s) => s.orphan) || !!r.guard?.paused || !!r.guard?.waiting.length;

/** "20.1 GB free · heavy jobs 1 of 2"; under the floor: "Memory low: 2.1 GB free (under 3.0 GB) · new heavy jobs wait". */
export function guardWords(g: GuardNow): string {
  const jobs = `heavy jobs ${g.used} of ${g.slots}`;
  if (g.paused) return `Memory low: ${mbWords(g.freeMb)} free (under ${mbWords(g.floorMb)}) · new heavy jobs wait`;
  return `Memory ${mbWords(g.freeMb)} free (the Helper steps in under ${mbWords(g.floorMb)}) · ${jobs}`;
}
/** "Waiting for a turn: build (WORKX) 2 min, server 0 min"; nothing when nobody waits. */
export function waitingWords(g: GuardNow): string {
  if (!g.waiting.length) return "";
  return `Waiting for a turn: ${g.waiting.map((w) => `${w.what || w.kind} ${span(w.waitedMin)}`).join(", ")}`;
}
/** "Last stopped 3 min ago: test server on port 3652: its chat is gone"; nothing when it stopped nothing yet. */
export function lastStopWords(g: GuardNow, now: number): string {
  const s = g.stopped[0];
  if (!s) return "";
  const min = Math.max(0, Math.floor((now - s.at) / 60_000));
  return `Last stopped ${min ? `${span(min)} ago` : "just now"}: ${s.why}`;
}

/** A row's name: its badge ("🧹 SWEEP") when the lanes board knows the chat, else the program's own name; private, a badge or "a chat". */
export function nameWords(c: Pick<RunChat, "name">, who: Who | null, priv: boolean): string {
  const badge = who ? [who.emoji, who.code].filter(Boolean).join(" ") : "";
  return badge || (priv ? "a chat" : who?.name || c.name);
}

/** 🖥 CPANEL6: one chat's program memory in MB (all its programs), or null when the Helper lists none for it. */
export function mbOfChat(now: RunningNow | null, chatId: string): number | null {
  if (!now || !chatId) return null;
  const hit = now.chats.filter((c) => c.chat === chatId);
  return hit.length ? hit.reduce((n, c) => n + c.mb, 0) : null;
}

/* ------------------------------------------------------------------------------------------------------------------
 * 🛑 RUNSTOP (J, 9 Dec: "sort by most recent, put all idle chats at the bottom, make sure stopping is instantaneous and
 * the active and busy chats are protected and accurately indcated for so i can clear all the ones making my pc
 * unbearable to use"). Pure: the order, who may be stopped, the words on a kept row, and "Stop all idle".
 * ------------------------------------------------------------------------------------------------------------------ */

/** A coordinator by its name (🧭 or "Coordinator"), for a Helper that does not say. */
export const isCoordName = (name: string) => /🧭|coordinator/i.test(name);
/** Working = a turn running now or waiting on J: anything but idle. */
export const isWorkingChat = (c: Pick<RunChat, "status">) => c.status !== "idle";
export const WORKING_WORDS = "working: stop it from its chat";
export const COORD_WORDS = "a coordinator: stop it from its chat";
export type Kept = "working" | "coordinator" | null;
/** Why a chat is kept (its Stop greyed), or null when J may stop it. */
export function keptWhy(c: Pick<RunChat, "status" | "name" | "coord">, who: Who | null): Kept {
  if (c.coord || who?.coord || isCoordName(c.name)) return "coordinator";
  if (isWorkingChat(c)) return "working";
  return null;
}
export const keptWords = (k: Kept) => (k === "coordinator" ? COORD_WORDS : k === "working" ? WORKING_WORDS : "");

/** Its place: 0 working, 1 idle, 2 finished (idle, its chat done on the board). */
export function rankOf(c: Pick<RunChat, "status">, who: Who | null): 0 | 1 | 2 { return isWorkingChat(c) ? 0 : who?.done ? 2 : 1; }
/** When it last moved (ms): its own status time, else now less its idle minutes. */
const lastMoved = (c: Pick<RunChat, "since" | "idleMin">, now: number) => c.since ?? now - c.idleMin * 60_000;
/** Working chats first, then idle, then finished; most recent first inside each. */
export function orderChats<G extends { chat: RunChat }>(groups: G[], who: (chat: string | null) => Who | null, now: number): G[] {
  return groups.map((g) => ({ g, r: rankOf(g.chat, who(g.chat.chat)), t: lastMoved(g.chat, now) })).sort((a, b) => a.r - b.r || b.t - a.t || a.g.chat.pid - b.g.chat.pid).map((x) => x.g);
}
/** The row's state: "working now", "waiting for you", "idle 23 min", "finished · idle 2 h". */
export function stateNow(c: Pick<RunChat, "status" | "idleMin">, who: Who | null): string {
  if (c.status === "busy") return "working now";
  if (c.status === "waiting") return "waiting for you";
  if (c.status !== "idle") return c.status;
  return who?.done ? `finished · idle ${span(c.idleMin)}` : `idle ${span(c.idleMin)}`;
}
/** What one row holds, said plainly: "still using 300 MB" for a finished chat, else the memory alone. */
export const memNow = (mb: number, who: Who | null, c: Pick<RunChat, "status">) => (who?.done && c.status === "idle" ? `still using ${mbWords(mb)}` : mbWords(mb));
/** Every chat J may stop now (idle, not a coordinator), with what stopping them all frees (their test servers too). */
export function idleToStop(groups: ChatGroup[], who: (chat: string | null) => Who | null): { pids: number[]; mb: number } {
  const pick = groups.filter((g) => keptWhy(g.chat, who(g.chat.chat)) === null);
  return { pids: pick.map((g) => g.chat.pid), mb: pick.reduce((a, g) => a + g.mb, 0) };
}
/** "Stop all 21 idle · frees 6.2 GB". */
export const stopAllWords = (n: number, mb: number) => `Stop all ${n} idle · frees ${mbWords(mb)}`;
/**
 * An old Helper reads a file nobody writes any more (🪶 HELPERLIGHT ended Pleo's idle watch; a Helper from before
 * 🛡 PCGUARD still restarts it, and it exits at once): its rows are as old as the file. Said, never shown as now.
 */
export function staleWords(r: Pick<RunningNow, "stale" | "live" | "updated" | "now">): string {
  if (r.live || !r.stale) return "";
  const min = r.updated ? Math.max(1, Math.floor((r.now - r.updated) / 60_000)) : null;
  return `This list is ${min ? `${span(min)} old` : "old"}: run Update Polio Helper for a live one. Stop still works.`;
}
