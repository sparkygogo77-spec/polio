# Polio Helper's tray icon: Open, Pause all, Quit.
#
# launch.vbs starts this hidden (at log on, or from a polio-helper:// link).
# It runs the helper (helper/server/main.ts --tray) as a hidden child with its
# stdin and stdout piped, so no console window ever shows:
#   - the helper prints "@pair <code>": a small window shows the code, so only
#     someone at this PC can pair the Builder;
#   - "@ready <port>": the icon says it's running (and -Open opens the dock);
#   - the tray writes "pause-all", "resume-all", "deny" or "quit" to the helper.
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
  [switch]$Open
)
$ErrorActionPreference = 'Stop'

$config = Get-Content -Raw (Join-Path $Root 'helper.json') | ConvertFrom-Json
$instance = if ($config.instance) { [string]$config.instance } else { '' }
$created = $false
$mutex = New-Object System.Threading.Mutex($true, "Local\PolioHelperTray$instance", [ref]$created)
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

$icon = New-Object System.Windows.Forms.NotifyIcon
$icon.Icon = [System.Drawing.Icon]::FromHandle($bmp.GetHicon())
$icon.Text = 'Polio Helper: starting'
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$openItem = $menu.Items.Add('Open')
$pauseItem = $menu.Items.Add('Pause all')
[void]$menu.Items.Add('-')
$quitItem = $menu.Items.Add('Quit')
$icon.ContextMenuStrip = $menu
$icon.Visible = $true

$openItem.add_Click({ Start-Process $config.dock })
$icon.add_DoubleClick({ Start-Process $config.dock })
$pauseItem.add_Click({
  if ($script:paused) { $script:child.Say('resume-all'); $pauseItem.Text = 'Pause all'; $script:paused = $false }
  else { $script:child.Say('pause-all'); $pauseItem.Text = 'Resume all'; $script:paused = $true }
})
function Stop-All {
  if ($script:quitting) { return }
  $script:quitting = $true
  $icon.Text = 'Polio Helper: stopping'
  if ($script:child -and -not $script:child.P.HasExited) {
    $script:child.Say('quit')
    if (-not $script:child.P.WaitForExit(20000)) { try { $script:child.P.Kill() } catch { } }
  }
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
  $line = $null
  while ($script:child.Lines.TryDequeue([ref]$line)) {
    if ($line -match '^@pair (\d{6})$') { Show-Code $Matches[1] }
    elseif ($line -match '^@ready (\d+)$') {
      $icon.Text = 'Polio Helper: running'
      if ($Open) { Start-Process $config.dock; $script:Open = $false }
    }
  }
  if (-not $script:quitting -and $script:child.P.HasExited) {
    if ($script:starts.Count -lt 3) { $icon.Text = 'Polio Helper: restarting'; Start-Helper }
    else {
      $icon.Text = 'Polio Helper: stopped'
      $icon.ShowBalloonTip(8000, 'Polio Helper stopped', "It stopped 3 times in 10 minutes. The log is $log", 'Warning')
      $timer.Stop()
    }
  }
})

Start-Helper
$timer.Start()
[System.Windows.Forms.Application]::Run()
$mutex.ReleaseMutex()
