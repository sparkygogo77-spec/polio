# Polio tray (J, 2026-11-10: "at least a tray icon representing how many are running and CPU/gpu usage and whats
# left queued"). A tray icon with the number of jobs Claude's chats have running on this PC, a CPU bar under it, and
# a balloon when one starts or stops. Hover: running, CPU, GPU, queued. Click: the full list.
# Data: mods/polio-console/tools/running.mjs (labels in agents/running checked against live processes),
# handovers/lanes.json (chats working, merges waiting, questions for J), agents/heavy.lock.
# Start: wscript agents\tray\start-tray.vbs (no window). One copy at a time. Quit from its menu.
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -Namespace PolioTray -Name Native -MemberDefinition '[DllImport("user32.dll")] public static extern bool DestroyIcon(System.IntPtr h);'

Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition @'
using System.Drawing;
public class PolioDark : System.Windows.Forms.ProfessionalColorTable {
  static Color Bg = Color.FromArgb(28, 30, 34), Hi = Color.FromArgb(52, 58, 66), Line = Color.FromArgb(72, 78, 86);
  public override Color ToolStripDropDownBackground { get { return Bg; } }
  public override Color ImageMarginGradientBegin { get { return Bg; } }
  public override Color ImageMarginGradientMiddle { get { return Bg; } }
  public override Color ImageMarginGradientEnd { get { return Bg; } }
  public override Color MenuBorder { get { return Line; } }
  public override Color MenuItemBorder { get { return Hi; } }
  public override Color MenuItemSelected { get { return Hi; } }
  public override Color MenuItemSelectedGradientBegin { get { return Hi; } }
  public override Color MenuItemSelectedGradientEnd { get { return Hi; } }
  public override Color MenuItemPressedGradientBegin { get { return Hi; } }
  public override Color MenuItemPressedGradientEnd { get { return Hi; } }
  public override Color SeparatorDark { get { return Line; } }
  public override Color SeparatorLight { get { return Bg; } }
}
'@

$created = $false
$mutex = New-Object System.Threading.Mutex($true, 'Local\PolioTray', [ref]$created)
if (-not $created) { exit 0 }

$Root = 'C:\Users\Josh\Downloads\Pleo'
$Node = 'C:\Program Files\nodejs\node.exe'
"{""pid"":$PID,""started"":""$((Get-Date).ToString('o'))""}" | Set-Content -Path "$Root\agents\tray\tray.pid" -Encoding utf8

