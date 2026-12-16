/**
 * Reads the PC for "Everything Claude is doing": processes, listening ports,
 * the desktop app's session list, and the label files in agents/running.
 *
 * On Windows one PowerShell stays open, hidden (windowsHide, which gives it
 * CREATE_NO_WINDOW), and answers each line on its stdin with one line of
 * JSON from CIM. Starting a fresh PowerShell every 5 seconds would itself be
 * one of the flashing, coming-and-going processes J asked about.
 * Elsewhere (CI runs on Linux) /proc is read directly.
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { type Dirent, readdirSync, readFileSync, statSync } from "node:fs";
import { readdir as readdirP, readFile as readFileP, stat as statP } from "node:fs/promises";
import { cpus, freemem, homedir, totalmem } from "node:os";
import { join } from "node:path";
import type { PcNow } from "../contract.ts";
import type { PidLabel, RawProc, SessionInfo } from "./types.ts";

export type Sample = { procs: RawProc[]; ports: Record<number, number[]> };

/**
 * 🛡 BASEGREEN (12 Dec 2026, measured: lists of 18 and 518 programs where about 1,500 ran): a busy PC can answer with only
 * part of its list, and an error PowerShell keeps quiet about. A list that failed, or that the reading PowerShell itself is
 * not in, is asked for again, four times at most. `row` is what is kept of each process (it needs `pid`).
 */
export const wholeList = (row: string) => `for ($n = 0; $n -lt 4; $n++) {
    if ($n) { Start-Sleep -Milliseconds 400 }
    ${snapshot()}
    $p = @($snap | ForEach-Object {
${row}
    })
    if (-not $bad -and $p.pid -contains $PID) { break }
  }`;

/**
 * ♊ GEMREVIEW2: one cached snapshot in place of a whole Get-CimInstance Win32_Process every look (WMI: the costliest
 * part of the read, on a PC with ~1,500 programs, every few seconds). Get-Process lists the programs, their memory and
 * processor time each look; what never changes in a program's life (parent, name, command line, path, start) is asked of
 * CIM once, only for pids not seen before, and kept in `$pk` until the program ends. A pid Windows gave to a new program
 * is caught by its name or, for programs we may read, its start time. Processor time comes from Get-Process where Windows
 * lets us (asking a SYSTEM program costs ~5 ms each, a second a look); the others are asked of CIM by pid, in one small
 * query, each look. Sets `$snap`: objects with
 * Win32_Process's own property names, so every `row` reads them as before; `$bad` when CIM failed (asked again next look).
 * `names`: Get-Process names to list (no .exe); none = every program. PowerShell; runs inside the reading loop.
 */
/**
 * ♊ GEMREVIEW2: Windows PowerShell 5.1's ConvertTo-Json leaves some control characters raw inside strings (a program's
 * command line can hold one), and JSON.parse then refuses the whole look. They are never wanted: each becomes a space.
 */
export const parsePs = (line: string): unknown => JSON.parse(line.replace(/[\u0000-\u001f]/g, " "));

export const snapshot = (names: string[] = []) => `$bad = $null
    if ($null -eq $pk) { $pk = @{} }
    $gp = @(Get-Process${names.length ? ` -Name ${names.map((n) => `'${n}'`).join(",")}` : ""})
    $live = @{}
    foreach ($g in $gp) { $id = [int]$g.Id; $live[$id] = 1; $k = $pk[$id]; if (-not ($id -and $k)) { continue }
      if ($k.pn -ne $g.ProcessName) { $pk.Remove($id); continue }
      if (-not $k.na -and $k.c) { $st = $g.StartTime; if ($st -and [math]::Abs(($st - $k.c).TotalSeconds) -gt 2) { $pk.Remove($id) } } }
    foreach ($id in @($pk.Keys)) { if (-not $live.ContainsKey($id)) { $pk.Remove($id) } }
    $new = @(foreach ($g in $gp) { if (-not $pk.ContainsKey([int]$g.Id)) { [int]$g.Id } })
    for ($i = 0; $i -lt $new.Count; $i += 150) {
      $e = $null
      Get-CimInstance Win32_Process -Filter ('ProcessId=' + ($new[$i..([math]::Min($i + 149, $new.Count - 1))] -join ' OR ProcessId=')) -ErrorVariable e | ForEach-Object {
        $pk[[int]$_.ProcessId] = @{ pp = $_.ParentProcessId; n = $_.Name; pn = ($_.Name -replace '\\.exe$', ''); cmd = $_.CommandLine; path = $_.ExecutablePath; c = $_.CreationDate; kt = $_.KernelModeTime; ut = $_.UserModeTime; na = $false }
      }
      if ($e) { $bad = $e }
    }
    $na = @(foreach ($g in $gp) { $k = $pk[[int]$g.Id]; if ($k -and $k.na) { [int]$g.Id } })
    for ($i = 0; $i -lt $na.Count; $i += 150) {
      Get-CimInstance Win32_Process -Property ProcessId,KernelModeTime,UserModeTime -Filter ('ProcessId=' + ($na[$i..([math]::Min($i + 149, $na.Count - 1))] -join ' OR ProcessId=')) | ForEach-Object { $k = $pk[[int]$_.ProcessId]; if ($k) { $k.kt = $_.KernelModeTime; $k.ut = $_.UserModeTime } }
    }
    $snap = @(foreach ($g in $gp) {
      $k = $pk[[int]$g.Id]
      if (-not $k) { continue }
      $t = $null
      if (-not $k.na) { $t = $g.TotalProcessorTime; if (-not $t) { $k.na = $true } }
      [pscustomobject]@{ ProcessId = [int]$g.Id; ParentProcessId = $k.pp; Name = $k.n; CommandLine = $k.cmd; ExecutablePath = $k.path; CreationDate = $k.c;
        WorkingSetSize = [int64]$g.WorkingSet64; KernelModeTime = $(if ($t) { [int64]$t.Ticks } else { $k.kt }); UserModeTime = $(if ($t) { 0 } else { $k.ut }) }
    })`;

