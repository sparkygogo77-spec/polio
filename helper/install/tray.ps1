# Polio Helper's tray icon: Open, Pause all, Quit.
#
# launch.vbs starts this hidden (at log on, or from a polio-helper:// link).
# It runs the helper (helper/server/main.ts --tray) as a hidden child with its
# stdin and stdout piped, so no console window ever shows:
#   - the helper prints "@pair <code>": a small window shows the code, so only
#     someone at this PC can pair the Builder;
#   - "@ready <port>": the icon says it's running (and -Open opens the dock);
#   - the tray writes "pause-all", "resume-all", "deny", "clip" or "quit" to the helper.
# CLIPCAP: Ctrl+Alt+C anywhere (and "Record a clip" on the menu) sends "clip":
# the helper starts a short screen clip, or stops the one recording
# (helper/clip/). Its "@clip" lines turn the icon red while it records and show
# a note when the clip is saved (it is then a chip in the C-Panel).
# Ctrl+M (Antigravity's mic) is off until "Antigravity mic (Ctrl+M)" is ticked on
# the menu. The tick is kept as <state>\antigravity-mic.on; no file means off,
# and then the tray never takes Ctrl+M from other programs.
# Every other line goes to logs\helper.log, except the pairing code: "@pair"
# lines are never written, and the log is kept under 1 MB (its newest half is
# kept when it would grow past that).
# The helper is started with the daily token cap from helper.json
# (tokensPerDay; 2,000,000 when it is missing), so it is never uncapped.
# Only one tray runs at a time. A second start (another link click) just opens
# the dock if -Open was asked, and leaves.
# uninstall.ps1 asks it to quit through the named event Local\PolioHelperQuit.
# Each install has its own lock and quit signal (helper.json's instance; empty
# for the real one), so a test install never stops the real tray.
param(
  [string]$Root = (Join-Path $env:LOCALAPPDATA 'Programs\Polio Helper'),
  [switch]$Open,
  [switch]$OpenNeon
)
$ErrorActionPreference = 'Stop'

