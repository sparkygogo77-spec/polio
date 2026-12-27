/**
 * 🛡 PCGUARD: the Helper's PC guard, the part that reads the PC and stops things (decide.ts says what).
 *
 * It lives inside the Helper, not beside it: no second program to forget, nothing for the Helper to "start" (🪶
 * HELPERLIGHT, J 8 Dec: "i dont want it running with the polio helper" was about Pleo's separate idle watch, which
 * cost a fresh PowerShell a minute and did not keep J's PC usable; J's newer words ask for the stopping itself).
 *
 *   · one hidden PowerShell stays open and answers a line with the few programs that matter (node, shells, java,
 *     headless browsers, chat programs: a filtered CIM query, not every process), plus the ports when a node runs;
 *   · a look every 30 s while any job runs, every 90 s when none does;
 *   · each stop is `taskkill /T /F` on that job's tree, after checking the pid still started at the same moment
 *     (Windows reuses pids), and goes in agents/running/pcguard.log;
 *   · it writes agents/running/chats-now.json in the shape GET /lanes/chats has always read, so the Builder's
 *     "Running on this PC" stays fresh, and adds its own block (memory, heavy jobs, who waits);
 *   · `check()` is the keeper: a guard whose last look is older than three of its slowest gaps has died (its timer
 *     gone, its reader stuck) and is started again at once. "started" is said for that one check only.
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { chatSessions, readSeats, type ProgramProcess } from "./programs.ts";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { cpus, freemem, homedir, totalmem } from "node:os";
import { dirname, join } from "node:path";
import { DEFAULTS, HEAVY_KINDS, decide, freshMemo, isChatProgram, kindOf, type Config, type Job, type Label, type Memo, type Proc, type Session, type Snapshot, type Sock, type Stop } from "./decide.ts";
import { HeavyQueue, REAP_MS, SLOTS_DEFAULT, type QueueView } from "./queue.ts";
import { stopTree } from "./stopTree.ts";
import { parsePs, snapshot } from "../pc/read.ts";
import { LiveLoad, chatTrees, type ChatTree, type LoadSample, type LoadView } from "./load.ts";

export const BUSY_EVERY_MS = 30_000;
export const QUIET_EVERY_MS = 90_000;
/** No look for this long: the guard has died. */
export const DEAD_MS = 3 * QUIET_EVERY_MS;
const READ_WAIT_MS = 25_000;

export type GuardState = "on" | "started";
export type GuardView = {
  on: boolean; lastLookSec: number | null; freeMb: number; totalMb: number; floorMb: number; paused: boolean;
  jobs: { kind: Job["kind"]; port: number | null; mb: number; orphan: boolean; inUse: boolean; managed: boolean }[];
  queue: QueueView; stopped: { at: string; why: string }[];
};

export type GuardDeps = {
  /** The PC's processes and sockets now; null when they could not be read. */
  read(all?: boolean): Promise<{ procs: Proc[]; socks: Sock[]; freeCommitMb?: number } | null>;
  seatsFile?: string;
  sessions(): Session[];
  labels(): Label[];
  memory(): { freeMb: number; totalMb: number };
  /** Stops one tree; true when it stopped. */
  stop(pid: number): Promise<boolean>;
  alive(pid: number): boolean;
  log(line: string): void;
  /** Where chats-now.json goes (null: not written). */
  nowFile: string | null;
  dropLabel(file: string): void;
  limits(): { slots: number; floorMb: number };
  clock(): number;
  /** Timers: real ones in the Helper, a hand-driven one in the test. */
  later(fn: () => void, ms: number): { cancel(): void };
  close?(): void;
  /** 📈 TOKENRISE2: the given programs now (memory, processor time), for GET /lanes/load; absent: no live read. */
  sample?(pids: number[]): Promise<LoadSample[] | null>;
  /** Logical processors, for CPU as a share of the whole PC. */
  cores?: number;
  /** 📊 USAGELINES: how many helpers (subagents) of a session are still writing. */
  helpers?(sessionId: string): number;
};

