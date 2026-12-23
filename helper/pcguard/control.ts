import { execFile } from "node:child_process";
import type { Proc } from "./decide.ts";

export type ProcessAction = "stop" | "pause" | "wake";
export type Target = Pick<Proc, "pid" | "startMs">;
export type Apply = (action: ProcessAction, targets: Target[]) => Promise<boolean>;

// Pin every handle before touching the first process. A process created after the guard's
// snapshot cannot inherit a stop via taskkill /T, or via a fallback kill on a reused PID.
// The only input on stdin is the action and numeric identities. No command lines or paths.
const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
$request = [Console]::In.ReadToEnd() | ConvertFrom-Json
if ($request.action -ne 'stop') {
  Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class LaneControl {
  [DllImport("ntdll.dll")] public static extern int NtSuspendProcess(IntPtr process);
  [DllImport("ntdll.dll")] public static extern int NtResumeProcess(IntPtr process);
}
'@
}
$processes = @(foreach ($t in $request.targets) {
  $p = Get-Process -Id $t.pid
  $null = $p.Handle
  if ($p.HasExited -or ([DateTimeOffset]$p.StartTime).ToUnixTimeMilliseconds() -ne $t.startMs) { throw 'changed' }
  $p
})
$paused = @()
try {
  foreach ($p in $processes) {
    if ($p.HasExited) { continue }
    if ($request.action -eq 'stop') { $p.Kill(); continue }
    $running = @($p.Threads | Where-Object { $_.ThreadState -ne 'Wait' -or $_.WaitReason -ne 'Suspended' })
    if ($request.action -eq 'pause' -and $running.Count) {
      if ([LaneControl]::NtSuspendProcess($p.Handle) -ne 0) { throw 'pause' }
      $paused += $p
    }
    if ($request.action -eq 'wake' -and !$running.Count) {
      if ([LaneControl]::NtResumeProcess($p.Handle) -ne 0) { throw 'wake' }
    }
  }
  if ($request.action -eq 'stop') {
    foreach ($p in $processes) { if (!$p.WaitForExit(1500)) { throw 'still running' } }
  }
} catch {
  foreach ($p in $paused) { [void][LaneControl]::NtResumeProcess($p.Handle) }
  throw
}
`;

export const applyProcesses: Apply = (action, targets) => new Promise((resolve) => {
  if (process.platform !== "win32" || !targets.length ||
      targets.some(({ pid, startMs }) => !Number.isSafeInteger(pid) || pid <= 4 || pid === process.pid || pid === process.ppid ||
        !Number.isSafeInteger(startMs) || startMs <= 0)) return resolve(false);
  const child = execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(SCRIPT, "utf16le").toString("base64")],
    { windowsHide: true, timeout: 15_000 }, (err) => resolve(!err));
  child.stdin?.on("error", () => resolve(false));
  child.stdin?.end(JSON.stringify({ action, targets: targets.map(({ pid, startMs }) => ({ pid, startMs })) }));
});