// One answer per line read: every process, then every listening port.
const PS_LOOP = `
$ErrorActionPreference = 'SilentlyContinue'
while ($null -ne ($line = [Console]::In.ReadLine())) {
  ${wholeList(`    $c = $_.CreationDate
    @{ pid = [int]$_.ProcessId; ppid = [int]$_.ParentProcessId; name = $_.Name; cmd = $_.CommandLine;
       created = $(if ($c) { ([DateTimeOffset]$c).ToUnixTimeMilliseconds() } else { 0 });
       memBytes = [int64]$_.WorkingSetSize; cpuMs = [int64](($_.KernelModeTime + $_.UserModeTime) / 10000) }`)}
  $l = @(Get-NetTCPConnection -State Listen | ForEach-Object { @{ pid = [int]$_.OwningProcess; port = [int]$_.LocalPort } })
  [Console]::Out.WriteLine((@{ procs = $p; ports = $l } | ConvertTo-Json -Depth 3 -Compress))
  [Console]::Out.Flush()
}`;

type Wire = { procs: RawProc[] | RawProc; ports: { pid: number; port: number }[] | { pid: number; port: number } };
const list = <T>(x: T[] | T | null | undefined): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);

function fromWire(w: Wire): Sample {
  const ports: Record<number, number[]> = {};
  for (const { pid, port } of list(w.ports)) (ports[pid] ??= []).includes(port) || ports[pid]!.push(port);
  for (const k of Object.keys(ports)) ports[Number(k)]!.sort((a, b) => a - b);
  return { procs: list(w.procs).map((p) => ({ ...p, cmd: p.cmd ?? null })), ports };
}

export type ProcReader = { read(): Promise<Sample>; close(): void; pids(): number[] };

/** A reader that stays open between reads. Close it when the panel closes. */
export function procReader(): ProcReader {
  if (process.platform !== "win32") return { read: async () => readProc(), close() {}, pids: () => [] };
  let ps: ChildProcessWithoutNullStreams | null = null;
  let buf = "";
  const waiting: ((s: string) => void)[] = [];
  const open = () => {
    // The loop goes in as the command; stdin carries only the "read" lines.
    const encoded = Buffer.from(PS_LOOP, "utf16le").toString("base64");
    ps = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encoded], { windowsHide: true });
    ps.stdout.setEncoding("utf8");
    ps.stdout.on("data", (d: string) => {
      buf += d;
      for (let i = buf.indexOf("\n"); i >= 0; i = buf.indexOf("\n")) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line.startsWith("{")) waiting.shift()?.(line);
      }
    });
    ps.on("exit", () => { ps = null; for (const w of waiting.splice(0)) w("{\"procs\":[],\"ports\":[]}"); });
  };
  return {
    async read() {
      if (!ps) open();
      const line = await new Promise<string>((ok) => { waiting.push(ok); ps!.stdin.write("read\r\n"); });
      return fromWire(parsePs(line) as Wire);
    },
    close() { ps?.stdin.end(); ps?.kill(); ps = null; },
    pids: () => (ps?.pid ? [ps.pid] : []),
  };
}

/** One read, for a Stop or a test: opens a reader, reads, closes it. */
export async function readProcs(): Promise<RawProc[]> {
  const r = procReader();
  try { return (await r.read()).procs; } finally { r.close(); }
}

// ---- Linux: /proc ----------------------------------------------------------