/** 🧹 SLOTSPLIT: a process that is build work, by its command (its children count with it): builds, type checks, tests. */
const BUILD_CMD = /\bbuild\b|\btsc\b|\btypecheck\b|\b(?:webpack|turbo|vite|esbuild|rollup)\b|\btests?[\\/:]|\bnpm(?:\.cmd)?"?\s+(?:run\s+)?test\b/i;
/** Gradle itself: a Java, or its launcher; not a lock client whose words only name "gradle". */
const isGradle = (p: Proc) => /^javaw?\.exe$/i.test(p.name) || /gradlew|gradle-wrapper|\bgradle\.bat\b/i.test(p.cmd ?? "");
const cpuKey = (p: Proc) => `${p.pid}@${p.startMs}`;
/** Each process by pid, and its real children (a pid Windows gave again to a newer program is not the parent). */
function treeOf(procs: Proc[]) {
  const byPid = new Map(procs.map((p) => [p.pid, p]));
  const kids = new Map<number, Proc[]>();
  for (const p of procs) { const par = byPid.get(p.ppid); if (!par || par.pid === p.pid || par.startMs > p.startMs) continue; const l = kids.get(p.ppid) ?? []; l.push(p); kids.set(p.ppid, l); }
  return { byPid, kids };
}

export class PcGuard {
  private memo: Memo = freshMemo();
  private jobs: Job[] = [];
  private free = { freeMb: 0, totalMb: 0 };
  private timer: { cancel(): void } | null = null;
  private running = false;
  private startedAt = 0;
  private said = false;
  private readonly stopped: { at: string; why: string }[] = [];
  /** The chat programs the last look saw (pids), so a live read knows a pid is still that chat. */
  private chatPids = new Set<number>();
  private programs: ProgramProcess[] = [];
  /** 🛑 RUNSTOP: pids J stopped since the last look: off the list at once, not at the next look. */
  private handStopped = new Set<number>();
  private readonly live: LiveLoad | null;
  lastLook = 0;
  readonly queue: HeavyQueue;
  readonly deps: GuardDeps;
  readonly cfg: Config;

  constructor(deps: GuardDeps, cfg: Partial<Config> = {}) {
    this.deps = deps;
    this.cfg = { ...DEFAULTS, selfPid: process.pid, ...cfg };
    this.queue = new HeavyQueue({
      slots: () => deps.limits().slots,
      paused: () => this.memo.paused,
      alive: deps.alive,
      clock: deps.clock,
      // heavy jobs running without a ticket take a slot too (an idle gradle daemon does not)
      // a test browser does not either: it has its own line and its own number (agents/browser-queue, J's slider)
      // 🧹 SLOTSPLIT: nor does a dev server: one that stays up all day (port 3000) held 1 of 2 slots for good, idle or
      // not. Its memory still counts: under memFloorMb nothing new starts, and idle servers stop (decide.ts).
      reaped: (t) => deps.log(`REAPED turn ${t.id} (${t.kind}: ${t.what}): pid ${t.child ?? t.pid} ran no such work for ${REAP_MS / 60_000} min`),
      outside: (granted) => this.jobs.filter((j) => j.kind !== "bash" && j.kind !== "browser" && j.kind !== "server" && (j.kind !== "gradle" || j.inUse)
        && !granted.some((t) => t.pid !== null && (j.pids.includes(t.pid) || j.up.includes(t.pid)))).length,
    });
    const sample = deps.sample;
    this.live = sample ? new LiveLoad({ trees: () => this.trees(), sample: (p) => sample(p), clock: deps.clock, cores: deps.cores ?? 1 }) : null;
  }

