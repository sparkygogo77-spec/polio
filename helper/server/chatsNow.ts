/**
 * Running chat programs, dispatchers and jobs on this PC, for the Builder.
 *
 * Pleo's idle watch (`agents/idle-watch.mjs`, outside this repo) stops a chat program idle 10 minutes and writes what
 * it sees to `agents/running/chats-now.json` every minute. This file is the Helper's three parts of that:
 *
 *   · readChatsNow: the file as the Builder gets it (GET /lanes/chats): each field as a plain number or short words,
 *     anything else dropped; rows the watch has already stopped are left out. Never a path, a command or a key.
 *   · WatcherKeeper: only for a Helper told to keep the watch (main.ts no longer does: 🪶 HELPERLIGHT, 8 Dec, so
 *     look() just reports "on" or "rest"). The file older than three minutes means the watch is not running, so it starts it
 *     (hidden, detached; the script itself exits if another copy is alive). At most one start every two minutes.
 *   · stopProgram: J's Stop on one row (POST /lanes/chats/stop {pid}). The pid has to be on the list AND still be a
 *     matching lane or job when looked at now: a pid that has moved on to
 *     something else is refused. The whole tree under it stops, as the watch does, and the stop goes in its log.
 *
 * The Pleo folder is found from the lanes file the Helper already knows (`<Pleo>/handovers/lanes.json`).
 */
