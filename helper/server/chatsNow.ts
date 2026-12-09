/**
 * 🧹 SWEEP (J, 25 Nov: "i need these to be always identifiable in my builder … these processes should always be
 * managed by the helper or atleast identified"): every Claude chat program on this PC, for the Builder.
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
 *     Claude Code program (or, for a server row, a `next` server) when looked at now: a pid that has moved on to
 *     something else is refused. The whole tree under it stops, as the watch does, and the stop goes in its log.
 *
 * The Pleo folder is found from the lanes file the Helper already knows (`<Pleo>/handovers/lanes.json`).
 */
import { execFile, spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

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

export type ChatProgram = { pid: number; chat: string | null; name: string; status: string; idleMin: number; mb: number; running: string[]; startedAt: string | null; stopsAt: string | null };
/**
 * 🧹 SWEEP3: one test server = one tree (its starter, the server and its build workers), `pid` its top, `mb` all of it.
 * `owner` is the chat program's pid when the watch knows whose it is; `stopsAt` when the watch will stop it.
 */
export type TestServer = { pid: number; port: number | null; ageMin: number; orphan: boolean; mb: number; parts: number; owner: number | null; session: string | null; inUse: boolean; unusedMin: number; keep: boolean; stopsAt: string | null };
/** "rest": the Helper does not keep the watch (🪶 HELPERLIGHT, J 8 Dec: "i dont want it running with the polio helper") and its file is old. */
export type WatcherState = "on" | "started" | "off" | "rest";
export type ChatsNow = {
  ok: true; now: number;
  /** When the watch last wrote the file; null when there is no file yet. */
  updated: string | null; stale: boolean; watcher: WatcherState;
  idleLimitMin: number; idleWithWorkLimitMin: number;
  chats: ChatProgram[]; servers: TestServer[];
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
const pidOf = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null);
const words = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").slice(0, max) : "");
const when = (v: unknown) => (typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null);
/** A child's image name only ("bash.exe"): no folder, no arguments. */
const image = (v: unknown) => words(v, 60).split(/[\\/]/).pop()!.trim();

type Raw = { updated: string | null; idleLimitMin: number; idleWithWorkLimitMin: number; chats: ChatProgram[]; servers: TestServer[] };

function readRaw(file: string): Raw | null {
  let r: Record<string, unknown>;
  try { r = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>; } catch { return null; }
  if (!r || typeof r !== "object") return null;
  const rows = (v: unknown) => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Record<string, unknown>[]) : []);
  const chats: ChatProgram[] = [];
  for (const x of rows(r.chats)) {
    const pid = pidOf(x.pid), status = words(x.status, 20) || "unknown";
    if (pid === null || status === "stopped") continue;
    chats.push({
      pid, chat: /^[\w-]{1,80}$/.test(words(x.chat, 81)) ? words(x.chat, 80) : null, name: words(x.name, 200) || "(unnamed)", status,
      idleMin: num(x.idleMin), mb: num(x.mb), running: Array.isArray(x.running) ? x.running.map(image).filter(Boolean).slice(0, 12) : [],
      startedAt: when(x.startedAt), stopsAt: when(x.stopsAt),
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
  return { updated: when(r.updated), idleLimitMin: num(r.idleLimitMin) || 10, idleWithWorkLimitMin: num(r.idleWithWorkLimitMin) || 60, chats, servers };
}

/** How old the file is: by its own `updated`, or the disk's time for it; null when there is none. */
export function ageOfFile(file: string, now = Date.now()): number | null {
  if (!existsSync(file)) return null;
  const at = Date.parse(readRaw(file)?.updated ?? "");
  if (Number.isFinite(at)) return Math.max(0, now - at);
  try { return Math.max(0, now - statSync(file).mtimeMs); } catch { return null; }
}

export function readChatsNow(file: string, watcher: WatcherState, now = Date.now()): ChatsNow {
  const raw = existsSync(file) ? readRaw(file) : null;
  const age = ageOfFile(file, now);
  return {
    ok: true, now, updated: raw?.updated ?? null, stale: age === null || age > STALE_MS, watcher,
    idleLimitMin: raw?.idleLimitMin ?? 10, idleWithWorkLimitMin: raw?.idleWithWorkLimitMin ?? 60,
    chats: raw?.chats ?? [], servers: raw?.servers ?? [],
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
export type StopDeps = { look(pid: number): Promise<Looked>; stop(pid: number): Promise<boolean> };
export type StopResult =
  | { ok: true; pid: number; kind: "chat" | "server"; stopped: boolean; gone: boolean }
  | { ok: false; status: number; error: string };

/** The same two tests the idle watch uses. */
export const isChatProgram = (p: NonNullable<Looked>) => /claude-code/i.test(p.path ?? "");
export const isNextServer = (p: NonNullable<Looked>) => /^node(\.exe)?$/i.test(p.name) && /\bnext\b.*\b(dev|start)\b|next[\\/]dist[\\/]server[\\/]lib[\\/]start-server/i.test(p.cmd ?? "");
/** 🧹 SWEEP3: the top of a server tree may be what started it: a shell or npm whose command names next or npm. */
export const isServerStarter = (p: NonNullable<Looked>) => /^(cmd|powershell|pwsh|bash|sh|node)(\.exe)?$/i.test(p.name) && /\bnext\b|\bnpm\b|\bnpx\b|start-server/i.test(p.cmd ?? "");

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
/** The program and everything under it, as the idle watch stops one. */
const stopTree = (pid: number) => new Promise<boolean>((done) => {
  if (process.platform !== "win32") return done(false);
  execFile("taskkill.exe", ["/PID", String(pid), "/T", "/F"], { windowsHide: true }, (err) => done(!err));
});
export const REAL_STOP: StopDeps = { look: lookNow, stop: stopTree };

export async function stopProgram(lanesFile: string, body: unknown, deps: StopDeps = REAL_STOP): Promise<StopResult> {
  const pid = pidOf((body as { pid?: unknown } | null)?.pid);
  if (pid === null) return { ok: false, status: 400, error: "pid must be a whole number" };
  if (pid === process.pid || pid === process.ppid) return { ok: false, status: 409, error: "that is the Helper itself: not stopped" };
  const raw = readRaw(chatsNowFileFor(lanesFile));
  const chat = raw?.chats.find((c) => c.pid === pid), server = raw?.servers.find((s) => s.pid === pid);
  if (!chat && !server) return { ok: false, status: 404, error: "that program isn't on the list" };
  const kind = chat ? "chat" as const : "server" as const;
  const p = await deps.look(pid);
  if (!p) return { ok: true, pid, kind, stopped: false, gone: true };
  if (!(kind === "chat" ? isChatProgram(p) : isNextServer(p) || isServerStarter(p))) return { ok: false, status: 409, error: "that number now belongs to another program: not stopped" };
  const stopped = await deps.stop(pid);
  const what = chat ? `chat "${chat.name}" (${chat.chat ?? "no id"}), ${chat.status}, ${chat.mb} MB` : `test server${server!.port ? ` on port ${server!.port}` : ""}${server!.session ? ` (${server!.session})` : ""}, ${server!.parts} programs, ${server!.mb} MB`;
  try { appendFileSync(watcherLogFor(lanesFile), `${new Date().toISOString()} ${stopped ? "STOPPED" : "FAILED"} ${pid} ${what}: J pressed Stop in the Builder\n`); } catch { /* no log folder: the stop still stands */ }
  if (!stopped) return { ok: false, status: 500, error: "Windows would not stop it" };
  return { ok: true, pid, kind, stopped: true, gone: false };
}
