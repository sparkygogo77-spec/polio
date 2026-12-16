/**
 * 🧩 UIEDITOR (J's Gemini pack, "Universal UI editor" Phase 2): any window on this PC as a picture plus its controls.
 *
 *   GET  /capture/windows          the windows open now: [{handle, title, process}] (no pictures)
 *   POST /capture/window {title?, handle?}
 *        → { ok, bundle: { source: "uia", window: {title, handle, process}, w, h, picture: "data:image/png;base64,…",
 *            elements: [{ i, parent, depth, type, name, id?, cls?, box: {x,y,w,h} }] } }
 *        The window's own picture (PrintWindow, so a window behind others still draws itself) and its Windows UI
 *        Automation tree (System.Windows.Automation, the control view, at most 8 deep and 500 controls), every box in
 *        the window's own pixels. The Builder turns it into the same boxes as a pasted picture (uiTree.ts `fromUia`).
 *
 * Only the Builder may ask (the same origin check as every Builder door); nothing is saved on disk; PowerShell runs
 * hidden with the window's title or handle passed as environment values, never pasted into the script.
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";

export interface CaptureEl { i: number; parent: number; depth: number; type: string; name: string; id?: string; cls?: string; box: { x: number; y: number; w: number; h: number } }
export interface CaptureBundle { source: "uia"; window: { title: string; handle: number; process: string }; w: number; h: number; picture: string; elements: CaptureEl[] }
export interface WindowRow { handle: number; title: string; process: string }
/** Runs the script with these environment values and gives back what it printed (a test's stand-in skips PowerShell). */
export type CaptureRun = (mode: "list" | "window", env: Record<string, string>) => Promise<string>;
export interface CaptureCtx {
  who: "builder" | "local" | string; builder: string; method: string; path: string;
  send: (res: ServerResponse, status: number, body: unknown, headers?: Record<string, string>) => void;
  body: (req: IncomingMessage, max?: number) => Promise<unknown>;
  run?: CaptureRun;
}

export const MAX_ELEMENTS = 500;
export const MAX_DEPTH = 8;

