/**
 * 🧹 SWEEP (J, 25 Nov: "i need these to be always identifiable in my builder if these are running"): the words of
 * "Running on this PC". Pure: what the Helper's GET /lanes/chats says (helper/server/chatsNow.ts), read into plain
 * rows, and every line the list draws. On 25 Nov J found 19 idle chat programs (about 6 GB) in Task Manager; the
 * list is where he sees them first now, with when each one stops.
 */

import { isRealDesktopTitle, secondaryCodeBadge } from "../desktopTitle.ts";

/** 🛑 RUNSTOP: `since` = when its last step began or ended (ms; null from an older Helper), `coord` = a coordinator's program. */
export type RunChat = { pid: number; chat: string | null; name: string; status: string; idleMin: number; mb: number; running: string[]; stopsAt: number | null; since?: number | null; coord?: boolean;
  /** 📊 USAGELINES: what an idle chat still has going ("shell", "test server", "helper"); from the Helper, else read off its jobs. */
  background?: string[];
  /** When its program started (ms), for the running time; absent from an older Helper. */
  startedAt?: number | null };
/**
 * 🧹 SWEEP3 (J, 27 Nov: "Yes, group them"): one test server is one row: its starter, the server and its build workers,
 * `mb` all of them. `owner` = the chat program's pid when the watch knows whose it is; `stopsAt` = when the watch stops it.
 */
export type RunServer = { pid: number; port: number | null; ageMin: number; orphan: boolean; mb: number; parts: number; owner: number | null; session: string | null; inUse: boolean; unusedMin: number; keep: boolean; stopsAt: number | null };
/** 🏷 CPANELNAMES: a chat working in the Codex or Antigravity app: no program of its own, so no pid, no memory and nothing to stop. */
export type RunApp = { id: string; app: "codex" | "antigravity"; title: string };
export type Watcher = "on" | "started" | "off" | "rest";
/**
 * 🖥 PROCVIEW (J, 9 Dec: "all of these processes in the builder … assorting terminals to the chat thats running them so
 * i can stop ones that grow too big"): one job a chat started, whatever it is (test server, build, Gradle, test browser,
 * shell), as one row with its whole tree's memory. From the guard's jobs; an older file's test servers become jobs too,
 * so the list draws one kind of row.
 */
export type JobKind = "server" | "build" | "gradle" | "java" | "browser" | "bash";
export type RunJob = { pid: number; kind: JobKind; port: number | null; mb: number; parts: number; owner: number | null; orphan: boolean; inUse: boolean; ageMin: number; names: string[]; stopsAt: number | null };
/**
 * 🛡 PCGUARD (J, 8 Dec: "i need an automated system that stops these processes at appropraite times and routes my processes"):
 * the Helper's own guard. Free memory and its floor, heavy jobs running against the limit, who waits for a turn, and
 * the last few things it stopped. Null from a Helper without the guard.
 */
export type GuardNow = { freeMb: number; totalMb: number; floorMb: number; paused: boolean; slots: number; used: number; waiting: { kind: string; what: string; waitedMin: number }[]; stopped: { at: number; why: string }[] };
/** 🛑 RUNSTOP: `live` = the chats' states were read just now; `updated` = when the file under it was written (ms). */
export type RunningNow = { now: number; stale: boolean; live?: boolean; updated?: number | null; watcher: Watcher; idleLimitMin: number; idleWithWorkLimitMin: number; /** Absent from an older Helper. */ apps?: RunApp[]; chats: RunChat[]; servers: RunServer[]; /** 🖥 PROCVIEW: every job, servers included. */ jobs: RunJob[]; guard?: GuardNow | null };

/** Who a chat program is on the lanes board: its badge and its coordinator's colour. */
export type Who = { emoji: string; code: string; name: string; colour: string; /** Its title in the desktop app. */ desktopTitle?: string; /** When J typed its name (`code`) himself. */ namedAt?: string; /** 🛑 RUNSTOP: a coordinator: never stopped here. */ coord?: boolean; /** finished, archived or retired on the board. */ done?: boolean };