import { execFile, spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { stopTree } from "../pcguard/stopTree.ts";
import { CHAT_NAMES, chatKind, isChatProgram, isCoordinatorName, readSeats, type ChatKind } from "../pcguard/programs.ts";
import { kindOf, type JobKind } from "../pcguard/decide.ts";
import { isRealDesktopTitle } from "../../src/features/agents/desktopTitle.ts";
import { pidAlive } from "./agentChats.ts";
export { isChatProgram, isCoordinatorName, type JobKind };

/** Older than this, the watch is taken as not running. */
export const STALE_MS = 3 * 60_000;
/** The Helper does not start the watch again sooner than this after a start. */
export const START_AGAIN_MS = 2 * 60_000;
/** How often a Helper that keeps the watch looks at the file's age. */
export const KEEP_EVERY_MS = 60_000;

const pleoOf = (lanesFile: string) => dirname(dirname(lanesFile));
export const chatsNowFileFor = (lanesFile: string) => join(pleoOf(lanesFile), "agents", "running", "chats-now.json");
export const watcherScriptFor = (lanesFile: string) => join(pleoOf(lanesFile), "agents", "idle-watch.mjs");
export const watcherLogFor = (lanesFile: string) => join(pleoOf(lanesFile), "agents", "running", "idle-watch.log");

/**
 * 🛑 RUNSTOP: `since` = when its last step began or ended (the chat's own status time), so the Builder can put the most
 * recent first; `coord` = a coordinator (🧭 or "Coordinator" in its name), never stopped from the list.
 */
export type ChatProgram = { pid: number; chat: string | null; name: string; status: string; idleMin: number; mb: number; running: string[]; startedAt: string | null; stopsAt: string | null; since?: string | null; coord?: boolean;
  /** 📊 USAGELINES: what an idle chat still has going ("shell", "test server", "helper"): it is waiting on it, not done. */
  background?: string[]; kind?: ChatKind;
  /** A chat app's background program, not a chat: known here (a Stop checks who owns a job), left out of what J sees (`forDisplay`). */
  host?: boolean;
  /** A dispatcher's `--code`; and, on the chat it started, that dispatcher's pid. J sees the two as one row (`forDisplay`). */
  code?: string; parent?: number };
/**
 * 🧹 SWEEP3: one test server = one tree (its starter, the server and its build workers), `pid` its top, `mb` all of it.
 * `owner` is the chat program's pid when the watch knows whose it is; `stopsAt` when the watch will stop it.
 */
/**
 * 🖥 PROCVIEW: one job the guard found (any kind: test server, build, Gradle, test browser, chat shell), its whole tree
 * as one row: `owner` the chat program's pid, `names` the image names in it. Stoppable even under a working chat.
 */
export type ChatJob = { pid: number; kind: JobKind; port: number | null; mb: number; parts: number; owner: number | null; orphan: boolean; inUse: boolean; ageMin: number; names: string[] };
export type TestServer = { pid: number; port: number | null; ageMin: number; orphan: boolean; mb: number; parts: number; owner: number | null; session: string | null; inUse: boolean; unusedMin: number; keep: boolean; stopsAt: string | null };
/** "rest": the Helper does not keep the watch (🪶 HELPERLIGHT, J 8 Dec: "i dont want it running with the polio helper") and its file is old. */
export type WatcherState = "on" | "started" | "off" | "rest";
export type ChatsNow = {
  ok: true; now: number;
  /** When the watch last wrote the file; null when there is no file yet. */
  updated: string | null; stale: boolean; watcher: WatcherState;
  idleLimitMin: number; idleWithWorkLimitMin: number;
  chats: ChatProgram[]; servers: TestServer[];
  /** 🖥 PROCVIEW: every job of every kind (a guard's file); absent from an older file. */
  jobs?: ChatJob[];
  /** 🛑 RUNSTOP: true when the chats' states were read just now (not from the file). */
  live?: boolean;
};

/* ------------------------------------------------------------ 🛑 RUNSTOP: the chats as they are now */

/** Only an idle chat may be stopped from the list; a busy or waiting one is working. */
export const isWorking = (status: string) => status !== "idle";
/** One chat program's own status file, as the guard reads it (helper/pcguard/guard.ts readSessions). */
export type LiveSession = { pid: number; chat: string | null; name: string; status: string; since: number; kind?: ChatKind; coord?: boolean; helpers?: number; sessionId?: string | null; host?: boolean; code?: string; parent?: number };
/**
 * 📊 USAGELINES (J, 12 Dec 2026: "stop all idle stopped all my running chats and failed their background commands"): a chat
 * program says "idle" the moment its turn ends, also while a command it left running is about to wake it. So an idle chat
 * with a job, a shell or a helper of its own is waiting on that work, and "Stop all idle" leaves it. Its other children
 * (its tools' node programs, the console's own little reads) come and go on their own and are not its work.
 */
const JOB_WORD: Record<JobKind, string> = { server: "test server", build: "build", gradle: "Minecraft build", java: "Java", browser: "test browser", bash: "shell" };
export function backgroundOf(c: { pid: number; running: string[] }, jobs: Pick<ChatJob, "kind" | "owner">[] = [], servers: Pick<TestServer, "owner">[] = [], helpers = 0): string[] {
  const out = new Set<string>(jobs.filter((j) => j.owner === c.pid).map((j) => JOB_WORD[j.kind]));
  if (servers.some((s) => s.owner === c.pid)) out.add(JOB_WORD.server);
  if (!out.size && c.running.some((n) => /^(bash|sh)(\.exe)?$/i.test(n))) out.add(JOB_WORD.bash);
  if (helpers > 0) out.add("helper");
  return [...out];
}
/** A chat whose turn ended this recently may be between two turns: "Stop all idle" leaves it. */
export const RESTED_MIN = 2;

/**
 * What the Helper knows now: every chat's status file read this moment, which pids its last look saw alive (null before
 * the first look), and the pids J stopped since that look (gone at once, without waiting for the next look).
 */
export type LiveChats = { sessions: LiveSession[]; alive: Set<number> | null; gone: Set<number> };

/**
 * 🛑 RUNSTOP (J, 9 Dec: "i need these tasks to update properly"): the file only says what was running at the last look
 * (up to 90 s ago; with the old idle watch, hours ago). Each chat's state, how long it is idle and when it last moved are
 * read now from its own status file; a chat that has ended or that J just stopped is gone from the list at once.
 * `titleOf` gives the name J sees in the desktop app, "" when the app has none.
 * Memory and what runs under it stay from the last look. No chat row carries a stop time: nothing stops chats on its own.
 */
export function freshen(base: ChatsNow, live: LiveChats, now = base.now, titleOf?: (chat: string | null, sessionId: string | null) => string): ChatsNow {
  const rows = new Map(base.chats.map((c) => [c.pid, c]));
  const chats: ChatProgram[] = [];
  const seen = new Set<number>();
  for (const s of live.sessions) {
    if (seen.has(s.pid) || live.gone.has(s.pid)) continue;
    const row = rows.get(s.pid);
    if (live.alive ? !live.alive.has(s.pid) : !row) continue;
    seen.add(s.pid);
    const status = words(s.status, 20) || "unknown", said = s.host ? "" : words(titleOf?.(s.chat, s.sessionId ?? null), 200);
    /* An id or an app's placeholder is no name: the program's own stays. */
    const title = isRealDesktopTitle(said) ? said : "";
    chats.push({
      pid: s.pid, chat: s.chat && /^[\w-]{1,80}$/.test(s.chat) ? s.chat : row?.chat ?? null, name: title || words(s.name, 200) || row?.name || "(unnamed)", status,
      idleMin: status === "idle" && s.since ? Math.max(0, Math.floor((now - s.since) / 60_000)) : 0,
      mb: row?.mb ?? 0, running: row?.running ?? [], startedAt: row?.startedAt ?? null, stopsAt: null,
      since: s.since ? new Date(s.since).toISOString() : null, coord: !!(s.coord || row?.coord || isCoordinatorName(s.name) || isCoordinatorName(title)), ...(s.host ? { host: true } : {}), ...(s.code ? { code: s.code } : {}), ...(s.parent ? { parent: s.parent } : {}), kind: s.kind ?? row?.kind,
      background: backgroundOf({ pid: s.pid, running: row?.running ?? [] }, (base.jobs ?? []).filter((j) => !live.gone.has(j.pid)), base.servers.filter((x) => !live.gone.has(x.pid)), s.helpers ?? 0),
    });
  }
  const kept = <T extends { pid: number; owner: number | null }>(x: T) => !live.gone.has(x.pid) && !(x.owner !== null && live.gone.has(x.owner));
  return { ...base, chats, servers: base.servers.filter(kept), ...(base.jobs ? { jobs: base.jobs.filter(kept) } : {}), live: true };
}

/**
 * Which dispatcher's row goes into which chat's: the first chat each one started. `keep` says a pair stays two rows. The
 * two lists of this PC (here and pcLanes.ts) both use it, so a run is one row in each.
 */
export function pairRuns<T extends { pid: number; parent?: number }>(rows: readonly T[], keep: (chat: T, by: T) => boolean = () => false): Map<number, number> {
  const byPid = new Map(rows.map((r) => [r.pid, r])), into = new Map<number, number>();
  for (const r of rows) {
    const by = r.parent === undefined ? undefined : byPid.get(r.parent);
    if (by && by !== r && !into.has(by.pid) && !keep(r, by)) into.set(by.pid, r.pid);
  }
  return into;
}
/** The program's own plain name ("Claude Code") says less than its dispatcher's code. */
export const runName = (chat: { name: string; kind?: ChatKind }, by: { name: string }) => (chat.kind && chat.name === CHAT_NAMES[chat.kind] ? by.name : chat.name);

/**
 * The list as J sees it: the chat apps' background programs are not chats, and a dispatched run (the dispatcher and the chat
 * it started) is one row: the chat's pid, both memories, the lane's own id so its badge shows, and working for as long as
 * its dispatcher is up. A Stop is still checked against the whole list, where both stay.
 */
export function forDisplay(list: ChatsNow): ChatsNow {
  const byPid = new Map(list.chats.map((c) => [c.pid, c]));
  const shown = list.chats.filter((c) => !c.host);
  /* dispatcher -> the row it went into */
  const into = pairRuns(shown);
  const chats = shown.map((c) => {
    const by = c.parent === undefined ? undefined : byPid.get(c.parent);
    if (!by) return c;
    const first = into.get(by.pid) === c.pid;
    return { ...c, name: runName(c, by), startedAt: c.startedAt ?? by.startedAt, chat: by.code ? `neon:${by.code.toUpperCase()}` : c.chat, coord: !!(c.coord || by.coord), mb: c.mb + (first ? by.mb : 0),
      ...(isWorking(c.status) ? {} : { status: "running", idleMin: 0 }) };
  }).filter((c) => !into.has(c.pid))
    .map((c) => (c.code && !c.chat ? { ...c, chat: `neon:${c.code.toUpperCase()}` } : c));
  const owned = <T extends { owner: number | null }>(x: T): T => (x.owner !== null && into.has(x.owner) ? { ...x, owner: into.get(x.owner)! } : x);
  return { ...list, chats, servers: list.servers.map(owned), ...(list.jobs ? { jobs: list.jobs.map(owned) } : {}) };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
const pidOf = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null);
const words = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").slice(0, max) : "");
const when = (v: unknown) => (typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null);
/** A child's image name only ("bash.exe"): no folder, no arguments. */
const image = (v: unknown) => words(v, 60).split(/[\\/]/).pop()!.trim();

type Raw = { updated: string | null; idleLimitMin: number; idleWithWorkLimitMin: number; chats: ChatProgram[]; servers: TestServer[]; jobs?: ChatJob[] };
const KINDS: JobKind[] = ["server", "build", "gradle", "java", "browser", "bash"];

function readRaw(file: string): Raw | null {
  let r: Record<string, unknown>;
  try { r = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>; } catch { return null; }
  if (!r || typeof r !== "object") return null;
  const rows = (v: unknown) => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Record<string, unknown>[]) : []);
  const chats: ChatProgram[] = [];
  const seats = readSeats(join(dirname(dirname(dirname(file))), "handovers", "seats.json"));
  for (const x of rows(r.chats)) {
    const pid = pidOf(x.pid), status = words(x.status, 20) || "unknown";
    if (pid === null || status === "stopped") continue;
    chats.push({
      pid, chat: /^[\w-]{1,80}$/.test(words(x.chat, 81)) ? words(x.chat, 80) : null, name: words(x.name, 200) || "(unnamed)", status,
      idleMin: num(x.idleMin), mb: num(x.mb), running: Array.isArray(x.running) ? x.running.map(image).filter(Boolean).slice(0, 12) : [],
      startedAt: when(x.startedAt), stopsAt: when(x.stopsAt),
      kind: typeof x.kind === "string" && Object.hasOwn(CHAT_NAMES, x.kind) ? x.kind as ChatKind : undefined,
      coord: x.coord === true || seats.matches({ pid, name: words(x.name, 200), chat: words(x.chat, 80) }),
    });
  }
  const servers: TestServer[] = [];
  for (const x of rows(r.servers)) {
    const pid = pidOf(x.pid), port = Number(x.port);
    if (pid === null) continue;
    const session = words(x.session, 21);
    servers.push({
      pid, port: Number.isInteger(port) && port > 0 && port < 65536 ? port : null, ageMin: num(x.ageMin), orphan: x.orphan === true, mb: num(x.mb),
      parts: Math.max(1, num(x.parts)), owner: pidOf(x.owner), session: /^[A-Za-z0-9-]{1,20}$/.test(session) ? session : null,
      inUse: x.inUse === true, unusedMin: num(x.unusedMin), keep: x.keep === true, stopsAt: when(x.stopsAt),
    });
  }
  let jobs: ChatJob[] | undefined;
  if (Array.isArray(r.jobs)) {
    jobs = [];
    for (const x of rows(r.jobs)) {
      const pid = pidOf(x.pid), port = Number(x.port), kind = KINDS.find((k) => k === x.kind);
      if (pid === null || !kind) continue;
      jobs.push({
        pid, kind, port: Number.isInteger(port) && port > 0 && port < 65536 ? port : null, mb: num(x.mb), parts: Math.max(1, num(x.parts)), owner: pidOf(x.owner),
        orphan: x.orphan === true, inUse: x.inUse === true, ageMin: num(x.ageMin), names: Array.isArray(x.names) ? x.names.map(image).filter(Boolean).slice(0, 24) : [],
      });
    }
  }
  return { updated: when(r.updated), idleLimitMin: num(r.idleLimitMin) || 10, idleWithWorkLimitMin: num(r.idleWithWorkLimitMin) || 60, chats, servers, ...(jobs ? { jobs } : {}) };
}