const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class PolioCap {
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
}
"@
[PolioCap]::SetProcessDPIAware() | Out-Null
$A = [System.Windows.Automation.AutomationElement]
$root = $A::RootElement
$wins = $root.FindAll([System.Windows.Automation.TreeScope]::Children, [System.Windows.Automation.Condition]::TrueCondition)
function ProcName($pid_) { try { (Get-Process -Id $pid_ -ErrorAction Stop).ProcessName } catch { '' } }
if ($env:CAP_MODE -eq 'list') {
  $out = @()
  foreach ($w in $wins) { $c = $w.Current; if ($c.Name -and -not $c.IsOffscreen) { $out += [pscustomobject]@{ handle = [int64]$c.NativeWindowHandle; title = $c.Name; process = (ProcName $c.ProcessId) } } }
  ConvertTo-Json -InputObject @($out) -Compress
  exit 0
}
$win = $null
if ($env:CAP_HANDLE) { $win = $A::FromHandle([IntPtr][int64]$env:CAP_HANDLE) }
else { foreach ($w in $wins) { if ($w.Current.Name -and $w.Current.Name.ToLower().Contains($env:CAP_TITLE.ToLower())) { $win = $w; break } } }
if (-not $win) { ConvertTo-Json -InputObject @{ ok = $false; error = 'no open window by that name' } -Compress; exit 0 }
$r = $win.Current.BoundingRectangle
$W = [int][math]::Max(1, $r.Width); $H = [int][math]::Max(1, $r.Height)
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$hdc = $g.GetHdc()
$ok = [PolioCap]::PrintWindow([IntPtr][int64]$win.Current.NativeWindowHandle, $hdc, 2)
$g.ReleaseHdc($hdc)
if (-not $ok) { $g.CopyFromScreen([int]$r.X, [int]$r.Y, 0, 0, $bmp.Size) }
$g.Dispose()
$ms = New-Object System.IO.MemoryStream
$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
$pic = 'data:image/png;base64,' + [Convert]::ToBase64String($ms.ToArray())
$walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
$els = New-Object System.Collections.ArrayList
$queue = New-Object System.Collections.Queue
$queue.Enqueue(@($win, -1, 0))
$max = [int]$env:CAP_MAX; $maxDepth = [int]$env:CAP_DEPTH
while ($queue.Count -gt 0 -and $els.Count -lt $max) {
  $it = $queue.Dequeue(); $e = $it[0]; $parent = $it[1]; $depth = $it[2]
  $i = -1
  if ($depth -gt 0) {
    $c = $e.Current; $b = $c.BoundingRectangle
    if (-not $b.IsEmpty -and $b.Width -ge 2 -and $b.Height -ge 2 -and -not $c.IsOffscreen) {
      $i = $els.Count
      [void]$els.Add([pscustomobject]@{ i = $i; parent = $parent; depth = $depth - 1; type = ($c.ControlType.ProgrammaticName -replace '^ControlType\.', ''); name = $c.Name; id = $c.AutomationId; cls = $c.ClassName; box = @{ x = [int]($b.X - $r.X); y = [int]($b.Y - $r.Y); w = [int]$b.Width; h = [int]$b.Height } })
    }
  }
  if ($depth -lt $maxDepth) {
    $kid = $walker.GetFirstChild($e)
    while ($kid -ne $null) { $queue.Enqueue(@($kid, ($(if ($i -ge 0) { $i } else { $parent })), ($depth + 1))); $kid = $walker.GetNextSibling($kid) }
  }
}
$c = $win.Current
ConvertTo-Json -Depth 5 -Compress -InputObject @{ ok = $true; bundle = @{ source = 'uia'; window = @{ title = $c.Name; handle = [int64]$c.NativeWindowHandle; process = (ProcName $c.ProcessId) }; w = $W; h = $H; picture = $pic; elements = @($els) } }
`;

let scriptFile: string | null = null;
/** The real runner: PowerShell, hidden, the script from a file written once per Helper run. */
export const runPowerShell: CaptureRun = (mode, env) => new Promise((resolve, reject) => {
  if (process.platform !== "win32") return reject(new Error("window capture works on Windows only"));
  if (!scriptFile) { const dir = join(tmpdir(), "polio-capture"); mkdirSync(dir, { recursive: true }); scriptFile = join(dir, "capture.ps1"); writeFileSync(scriptFile, SCRIPT); }
  const p = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", scriptFile], {
    windowsHide: true, env: { ...process.env, CAP_MODE: mode, CAP_MAX: String(MAX_ELEMENTS), CAP_DEPTH: String(MAX_DEPTH), ...env },
  });
  let out = "", err = "";
  p.stdout.on("data", (d: Buffer) => { out += d.toString("utf8"); });
  p.stderr.on("data", (d: Buffer) => { err += d.toString("utf8"); });
  const t = setTimeout(() => { p.kill(); reject(new Error("the capture took over 30 s")); }, 30_000);
  p.on("error", (e) => { clearTimeout(t); reject(e); });
  p.on("close", (code) => { clearTimeout(t); if (code === 0 && out.trim()) resolve(out); else reject(new Error(err.trim().split("\n")[0] || `PowerShell ended with ${code}`)); });
});

const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);
const text = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");

/** What PowerShell printed, checked and trimmed into a bundle (or the reason it is not one). */
export function readBundle(raw: string): { ok: true; bundle: CaptureBundle } | { ok: false; error: string } {
  let j: unknown;
  try { j = JSON.parse(raw.replace(/^﻿/, "")); } catch { return { ok: false, error: "the capture did not answer in JSON" }; }
  const o = (j ?? {}) as { ok?: unknown; error?: unknown; bundle?: Record<string, unknown> };
  if (o.ok !== true || !o.bundle) return { ok: false, error: text(o.error) || "the capture failed" };
  const b = o.bundle;
  const pic = text(b.picture, 40 << 20);
  if (!pic.startsWith("data:image/png;base64,")) return { ok: false, error: "the capture has no picture" };
  const w = int(b.w), h = int(b.h);
  const win = (b.window ?? {}) as Record<string, unknown>;
  const els = (Array.isArray(b.elements) ? b.elements : []).slice(0, MAX_ELEMENTS).flatMap((e): CaptureEl[] => {
    const x = (e ?? {}) as Record<string, unknown>, bx = (x.box ?? {}) as Record<string, unknown>;
    const box = { x: int(bx.x), y: int(bx.y), w: int(bx.w), h: int(bx.h) };
    if (box.w < 2 || box.h < 2 || box.x >= w || box.y >= h || box.x + box.w <= 0 || box.y + box.h <= 0) return [];
    return [{ i: int(x.i), parent: typeof x.parent === "number" ? x.parent : -1, depth: int(x.depth), type: text(x.type, 40) || "Part", name: text(x.name), ...(text(x.id) ? { id: text(x.id) } : {}), ...(text(x.cls) ? { cls: text(x.cls, 80) } : {}), box }];
  });
  return { ok: true, bundle: { source: "uia", window: { title: text(win.title), handle: int(win.handle), process: text(win.process, 60) }, w, h, picture: pic, elements: els } };
}

export function readWindows(raw: string): WindowRow[] {
  try {
    const j = JSON.parse(raw.replace(/^﻿/, "")) as unknown;
    return (Array.isArray(j) ? j : j ? [j] : []).flatMap((r) => { const o = r as Record<string, unknown>; return text(o.title) ? [{ handle: int(o.handle), title: text(o.title), process: text(o.process, 60) }] : []; });
  } catch { return []; }
}

/** The /capture doors. */
export async function handleCapture(req: IncomingMessage, res: ServerResponse, c: CaptureCtx): Promise<void> {
  const cors: Record<string, string> = c.who === "builder" ? { "access-control-allow-origin": c.builder, vary: "Origin" } : {};
  if (c.method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600" }); return void res.end(); }
  const run = c.run ?? runPowerShell;
  try {
    if (c.method === "GET" && c.path === "/capture/windows") return c.send(res, 200, { ok: true, windows: readWindows(await run("list", {})) }, cors);
    if (c.method === "POST" && c.path === "/capture/window") {
      const b = ((await c.body(req, 1 << 16)) ?? {}) as { title?: unknown; handle?: unknown };
      const title = typeof b.title === "string" ? b.title.trim().slice(0, 200) : "";
      const handle = typeof b.handle === "number" && Number.isSafeInteger(b.handle) && b.handle > 0 ? b.handle : 0;
      if (!title && !handle) return c.send(res, 400, { ok: false, error: "name the window (its title, or part of it)" }, cors);
      const got = readBundle(await run("window", handle ? { CAP_HANDLE: String(handle) } : { CAP_TITLE: title }));
      return c.send(res, got.ok ? 200 : 404, got, cors);
    }
  } catch (e) { return c.send(res, 200, { ok: false, error: String((e as Error).message ?? e).split("\n")[0] }, cors); }
  return c.send(res, 404, { ok: false, error: "no such door" }, cors);
}
