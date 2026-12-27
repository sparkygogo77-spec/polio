/**
 * 📊 BENCH (J, 25 Nov 2026): what is using the PC, for the Builder's Bench: `GET /bench`.
 *
 * Reading only: nothing here stops, starts or changes a process.
 *
 * What leaves is names and sums: each app by its program name ("brave", "Discord", "node: dev server"),
 * how many processes it is, its CPU %, its memory and (where Windows says) its GPU %; the PC's cores,
 * whole CPU % and free memory. Never a pid, a port, a folder, a window title or a command line: the
 * Builder's page is shared with an imported site's scripts (the same rule as `costFor` in lanes.ts).
 *
 * On Windows one hidden PowerShell stays open while the Bench is being read (as helper/pc/read.ts does)
 * and answers each line with every process from CIM (about 0.6 s on J's PC); it never asks for the
 * listening ports (2.2 s) and asks for the GPU counters (1.6 s) only every fifth read. It closes itself
 * twenty seconds after the last read, so a shut Bench costs nothing. Elsewhere /proc is read.
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { readFileSync } from "node:fs";
import { cpus, freemem, totalmem } from "node:os";
import { parsePs, procReader, wholeList } from "../pc/read.ts";

export type BenchApp = { name: string; count: number; cpu: number | null; memBytes: number; gpu: number | null };
/** 📊 BENCH2: one Claude chat program and everything under it (its shells, Node, servers, browsers); chat null is "other Claude". */
export type BenchChat = { chat: string | null; name: string; count: number; cpu: number | null; memBytes: number; gpu: number | null };
export type BenchNow = { ok: true; at: number; cores: number; cpu: number | null; memTotal: number; memFree: number; apps: BenchApp[]; chats: BenchChat[] };
export type BenchProc = { pid: number; ppid?: number; name: string; cmd?: string | null; memBytes: number; cpuMs: number };
/** Which chat each Claude chat program is: its program's number → the chat's id and title (from chats-now.json; the number stays here). */
export type ChatPids = Map<number, { chat: string | null; name: string }>;
/** One raw look: every process, the clock, and the GPU % by pid when it was asked for. */
export type BenchRaw = { at: number; procs: BenchProc[]; gpu?: Record<number, number> | null };

/** How many apps the list carries; the rest are summed as "everything else". */
export const BENCH_TOP = 14;
const IDLE = /^(system idle process|idle)$/i;