/** How old the file is: by its own `updated`, or the disk's time for it; null when there is none. */
export function ageOfFile(file: string, now = Date.now()): number | null {
  if (!existsSync(file)) return null;
  const at = Date.parse(readRaw(file)?.updated ?? "");
  if (Number.isFinite(at)) return Math.max(0, now - at);
  try { return Math.max(0, now - statSync(file).mtimeMs); } catch { return null; }
}

/** An old file still names what ran when it was written: then only a chat whose program is still there is listed. */
export function readChatsNow(file: string, watcher: WatcherState, now = Date.now(), alive: (pid: number) => boolean = pidAlive): ChatsNow {
  const raw = existsSync(file) ? readRaw(file) : null;
  const age = ageOfFile(file, now), stale = age === null || age > STALE_MS;
  return {
    ok: true, now, updated: raw?.updated ?? null, stale, watcher,
    idleLimitMin: raw?.idleLimitMin ?? 10, idleWithWorkLimitMin: raw?.idleWithWorkLimitMin ?? 60,
    chats: (raw?.chats ?? []).filter((c) => !stale || alive(c.pid)), servers: raw?.servers ?? [], ...(raw?.jobs ? { jobs: raw.jobs } : {}),
  };
}

/* ------------------------------------------------------------ keeping the watch running */