  /** 📈 TOKENRISE2: each chat program (sessions read now) with the jobs the last look saw it own. */
  private sessions() {
    const sessions = this.deps.sessions();
    return this.lastLook ? chatSessions(this.programs, sessions, readSeats(this.deps.seatsFile)) : sessions;
  }
  trees(): ChatTree[] { return chatTrees(this.sessions(), this.jobs, this.chatPids); }
  /** An explicit control request needs current ancestry, even through programs the periodic guard skips. */
  async scanLanes() {
    const read = await this.deps.read(true);
    if (!read) return null;
    return { ...read, now: this.deps.clock(), sessions: this.deps.sessions(), labels: this.deps.labels(), helpers: this.deps.helpers };
  }
  /** 🛑 RUNSTOP: every chat's status file read now, the chat pids the last look saw alive (null before one), and the pids J just stopped. */
  liveChats(): { sessions: (Session & { helpers?: number })[]; alive: Set<number> | null; gone: Set<number> } {
    const sessions = this.sessions().map((s) => (s.status === "idle" && s.sessionId && this.deps.helpers ? { ...s, helpers: this.deps.helpers(s.sessionId) } : s));
    return { sessions, alive: this.lastLook ? new Set(this.chatPids) : null, gone: new Set(this.handStopped) };
  }
  /** 🛑 RUNSTOP: J stopped this pid (POST /lanes/chats/stop): gone from the list and the jobs now. */
  forget(pid: number) { this.handStopped.add(pid); this.chatPids.delete(pid); this.jobs = this.jobs.filter((j) => j.pid !== pid && !j.up.includes(pid)); }
  /** 📈 TOKENRISE2: each chat's memory and CPU now (GET /lanes/load); read-only, shared for 2 s. */
  load(): Promise<LoadView> {
    return this.live ? this.live.read() : Promise.resolve({ ok: false as const, at: this.deps.clock(), error: "this Helper cannot read programs live" });
  }

  start() { if (this.timer || this.running) return; this.startedAt = this.deps.clock(); this.timer = this.deps.later(() => void this.look(), 0); }
  /** Stops the loop (the Helper quitting, or a test killing it). */
  halt() { this.timer?.cancel(); this.timer = null; }
  close() { this.halt(); this.deps.close?.(); }

  /** One look: read, decide, stop, write; then the next look is set. Never throws. */
  async look(): Promise<Stop[]> {
    this.timer = null;
    if (this.running) return [];
    this.running = true;
    let stops: Stop[] = [];
    try {
      const read = await this.deps.read();
      const now = this.deps.clock();
      if (!read) { this.deps.log("SKIP could not read the PC"); return []; }
      const floor = this.deps.limits().floorMb;
      // free memory is the lower of free RAM and free commit (RAM + page file): on 8 Dec commit was 26 of 39 GB used
      // while RAM still looked fine, and commit is what runs out first with a small page file
      const mem = this.deps.memory();
      this.free = { totalMb: mem.totalMb, freeMb: read.freeCommitMb && read.freeCommitMb > 0 ? Math.min(mem.freeMb, read.freeCommitMb) : mem.freeMb };
      const seats = readSeats(this.deps.seatsFile);
      this.programs = read.procs.filter(isChatProgram);
      const sessions = chatSessions(this.programs, this.deps.sessions(), seats);
      const snap: Snapshot = { now, procs: read.procs, socks: read.socks, sessions, labels: this.deps.labels(), ...this.free, alive: this.deps.alive };
      const d = decide(snap, this.memo, { ...this.cfg, memFloorMb: floor });
      if (d.paused !== this.memo.paused) this.deps.log(d.paused ? `PAUSE heavy starts: ${this.free.freeMb} MB free, floor ${floor} MB` : `RESUME heavy starts: ${this.free.freeMb} MB free`);
      this.memo = d.memo;
      this.chatPids = new Set(this.programs.map((p) => p.pid));
      // a pid J stopped stays off the list until a look no longer sees it (a look begun before the stop still did)
      for (const pid of this.handStopped) if (!read.procs.some((p) => p.pid === pid)) this.handStopped.delete(pid);
      for (const pid of this.handStopped) this.chatPids.delete(pid);
      const byPid = new Map(read.procs.map((p) => [p.pid, p]));
      for (const s of d.stops) {
        const job = d.jobs.find((j) => j.key === s.key)!;
        if (!seats.readable || sessions.some((c) => c.coord && job.up.includes(c.pid)) || job.pids.some((pid) => seats.matches({ pid }))) continue;
        const top = byPid.get(s.pid);
        if (!top || `${s.kind}:${top.pid}@${top.startMs}` !== s.key) continue;
        const ok = await this.deps.stop(s.pid);
        this.deps.log(`${ok ? "STOPPED" : "FAILED"} ${s.pid} ${s.why}, ${s.mb} MB`);
        if (ok) {
          stops.push(s);
          this.stopped.unshift({ at: new Date(now).toISOString(), why: s.why });
          this.stopped.length = Math.min(this.stopped.length, 5);
          if (job.label) this.deps.dropLabel(job.label);
        }
      }
      const gone = new Set(stops.map((s) => s.key));
      this.jobs = d.jobs.filter((j) => !gone.has(j.key));
      this.lastLook = now;
      // 🚦 HOLDFIX: which turns' holders ran anything since the last look (CPU under them); idle ones are given back
      // 🧹 SLOTSPLIT: and which turns' own kind of work runs (read first: holdersBusy moves the CPU marks on)
      const work = this.turnsWorking(read.procs);
      this.queue.observe(this.holdersBusy(read.procs), work);
      if (this.deps.nowFile) this.write(snap);
    } catch (e) {
      this.deps.log(`ERROR ${(e as Error).message}`);
    } finally {
      this.running = false;
      if (!this.timer && this.startedAt) this.timer = this.deps.later(() => void this.look(), this.jobs.length ? BUSY_EVERY_MS : QUIET_EVERY_MS);
    }
    return stops;
  }