# ---- the reader runs in its own runspace so the menu never waits on it
$reader = {
  param($Root, $Node)
  $out = @{ ok = $true; err = '' }
  try {
    $json = & $Node "$Root\mods\polio-console\tools\running.mjs" 2>$null | Select-Object -Last 1
    $out.run = $json | ConvertFrom-Json
  } catch { $out.ok = $false; $out.err = "$_" }
  try {
    $c = Get-Counter -Counter @('\Processor(_Total)\% Processor Time', '\GPU Engine(*engtype_3D)\Utilization Percentage') -SampleInterval 1 -MaxSamples 1 -ErrorAction SilentlyContinue
    $s = $c.CounterSamples
    $out.cpu = [math]::Round((($s | Where-Object { $_.Path -like '*processor(_total)*' }).CookedValue | Measure-Object -Sum).Sum)
    $out.gpu = [math]::Min(100, [math]::Round((($s | Where-Object { $_.Path -like '*gpu engine*' }).CookedValue | Measure-Object -Sum).Sum))
  } catch {}
  if ($null -eq $out.cpu) { $out.cpu = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average }
  # every process under each job, with its memory (J, 2026-11-10: "all the tasks and individual processes and memory usage")
  try {
    $all = @(Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name, WorkingSetSize, CommandLine, CreationDate)
    $kids = @{}
    foreach ($p in $all) { $k = [int]$p.ParentProcessId; if (-not $kids.ContainsKey($k)) { $kids[$k] = @() }; $kids[$k] += $p }
    $byId = @{}; foreach ($p in $all) { $byId[[int]$p.ProcessId] = $p }
    $what = {
      param($p)
      $c = "$($p.CommandLine)"
      if ($p.Name -like 'chrome*') { if ($c -match '--type=([a-z-]+)') { return "headless browser ($($Matches[1]))" } else { return 'headless browser' } }
      if ($p.Name -eq 'conhost.exe') { return 'console host' }
      if ($c -match 'start-server\.js') { return 'Next server' }
      if ($c -match 'processChild\.js') { return 'Next build worker' }
      if ($c -match 'next[\\/]dist[\\/]bin[\\/]next"?\s+(\S+)') { return "next $($Matches[1])" }
      if ($c -match '(tests[\\/][\w.-]+\.mjs)') { return $Matches[1] }
      if ($c -match '([\w.-]+\.(mjs|js|ps1|py))') { return $Matches[1] }
      return ($p.Name -replace '\.exe$', '')
    }
    $trees = @{}
    $roots = @(@($out.run.jobs | Where-Object { $_.alive }) + @($out.run.unlabelled) | ForEach-Object { [int]$_.pid })
    foreach ($r in $roots) {
      $list = @(); $queue = @($r); $seenIds = @{}
      while ($queue.Count -and $list.Count -lt 40) {
        $id = $queue[0]; $queue = @($queue | Select-Object -Skip 1)
        if ($seenIds.ContainsKey($id) -or -not $byId.ContainsKey($id)) { continue }
        $seenIds[$id] = $true; $p = $byId[$id]
        $list += [pscustomobject]@{ pid = $id; name = $p.Name; mb = [math]::Round($p.WorkingSetSize / 1MB); what = (& $what $p) }
        foreach ($c in @($kids[$id])) { if ($c -and $c.CreationDate -ge $p.CreationDate) { $queue += [int]$c.ProcessId } }
      }
      $trees["$r"] = $list
    }
    $out.trees = $trees
    $app = @($all | Where-Object { $_.Name -eq 'claude.exe' })
    $out.appCount = $app.Count
    $out.appMb = [math]::Round((($app | Measure-Object -Property WorkingSetSize -Sum).Sum) / 1MB)
    $os = Get-CimInstance Win32_OperatingSystem
    $out.memTotal = [math]::Round($os.TotalVisibleMemorySize / 1MB, 1)
    $out.memUsed = [math]::Round(($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / 1MB, 1)
  } catch { $out.err = "$_" }
  try {
    $l = Get-Content "$Root\handovers\lanes.json" -Raw -Encoding utf8 | ConvertFrom-Json
    $chats = @($l.coordinators | ForEach-Object { $_.chats } | Where-Object { -not $_.hidden })
    $out.chats = @($chats | Where-Object { $_.state -ne 'done' } | ForEach-Object { [pscustomobject]@{ id = "$($_.id)"; name = "$($_.name)"; code = "$($_.code)"; emoji = "$($_.emoji)"; state = "$($_.state)"; turns = $_.turns; last = "$($_.last)" } })
    $out.working = @($chats | Where-Object { $_.state -eq 'work' } | ForEach-Object { $_.name })
    $out.merges = @($chats | Where-Object { $_.state -eq 'merge' } | ForEach-Object { $_.name })
    $out.questions = @($l.decisions | Where-Object { -not $_.answer }).Count
  } catch {}
  # Polio Helper (the program the Builder talks to): installed, running, paired?
  $out.helperHome = Join-Path $env:USERPROFILE 'PolioHelper'
  try {
    $h = Invoke-RestMethod -Uri 'http://127.0.0.1:47821/health' -TimeoutSec 2 -ErrorAction Stop
    $out.helper = if ($h.paired) { 'paired' } else { 'running' }
  } catch {
    # any answer at all (it refuses callers that are not the Builder with 403) means it is running
    if ($_.Exception.Response) { $out.helper = 'running' }
    else { $out.helper = if (Test-Path (Join-Path $out.helperHome 'launch.vbs')) { 'off' } else { 'none' } }
  }
  $lock = "$Root\agents\heavy.lock"
  if (Test-Path $lock) {
    try { $j = Get-Content $lock -Raw | ConvertFrom-Json; $out.lock = "$($j.lane)$($j.session)$($j.owner)".Trim(); if (-not $out.lock) { $out.lock = 'taken' } } catch { $out.lock = 'taken' }
  } else { $out.lock = '' }
  [pscustomobject]$out
}

$pool = [runspacefactory]::CreateRunspacePool(1, 1)
$pool.Open()
$job = $null
$handle = $null
$state = $null
$seen = $null
$lastIcon = [IntPtr]::Zero

$tray = New-Object System.Windows.Forms.NotifyIcon
$tray.Visible = $true
$tray.Text = 'Polio: reading'
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$menu.Renderer = New-Object System.Windows.Forms.ToolStripProfessionalRenderer (New-Object PolioDark)
$menu.ShowImageMargin = $false
$menu.BackColor = [System.Drawing.Color]::FromArgb(28, 30, 34)
$menu.ForeColor = [System.Drawing.Color]::FromArgb(232, 234, 237)
$menu.Font = New-Object System.Drawing.Font('Segoe UI', 9.5)
$tray.ContextMenuStrip = $menu
$Dim = [System.Drawing.Color]::FromArgb(150, 156, 164)
$Head = [System.Drawing.Color]::FromArgb(110, 200, 220)
$Warn = [System.Drawing.Color]::FromArgb(240, 180, 60)

function Draw-Icon([int]$n, [string]$tone, [int]$cpu) {
  $bmp = New-Object System.Drawing.Bitmap 32, 32
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.TextRenderingHint = 'AntiAliasGridFit'
  $fill = switch ($tone) { 'amber' { '#c78a00' } 'cyan' { '#0b7f99' } 'red' { '#c0392b' } default { '#3a4148' } }
  $g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($fill))), 0, 0, 31, 27)
  $txt = if ($n -gt 99) { '99' } else { "$n" }
  $size = if ($txt.Length -gt 1) { 13 } else { 16 }
  $font = New-Object System.Drawing.Font('Segoe UI', $size, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = 'Center'; $sf.LineAlignment = 'Center'
  $g.DrawString($txt, $font, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF 0, 0, 32, 28), $sf)
  # the CPU bar along the bottom: green, then amber past 60 %, red past 85 %
  $bar = if ($cpu -gt 85) { '#e74c3c' } elseif ($cpu -gt 60) { '#f1c40f' } else { '#2ecc71' }
  $g.FillRectangle([System.Drawing.Brushes]::Black, 0, 28, 32, 4)
  $g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($bar))), 0, 28, [math]::Max(1, [math]::Round(32 * [math]::Min(100, $cpu) / 100)), 4)
  $g.Dispose()
  $h = $bmp.GetHicon()
  $tray.Icon = [System.Drawing.Icon]::FromHandle($h)
  if ($script:lastIcon -ne [IntPtr]::Zero) { [void][PolioTray.Native]::DestroyIcon($script:lastIcon) }
  $script:lastIcon = $h
  $bmp.Dispose()
}