/** Starts `node <script>` so that nothing shows and it outlives the Helper; false when it could not. */
export type Starter = (script: string) => boolean;

export const startHidden: Starter = (script) => {
  try {
    const child = spawn(process.execPath, [script], { cwd: dirname(dirname(script)), detached: true, stdio: "ignore", windowsHide: true });
    child.on("error", () => { /* no node at that path: the next look tries again */ });
    child.unref();
    return true;
  } catch { return false; }
};

export class WatcherKeeper {
  private lastStart = 0;
  private readonly lanesFile: string;
  private readonly start: Starter;
  private readonly clock: () => number;
  constructor(lanesFile: string, start: Starter = startHidden, clock: () => number = Date.now) { this.lanesFile = lanesFile; this.start = start; this.clock = clock; }

  /** "on": the file is fresh. "started": it was old and the Helper started the watch (now or just before). "off": old, and there is no watch script here. */
  /** Only looks: "on" when the file is fresh, else "rest". Never starts anything (a Helper that does not keep the watch). */
  look(): WatcherState {
    const age = ageOfFile(chatsNowFileFor(this.lanesFile), this.clock());
    return age !== null && age <= STALE_MS ? "on" : "rest";
  }

  check(): WatcherState {
    const now = this.clock();
    const age = ageOfFile(chatsNowFileFor(this.lanesFile), now);
    if (age !== null && age <= STALE_MS) return "on";
    if (this.lastStart && now - this.lastStart < START_AGAIN_MS) return "started";
    const script = watcherScriptFor(this.lanesFile);
    if (!existsSync(script) || !this.start(script)) return "off";
    this.lastStart = now;
    console.log("The idle watch wasn't running: started it");
    return "started";
  }
}