export const TITLE = "Running on this PC";
export const NO_HELPER_WORDS = "Start the Polio Helper to see what runs on this PC";
export const OLD_HELPER_WORDS = "Update the Polio Helper to see what runs on this PC";
export const RETRY_WORDS = "The Polio Helper didn't answer. Trying again.";
export type Can = "checking" | "yes" | "no-helper" | "old-helper" | "retry";
/** What a read of the list means, by its HTTP status (null: no answer at all). Only a Helper that lacks the path (403, 404) is an old one. */
export function canAfter(status: number | null, readable: boolean): Can {
  if (status === 403 || status === 404) return "old-helper";
  return status !== null && status >= 200 && status < 300 && readable ? "yes" : "retry";
}
/** The line shown for it, and whether the last good list stays up under it. */
export const canWords = (can: Can): string | null => (can === "no-helper" ? NO_HELPER_WORDS : can === "old-helper" ? OLD_HELPER_WORDS : can === "retry" ? RETRY_WORDS : null);
export const keepsList = (can: Can): boolean => can === "yes" || can === "retry";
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
    const stops = Date.parse(text(x.stopsAt)), since = Date.parse(text(x.since)), started = Date.parse(text(x.startedAt));
    chats.push({ pid: p, chat: text(x.chat) || null, name: text(x.name) || "(unnamed)", status: text(x.status) || "unknown", idleMin: Math.floor(num(x.idleMin)), mb: num(x.mb), running: Array.isArray(x.running) ? x.running.filter((n): n is string => typeof n === "string" && !!n) : [], stopsAt: Number.isFinite(stops) ? stops : null, since: Number.isFinite(since) ? since : null, ...(Number.isFinite(started) ? { startedAt: started } : {}), coord: x.coord === true || isCoordName(text(x.name)), ...(Array.isArray(x.background) ? { background: x.background.filter((n): n is string => typeof n === "string" && !!n).slice(0, 8) } : {}) });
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
  const jobs = Array.isArray(r.jobs) ? readJobs(r.jobs as Record<string, unknown>[], servers) : servers.map(serverJob);
  for (const c of chats) c.background ??= backgroundOf(c, jobs);
  const apps: RunApp[] = [];
  for (const x of Array.isArray(r.apps) ? (r.apps as Record<string, unknown>[]) : []) {
    const id = text(x?.id), app = x?.app === "codex" || x?.app === "antigravity" ? x.app : null;
    if (id && app && !apps.some((a) => a.id === id)) apps.push({ id, app, title: text(x.title).trim() || "Untitled chat" });
  }
  return { apps, jobs, now: num(r.now) || Date.now(), stale: r.stale === true, live: r.live === true, updated: Number.isFinite(updated) ? updated : null, watcher: w === "on" || w === "started" || w === "rest" ? w : "off", idleLimitMin: num(r.idleLimitMin) || 10, idleWithWorkLimitMin: num(r.idleWithWorkLimitMin) || 60, chats, servers, guard: readGuard(r.guard) };
}