function Ago([double]$ms) {
  if ($ms -le 0) { return '' }
  $m = [math]::Round($ms / 60000)
  if ($m -lt 1) { return "$([math]::Round($ms / 1000)) s" }
  if ($m -lt 90) { return "$m min" }
  return "$([math]::Floor($m / 60)) h $($m % 60) min"
}

function Add-Item([string]$text, [scriptblock]$onClick, $color) {
  $it = New-Object System.Windows.Forms.ToolStripMenuItem $text
  $it.ForeColor = if ($color) { $color } else { $menu.ForeColor }
  if ($onClick) { $it.add_Click($onClick) } else { $it.Enabled = $true }
  [void]$menu.Items.Add($it)
}
function Cut([string]$t, [int]$n) { if ($t.Length -gt $n) { $t.Substring(0, $n - 1) + '…' } else { $t } }
function Mem([double]$mb) { if ($mb -ge 1024) { "$([math]::Round($mb / 1024, 1)) GB" } else { "$([math]::Round($mb)) MB" } }
# a chat's badge: its emoji and code word from lanes.json ("code", "emoji"), found by id, name or code
function Slug([string]$t) { ($t.ToLower() -replace '[^a-z0-9]', '') }
function Badge($s, [string]$who) {
  $k = Slug $who
  if (-not $k) { return '' }
  foreach ($c in @($s.chats)) {
    if ((Slug $c.name) -eq $k -or (Slug $c.code) -eq $k -or (Slug $c.id) -eq $k) { if ($c.code) { return "$($c.emoji) $($c.code)".Trim() } }
  }
  return $who
}
function State-Word([string]$st) { switch ($st) { 'work' { 'working' } 'need' { 'needs you' } 'park' { 'parked' } 'merge' { 'merge waiting' } default { $st } } }
function Add-Tree($s, $rootPid) {
  $list = @($s.trees."$rootPid")
  if ($list.Count -le 0) { return }
  foreach ($p in $list) { if ($p) { Add-Item "          $(Cut "$($p.what)" 52) · pid $($p.pid) · $(Mem $p.mb)" $null $Dim } }
}
function Tree-Mb($s, $rootPid) { [double](@($s.trees."$rootPid") | Measure-Object -Property mb -Sum).Sum }