  /** The keeper: "on" while looks keep coming; a dead guard is started again and "started" said once. */
  check(): GuardState {
    const now = this.deps.clock();
    const since = Math.max(this.lastLook, this.startedAt);
    if (this.startedAt && now - since <= DEAD_MS) { this.said = false; return "on"; }
    if (this.said && now - this.startedAt <= DEAD_MS) return "on";
    this.deps.log(`RESTART the guard: no look for ${Math.round((now - since) / 1000)} s`);
    this.halt();
    this.running = false;
    this.deps.close?.(); // a stuck reader goes; the next read opens a fresh one
    this.startedAt = 0;
    this.start();
    this.said = true;
    return "started";
  }

  /** 🚦 HOLDFIX: each turn named by the chat that holds it (its status file), so a coordinator sees whose it is. */
  private withChats(v: QueueView): QueueView {
    let sessions: Session[] = [];
    try { sessions = this.deps.sessions(); } catch { /* the view still shows ids and pids */ }
    const chat = (pid: number | null) => { const s = pid === null ? undefined : sessions.find((x) => x.pid === pid); return s ? s.name || s.chat || s.sessionId : null; };
    return { ...v, running: v.running.map((r) => ({ ...r, chat: chat(r.pid) })), waiting: v.waiting.map((w) => ({ ...w, chat: chat(w.pid) })) };
  }

  view(): GuardView {
    const now = this.deps.clock();
    return {
      on: !!this.startedAt, lastLookSec: this.lastLook ? Math.round((now - this.lastLook) / 1000) : null,
      freeMb: this.free.freeMb, totalMb: this.free.totalMb, floorMb: this.deps.limits().floorMb, paused: this.memo.paused,
      jobs: this.jobs.map((j) => ({ kind: j.kind, port: j.port, mb: j.mb, orphan: j.orphan, inUse: j.inUse, managed: j.managed })),
      queue: this.withChats(this.queue.view()), stopped: [...this.stopped],
    };
  }