$config = Get-Content -Raw (Join-Path $Root 'helper.json') | ConvertFrom-Json
$instance = if ($config.instance) { [string]$config.instance } else { '' }
$created = $false
$mutex = New-Object System.Threading.Mutex($true, "Local\PolioHelperTray$instance", [ref]$created)
# A shortcut can ask this session's existing tray to invoke the same menu item.
$neonEvent = New-Object System.Threading.EventWaitHandle($false, [System.Threading.EventResetMode]::AutoReset, "Local\PolioHelperOpenNeon$instance")
if ($OpenNeon) { [void]$neonEvent.Set() }
if (-not $created) {
  if ($Open) { Start-Process $config.dock }
  return
}
$quitEvent = New-Object System.Threading.EventWaitHandle($false, [System.Threading.EventResetMode]::ManualReset, "Local\PolioHelperQuit$instance")
[void]$quitEvent.Reset()

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.IO;
public class PolioHelperChild {
  public readonly ConcurrentQueue<string> Lines = new ConcurrentQueue<string>();
  public Process P;
  public PolioHelperChild(string node, string args, string cwd, string log) {
    var si = new ProcessStartInfo(node, args);
    si.WorkingDirectory = cwd;
    si.UseShellExecute = false;
    si.CreateNoWindow = true;
    si.WindowStyle = ProcessWindowStyle.Hidden;
    si.RedirectStandardInput = true;
    si.RedirectStandardOutput = true;
    si.RedirectStandardError = true;
    P = new Process();
    P.StartInfo = si;
    DataReceivedEventHandler keep = (s, e) => {
      if (e.Data == null) return;
      Lines.Enqueue(e.Data);
      Keep(log, e.Data);
    };
    P.OutputDataReceived += keep;
    P.ErrorDataReceived += keep;
    P.Start();
    P.BeginOutputReadLine();
    P.BeginErrorReadLine();
  }
  public void Say(string line) { try { P.StandardInput.WriteLine(line); P.StandardInput.Flush(); } catch { } }
  public const long MaxLog = 1048576;
  static readonly object LogLock = new object();
  // One helper line into the log: never the pairing code, and never past 1 MB.
  public static bool Keep(string log, string line) {
    if (line == null) return false;
    string t = line.TrimStart();
    if (t.StartsWith("@pair") || System.Text.RegularExpressions.Regex.IsMatch(line, @"Code:\s*\d{3}\s?\d{3}")) return false;
    string text = DateTime.Now.ToString("s") + " " + line + Environment.NewLine;
    lock (LogLock) {
      try {
        var fi = new FileInfo(log);
        if (fi.Exists && fi.Length + text.Length > MaxLog) {
          byte[] all = File.ReadAllBytes(log);
          int from = all.Length - (int)(MaxLog / 2);
          if (from < 0) from = 0;
          while (from < all.Length && all[from] != 10) from++;
          if (from < all.Length) from++;
          byte[] tail = new byte[all.Length - from];
          Array.Copy(all, from, tail, 0, tail.Length);
          File.WriteAllBytes(log, tail);
        }
        File.AppendAllText(log, text);
        return true;
      } catch { return false; }
    }
  }
}
'@
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'
using System;
// CLIPCAP: one global key (Ctrl+Alt+C), heard by a hidden window; a press is queued for the tray's timer.
public class PolioClipKey : System.Windows.Forms.NativeWindow, IDisposable {
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h, int id, uint mods, uint vk);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h, int id);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  int presses;
  readonly System.Collections.Generic.Queue<IntPtr> micWindows = new System.Collections.Generic.Queue<IntPtr>();
  // One queued press, if there is one (the tray's timer takes them one by one).
  public bool Take() {
    int n;
    do { n = presses; if (n <= 0) return false; } while (System.Threading.Interlocked.CompareExchange(ref presses, n - 1, n) != n);
    return true;
  }
  // Ctrl+M is only taken while the person has it switched on. False: another program holds the key.
  public bool MicOn { get; private set; }
  public bool SetMic(bool on) {
    if (on == MicOn) return true;
    if (on) { MicOn = RegisterHotKey(Handle, 0x4147, 0x4002, 0x4D); return MicOn; }
    UnregisterHotKey(Handle, 0x4147);
    MicOn = false;
    micWindows.Clear();
    return true;
  }
  public bool TakeAntigrav() { return micWindows.Count > 0; }
  public void TriggerAntigravMic() {
    var original = micWindows.Dequeue();
    try {
      var procs = System.Diagnostics.Process.GetProcessesByName("Antigravity");
      IntPtr target = IntPtr.Zero;
      try {
        foreach (var p in procs) {
          var handle = p.MainWindowHandle;
          if (handle == IntPtr.Zero) continue;
          if (target == IntPtr.Zero || handle == original) target = handle;
        }
      } finally {
        foreach (var p in procs) p.Dispose();
      }
      UnregisterHotKey(Handle, 0x4147);
      try {
        if (target == IntPtr.Zero) {
          if (original == IntPtr.Zero || GetForegroundWindow() != original) return;
          System.Windows.Forms.SendKeys.SendWait("^m");
          return;
        }
        if (IsIconic(target)) ShowWindow(target, 9);
        SetForegroundWindow(target);
        System.Threading.Thread.Sleep(60);
        if (GetForegroundWindow() == target) {
          System.Windows.Forms.SendKeys.SendWait("^m");
        }
      } finally {
        if (MicOn) MicOn = RegisterHotKey(Handle, 0x4147, 0x4002, 0x4D);
      }
    } catch { }
  }
  public readonly bool Ok;
  public PolioClipKey() {
    CreateHandle(new System.Windows.Forms.CreateParams());
    // MOD_ALT 1 | MOD_CONTROL 2 | MOD_NOREPEAT 0x4000; 0x43 is C (and 0x4D, in SetMic, is M).
    Ok = RegisterHotKey(Handle, 0x4350, 0x4003, 0x43);
  }
  protected override void WndProc(ref System.Windows.Forms.Message m) {
    if (m.Msg == 0x0312) {
      int id = m.WParam.ToInt32();
      if (id == 0x4350) System.Threading.Interlocked.Increment(ref presses);
      else if (MicOn && id == 0x4147) micWindows.Enqueue(GetForegroundWindow());
    }
    base.WndProc(ref m);
  }
  public void Dispose() { UnregisterHotKey(Handle, 0x4350); SetMic(false); DestroyHandle(); }
}
'@