/* ------------------------------------------------------------ J's Stop on one row */

/** One process as looked at now; null when it is gone. */
export type Looked = { name: string; path: string | null; cmd: string | null } | null;
export type StopDeps = { look(pid: number): Promise<Looked>; stop(pid: number): Promise<boolean>; /** 🛑 RUNSTOP: many pids in one look (one PowerShell, not one each). */ lookMany?(pids: number[]): Promise<Map<number, Looked>>; /** 📊 USAGELINES: which of these chat programs have a command of their own running this moment. */ working?(pids: number[]): Promise<Set<number>> };
export type StopResult =
  | { ok: true; pid: number; kind: "chat" | "server" | "job"; stopped: boolean; gone: boolean }
  | { ok: true; many: true; results: OneStop[]; stopped: number }
  | { ok: false; status: number; error: string };

export const isNextServer = (p: NonNullable<Looked>) => kindOf(p) === "server";
/** 🧹 SWEEP3: the top of a server tree may be what started it: a shell or npm whose command names next or npm. */
/** 🖥 PROCVIEW: what a job's top may be (the guard's kinds and their starters); never a chat program. */
export const isJobProgram = (p: NonNullable<Looked>, kind?: JobKind) => {
  if (isChatProgram(p)) return false;
  const actual = kindOf(p);
  if (actual && actual !== "bash") return !kind || actual === kind;
  if (kind === "bash") return /^bash\.exe$/i.test(p.name) && (!p.cmd || actual === "bash");
  return /^(cmd|powershell|pwsh|bash|sh|node)(\.exe)?$/i.test(p.name) &&
    (kind === "gradle" ? /\bgradlew?\b/i : kind === "build" ? /\b(?:next|npm|npx)\b.*\bbuild\b/i : /\b(?:next|npm|npx)\b.*\b(?:dev|start)\b/i).test(p.cmd ?? "") &&
    (!kind || ["gradle", "build", "server"].includes(kind));
};
export const isServerStarter = (p: NonNullable<Looked>) => isJobProgram(p, "server");