function readProc(): Sample {
  const tick = 100; // USER_HZ on every Linux CI runner
  const boot = Number(/btime (\d+)/.exec(readFileSync("/proc/stat", "utf8"))?.[1] ?? 0) * 1000;
  const procs: RawProc[] = [];
  for (const d of readdirSync("/proc")) {
    if (!/^\d+$/.test(d)) continue;
    try {
      const stat = readFileSync(`/proc/${d}/stat`, "utf8");
      const close = stat.lastIndexOf(")");
      const name = stat.slice(stat.indexOf("(") + 1, close);
      const f = stat.slice(close + 2).split(" ");
      const cmd = readFileSync(`/proc/${d}/cmdline`, "utf8").split("\0").filter(Boolean).join(" ");
      procs.push({
        pid: Number(d), ppid: Number(f[1]), name, cmd: cmd || null,
        created: boot + (Number(f[19]) * 1000) / tick,
        memBytes: Number(f[21]) * 4096, cpuMs: ((Number(f[11]) + Number(f[12])) * 1000) / tick,
      });
    } catch { /* it ended while being read */ }
  }
  return { procs, ports: {} };
}

// ---- the app's session list and the label files ----------------------------

export const SESSIONS_DIR = join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "Claude", "claude-code-sessions");
export const LABELS_DIR = join(homedir(), "Downloads", "Pleo", "agents", "running");

/**
 * 🧊 HELPERHANG (J, 16 Dec 2026: the Helper "held up" for minutes): the app keeps ~900 session files, each up to ~1 MB
 * (its MCP settings), and the PC tab read and parsed every one of them on each look, every few seconds, on the Helper's
 * own thread. Each file's few fields are now kept by its size and time, so a look parses only the files that changed, and
 * the files are read without holding the thread (the first look after a start still reads them all: ~4 s of disk).
 */
const sessionMemo = new Map<string, { size: number; mtimeMs: number; info: SessionInfo | null }>();

/** Only title, folder, ids and times: the rest of each file stays unread by the panel. */
export async function readSessions(dir = SESSIONS_DIR): Promise<SessionInfo[]> {
  const out: SessionInfo[] = [];
  const seen = new Set<string>();
  const walk = async (d: string, depth: number) => {
    let ents: Dirent[] = [];
    try { ents = await readdirP(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const n = e.name, f = join(d, n);
      if (depth < 2) {
        let isDir = e.isDirectory();
        if (e.isSymbolicLink()) { try { isDir = (await statP(f)).isDirectory(); } catch { /* gone */ } }
        if (isDir) await walk(f, depth + 1);
        continue;
      }
      if (!/^local_.*\.json$/.test(n)) continue;
      try {
        const st = await statP(f);
        seen.add(f);
        let m = sessionMemo.get(f);
        if (!m || m.size !== st.size || m.mtimeMs !== st.mtimeMs) {
          const j = JSON.parse(await readFileP(f, "utf8")) as Record<string, unknown>;
          const info: SessionInfo | null = j.isArchived === true || typeof j.sessionId !== "string" ? null : {
            id: j.sessionId, title: typeof j.title === "string" && j.title ? j.title : "untitled session",
            cwd: typeof j.cwd === "string" ? j.cwd : null,
            cliSessionId: typeof j.cliSessionId === "string" ? j.cliSessionId : null,
            createdAt: Number(j.createdAt) || 0,
            lastActivityAt: typeof j.lastActivityAt === "number" ? j.lastActivityAt : null,
          };
          sessionMemo.set(f, (m = { size: st.size, mtimeMs: st.mtimeMs, info }));
        }
        if (m.info) out.push(m.info);
      } catch { /* half written: read again next look */ }
    }
  };
  await walk(dir, 0);
  for (const f of sessionMemo.keys()) if (!seen.has(f) && f.startsWith(dir)) sessionMemo.delete(f);
  return out;
}

/** Pleo/agents/running/<pid>.json: {pid, session, purpose, port}. */
export function readLabels(dir = LABELS_DIR): PidLabel[] {
  let names: string[] = [];
  try { names = readdirSync(dir); } catch { return []; }
  return names.filter((n) => /^\d+\.json$/.test(n)).flatMap((n) => {
    try {
      const j = JSON.parse(readFileSync(join(dir, n), "utf8")) as Partial<PidLabel>;
      if (!Number.isInteger(j.pid) || typeof j.purpose !== "string") return [];
      return [{ pid: j.pid!, session: typeof j.session === "string" ? j.session : "unnamed", purpose: j.purpose, port: typeof j.port === "number" ? j.port : null, ...(typeof j.created === "number" ? { created: j.created } : {}) }];
    } catch { return []; }
  });
}

export const memoryNow = (): PcNow["memory"] => ({ usedBytes: totalmem() - freemem(), totalBytes: totalmem() });
export const coreCount = () => Math.max(1, cpus().length);

/** Until the runner can list them (agents-runner's cloud adapter can't). */
export const CLOUD_NOT_VISIBLE: PcNow["cloud"] = {
  visible: false,
  reason: "Not visible yet: the Claude CLI can start and message a cloud session but can't list them, so cloud sessions show on claude.ai/code only. Ones the helper starts will show here with their link.",
  sessions: [],
};