function Show-State($s) {
  $now = [double]$s.run.at
  $alive = @($s.run.jobs | Where-Object { $_.alive })
  $loose = @($s.run.unlabelled | Where-Object { $_.kind -eq 'server' -or $_.kind -eq 'blender' })
  $tests = @($s.run.unlabelled | Where-Object { $_.kind -ne 'server' -and $_.kind -ne 'blender' })
  $n = $alive.Count + $loose.Count + $tests.Count
  $queued = @($s.merges).Count + [int]$s.questions
  $tone = if ($loose.Count) { 'amber' } elseif ($n) { 'cyan' } else { 'grey' }
  Draw-Icon $n $tone ([int]$s.cpu)
  $tip = "Polio: $n running, CPU $($s.cpu)%, GPU $($s.gpu)%, $queued queued"
  if ($tip.Length -gt 63) { $tip = $tip.Substring(0, 63) }
  $tray.Text = $tip

  # balloon when a job or an unlabelled server starts or stops
  $keys = @{}
  foreach ($j in $alive) { $keys["job:$($j.file)"] = "$($j.session): $($j.purpose)" }
  foreach ($u in $loose) { $keys["loose:$($u.pid)"] = "unlabelled $($u.kind): $($u.cmd)" }
  if ($null -ne $script:seen) {
    $started = @($keys.Keys | Where-Object { -not $script:seen.ContainsKey($_) } | ForEach-Object { $keys[$_] })
    $stopped = @($script:seen.Keys | Where-Object { -not $keys.ContainsKey($_) } | ForEach-Object { $script:seen[$_] })
    if ($started.Count) { $tray.ShowBalloonTip(4000, 'Started', ($started -join "`n"), 'Info') }
    elseif ($stopped.Count) { $tray.ShowBalloonTip(3000, 'Stopped', ($stopped -join "`n"), 'None') }
  }
  $script:seen = $keys

  if ($menu.Visible) { return }   # never rebuild under J's pointer
  $menu.Items.Clear()
  Add-Item "POLIO  ·  $n running  ·  CPU $($s.cpu)%  ·  GPU $($s.gpu)%  ·  memory $($s.memUsed) of $($s.memTotal) GB" $null $Head
  [void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
  Add-Item 'JOBS  (click one for its log; its processes are listed under it)' $null $Dim
  foreach ($j in $alive) {
    $port = if ($j.port) { " · localhost:$($j.port)" } else { '' }
    $it = "●  $(Badge $s $j.session) · $(Cut "$($j.purpose)" 70)$port · up $(Ago ($now - [double]$j.created)) · $(Mem (Tree-Mb $s $j.pid))"
    $last = if ($j.tail) { @($j.tail)[-1] } else { '' }
    if ($j.log) {
      $logPath = if ([System.IO.Path]::IsPathRooted($j.log)) { $j.log } else { Join-Path $Root $j.log }
      Add-Item $it ([scriptblock]::Create("Start-Process notepad.exe -ArgumentList '""$logPath""'"))
    } else { Add-Item $it $null }
    if ($last) { Add-Item "          last line: $(Cut $last 100)" $null $Dim }
    Add-Tree $s $j.pid
  }
  foreach ($u in $loose) {
    Add-Item "▲  NO LABEL · $($u.kind)$(if ($u.owner) { " of $(Badge $s $u.owner)" }) · $(Cut "$($u.cmd)" 70) · $(Ago ($now - [double]$u.created)) · $(Mem (Tree-Mb $s $u.pid))" $null $Warn
    Add-Tree $s $u.pid
  }
  foreach ($u in $tests) {
    Add-Item "○  $($u.kind)$(if ($u.owner) { " of $(Badge $s $u.owner)" }) · $(Cut "$($u.cmd)" 70) · $(Ago ($now - [double]$u.created)) · $(Mem (Tree-Mb $s $u.pid))" $null
    Add-Tree $s $u.pid
  }
  if (-not $n) { Add-Item "Nothing running from Claude's chats." $null $Dim }
  [void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
  Add-Item 'CHATS' $null $Dim
  foreach ($c in @($s.chats)) {
    if (-not $c) { continue }
    $mark = switch ($c.state) { 'work' { '●' } 'need' { '▲' } default { '○' } }
    $age = if ($null -ne $c.turns) { " · turn $($c.turns) of 5" } else { '' }
    $col = if ($c.state -eq 'need') { $Warn } elseif ($c.state -eq 'park') { $Dim } else { $null }
    Add-Item "$mark  $("$($c.emoji) $($c.code)".Trim()) · $($c.name) · $(State-Word $c.state)$age · $(Cut "$($c.last)" 70)" $null $col
  }
  [void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
  $m = @($s.merges)
  Add-Item "Waiting on you: $($s.questions) questions · $($m.Count) merge$(if ($m.Count -ne 1) { 's' })$(if ($m.Count) { ' (' + ($m -join ', ') + ')' })" $null
  Add-Item "Heavy job lock: $(if ($s.lock) { Badge $s $s.lock } else { 'free' })" $null
  [void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
  Add-Item 'HELPER  (runs chats the Builder can steer)' $null $Dim
  $launch = Join-Path "$($s.helperHome)" 'launch.vbs'
  switch ("$($s.helper)") {
    'paired'  { Add-Item '●  Polio Helper · running · paired with the Builder' $null
                Add-Item '      Open its dock' ([scriptblock]::Create("Start-Process wscript.exe -ArgumentList '""$launch""','open'")) }
    'running' { Add-Item '●  Polio Helper · running (to pair: Builder > Agents > Show a code on my PC)' $null
                Add-Item '      Open its dock' ([scriptblock]::Create("Start-Process wscript.exe -ArgumentList '""$launch""','open'")) }
    'off'     { Add-Item '○  Polio Helper · installed · not running' $null $Dim
                Add-Item '      Start the Helper' ([scriptblock]::Create("Start-Process wscript.exe -ArgumentList '""$launch""','start'")) }
    default   { Add-Item '○  Polio Helper · not installed' $null $Dim }
  }
  Add-Item "Claude app itself: $($s.appCount) processes · $(Mem ([double]$s.appMb))" $null $Dim
  [void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
  Add-Item 'Open the running labels folder' { Start-Process explorer.exe -ArgumentList "$Root\agents\running" }
  Add-Item 'Quit the tray' { $tray.Visible = $false; [System.Windows.Forms.Application]::Exit() }
}

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 1000
$script:tick = 0
$timer.add_Tick({
  if ($script:handle -and $script:handle.IsCompleted) {
    try {
      $r = $script:job.EndInvoke($script:handle) | Select-Object -Last 1
      if ($r -and $r.run) { Show-State $r }
    } catch {}
    $script:job.Dispose(); $script:job = $null; $script:handle = $null
  }
  $script:tick++
  if (-not $script:handle -and ($script:tick % 5 -eq 1)) {
    $script:job = [powershell]::Create()
    $script:job.RunspacePool = $pool
    [void]$script:job.AddScript($reader).AddArgument($Root).AddArgument($Node)
    $script:handle = $script:job.BeginInvoke()
  }
})
$tray.add_MouseClick({ param($sender, $e) if ($e.Button -eq 'Left') { $m = [System.Windows.Forms.NotifyIcon].GetMethod('ShowContextMenu', [System.Reflection.BindingFlags]'Instance,NonPublic'); $m.Invoke($tray, $null) } })
Draw-Icon 0 'grey' 0
$timer.Start()
[System.Windows.Forms.Application]::Run()
$timer.Stop()
$tray.Visible = $false
$tray.Dispose()
Remove-Item "$Root\agents\tray\tray.pid" -ErrorAction SilentlyContinue
$mutex.ReleaseMutex()