const lookNow =(pid: number) => new Promise<Looked>((done) => {
  if (process.platform !== "win32") return done(null);
  const ps = `Get-CimInstance Win32_Process -Filter "ProcessId=${pid}" | Select-Object Name,ExecutablePath,CommandLine | ConvertTo-Json -Compress`;
  execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { windowsHide: true, maxBuffer: 4 << 20 }, (err, out) => {
    if (err || !out.trim()) return done(null);
    try {
      const p = JSON.parse(out) as { Name?: unknown; ExecutablePath?: unknown; CommandLine?: unknown };
      done(typeof p?.Name === "string" ? { name: p.Name, path: typeof p.ExecutablePath === "string" ? p.ExecutablePath : null, cmd: typeof p.CommandLine === "string" ? p.CommandLine : null } : null);
    } catch { done(null); }
  });
});
/** 🛑 RUNSTOP: every pid asked for in one PowerShell call (a pid missing from the map is gone). */
const lookManyNow = (pids: number[]) => new Promise<Map<number, Looked>>((done) => {
  const out = new Map<number, Looked>();
  if (process.platform !== "win32" || !pids.length) return done(out);
  const filter = pids.map((p) => `ProcessId=${p}`).join(" OR ");
  const ps = `@(Get-CimInstance Win32_Process -Filter "${filter}" | Select-Object ProcessId,Name,ExecutablePath,CommandLine) | ConvertTo-Json -Compress`;
  execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { windowsHide: true, maxBuffer: 8 << 20 }, (err, text) => {
    if (err) return done(out);
    try {
      const raw = JSON.parse(text.trim() || "[]") as unknown;
      for (const p of (Array.isArray(raw) ? raw : [raw]) as { ProcessId?: unknown; Name?: unknown; ExecutablePath?: unknown; CommandLine?: unknown }[]) {
        if (typeof p?.ProcessId === "number" && typeof p.Name === "string") out.set(p.ProcessId, { name: p.Name, path: typeof p.ExecutablePath === "string" ? p.ExecutablePath : null, cmd: typeof p.CommandLine === "string" ? p.CommandLine : null });
      }
    } catch { /* unreadable: every pid counts as gone, so nothing is stopped by mistake */ }
    done(out);
  });
});
/**
 * 📊 USAGELINES: a command started since the last look is on no list yet, so the programs right under each chat are read
 * again as J presses: a shell is a command of the chat's; a PowerShell or node that runs a mod's or a skill's script is the
 * console's. Not readable: every one counts as working, so nothing is stopped by mistake.
 */