  /** 🚦 HOLDFIX: CPU each process had at the last look (pid@start), to tell a holder that builds from one that sits idle. */
  private cpuSeen = new Map<string, number>();
  /** CPU since the last look (all of it for a process first seen now). */
  private cpuSince(p: Proc) { const before = this.cpuSeen.get(cpuKey(p)); return before === undefined ? p.cpuMs : Math.max(0, p.cpuMs - before); }
  /** 🧹 SLOTSPLIT: for each build or Gradle turn, by ticket id: did a build (or Gradle) under its holder use CPU since the
      last look? The holder's own CPU, its other children and the chats it started (they take their own turns) do not
      count. A Gradle client uses little CPU itself, so while one is there any Gradle on the PC working counts (its daemon
      is not under it). Turns with their own process (`child`), and other kinds, are left out: observe() goes by busy. */
  turnsWorking(procs: Proc[]): Map<string, boolean> {
    const { byPid, kids } = treeOf(procs);
    const out = new Map<string, boolean>();
    let daemons: boolean | null = null;
    const gradleWorks = () => daemons ??= procs.filter((p) => kindOf(p) === "gradle").reduce((a, p) => a + this.cpuSince(p), 0) > this.cfg.busyCpuMs;
    for (const t of this.queue.turns()) {
      const top = t.pid === null ? undefined : byPid.get(t.pid);
      if (!top || (t.kind !== "build" && t.kind !== "gradle") || (t.child !== null && byPid.has(t.child))) continue;
      const isWork = (p: Proc) => (t.kind === "gradle" ? isGradle(p) : isGradle(p) || BUILD_CMD.test(p.cmd ?? ""));
      let cpu = 0, client = false;
      const stack = [{ p: top, on: kindOf(top) === t.kind }];
      for (let n = 0; stack.length && n < 2048; n++) {
        const { p, on } = stack.pop()!;
        if (on) { cpu += this.cpuSince(p); client ||= isGradle(p); }
        for (const k of kids.get(p.pid) ?? []) if (!isChatProgram(k)) stack.push({ p: k, on: on || isWork(k) });
      }
      out.set(t.id, cpu > this.cfg.busyCpuMs || (client && gradleWorks()));
    }
    return out;
  }
  /** For each pid the line watches: did the processes under it (the pid itself too when it is not a chat program) use
      more than busyCpuMs since the last look, or does a Java run under it (a Gradle client waits on its daemon with
      little CPU of its own)? A pid the look did not see is left out. */
  holdersBusy(procs: Proc[]): Map<number, boolean> {
    const { byPid, kids } = treeOf(procs);
    const used = (p: Proc) => this.cpuSince(p);
    const out = new Map<number, boolean>();
    for (const pid of this.queue.holders()) {
      const top = byPid.get(pid);
      if (!top) continue;
      let cpu = isChatProgram(top) ? 0 : used(top);
      const stack = [...(kids.get(pid) ?? [])];
      let java = /^javaw?\.exe$/i.test(top.name) && !isChatProgram(top);
      for (let n = 0; stack.length && n < 512; n++) { const p = stack.pop()!; cpu += used(p); if (/^javaw?\.exe$/i.test(p.name)) java = true; stack.push(...(kids.get(p.pid) ?? [])); }
      out.set(pid, java || cpu > this.cfg.busyCpuMs);
    }
    this.cpuSeen = new Map(procs.map((p) => [cpuKey(p), p.cpuMs]));
    return out;
  }

  /** chats-now.json, as GET /lanes/chats has always read it (chatsNow.ts). */
  private write(snap: Snapshot) {
    const now = snap.now;
    const byPid = new Map(snap.procs.map((p) => [p.pid, p]));
    const chats = snap.sessions.filter((s) => byPid.has(s.pid)).map((s) => {
      const p = byPid.get(s.pid)!;
      const { kind, coord } = s as Session & { kind?: string; coord?: boolean };
      return {
        pid: s.pid, kind, coord, chat: s.chat, name: s.name, status: s.status, idleMin: s.status === "idle" && s.since ? Math.floor((now - s.since) / 60_000) : 0,
        mb: p.mb, running: snap.procs.filter((k) => k.ppid === s.pid && k.startMs >= p.startMs && !/^conhost\.exe$/i.test(k.name)).map((k) => k.name),
        startedAt: p.startMs ? new Date(p.startMs).toISOString() : null, stopsAt: null,
      };
    });
    const servers = this.jobs.filter((j) => j.kind === "server").map((j) => ({
      pid: j.pid, port: j.port, ageMin: Math.max(0, Math.floor((now - j.startMs) / 60_000)), orphan: j.orphan, mb: j.mb, parts: j.pids.length,
      owner: j.orphan ? null : j.owner, session: j.session, keep: j.keep, inUse: j.inUse, unusedMin: Math.max(0, Math.floor((now - j.lastUsed) / 60_000)),
      stopsAt: j.managed && !j.keep ? new Date(j.lastUsed + (j.orphan ? this.cfg.orphanMin : this.cfg.serverIdleMin) * 60_000).toISOString() : null,
    }));
    const jobs = jobRows(this.jobs, byPid, now);
    const file = this.deps.nowFile!;
    try {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file + ".tmp", JSON.stringify({ updated: new Date(now).toISOString(), by: "pcguard", idleLimitMin: this.cfg.serverIdleMin, idleWithWorkLimitMin: this.cfg.serverIdleMin, chats, servers, jobs }, null, 1));
      renameSync(file + ".tmp", file);
    } catch { /* the next look writes again */ }
  }
}

