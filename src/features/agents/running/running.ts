/**
 * 🧹 SWEEP (J, 25 Nov: "i need these to be always identifiable in my builder if these are running"): the words of
 * "Running on this PC". Pure: what the Helper's GET /lanes/chats says (helper/server/chatsNow.ts), read into plain
 * rows, and every line the list draws. On 25 Nov J found 19 idle chat programs (about 6 GB) in Task Manager; the
 * list is where he sees them first now, with when each one stops.
 */

export type RunChat = { pid: number; chat: string | null; name: string; status: string; idleMin: number; mb: number; running: string[]; stopsAt: number | null };
export type RunServer = { pid: number; port: number | null; ageMin: number; orphan: boolean; mb: number };
export type Watcher = "on" | "started" | "off";
export type RunningNow = { now: number; stale: boolean; watcher: Watcher; idleLimitMin: number; idleWithWorkLimitMin: number; chats: RunChat[]; servers: RunServer[] };

/** Who a chat program is on the lanes board: its badge and its coordinator's colour. */
export type Who = { emoji: string; code: string; name: string; colour: string };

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
    const stops = Date.parse(text(x.stopsAt));
    chats.push({ pid: p, chat: text(x.chat) || null, name: text(x.name) || "(unnamed)", status: text(x.status) || "unknown", idleMin: Math.floor(num(x.idleMin)), mb: num(x.mb), running: Array.isArray(x.running) ? x.running.filter((n): n is string => typeof n === "string" && !!n) : [], stopsAt: Number.isFinite(stops) ? stops : null });
  }
  const servers: RunServer[] = [];
  for (const x of r.servers as Record<string, unknown>[]) {
    const p = pid(x?.pid);
    if (p === null) continue;
    servers.push({ pid: p, port: pid(x.port), ageMin: Math.floor(num(x.ageMin)), orphan: x.orphan === true, mb: num(x.mb) });
  }
  const w = text(r.watcher);
  return { now: num(r.now) || Date.now(), stale: r.stale === true, watcher: w === "on" || w === "started" ? w : "off", idleLimitMin: num(r.idleLimitMin) || 10, idleWithWorkLimitMin: num(r.idleWithWorkLimitMin) || 60, chats, servers };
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
/** "on 12 min", or for one whose chat has gone "left behind 12 min ago: stops within a minute" (the watch stops those at 10). */
export function serverWords(s: Pick<RunServer, "ageMin" | "orphan">, limitMin = 10): string {
  if (!s.orphan) return `on ${span(s.ageMin)}`;
  const left = limitMin - s.ageMin;
  return `its chat is gone · on ${span(s.ageMin)} · ${left > 0 ? `stops in ${span(left)}` : "stops within a minute"}`;
}
/** The foot's one line: what stops idle programs, and whether it is running. */
export function watcherWords(r: Pick<RunningNow, "watcher" | "idleLimitMin" | "idleWithWorkLimitMin">): string {
  if (r.watcher === "started") return "The idle-stopper wasn't running: the Helper has started it";
  if (r.watcher === "off") return "The idle-stopper isn't running, and the Helper can't find it to start it";
  return `An idle program stops after ${r.idleLimitMin} min (${r.idleWithWorkLimitMin} with something still running under it). The chat stays; it starts again when you type in it.`;
}
/** Anything J would want to see without opening the list: an idle program or a server left behind. */
export const worthALook = (r: Pick<RunningNow, "chats" | "servers" | "watcher">) => r.watcher === "off" || r.chats.some((c) => c.status === "idle") || r.servers.some((s) => s.orphan);

/** A row's name: its badge ("🧹 SWEEP") when the lanes board knows the chat, else the program's own name; private, a badge or "a chat". */
export function nameWords(c: Pick<RunChat, "name">, who: Who | null, priv: boolean): string {
  const badge = who ? [who.emoji, who.code].filter(Boolean).join(" ") : "";
  return badge || (priv ? "a chat" : who?.name || c.name);
}
