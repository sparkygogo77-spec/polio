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
import { cpus, freemem, totalmem } from "node:os";
import { procReader } from "../pc/read.ts";

export type BenchApp = { name: string; count: number; cpu: number | null; memBytes: number; gpu: number | null };
export type BenchNow = { ok: true; at: number; cores: number; cpu: number | null; memTotal: number; memFree: number; apps: BenchApp[] };
export type BenchProc = { pid: number; name: string; cmd?: string | null; memBytes: number; cpuMs: number };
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
export function benchFrom(prev: BenchRaw | null, now: BenchRaw, cores: number, memTotal: number, memFree: number): BenchNow {
  const span = prev ? now.at - prev.at : 0;
  const before = new Map<number, number>();
  for (const p of prev?.procs ?? []) before.set(p.pid, p.cpuMs);
  const apps = new Map<string, BenchApp>();
  let all: number | null = span > 0 ? 0 : null;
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
  return { ok: true, at: now.at, cores, cpu: round(all), memTotal, memFree, apps: top.map((a) => ({ ...a, cpu: round(a.cpu), gpu: round(a.gpu) })) };
}

// ---- the reader -------------------------------------------------------------

const PS_LOOP = `
$ErrorActionPreference = 'SilentlyContinue'
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $p = @(Get-CimInstance Win32_Process | ForEach-Object {
    @{ pid = [int]$_.ProcessId; name = $_.Name; cmd = $(if ($_.Name -eq 'node.exe') { $_.CommandLine } else { $null });
       memBytes = [int64]$_.WorkingSetSize; cpuMs = [int64](($_.KernelModeTime + $_.UserModeTime) / 10000) }
  })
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

export type BenchSource = { read(): Promise<BenchNow>; close(): void };
const IDLE_CLOSE_MS = 20_000, GPU_EVERY = 5, READ_WAIT_MS = 15_000;

/** The real reader. One read at a time: a second caller gets the first one's answer. */
export function benchReader(): BenchSource {
  let ps: ChildProcessWithoutNullStreams | null = null, buf = "", reads = 0;
  let waiting: ((line: string | null) => void)[] = [];
  let prev: BenchRaw | null = null, gpuKept: Record<number, number> | null = null, busy: Promise<BenchNow> | null = null;
  let idle: ReturnType<typeof setTimeout> | null = null;
  const other = process.platform === "win32" ? null : procReader();
  const close = () => { if (idle) clearTimeout(idle); idle = null; ps?.stdin.end(); ps?.kill(); ps = null; prev = null; gpuKept = null; other?.close(); };
  const open = () => {
    ps = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", Buffer.from(PS_LOOP, "utf16le").toString("base64")], { windowsHide: true });
    ps.stdout.setEncoding("utf8");
    ps.stdout.on("data", (d: string) => {
      buf += d;
      for (let i = buf.indexOf("\n"); i >= 0; i = buf.indexOf("\n")) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line.startsWith("{")) waiting.shift()?.(line); }
    });
    ps.on("error", () => { ps = null; for (const w of waiting.splice(0)) w(null); });
    ps.on("exit", () => { ps = null; for (const w of waiting.splice(0)) w(null); });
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
    const w = JSON.parse(line) as { procs: BenchProc[] | BenchProc | null; gpu: Record<string, number> | null };
    if (askGpu) gpuKept = w.gpu && Object.keys(w.gpu).length ? Object.fromEntries(Object.entries(w.gpu).map(([k, v]) => [Number(k), v])) : null;
    return { at: Date.now(), procs: w.procs == null ? [] : Array.isArray(w.procs) ? w.procs : [w.procs], gpu: gpuKept };
  };
  return {
    read() {
      if (idle) clearTimeout(idle);
      idle = setTimeout(close, IDLE_CLOSE_MS);
      idle.unref?.();
      busy ??= raw().then((now) => { const out = benchFrom(prev, now, cpus().length, totalmem(), freemem()); prev = now; return out; }).finally(() => { busy = null; });
      return busy;
    },
    close,
  };
}

let source: BenchSource | null = null;
/** A test's stand-in for the PC (null puts the real reader back). */
export function setBenchSource(s: BenchSource | null): void { source?.close(); source = s; }

/** `GET /bench`, for the Builder only: the answer and its status. */
export async function benchRoute(method: string | undefined): Promise<{ status: number; body: BenchNow | { ok: false; error: string } }> {
  if (method !== "GET") return { status: 405, body: { ok: false, error: "GET only: the Bench reads, it never changes a process" } };
  try { return { status: 200, body: await (source ??= benchReader()).read() }; }
  catch (e) { return { status: 500, body: { ok: false, error: String((e as Error).message) } }; }
}