$logs = if ($config.logs) { [string]$config.logs } else { Join-Path $Root 'logs' }
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$log = Join-Path $logs 'helper.log'
$main = Join-Path $config.repo 'helper\server\main.ts'
$q = { param($s) '"' + $s + '"' }
$helperArgs = @((& $q $main), '--tray', '--repo', (& $q $config.repo), '--handovers', (& $q $config.handovers), '--agents', (& $q $config.agents))
if ($config.claude) { $helperArgs += @('--claude', (& $q $config.claude)) }
$cap = 2000000
if ($config.tokensPerDay -and [long]$config.tokensPerDay -ge 10000) { $cap = [long]$config.tokensPerDay }
$helperArgs += @('--tokens-per-day', [string]$cap)
if ($config.state) { $helperArgs += @('--state', (& $q $config.state)) }
if ($config.port) { $helperArgs += @('--port', [string]$config.port) }
$helperArgs += @('--install', (& $q $Root))
$argLine = $helperArgs -join ' '

$script:child = $null
$script:starts = @()
$script:paused = $false
$script:quitting = $false
function Start-Helper {
  $script:starts = @($script:starts | Where-Object { $_ -gt (Get-Date).AddMinutes(-10) }) + (Get-Date)
  $script:child = New-Object PolioHelperChild($config.node, $argLine, $config.repo, $log)
}

# A plain round icon, drawn here so there is no image file to ship.
$bmp = New-Object System.Drawing.Bitmap 16, 16
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 99, 102, 241))), 1, 1, 14, 14)
$g.FillEllipse([System.Drawing.Brushes]::White, 5, 5, 6, 6)
$g.Dispose()

# CLIPCAP: the same icon with a red middle, while a clip records.
$recBmp = New-Object System.Drawing.Bitmap 16, 16
$g = [System.Drawing.Graphics]::FromImage($recBmp)
$g.SmoothingMode = 'AntiAlias'
$g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 99, 102, 241))), 1, 1, 14, 14)
$g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 255, 59, 48))), 4, 4, 8, 8)
$g.Dispose()

$icon = New-Object System.Windows.Forms.NotifyIcon
$plainIcon = [System.Drawing.Icon]::FromHandle($bmp.GetHicon())
$recIcon = [System.Drawing.Icon]::FromHandle($recBmp.GetHicon())
$icon.Icon = $plainIcon
$icon.Text = 'Polio Helper: starting'
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$pcControlItem = $menu.Items.Add('PC Control Center')
$openItem = $menu.Items.Add('Open')
$neonItem = $menu.Items.Add('Open Neon C panel')
$pauseItem = $menu.Items.Add('Pause all')
$clipItem = $menu.Items.Add('Record a clip (Ctrl+Alt+C)')
$micItem = $menu.Items.Add('Antigravity mic (Ctrl+M)')
[void]$menu.Items.Add('-')
$quitItem = $menu.Items.Add('Quit')
$icon.ContextMenuStrip = $menu
$icon.Visible = $true