/**
 * 🖥 PROCVIEW (J, 9 Dec: "a proper way to implement all of these processes in the builder … assorting terminals to the
 * chat thats running them so i can stop ones that grow too big"): every job the look found, of every kind (test server,
 * build, Gradle, test browser, chat shell), for chats-now.json: its chat program's pid, its memory, and the image names
 * in its tree ("node.exe ×2"), never a path or a command. Pure; exported for the test.
 */
export type JobRow = { pid: number; kind: Job["kind"]; port: number | null; mb: number; parts: number; owner: number | null; orphan: boolean; inUse: boolean; ageMin: number; names: string[] };
export function jobRows(jobs: Job[], byPid: Map<number, Proc>, now: number): JobRow[] {
  return jobs.map((j) => ({
    pid: j.pid, kind: j.kind, port: j.port, mb: j.mb, parts: j.pids.length, owner: j.orphan ? null : j.owner, orphan: j.orphan, inUse: j.inUse,
    ageMin: Math.max(0, Math.floor((now - j.startMs) / 60_000)),
    names: j.pids.map((p) => byPid.get(p)?.name ?? "").filter((n) => n && !/^conhost\.exe$/i.test(n)).slice(0, 24),
  }));
}

/* ------------------------------------------------------------ the real PC */

export const LOOK_NAMES = ["node", "bash", "sh", "cmd", "powershell", "pwsh", "java", "javaw", "headless_shell", "chrome-headless-shell", "chrome", "chromium", "msedge", "firefox", "claude", "codex"];
const KEEP = `$all -or $_.Name -notmatch '^(chrome|chromium|msedge|firefox)\\.exe$' -or $_.CommandLine -like '*-headless*'`;
const PS_LOOP = `
$ErrorActionPreference = 'SilentlyContinue'
while ($null -ne ($line = [Console]::In.ReadLine())) {
  if ($line.StartsWith('load')) {
    $ids = @($line.Substring(4).Split(',') | Where-Object { $_ -match '^\\s*\\d+\\s*$' } | ForEach-Object { [int]$_ })
    $l = @()
    if ($ids.Count) { $l = @(Get-Process -Id $ids | ForEach-Object {
      $t = $_.TotalProcessorTime
      @{ pid = [int]$_.Id; name = [string]$_.ProcessName; mb = [int]($_.WorkingSet64 / 1MB); cpuMs = [int64]$(if ($t) { $t.TotalMilliseconds } else { 0 }) }
    }) }
    [Console]::Out.WriteLine((@{ load = $l } | ConvertTo-Json -Depth 3 -Compress))
    [Console]::Out.Flush()
    continue
  }
  $all = $line -eq 'all'
  if ($all) {
    try {
      $snap = @(Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,Name,ExecutablePath,CommandLine,CreationDate,WorkingSetSize -ErrorAction Stop)
      if ($snap.ProcessId -notcontains $PID) { throw 'partial' }
    } catch { [Console]::Out.WriteLine('{"failed":true}'); continue }
  } else {
    ${snapshot(LOOK_NAMES)}
  }
  $p = @($snap | Where-Object { ${KEEP} } | ForEach-Object {
    $c = $_.CreationDate
    $details = -not $all -or $_.Name -match '^(${LOOK_NAMES.join("|")})\\.exe$'
    @{ pid = [int]$_.ProcessId; ppid = [int]$_.ParentProcessId; name = $_.Name; path = $(if ($details) { $_.ExecutablePath }); cmd = $(if ($details) { $_.CommandLine });
       mb = [int]($_.WorkingSetSize / 1MB); cpuMs = [int64](($_.KernelModeTime + $_.UserModeTime) / 10000);
       startMs = $(if ($c) { ([DateTimeOffset]$c).ToUnixTimeMilliseconds() } else { 0 }) }
  })
  $s = @()
  if ($p | Where-Object { $_.name -eq 'node.exe' }) { $s = @(Get-NetTCPConnection -State Listen,Established | ForEach-Object { @{ port = [int]$_.LocalPort; state = [string]$_.State; pid = [int]$_.OwningProcess } }) }
  $o = Get-CimInstance Win32_OperatingSystem -Property FreeVirtualMemory
  [Console]::Out.WriteLine((@{ procs = $p; socks = $s; freeCommitMb = [int]($o.FreeVirtualMemory / 1024) } | ConvertTo-Json -Depth 3 -Compress))
  [Console]::Out.Flush()
}`;