/** A process's app: its program name without ".exe"; node is named by its job, read from its command line here and not sent. */
export function appOf(p: BenchProc): string {
  const base = p.name.replace(/\.exe$/i, "");
  if (!/^node$/i.test(base)) return base;
  const c = (p.cmd ?? "").replace(/\\/g, "/").toLowerCase();
  if (/polio[ -]?helper|helper\/server\/main\.ts/.test(c)) return "node: Polio Helper";
  if (/next\/dist|[\s"]next["]?\s+(dev|start)|start-server|vite|webpack/.test(c)) return "node: dev server";
  if (/playwright|\/tests\//.test(c)) return "node: a chat's test";
  return "node";
}

/** Two looks into the list: CPU % is what each app's processes used between them, over every core. */
export function benchFrom(prev: BenchRaw | null, now: BenchRaw, cores: number, memTotal: number, memFree: number, chatPids: ChatPids = new Map()): BenchNow {
  const span = prev ? now.at - prev.at : 0;
  const before = new Map<number, number>();
  for (const p of prev?.procs ?? []) before.set(p.pid, p.cpuMs);
  const apps = new Map<string, BenchApp>();
  let all: number | null = span > 0 ? 0 : null;
  const cpuOf = new Map<number, number>();
  for (const p of now.procs) {
    if (p.pid === 0 || IDLE.test(p.name)) continue;
    const name = appOf(p);
    let a = apps.get(name);
    if (!a) { a = { name, count: 0, cpu: span > 0 ? 0 : null, memBytes: 0, gpu: now.gpu ? 0 : null }; apps.set(name, a); }
    a.count++;
    a.memBytes += Math.max(0, p.memBytes || 0);
    const was = before.get(p.pid);
    if (span > 0 && was !== undefined && p.cpuMs >= was) {
      const c = ((p.cpuMs - was) / span / Math.max(1, cores)) * 100;
      a.cpu = (a.cpu ?? 0) + c; all = (all ?? 0) + c;
      cpuOf.set(p.pid, c);
    }
    if (now.gpu && a.gpu !== null) a.gpu += now.gpu[p.pid] ?? 0;
  }
  const round = (n: number | null) => (n === null ? null : Math.round(Math.min(100, n) * 10) / 10);
  const sorted = [...apps.values()].sort((a, b) => b.memBytes - a.memBytes);
  const top = sorted.slice(0, BENCH_TOP), rest = sorted.slice(BENCH_TOP);
  if (rest.length) {
    top.push({
      name: "everything else", count: rest.reduce((n, a) => n + a.count, 0), memBytes: rest.reduce((n, a) => n + a.memBytes, 0),
      cpu: span > 0 ? rest.reduce((n, a) => n + (a.cpu ?? 0), 0) : null, gpu: now.gpu ? rest.reduce((n, a) => n + (a.gpu ?? 0), 0) : null,
    });
  }
  const chats = chatsFrom(now, cpuOf, span > 0, chatPids).map((c) => ({ ...c, cpu: round(c.cpu), gpu: round(c.gpu) }));
  return { ok: true, at: now.at, cores, cpu: round(all), memTotal, memFree, apps: top.map((a) => ({ ...a, cpu: round(a.cpu), gpu: round(a.gpu) })), chats };
}

const CLAUDE = /^claude(\.exe)?$/i;
/**
 * 📊 BENCH2: each process goes to the nearest chat program above it (or itself); a process under a Claude program
 * that is no chat's (the desktop app itself, a chat the watch has not seen yet) goes to "other Claude"; the rest of the PC is not counted.
 */
export function chatsFrom(now: BenchRaw, cpuOf: Map<number, number>, haveCpu: boolean, chatPids: ChatPids): BenchChat[] {
  const byPid = new Map(now.procs.map((p) => [p.pid, p]));
  const owner = new Map<number, number | "other" | null>();
  const ownerOf = (pid: number): number | "other" | null => {
    const path: number[] = [];
    let at: number | undefined = pid, found: number | "other" | null = null, claude = false;
    for (let hop = 0; at !== undefined && at > 0 && hop < 64; hop++) {
      if (owner.has(at)) { const o = owner.get(at)!; found = o ?? (claude ? "other" : null); break; }
      path.push(at);
      const p = byPid.get(at);
      if (!p) break;
      if (chatPids.has(at)) { found = at; break; }
      if (CLAUDE.test(p.name)) claude = true;
      const up = p.ppid;
      if (up === undefined || up === at || path.includes(up)) break;
      at = up;
    }
    if (found === null && claude) found = "other";
    for (const x of path) owner.set(x, found);
    return found;
  };
  const out = new Map<string, BenchChat>();
  for (const p of now.procs) {
    if (p.pid === 0 || IDLE.test(p.name)) continue;
    const o = ownerOf(p.pid);
    if (o === null) continue;
    const who = o === "other" ? null : chatPids.get(o)!;
    const key = who ? `chat:${o}` : "other";
    let c = out.get(key);
    if (!c) { c = { chat: who?.chat ?? null, name: who?.name ?? "other Claude", count: 0, cpu: haveCpu ? 0 : null, memBytes: 0, gpu: now.gpu ? 0 : null }; out.set(key, c); }
    c.count++;
    c.memBytes += Math.max(0, p.memBytes || 0);
    if (haveCpu) c.cpu = (c.cpu ?? 0) + (cpuOf.get(p.pid) ?? 0);
    if (now.gpu && c.gpu !== null) c.gpu += now.gpu[p.pid] ?? 0;
  }
  return [...out.values()].sort((a, b) => (a.chat === null ? 1 : b.chat === null ? -1 : b.memBytes - a.memBytes));
}

/** chats-now.json (agents/idle-watch.mjs, every minute) as chat-program number → chat; a missing or broken file is no chats. */
export function chatPidsFrom(file: string | null): ChatPids {
  const m: ChatPids = new Map();
  if (!file) return m;
  try {
    const j = JSON.parse(readFileSync(file, "utf8")) as { chats?: { pid?: unknown; chat?: unknown; name?: unknown; status?: unknown }[] };
    for (const c of Array.isArray(j.chats) ? j.chats : []) {
      if (!c || typeof c.pid !== "number" || !Number.isInteger(c.pid) || c.pid <= 0 || c.status === "stopped") continue;
      m.set(c.pid, { chat: typeof c.chat === "string" && c.chat ? c.chat : null, name: typeof c.name === "string" ? c.name.slice(0, 120) : "a chat" });
    }
  } catch { /* no watch yet: every Claude program is "other Claude" */ }
  return m;
}

// ---- the reader -------------------------------------------------------------

const PS_LOOP = `
$ErrorActionPreference = 'SilentlyContinue'
while ($null -ne ($line = [Console]::In.ReadLine())) {
  ${wholeList(`    @{ pid = [int]$_.ProcessId; ppid = [int]$_.ParentProcessId; name = $_.Name; cmd = $(if ($_.Name -eq 'node.exe') { $_.CommandLine } else { $null });
       memBytes = [int64]$_.WorkingSetSize; cpuMs = [int64](($_.KernelModeTime + $_.UserModeTime) / 10000) }`)}
  $g = $null
  if ($line -eq 'gpu') {
    $g = @{}
    (Get-Counter '\\GPU Engine(*)\\Utilization Percentage').CounterSamples | ForEach-Object {
      if ($_.CookedValue -gt 0 -and $_.InstanceName -match 'pid_(\\d+)') { $k = $matches[1]; $g[$k] = [double]$g[$k] + $_.CookedValue }
    }
  }
  [Console]::Out.WriteLine((@{ procs = $p; gpu = $g } | ConvertTo-Json -Depth 3 -Compress))
  [Console]::Out.Flush()
}`;

export type BenchSource = { read(chats?: ChatPids): Promise<BenchNow>; close(): void };
const IDLE_CLOSE_MS = 20_000, GPU_EVERY = 5, READ_WAIT_MS = 15_000;
/** 🧊 HELPERHANG: once there is a last reading, an ask waits this long for the new one (PowerShell on a busy PC: 1-8 s), then has the last. */
const QUICK_MS = 750;

/** The real reader. One read at a time: a second caller gets the first one's answer. */
export function benchReader(): BenchSource {
  let ps: ChildProcessWithoutNullStreams | null = null, buf = "", reads = 0;
  let waiting: ((line: string | null) => void)[] = [];
  let prev: BenchRaw | null = null, gpuKept: Record<number, number> | null = null, busy: Promise<BenchNow> | null = null, last: BenchNow | null = null;
  let idle: ReturnType<typeof setTimeout> | null = null;
  const other = process.platform === "win32" ? null : procReader();
  const close = () => { if (idle) clearTimeout(idle); idle = null; const child = ps; ps = null; child?.stdin.end(); child?.kill(); prev = null; gpuKept = null; last = null; busy = null; settle(); other?.close(); };
  /** Nobody is left waiting for an answer that will not come. */
  const settle = () => { buf = ""; for (const w of waiting.splice(0)) w(null); };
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
    child.on("error", over);
    child.on("exit", over);
    child.stdin.on("error", () => { /* it went as it was asked: its exit says so */ });
  };
  const raw = async (): Promise<BenchRaw> => {
    if (other) return { at: Date.now(), procs: (await other.read()).procs };
    if (!ps) open();
    const askGpu = reads++ % GPU_EVERY === 0;
    const line = await new Promise<string | null>((done) => {
      const timer = setTimeout(() => { waiting = waiting.filter((w) => w !== got); done(null); }, READ_WAIT_MS);
      const got = (l: string | null) => { clearTimeout(timer); done(l); };
      waiting.push(got);
      ps!.stdin.write(askGpu ? "gpu\r\n" : "read\r\n");
    });
    if (!line) throw new Error("the PC didn't answer in time");
    const w = parsePs(line) as { procs: BenchProc[] | BenchProc | null; gpu: Record<string, number> | null };
    if (askGpu) gpuKept = w.gpu && Object.keys(w.gpu).length ? Object.fromEntries(Object.entries(w.gpu).map(([k, v]) => [Number(k), v])) : null;
    return { at: Date.now(), procs: w.procs == null ? [] : Array.isArray(w.procs) ? w.procs : [w.procs], gpu: gpuKept };
  };
  return {
    async read(chats) {
      if (idle) clearTimeout(idle);
      idle = setTimeout(close, IDLE_CLOSE_MS);
      idle.unref?.();
      const p = busy ?? (() => {
        const mine: Promise<BenchNow> = raw().then((now) => { const out = benchFrom(prev, now, cpus().length, totalmem(), freemem(), chats); prev = now; last = out; return out; }).finally(() => { if (busy === mine) busy = null; });
        return (busy = mine);
      })();
      const was = last;
      if (!was) return p;
      let t: ReturnType<typeof setTimeout> | undefined;
      try { return await Promise.race([p.catch(() => was), new Promise<BenchNow>((r) => { t = setTimeout(() => r(was), QUICK_MS); })]); }
      finally { clearTimeout(t); }
    },
    close,
  };
}

let source: BenchSource | null = null;
/** A test's stand-in for the PC (null puts the real reader back). */
export function setBenchSource(s: BenchSource | null): void { source?.close(); source = s; }

/** `GET /bench`, for the Builder only: the answer and its status. */
export async function benchRoute(method: string | undefined, chatsFile: string | null = null): Promise<{ status: number; body: BenchNow | { ok: false; error: string } }> {
  if (method !== "GET") return { status: 405, body: { ok: false, error: "GET only: the Bench reads, it never changes a process" } };
  try { return { status: 200, body: await (source ??= benchReader()).read(chatPidsFrom(chatsFile)) }; }
  catch (e) { return { status: 500, body: { ok: false, error: String((e as Error).message) } }; }
}