function Get-PcControlServer {
  $dl = $null
  try { $dl = (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders' -Name '{374DE290-123F-4565-9164-39C4925E467B}' -ErrorAction SilentlyContinue).'{374DE290-123F-4565-9164-39C4925E467B}' } catch { }
  if ($dl) { $dl = [Environment]::ExpandEnvironmentVariables($dl) } else { $dl = Join-Path $env:USERPROFILE 'Downloads' }
  return (Join-Path (Join-Path $dl 'Builder Projects\pc-control') 'server.mjs')
}
# Only people who have PC Control Center see it; asked again each time the menu opens.
$pcControlItem.Visible = Test-Path -LiteralPath (Get-PcControlServer)
$menu.add_Opening({ $pcControlItem.Visible = Test-Path -LiteralPath (Get-PcControlServer) })
$pcControlItem.add_Click({
  try {
    $pcServer = Get-PcControlServer
    if (-not (Test-Path -LiteralPath $pcServer)) {
      throw "PC Control Center is missing from $pcServer."
    }
    Start-Process -FilePath $config.node -ArgumentList "`"$pcServer`"" -WindowStyle Hidden
  } catch { $icon.ShowBalloonTip(6000, 'Cannot open PC Control Center', $_.Exception.Message, 'Warning') }
})
$openItem.add_Click({ Start-Process $config.dock })
$script:neonLaunches = @()
$neonItem.add_Click({
  try {
    $neonRepo = $config.repo
    if (-not (Test-Path -LiteralPath (Join-Path $neonRepo 'helper\desktop\launch.mjs'))) {
      throw 'The Neon launcher is missing from this copy of Builder.'
    }
    $script:neonLaunches += Start-Process -FilePath $config.node -WorkingDirectory $neonRepo -ArgumentList 'helper/desktop/launch.mjs --tray' -WindowStyle Hidden -PassThru
  } catch { $icon.ShowBalloonTip(6000, 'Cannot open Neon C panel', $_.Exception.Message, 'Warning') }
})
$icon.add_DoubleClick({ Start-Process $config.dock })
$pauseItem.add_Click({
  if ($script:paused) { $script:child.Say('resume-all'); $pauseItem.Text = 'Pause all'; $script:paused = $false }
  else { $script:child.Say('pause-all'); $pauseItem.Text = 'Resume all'; $script:paused = $true }
})
$clipItem.add_Click({ $script:child.Say('clip') })
$clipKey = New-Object PolioClipKey
if (-not $clipKey.Ok) { $clipItem.Text = 'Record a clip (Ctrl+Alt+C is taken)' }

$stateDir = if ($config.state) { [string]$config.state } else { Join-Path $Root 'data' }
$micFlag = Join-Path $stateDir 'antigravity-mic.on'
if (Test-Path -LiteralPath $micFlag) {
  if ($clipKey.SetMic($true)) { $micItem.Checked = $true }
  else { $micItem.Text = 'Antigravity mic (Ctrl+M is taken)' }
}
$micItem.add_Click({
  try {
    if ($clipKey.MicOn) {
      [void]$clipKey.SetMic($false)
      if (Test-Path -LiteralPath $micFlag) { Remove-Item -LiteralPath $micFlag -Force }
    } else {
      if (-not $clipKey.SetMic($true)) { throw 'Another program is using Ctrl+M.' }
      try {
        New-Item -ItemType Directory -Force -Path $stateDir | Out-Null
        Set-Content -LiteralPath $micFlag -Value 'on' -Encoding ASCII
      } catch {
        [void]$clipKey.SetMic($false)
        throw
      }
    }
    $micItem.Text = 'Antigravity mic (Ctrl+M)'
  } catch { $icon.ShowBalloonTip(6000, 'Antigravity mic', $_.Exception.Message, 'Warning') }
  $micItem.Checked = $clipKey.MicOn
})

function Stop-All {
  if ($script:quitting) { return }
  $script:quitting = $true
  $icon.Text = 'Polio Helper: stopping'
  if ($script:child -and -not $script:child.P.HasExited) {
    $script:child.Say('quit')
    if (-not $script:child.P.WaitForExit(20000)) { try { $script:child.P.Kill() } catch { } }
  }
  $clipKey.Dispose()
  $icon.Visible = $false
  $icon.Dispose()
  [System.Windows.Forms.Application]::Exit()
}
$quitItem.add_Click({ Stop-All })

function Show-Code([string]$code) {
  $f = New-Object System.Windows.Forms.Form
  $f.Text = 'Polio Helper'
  $f.TopMost = $true
  $f.FormBorderStyle = 'FixedDialog'
  $f.MaximizeBox = $false
  $f.MinimizeBox = $false
  $f.StartPosition = 'CenterScreen'
  $f.ClientSize = New-Object System.Drawing.Size 320, 150
  $l = New-Object System.Windows.Forms.Label
  $l.Text = "Pair with polio-two.vercel.app?`n`nCode:  $($code.Substring(0,3)) $($code.Substring(3))`n`nType it in the dock. It works for 5 minutes."
  $l.Font = New-Object System.Drawing.Font 'Segoe UI', 10
  $l.SetBounds(16, 12, 290, 96)
  $deny = New-Object System.Windows.Forms.Button
  $deny.Text = 'Deny'
  $deny.SetBounds(224, 112, 80, 28)
  # Deny ends the code in the helper too, so typing it afterwards does nothing.
  $deny.add_Click({ $script:child.Say('deny'); $f.Close() })
  $f.Controls.AddRange(@($l, $deny))
  $f.Show()
}

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 500
$timer.add_Tick({
  if ($quitEvent.WaitOne(0)) { Stop-All; return }
  if ($neonEvent.WaitOne(0)) { $neonItem.PerformClick() }
  foreach ($launch in $script:neonLaunches) {
    if (!$launch.HasExited) { continue }
    if ($launch.ExitCode -ne 0) {
      [void][PolioHelperChild]::Keep($log, "Neon panel exited with code $($launch.ExitCode)")
      $icon.ShowBalloonTip(6000, 'Cannot open Neon C panel', 'Check that Builder and a supported browser are available.', 'Warning')
    }
    $script:neonLaunches = @($script:neonLaunches | Where-Object { $_ -ne $launch })
    $launch.Dispose()
  }
  while ($clipKey.Take()) { $script:child.Say('clip') }
  while ($clipKey.TakeAntigrav()) { $clipKey.TriggerAntigravMic() }
  if ($micItem.Checked -and -not $clipKey.MicOn) {
    $micItem.Checked = $false
    $micItem.Text = 'Antigravity mic (Ctrl+M is taken)'
  }
  $line = $null
  while ($script:child.Lines.TryDequeue([ref]$line)) {
    if ($line -match '^@pair (\d{6})$') { Show-Code $Matches[1] }
    elseif ($line -match '^@clip recording') { $icon.Icon = $recIcon; $icon.Text = 'Polio Helper: recording a clip (Ctrl+Alt+C stops)'; $clipItem.Text = 'Stop the clip (Ctrl+Alt+C)' }
    elseif ($line -match '^@clip (saved|none) ?(.*)$') {
      $icon.Icon = $plainIcon; $icon.Text = 'Polio Helper: running'; $clipItem.Text = 'Record a clip (Ctrl+Alt+C)'
      $what = $Matches[1]; $rest = $Matches[2]
      if ($what -eq 'saved') { $icon.ShowBalloonTip(3000, 'Clip saved', 'It is in the C-Panel, ticked for your next prompt.', 'Info') }
      elseif ($rest) { $icon.ShowBalloonTip(8000, 'No clip', $rest, 'Warning') }
    }
    elseif ($line -match '^@ready (\d+)$') {
      $icon.Text = 'Polio Helper: running'
      if ($Open) { Start-Process $config.dock; $script:Open = $false }
    }
  }
  # HELPERSTEADY: it comes back by itself, always. Three stops in 10 minutes: one note, then a try every 2 minutes.
  if (-not $script:quitting -and $script:child.P.HasExited) {
    if ($script:saidExit -ne $script:child) { $script:saidExit = $script:child; [void][PolioHelperChild]::Keep($log, "The helper ended by itself (code $($script:child.P.ExitCode)); starting it again") }
    $recent = @($script:starts | Where-Object { $_ -gt (Get-Date).AddMinutes(-10) })
    if ($recent.Count -lt 3) { $icon.Text = 'Polio Helper: restarting'; Start-Helper }
    elseif ($recent[-1] -lt (Get-Date).AddMinutes(-2)) { Start-Helper }
    elseif (-not $script:toldStops) {
      $script:toldStops = $true
      $icon.Text = 'Polio Helper: trying again every 2 minutes'
      $icon.ShowBalloonTip(8000, 'Polio Helper keeps stopping', "It tries again every 2 minutes. The log is $log", 'Warning')
    }
  }
})

Start-Helper
$timer.Start()
[System.Windows.Forms.Application]::Run()
$mutex.ReleaseMutex()