const list = <T>(x: T[] | T | null | undefined): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);

/** One hidden PowerShell that stays open between looks (a fresh one a look costs more CPU than the look). */
export function windowsReader() {
  let ps: ChildProcessWithoutNullStreams | null = null;
  let buf = "";
  const waiting: ((s: string | null) => void)[] = [];
  const open = () => {
    /* A closed one says goodbye late, when a new one may be open: only the one in use may touch what is shared. */
    const child = ps = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", Buffer.from(PS_LOOP, "utf16le").toString("base64")], { windowsHide: true });
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (d: string) => {
      if (ps !== child) return;
      buf += d;
      for (let i = buf.indexOf("\n"); i >= 0; i = buf.indexOf("\n")) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line.startsWith("{")) waiting.shift()?.(line); }
    });
    const over = () => { if (ps === child) { ps = null; settle(); } };
    child.on("exit", over);
    child.on("error", over);
    child.stdin.on("error", () => { /* it went as it was asked: its exit says so */ });
  };
  /** Nobody is left waiting for an answer that will not come. */
  const settle = () => { buf = ""; for (const w of waiting.splice(0)) w(null); };
  const close = () => { const child = ps; ps = null; child?.stdin.end(); child?.kill(); settle(); };
  /** One question to the PowerShell, one JSON line back (answers come in the order asked). */
  const ask = (q: string) => new Promise<string | null>((ok) => {
    if (!ps) open();
    let t: ReturnType<typeof setTimeout> | undefined;
    const got = (s: string | null) => { clearTimeout(t); ok(s); };
    t = setTimeout(() => { const i = waiting.indexOf(got); if (i >= 0) waiting.splice(i, 1); close(); ok(null); }, READ_WAIT_MS);
    waiting.push(got);
    try { ps!.stdin.write(q + "\r\n"); } catch { close(); }
  });
  return {
    pid: () => ps?.pid ?? null,
    close,
    /** 📈 TOKENRISE2: memory and processor time of the given programs now (gone ones left out). */
    async load(pids: number[]): Promise<LoadSample[] | null> {
      if (process.platform !== "win32") return null;
      const ids = pids.filter((p) => Number.isInteger(p) && p > 0).slice(0, 400);
      if (!ids.length) return [];
      const line = await ask("load " + ids.join(","));
      if (!line) return null;
      try {
        const w = parsePs(line) as { load?: LoadSample[] | LoadSample };
        return list(w.load).filter((x) => x && Number.isInteger(x.pid)).map((x) => ({ pid: x.pid, name: String(x.name ?? ""), mb: Number(x.mb) || 0, cpuMs: Number(x.cpuMs) || 0 }));
      } catch { return null; }
    },
    async read(all = false): Promise<{ procs: Proc[]; socks: Sock[]; freeCommitMb?: number } | null> {
      if (process.platform !== "win32") return null;
      const line = await ask(all ? "all" : "read");
      if (!line) return null;
      try {
        const w = parsePs(line) as { procs?: Proc[] | Proc; socks?: Sock[] | Sock; freeCommitMb?: number };
        if (!w.procs) return null;
        return { procs: list(w.procs).map((p) => ({ ...p, cmd: p.cmd ?? null, path: p.path ?? null })), socks: list(w.socks), freeCommitMb: typeof w.freeCommitMb === "number" ? w.freeCommitMb : undefined };
      } catch { return null; }
    },
  };
}

export function readSessions(dir = join(homedir(), ".claude", "sessions")): Session[] {
  let names: string[] = [];
  try { names = readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)); } catch { return []; }
  const out: Session[] = [];
  for (const f of names) {
    try {
      const s = JSON.parse(readFileSync(join(dir, f), "utf8")) as Record<string, unknown>;
      const str = (v: unknown) => (typeof v === "string" && v ? v : null);
      if (typeof s.pid !== "number") continue;
      out.push({ pid: s.pid, sessionId: str(s.sessionId), chat: str(s.hostSessionId), name: str(s.name) ?? "(unnamed)", status: str(s.status) ?? "unknown", since: Number(s.statusUpdatedAt || s.updatedAt || 0) });
    } catch { /* half written: next look */ }
  }
  return out;
}