export const isChatCommand = (name: string, cmd: string) => /^(bash|sh)\.exe$/i.test(name) || (/^(powershell|pwsh|cmd)\.exe$/i.test(name) && !/[\\/]\.claude[\\/](mods|skills|plugins)[\\/]/i.test(cmd));
const workingNow = (pids: number[]) => new Promise<Set<number>>((done) => {
  if (process.platform !== "win32" || !pids.length) return done(new Set());
  const filter = pids.map((p) => `ParentProcessId=${p}`).join(" OR ");
  const ps = `ConvertTo-Json -Compress -InputObject @(Get-CimInstance Win32_Process -ErrorAction Stop -Filter "${filter}" | Select-Object ParentProcessId,Name,CommandLine)`;
  execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { windowsHide: true, maxBuffer: 8 << 20 }, (err, text) => {
    if (err) return done(new Set(pids));
    try {
      const rows = JSON.parse(text.trim() || "[]") as { ParentProcessId?: number; Name?: string; CommandLine?: string | null }[];
      done(new Set(rows.filter((r) => isChatCommand(r.Name ?? "", r.CommandLine ?? "")).map((r) => r.ParentProcessId!)));
    } catch { done(new Set(pids)); }
  });
});
export const REAL_STOP: StopDeps = { look: lookNow, stop: stopTree, lookMany: lookManyNow, working: workingNow };

/** A list as stopProgram sees it: the file, or the chats read now (🛑 RUNSTOP). */
export type StopList = Pick<ChatsNow, "chats" | "servers" | "jobs">;
export type OneStop = { ok: true; pid: number; kind: "chat" | "server" | "job"; stopped: boolean; gone: boolean } | { ok: false; pid: number | null; status: number; error: string };

/** 🛑 RUNSTOP: the words a refused Stop answers with, the same the Builder shows on the greyed key. */
export const WORKING_WORDS = "working: stop it from its chat";
export const COORDINATOR_WORDS = "a coordinator: stop it from its chat";
export const BACKGROUND_WORDS = "waiting on its own background work: kept";
export const RESTED_WORDS = "its turn ended a moment ago: kept";

/**
 * J's Stop on one row ({pid}) or on every idle row at once ({pids: [...]}, 🛑 RUNSTOP "Stop all idle"). Each pid has to be
 * on the list, not be a working or coordinator chat, and still be the same kind of program when looked at now; then its
 * whole tree goes (taskkill /T /F). All the pids are looked at and stopped together, so many take as long as one.
 * `list` is the chats read now (the guard's); without it, the file. `onStopped` tells the guard the pid is gone.
 */