const KINDS: JobKind[] = ["server", "build", "gradle", "java", "browser", "bash"];
const serverJob = (s: RunServer): RunJob => ({ pid: s.pid, kind: "server", port: s.port, mb: s.mb, parts: s.parts, owner: s.owner, orphan: s.orphan, inUse: s.inUse, ageMin: s.ageMin, names: [], stopsAt: s.stopsAt });
function readJobs(raw: Record<string, unknown>[], servers: RunServer[]): RunJob[] {
  const out: RunJob[] = [];
  for (const x of raw) {
    const p = pid(x?.pid), kind = KINDS.find((k) => k === x?.kind);
    if (p === null || !kind) continue;
    out.push({
      pid: p, kind, port: pid(x.port), mb: num(x.mb), parts: Math.max(1, Math.floor(num(x.parts))), owner: pid(x.owner), orphan: x.orphan === true, inUse: x.inUse === true,
      ageMin: Math.floor(num(x.ageMin)), names: Array.isArray(x.names) ? x.names.filter((n): n is string => typeof n === "string" && !!n).slice(0, 24) : [],
      stopsAt: servers.find((s) => s.pid === p)?.stopsAt ?? null,
    });
  }
  return out;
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

/* ------------------------------------------------------------------------------------------------------------------
 * Plain names (J, 27 Dec 2026: "I want a better harness mainly"): the swarm calls its programs
 * "OPUS_B18_HARNESS_CONTROL · Opus Med · Harness Contro…". J reads "Opus Med · Harness Control"; the code stays in the
 * tooltip and in the full report. The group chat's cards use the same words.
 * ------------------------------------------------------------------------------------------------------------------ */
const SPELT: Record<string, string> = { CPANEL: "C-Panel", MODSYS: "mod systems" };
const SHOUTED = /^(?:MC|PC|UI|UX|HUD|AI|API|FPS|OC|US|NPC|GLB|ADS|GPU|CPU)$/;
/** "OPUS_B18_HARNESS_CONTROL" → "harness control"; "OPUS_COORD_MODSYS_REV15_B2" → "mod systems review". Any other text stays. */
export function laneWords(code: string): string {
  if (!/^OPUS_[A-Z0-9_]+…?$/.test(code)) return code;
  let parts = code.replace("…", "").split("_").filter(Boolean).slice(1), job = "";
  if (parts[0] === "COORD") {
    job = parts.some((p) => /^REV\d+$/.test(p)) ? "review" : parts.some((p) => /^W\d+$/.test(p)) ? "plan" : "";
    parts = parts.slice(1).filter((p) => !/^(?:REV|W|B)\d+$/.test(p));
  } else if (parts.length > 1 && /^(?:[A-Z]\d{1,2}|WAVE\d+)$/.test(parts[0]!)) parts = parts.slice(1);
  const words = parts.map((p) => SPELT[p] ?? (SHOUTED.test(p) || /\d/.test(p) ? p : p.toLowerCase()));
  return [...words, job].filter(Boolean).join(" ") || "lane";
}
/** A sentence without lane codes: one in brackets or in front of the sentence goes, any other reads as words. */
export function plainCodes(s: string): string {
  return s.replace(/\s*\(\s*\x60?OPUS_[A-Z0-9_]+…?\x60?\s*\)/g, "")
    .replace(/^([^\p{L}\p{N}]*?)[\x60*]*OPUS_[A-Z0-9_]+[\x60*]*\s*(?::|·|—|–|-)[\s*]+(?=[^\n]{20})/u, "$1")
    .replace(/\x60?\b(OPUS_[A-Z0-9_]+)\b\x60?/g, (_, code: string) => laneWords(code));
}
const capitals = (s: string) => s.replace(/(^|\s)(\p{Ll})/gu, (_, gap: string, c: string) => gap + c.toUpperCase());
/** "Opus Med", "Opus Refine", "Opus Med Review W15#2": who does it, not what it is. */
const ROLE = /^(?:Opus|Fable|Sonnet|Haiku|Helium|Neon|Astra)(?:\s+\d[\d.]*)?(?:\s+(?:Low|Med|Medium|High|xHigh|Max))?(?:\s+(?:Refine|Fix|Review|Plan|Build|Polish)(?:\s+W\d+(?:#\d+)?)?)?$/i;
/** A command line or a script's path, whole: "node agents/neon/opus-swarm.mjs --pool 3", "C:\\…\\astra-review.ps1". */
const SCRIPT = /^(?:["']?(?:\S*[\\/])?(?:node|python3?|powershell|pwsh|bash|sh|cmd|npx|tsx)(?:\.exe)?["']?\s[^\n]*?|["']?(?:[A-Za-z]:|\.{0,2})?[\\/][^\n]*?|["']?[\w.-]+[\\/]\S*?|["']?)([\w.-]+)\.(?:mjs|cjs|js|tsx?|ps1|sh|py|bat|cmd)["']?(?:\s+-[^\n]*|\s+\/[^\n]*)?$/i;
/** A program's or a sender's name as J reads it. A name with no code and no script in it comes back as it is. */
export function plainTitle(raw: string): string {
  if (!/OPUS_[A-Z0-9]/.test(raw)) {
    const script = SCRIPT.exec(raw.trim())?.[1];
    if (!script) return raw;
    const words = script.replace(/[-_.]+/g, " ").trim();
    return words[0]!.toUpperCase() + words.slice(1);
  }
  let icon = "", code = "";
  const said: string[] = [];
  for (const part of raw.trim().replace(/\s*·\s*…$/, "").split(/\s+·\s+/)) {
    const m = /^([^\p{L}\p{N}]*)(OPUS_[A-Z0-9_]+)(…?)$/u.exec(part);
    if (!m) { said.push(plainCodes(part)); continue; }
    icon ||= m[1]!.trim();
    /* The program list cuts a name short: the whole code beats a cut one. */
    if (!code || (code.endsWith("…") && !m[3])) code = m[2]! + m[3]!;
  }
  if (code && !said.some((p) => !ROLE.test(p.replace(/^[^\p{L}\p{N}]+/u, "")) && !p.endsWith("…"))) {
    const kept = said.filter((p) => !p.endsWith("…"));
    said.splice(0, said.length, ...kept, capitals(laneWords(code)));
  }
  return (icon ? icon + " " : "") + said.join(" · ");
}
/** How long something has run, by the second: "42s", "12m 05s", "1h 04m", "2d 3h". */
export function elapsedWords(since: number, now: number): string {
  const s = Math.max(0, Math.floor((now - since) / 1000)), two = (n: number) => String(n).padStart(2, "0");
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${two(s % 60)}s`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ${two(Math.floor(s / 60) % 60)}m`;
  return `${Math.floor(s / 86_400)}d ${Math.floor(s / 3600) % 24}h`;
}

/** "339 MB", "1.8 GB". */
export function mbWords(mb: number): string {
  return mb >= 1000 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`;
}
const span = (min: number) => (min < 60 ? `${min} min` : min < 1440 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} d`);

/** 🖥 PROCVIEW: what is on the list: chat programs and every job (a file without jobs: its test servers). */
type Listed = Pick<RunningNow, "chats" | "servers"> & Partial<Pick<RunningNow, "jobs">>;
const rowsOf = (r: Listed) => [...r.chats, ...(r.jobs ?? r.servers)];
/** The line at the top: "3 programs · 1.4 GB". Chat programs and their jobs alike. */
export function totalWords(r: Listed): string {
  const all = rowsOf(r), n = all.length;
  if (!n) return NOTHING_WORDS;
  return `${n} ${n === 1 ? "program" : "programs"} · ${mbWords(all.reduce((a, x) => a + x.mb, 0))}`;
}
/** The key's few letters: "3 · 1.4 GB"; nothing running is "0". */
export function keyWords(r: Listed): string {
  const all = rowsOf(r);
  return all.length ? `${all.length} · ${mbWords(all.reduce((a, x) => a + x.mb, 0))}` : "0";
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

/** A chat program with what it started under it (heaviest first), and the memory of all of them. */
export type ChatGroup = { chat: RunChat; servers: RunServer[]; jobs: RunJob[]; mb: number };
/** The list's rows: each chat with its jobs, then jobs no chat on the list owns ("Left behind", at the bottom). */
export function groupRunning(r: Listed): { chats: ChatGroup[]; loose: RunJob[] } {
  const all = r.jobs ?? r.servers.map(serverJob);
  const heavy = (a: RunJob, b: RunJob) => b.mb - a.mb || a.pid - b.pid;
  const chats = r.chats.map((chat) => {
    const jobs = all.filter((j) => j.owner === chat.pid).sort(heavy);
    return { chat, servers: r.servers.filter((x) => x.owner === chat.pid), jobs, mb: chat.mb + jobs.reduce((a, j) => a + j.mb, 0) };
  });
  const owned = new Set(chats.flatMap((g) => g.jobs.map((j) => j.pid)));
  return { chats, loose: all.filter((j) => !owned.has(j.pid)).sort(heavy) };
}

/* 🖥 PROCVIEW: a job's words. */
/** Past this a job is "big" (J: "stop ones that grow too big"): red, and the key turns amber. */
export const BIG_MB = 1536;
export const isBig = (j: Pick<RunJob, "mb">) => j.mb >= BIG_MB;
export const BIG_WORDS = "big";
const KIND_WORDS: Record<JobKind, string> = { server: "test server", build: "build", gradle: "Minecraft build (Gradle)", java: "Java program", browser: "test browser", bash: "shell" };
/** "test server · port 3712", "test browser", "shell"; capitalised for a row with no chat above it. */
export function jobName(j: Pick<RunJob, "kind" | "port">, top = false): string {
  const w = KIND_WORDS[j.kind] + (j.port ? ` · port ${j.port}` : "");
  return top ? w[0]!.toUpperCase() + w.slice(1) : w;
}
/** "node.exe ×3, bash.exe": what the tree holds, image names only; nothing for a one-program job. */
export function namesWords(names: string[]): string {
  if (names.length < 2) return "";
  const count = new Map<string, number>();
  for (const n of names) count.set(n, (count.get(n) ?? 0) + 1);
  return [...count].map(([n, k]) => (k > 1 ? `${n} ×${k}` : n)).join(", ");
}
/** "in use", "on 12 min", "its chat is gone · on 3 min", with the guard's stop time for a test server. */
export function jobWords(j: Pick<RunJob, "inUse" | "ageMin" | "orphan" | "stopsAt" | "kind">, now: number): string {
  const first = j.orphan ? `its chat is gone · on ${span(j.ageMin)}` : j.inUse && j.kind === "server" ? "in use" : `on ${span(j.ageMin)}`;
  const st = serverStops({ stopsAt: j.stopsAt }, now);
  return st ? `${first} · ${st}` : first;
}
/** The memory bar's share (0-1) against the heaviest row on the list, so a big one stands out at a glance. */
export const barShare = (mb: number, most: number) => (most > 0 ? Math.max(0.02, Math.min(1, mb / most)) : 0);
/** "Left behind": jobs whose chat is not on the list. */
export const LOOSE_WORDS = "Left behind";
export const JOB_STOP_WORDS = "Stops this program and everything under it now. Its chat keeps going.";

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
export const worthALook = (r: Pick<RunningNow, "chats" | "servers" | "watcher" | "guard"> & Partial<Pick<RunningNow, "jobs">>) => r.watcher === "off" || r.chats.some((c) => !isWorkingChat(c)) || r.servers.some((x) => x.orphan) || !!r.jobs?.some((j) => j.orphan || isBig(j)) || !!r.guard?.paused || !!r.guard?.waiting.length;

/** "20.1 GB free · heavy jobs 1 of 2"; under the floor: "Memory low: 2.1 GB free (under 3.0 GB) · new heavy jobs wait". */
export function guardWords(g: GuardNow): string {
  const jobs = `heavy jobs ${g.used} of ${g.slots}`;
  if (g.paused) return `Memory low: ${mbWords(g.freeMb)} free (under ${mbWords(g.floorMb)}) · new heavy jobs wait`;
  return `Memory ${mbWords(g.freeMb)} free (the Helper steps in under ${mbWords(g.floorMb)}) · ${jobs}`;
}
/** "Waiting for a turn: build (WORKX) 2 min, server 0 min"; nothing when nobody waits. */
export function waitingWords(g: GuardNow): string {
  if (!g.waiting.length) return "";
  return `Waiting for a turn: ${g.waiting.map((w) => `${plainTitle(w.what || w.kind)} ${span(w.waitedMin)}`).join(", ")}`;
}
/** "Last stopped 3 min ago: test server on port 3652: its chat is gone"; nothing when it stopped nothing yet. */
export function lastStopWords(g: GuardNow, now: number): string {
  const s = g.stopped[0];
  if (!s) return "";
  const min = Math.max(0, Math.floor((now - s.at) / 60_000));
  return `Last stopped ${min ? `${span(min)} ago` : "just now"}: ${plainCodes(s.why)}`;
}

/** A row's name: the one J typed, else its desktop title, else its badge ("🧹 SWEEP"), else the program's own name; private, a badge or "a chat". */
export function nameWords(c: Pick<RunChat, "name">, who: Who | null, priv: boolean): string {
  const badge = who ? plainTitle([who.emoji, who.code].filter(Boolean).join(" ")) : "";
  if (priv) return badge || "a chat";
  if (who?.namedAt) return badge || who.name || c.name;
  if (isRealDesktopTitle(who?.desktopTitle)) return plainTitle(who.desktopTitle.trim());
  return badge || plainTitle(who?.name || c.name);
}
export const APPS_WORDS = "Working in other apps";
/** A working app chat's row: its title and its app; private, "a chat". */
export const appWords = (a: RunApp, priv: boolean) => ({ name: priv ? "a chat" : a.title, app: a.app === "codex" ? "Codex" : "Antigravity", state: "working now" });
/** The lane code beside a row that shows a title; "" when the name says it already, and on a private screen. */
export function badgeWords(name: string, who: Who | null, priv: boolean): string {
  return priv || !who || /^OPUS_/.test(who.code) ? "" : secondaryCodeBadge(name, who.code);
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
/**
 * 📊 USAGELINES (J, 12 Dec 2026: "stop all idle stopped all my running chats and failed their background commands"): a chat
 * says "idle" as soon as its turn ends, also while a command it left running is about to wake it. Such a chat is working.
 */
export function backgroundOf(c: Pick<RunChat, "pid" | "running">, jobs: Pick<RunJob, "kind" | "owner">[]): string[] {
  const out = new Set(jobs.filter((j) => j.owner === c.pid).map((j) => KIND_WORDS[j.kind]));
  if (!out.size && c.running.some((n) => /^(bash|sh)(\.exe)?$/i.test(n))) out.add(KIND_WORDS.bash);
  return [...out];
}
export const onItsOwnWork = (c: Pick<RunChat, "status" | "background">) => c.status === "idle" && !!c.background?.length;
/** Working = a turn running now, waiting on J, or waiting on a command, server or helper of its own. */
export const isWorkingChat = (c: Pick<RunChat, "status" | "background">) => c.status !== "idle" || onItsOwnWork(c);
/** A chat whose turn ended this recently may be between two turns: "Stop all idle" leaves it. */
export const RESTED_MIN = 2;
export const BACKGROUND_TIP = "It waits on work of its own: Stop ends that work too.";
export const WORKING_WORDS = "working: stop it from its chat";
export const COORD_WORDS = "a coordinator: stop it from its chat";
export type Kept = "working" | "coordinator" | null;
/** Why a chat is kept (its Stop greyed), or null when J may stop it. */
export function keptWhy(c: Pick<RunChat, "status" | "name" | "coord">, who: Who | null): Kept {
  if (c.coord || who?.coord || isCoordName(c.name)) return "coordinator";
  if (c.status !== "idle") return "working";
  return null;
}
export const keptWords = (k: Kept) => (k === "coordinator" ? COORD_WORDS : k === "working" ? WORKING_WORDS : "");

/** Its place: 0 working, 1 idle, 2 finished (idle, its chat done on the board). */
export function rankOf(c: Pick<RunChat, "status" | "background">, who: Who | null): 0 | 1 | 2 { return isWorkingChat(c) ? 0 : who?.done ? 2 : 1; }
/** When it last moved (ms): its own status time, else now less its idle minutes. */
const lastMoved = (c: Pick<RunChat, "since" | "idleMin">, now: number) => c.since ?? now - c.idleMin * 60_000;
/** Working chats first, then idle, then finished; most recent first inside each. */
export function orderChats<G extends { chat: RunChat }>(groups: G[], who: (chat: string | null) => Who | null, now: number): G[] {
  return groups.map((g) => ({ g, r: rankOf(g.chat, who(g.chat.chat)), t: lastMoved(g.chat, now) })).sort((a, b) => a.r - b.r || b.t - a.t || a.g.chat.pid - b.g.chat.pid).map((x) => x.g);
}
/** The row's state: "working now", "waiting for you", "idle 23 min", "finished · idle 2 h". */
export function stateNow(c: Pick<RunChat, "status" | "idleMin" | "background">, who: Who | null): string {
  if (c.status === "busy") return "working now";
  if (c.status === "waiting") return "waiting for you";
  if (c.status !== "idle") return c.status;
  if (onItsOwnWork(c)) return `waiting on its ${c.background!.join(", ")}`;
  return who?.done ? `finished · idle ${span(c.idleMin)}` : `idle ${span(c.idleMin)}`;
}
/** What one row holds, said plainly: "still using 300 MB" for a finished chat, else the memory alone. */
export const memNow = (mb: number, who: Who | null, c: Pick<RunChat, "status">) => (who?.done && c.status === "idle" ? `still using ${mbWords(mb)}` : mbWords(mb));
/** Every chat J may stop now (idle for a while, nothing of its own running, not a coordinator), with what stopping them all frees (their test servers too). */
export function idleToStop(groups: ChatGroup[], who: (chat: string | null) => Who | null): { pids: number[]; mb: number } {
  const pick = groups.filter((g) => keptWhy(g.chat, who(g.chat.chat)) === null && !isWorkingChat(g.chat) && !g.jobs.length && g.chat.idleMin >= RESTED_MIN);
  return { pids: pick.map((g) => g.chat.pid), mb: pick.reduce((a, g) => a + g.mb, 0) };
}
/**
 * 🧭 FABLEPANEL (J, 16 Dec 2026: "why is my ram still in use if im at my usage limit in claude"): Free RAM, one press.
 * A chat's program stays open after its turn ends (about 125 MB each) until it is stopped; the usage limit does not stop
 * it. Free RAM stops the idle chats the board has finished or archived, and every Gradle daemon no running build uses
 * (a daemon stays up hours after a build, often 1-2 GB). Working chats, coordinators and Minecraft itself are never touched.
 */
export function freeRamPicks(r: { chats: ChatGroup[]; loose: RunJob[] }, who: (chat: string | null) => Who | null): { pids: number[]; mb: number; chats: number; gradle: number } {
  const done = r.chats.filter((g) => who(g.chat.chat)?.done && keptWhy(g.chat, who(g.chat.chat)) === null && !isWorkingChat(g.chat));
  const doneSet = new Set(done.map((g) => g.chat.pid));
  /* A daemon under a finished chat goes with it (the tree is stopped); any other one goes when no build is using it. */
  const gradle = [...r.chats.filter((g) => !doneSet.has(g.chat.pid)).flatMap((g) => g.jobs), ...r.loose].filter((j) => j.kind === "gradle" && !j.inUse);
  return { pids: [...done.map((g) => g.chat.pid), ...gradle.map((j) => j.pid)], mb: done.reduce((a, g) => a + g.mb, 0) + gradle.reduce((a, j) => a + j.mb, 0), chats: done.length, gradle: gradle.length };
}
export const freeRamWords = (p: { mb: number; chats: number; gradle: number }) => `Free RAM · ${p.chats} finished ${p.chats === 1 ? "chat" : "chats"}${p.gradle ? `, ${p.gradle} Gradle` : ""} · ${mbWords(p.mb)}`;
/** The plain paragraph under the button. */
export const RAM_WHY = "Why memory stays in use at your usage limit: the limit only stops new turns. Each chat's program stays open after its turn (about 125 MB each, more for long chats) until it is stopped, Minecraft keeps what it took (often 14 GB), and Gradle keeps a daemon up for hours after a build (1-2 GB each). Free RAM stops the finished chats and the idle daemons; a chat comes back when you type in it.";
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