/**
 * 📊 USAGELINES: a chat that ended its turn while its helpers work says "idle" and has no program of its own running: its
 * helpers are files (`<project>/<session>/subagents/agent-*.jsonl`), still written to while one works.
 */
export const HELPER_FRESH_MS = 3 * 60_000;
const helperDirs = new Map<string, string>();
export function helpersWorking(sessionId: string, projects = join(homedir(), ".claude", "projects"), now = Date.now()): number {
  if (!/^[A-Za-z0-9_-]+$/.test(sessionId)) return 0;
  const ls = (d: string) => { try { return readdirSync(d); } catch { return []; } };
  const key = projects + sessionId;
  let dir = helperDirs.get(key);
  if (!dir) {
    dir = ls(projects).map((p) => join(projects, p, sessionId, "subagents")).find((d) => existsSync(d));
    if (!dir) return 0;
    helperDirs.set(key, dir);
  }
  return ls(dir).filter((n) => {
    if (!/^agent-[A-Za-z0-9]+\.jsonl$/.test(n)) return false;
    try { if (now - statSync(join(dir, n)).mtimeMs > HELPER_FRESH_MS) return false; } catch { return false; }
    try { return (JSON.parse(readFileSync(join(dir, n.replace(/\.jsonl$/, ".meta.json")), "utf8")) as { finished?: unknown }).finished !== true; } catch { return true; }
  }).length;
}

export function readLabels(dir: string): Label[] {
  let names: string[] = [];
  try { names = readdirSync(dir).filter((n) => /^\d+\.json$/.test(n)); } catch { return []; }
  const out: Label[] = [];
  // PowerShell writes labels with a BOM: unstripped, JSON.parse failed, the label was skipped and a live chat's server was stopped as orphaned (C84, 11 Dec)
  for (const n of names) { try { out.push({ ...(JSON.parse(readFileSync(join(dir, n), "utf8").replace(/^\uFEFF/, "")) as object), file: n }); } catch { /* skip */ } }
  return out;
}

const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === "EPERM"; } };

/** `memFloorMb` and `heavySlots` from Pleo's agents/limits.json; J's slider sets heavySlots. */
export function readGuardLimits(file: string): { slots: number; floorMb: number } {
  let raw: Record<string, unknown> = {};
  try { raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>; } catch { /* defaults */ }
  const n = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);
  return { slots: n(raw.heavySlots, 1, 4, SLOTS_DEFAULT), floorMb: n(raw.memFloorMb, 512, 16384, DEFAULTS.memFloorMb) };
}

/** The guard on this PC: `agentsDir` is Pleo's agents folder (labels, limits, the log, chats-now.json). */
export function realGuard(agentsDir: string): PcGuard {
  const running = join(agentsDir, "running");
  const reader = windowsReader();
  const limitsFile = join(agentsDir, "limits.json");
  let limits = readGuardLimits(limitsFile), limitsAt = 0;
  return new PcGuard({
    read: (all) => reader.read(all),
    seatsFile: join(dirname(agentsDir), "handovers", "seats.json"),
    sessions: () => readSessions(),
    labels: () => readLabels(running),
    memory: () => ({ freeMb: Math.round(freemem() / 1048576), totalMb: Math.round(totalmem() / 1048576) }),
    stop: stopTree,
    alive,
    log: (line) => { try { appendFileSync(join(running, "pcguard.log"), `${new Date().toISOString()} ${line}\n`); } catch { /* no folder */ } },
    nowFile: join(running, "chats-now.json"),
    dropLabel: (f) => { try { unlinkSync(join(running, f)); } catch { /* gone */ } },
    limits: () => { if (Date.now() - limitsAt > 60_000) { limits = readGuardLimits(limitsFile); limitsAt = Date.now(); } return limits; },
    clock: Date.now,
    later: (fn, ms) => { const t = setTimeout(fn, ms); t.unref?.(); return { cancel: () => clearTimeout(t) }; },
    close: () => reader.close(),
    sample: (pids) => reader.load(pids),
    cores: cpus().length || 1,
    helpers: (id) => helpersWorking(id),
  });
}

export { HEAVY_KINDS };