export async function stopProgram(lanesFile: string, body: unknown, deps: StopDeps = REAL_STOP, list?: StopList, onStopped?: (pid: number) => void): Promise<StopResult> {
  const b = body as { pid?: unknown; pids?: unknown } | null;
  const many = Array.isArray(b?.pids);
  const asked = many ? [...new Set((b!.pids as unknown[]).map(pidOf))] : [pidOf(b?.pid)];
  if (!asked.length || asked.length > 64) return { ok: false, status: 400, error: "pids must be 1 to 64 whole numbers" };
  const rows = list ?? readRaw(chatsNowFileFor(lanesFile));
  const seats = readSeats(join(dirname(lanesFile), "seats.json"));
  if (!seats.readable) return { ok: false, status: 503, error: "cannot verify coordinator seats" };
  const ok = asked.filter((p): p is number => p !== null);
  const chatPids = many ? ok.filter((p) => rows?.chats.some((c) => c.pid === p)) : [];
  const [looked, working] = await Promise.all([many && deps.lookMany ? deps.lookMany(ok) : null, chatPids.length && deps.working ? deps.working(chatPids) : new Set<number>()]);
  const one = async (pid: number | null): Promise<OneStop> => {
    if (pid === null) return { ok: false, pid, status: 400, error: "pid must be a whole number" };
    if (pid === process.pid || pid === process.ppid) return { ok: false, pid, status: 409, error: "that is the Helper itself: not stopped" };
    const chat = rows?.chats.find((c) => c.pid === pid), server = rows?.servers.find((s) => s.pid === pid), job = chat || server ? undefined : rows?.jobs?.find((j) => j.pid === pid);
    if (!chat && !server && !job) return { ok: false, pid, status: 404, error: "that program isn't on the list" };
    const owner = rows?.chats.find((c) => c.pid === (server ?? job)?.owner);
    if (chat?.coord || seats.matches(chat ?? { pid }) || owner?.coord || (owner && seats.matches(owner))) return { ok: false, pid, status: 409, error: COORDINATOR_WORDS };
    if (chat && isWorking(chat.status)) return { ok: false, pid, status: 409, error: WORKING_WORDS };
    /* Only J's press on that one row stops a chat that waits on its own work; "all idle" never does. */
    if (many && chat && (working.has(pid) || (chat.background ?? backgroundOf(chat, rows?.jobs, rows?.servers)).length)) return { ok: false, pid, status: 409, error: BACKGROUND_WORDS };
    if (many && chat && chat.idleMin < RESTED_MIN) return { ok: false, pid, status: 409, error: RESTED_WORDS };
    const kind = chat ? "chat" as const : server ? "server" as const : "job" as const;
    const p = looked ? looked.get(pid) ?? null : await deps.look(pid);
    if (!p) { onStopped?.(pid); return { ok: true, pid, kind, stopped: false, gone: true }; }
    if (seats.matches({ pid, cmd: p.cmd })) return { ok: false, pid, status: 409, error: COORDINATOR_WORDS };
    if (!(chat ? chatKind(p) === (chat.kind ?? "claude") : server ? isServerStarter(p) : isJobProgram(p, job!.kind))) return { ok: false, pid, status: 409, error: "that number now belongs to another program: not stopped" };
    const stopped = await deps.stop(pid);
    const what = chat ? `chat "${chat.name}" (${chat.chat ?? "no id"}), ${chat.status}, ${chat.mb} MB` : job ? `${job.kind} job${job.port ? ` on port ${job.port}` : ""} of chat pid ${job.owner ?? "none"}, ${job.parts} programs, ${job.mb} MB` : `test server${server!.port ? ` on port ${server!.port}` : ""}${server!.session ? ` (${server!.session})` : ""}, ${server!.parts} programs, ${server!.mb} MB`;
    try { appendFileSync(watcherLogFor(lanesFile), `${new Date().toISOString()} ${stopped ? "STOPPED" : "FAILED"} ${pid} ${what}: J pressed ${many ? "Stop all idle" : "Stop"} in the Builder\n`); } catch { /* no log folder: the stop still stands */ }
    if (!stopped) return { ok: false, pid, status: 500, error: "Windows would not stop it" };
    onStopped?.(pid);
    return { ok: true, pid, kind, stopped: true, gone: false };
  };
  const done = await Promise.all(asked.map(one));
  if (many) return { ok: true, many: true, results: done, stopped: done.filter((r) => r.ok && r.stopped).length };
  const r = done[0]!;
  return r.ok ? r : { ok: false, status: r.status, error: r.error };
}
