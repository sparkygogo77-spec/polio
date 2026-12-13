# Polio Helper: uninstall. Reached from Settings > Apps > Installed apps and
# from the Start menu (Uninstall Polio Helper); install.ps1 puts a copy of
# this file in the program folder. It removes everything install.ps1 added:
#   - the tray and the helper (asked to quit first, so lanes stop cleanly);
#   - the Installed apps entry, the Start menu folder, the polio-helper:// link;
#   - the "at log on" task, or the Startup-folder shortcut;
#   - desktop shortcuts the installer pointed at this install;
#   - the program folder. It asks once whether to keep your settings (the
#     data folder: pairing, daily cap, logs); keep them and a later install
#     picks them up.
# At the end it lists, as LEFT lines, what it does not remove and how you can.
# It reads installed.json for what was added. Only with no installed.json does
# it fall back to the default names.
#
# Lanes' folders in Pleo\agents are your work, so they are kept. While any
# exist, the code they belong to is kept too (say -Everything to remove it).
#
# -Quiet asks nothing and keeps settings; -KeepSettings / -RemoveSettings answer
# the question ahead. -DryRun prints what it would remove, and changes nothing.
#
# Self-remove (helper/remove/self-remove.ts, the dock's Remove Helper from this
# PC): the helper runs a copy of this file from the temp folder, with
# -SelfDelete so the copy goes too. Three things make the removal thorough:
#   - the sweep: besides what installed.json lists, anything in the usual
#     places that points INTO the program folder is removed too (a desktop
#     shortcut made by hand, a Start menu entry, a log-on task, an Installed
#     apps entry of an older install whose record has no such lines). Nothing
#     that points anywhere else is ever touched;
#   - leftovers: after the tray and the helper are asked to quit, any node,
#     PowerShell or script host still running out of the program folder is ended;
#   - the check: each thing is looked at again, GONE or STILL, and the script
#     ends with 3 when something is still there.
# Any program can use this file the same way: an installed.json in its folder
# ({ name, root, state, instance?, quitEvent?, lock?, added: [{ kind, target }] }).
param(
  [string]$Name = 'Polio Helper',
  [string]$Root = (Join-Path $env:LOCALAPPDATA 'Programs\Polio Helper'),
  [string]$ClassesKey = 'HKCU:\Software\Classes',
  [string]$AppsKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall',
  [string]$TaskName = '',
  [string]$StartupDir = '',
  [string]$StartMenuDir = '',
  [string]$DesktopDir = '',
  [string]$ProgramsDir = '',
  [string]$StateDir = '',
  [string]$Pleo = '',
  [string]$UserHome = $env:USERPROFILE,
  [string]$LocalAppData = $env:LOCALAPPDATA,
  [switch]$Everything,
  [switch]$NoQuit,
  [switch]$Quiet,
  [switch]$KeepSettings,
  [switch]$RemoveSettings,
  [switch]$SelfDelete,
  [string]$Receipt = '',
  [switch]$Detach,
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
# -Detach: start this same script again as a process of its own, hidden, with
# what it prints going to -Receipt, and leave. The program that asked (it is
# about to be ended) is then no parent of the run that removes it.
if ($Detach) {
  $again = @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
  foreach ($k in @($PSBoundParameters.Keys)) {
    if ($k -in 'Detach', 'Receipt') { continue }
    $v = $PSBoundParameters[$k]
    if ($v -is [switch]) { if ($v) { $again += "-$k" } }
    else { $again += "-$k"; $again += "`"$(([string]$v).TrimEnd('\'))`"" }
  }
  $how = @{ FilePath = (Join-Path $PSHOME 'powershell.exe'); ArgumentList = $again; WindowStyle = 'Hidden'; WorkingDirectory = [IO.Path]::GetTempPath() }
  if ($Receipt) { $how.RedirectStandardOutput = $Receipt; $how.RedirectStandardError = "$Receipt.err" }
  Start-Process @how
  exit 0
}
$Root = [IO.Path]::GetFullPath($Root)
# Run without a person (-NonInteractive, a script): no windows, settings kept unless -RemoveSettings.
if (@([Environment]::GetCommandLineArgs() | Where-Object { $_ -ieq '-NonInteractive' }).Count) { $Quiet = [switch]$true }
# This script may be the copy inside the folder it removes: work from elsewhere.
Set-Location ([IO.Path]::GetTempPath())

$manifestFile = Join-Path $Root 'installed.json'
$manifest = $null
if (Test-Path $manifestFile) { try { $manifest = Get-Content -Raw $manifestFile | ConvertFrom-Json } catch { } }
$config = $null
if (Test-Path (Join-Path $Root 'helper.json')) { try { $config = Get-Content -Raw (Join-Path $Root 'helper.json') | ConvertFrom-Json } catch { } }
if ($manifest -and $manifest.name) { $Name = $manifest.name }
$Instance = if ($manifest -and $manifest.instance) { $manifest.instance } else { '' }
if (-not $StateDir) { $StateDir = if ($manifest -and $manifest.state) { $manifest.state } else { Join-Path $Root 'data' } }
if (-not $Pleo) { $Pleo = if ($config -and $config.pleo) { $config.pleo } else { Join-Path $UserHome 'Downloads\Pleo' } }

$targets = [ordered]@{}
function Want([string]$kind, [string]$target) { $targets["$kind|$target"] = @{ kind = $kind; target = $target } }
if ($manifest) {
  foreach ($a in $manifest.added) { Want $a.kind $a.target }
} else {
  # No record: the names install.ps1 gives this folder (a test folder's carry its mark, as there).
  $realRoot = ([IO.Path]::GetFullPath((Join-Path $LocalAppData 'Programs\Polio Helper'))).TrimEnd('\')
  if ($Root.TrimEnd('\') -ne $realRoot) {
    $sha = [Security.Cryptography.SHA256]::Create()
    $Instance = (-join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($Root.ToLowerInvariant())) | Select-Object -First 4 | ForEach-Object { $_.ToString('x2') }))
  }
  $mark = if ($Instance) { " ($Instance)" } else { '' }
  if (-not $TaskName) { $TaskName = "$Name$mark" }
  if (-not $StartupDir) { $StartupDir = [Environment]::GetFolderPath('Startup') }
  if (-not $StartMenuDir) { $StartMenuDir = Join-Path ([Environment]::GetFolderPath('Programs')) "$Name$mark" }
  Want 'folder' $Root
  # The link is the real install's unless this test names its own -ClassesKey.
  if (-not $Instance -or $PSBoundParameters.ContainsKey('ClassesKey')) { Want 'registry' (Join-Path $ClassesKey 'polio-helper') }
  Want 'apps' (Join-Path $AppsKey "PolioHelper$(if ($Instance) { "-$Instance" })")
  Want 'startmenu' $StartMenuDir
  Want 'task' $TaskName
  Want 'state' $StateDir
  if (Test-Path (Join-Path $StartupDir "$TaskName.lnk")) { Want 'shortcut' (Join-Path $StartupDir "$TaskName.lnk") }
}

# ---- the sweep: what points into this folder, listed or not ------------------------
# An older install's record lists less than it added, and a shortcut made by
# hand is on no list. Each would be left dead. Only a thing whose own target
# is inside $Root is taken; the places looked in are the usual ones.
$inside = $Root.TrimEnd('\') + '\'
function Into([string]$text) { return [bool]$text -and ($text.IndexOf($inside, [StringComparison]::OrdinalIgnoreCase) -ge 0 -or $text.Trim('"').TrimEnd('\') -ieq $Root.TrimEnd('\')) }
if (-not $DesktopDir) { $DesktopDir = [Environment]::GetFolderPath('Desktop') }
if (-not $ProgramsDir) { $ProgramsDir = [Environment]::GetFolderPath('Programs') }
if (-not $StartupDir) { $StartupDir = [Environment]::GetFolderPath('Startup') }
$shell = $null
function LinkInto([string]$file) {
  try {
    if (-not $script:shell) { $script:shell = New-Object -ComObject WScript.Shell }
    $l = $script:shell.CreateShortcut($file)
    return (Into $l.TargetPath) -or (Into $l.Arguments) -or (Into $l.WorkingDirectory)
  } catch { return $false }
}
function Listed([string]$target) {
  foreach ($t in $targets.Values) {
    if ($t.target -ieq $target) { return $true }
    if ($t.kind -in 'startmenu', 'folder' -and $target.StartsWith($t.target.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) { return $true }
  }
  return $false
}
function Sweep([string]$kind, [string]$target) { if (-not (Listed $target)) { Want $kind $target } }
if (Test-Path -LiteralPath $DesktopDir) {
  foreach ($f in @(Get-ChildItem -LiteralPath $DesktopDir -File -Force -ErrorAction SilentlyContinue)) {
    if ($f.Extension -ieq '.lnk') { if (LinkInto $f.FullName) { Sweep 'desktop' $f.FullName } }
    elseif ($f.Extension -in '.cmd', '.bat', '.url' -and $f.Length -lt 8KB) {
      $text = ''; try { $text = Get-Content -Raw -LiteralPath $f.FullName } catch { }
      if (Into $text) { Sweep 'desktop' $f.FullName }
    }
  }
}
foreach ($dir in @($ProgramsDir, $StartupDir)) {
  if (-not (Test-Path -LiteralPath $dir)) { continue }
  foreach ($f in @(Get-ChildItem -LiteralPath $dir -Filter '*.lnk' -File -Recurse -Force -ErrorAction SilentlyContinue)) {
    if (LinkInto $f.FullName) { Sweep 'shortcut' $f.FullName }
  }
}
if (Test-Path $AppsKey) {
  foreach ($k in @(Get-ChildItem -Path $AppsKey -ErrorAction SilentlyContinue)) {
    $loc = [string]$k.GetValue('InstallLocation')
    if ($loc -and $loc.TrimEnd('\') -ieq $Root.TrimEnd('\')) { Sweep 'apps' (Join-Path $AppsKey $k.PSChildName) }
  }
}
$linkKey = Join-Path $ClassesKey 'polio-helper'
if (Test-Path "$linkKey\shell\open\command") {
  $runs = ''; try { $runs = [string](Get-Item "$linkKey\shell\open\command").GetValue('') } catch { }
  if (Into $runs) { Sweep 'registry' $linkKey }
}
try {
  foreach ($task in @(Get-ScheduledTask -ErrorAction SilentlyContinue)) {
    if (@($task.Actions | Where-Object { (Into ([string]$_.Execute)) -or (Into ([string]$_.Arguments)) }).Count) { Sweep 'task' $task.TaskName }
  }
} catch { }

# ---- keep settings? (asked once) --------------------------------------------------
Add-Type -AssemblyName System.Windows.Forms
$keep = $true
if ($RemoveSettings) { $keep = $false }
elseif ($KeepSettings) { $keep = $true }
elseif ($DryRun) { $keep = $false }  # a dry run lists everything a full removal would take
elseif ($Quiet) { $keep = $true }
else {
  $answer = [System.Windows.Forms.MessageBox]::Show("Remove $Name from this PC.`n`nKeep your settings (pairing with the Builder, daily cap, logs) for a later install?`n`nYes keeps them, No removes them too, Cancel stops.", "Uninstall $Name", 'YesNoCancel', 'Question')
  if ($answer -eq 'Cancel') { Write-Host 'Stopped: nothing was removed.'; exit 1 }
  $keep = ($answer -eq 'Yes')
}
$stateInside = $StateDir.TrimEnd('\').StartsWith($Root.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)
Write-Host "STEP settings : $(if ($keep) { "keep $StateDir" } else { 'remove them too' })"

Write-Host 'STEP quit : ask the tray and the helper to stop'
if (-not $DryRun -and -not $NoQuit) {
  $quit = $null
  $quitName = if ($manifest -and $manifest.quitEvent) { [string]$manifest.quitEvent } else { "Local\PolioHelperQuit$Instance" }
  $lockName = if ($manifest -and $manifest.lock) { [string]$manifest.lock } else { "Local\PolioHelperTray$Instance" }
  if ([System.Threading.EventWaitHandle]::TryOpenExisting($quitName, [ref]$quit)) {
    [void]$quit.Set()
    $until = (Get-Date).AddSeconds(30)
    $m = $null
    while ((Get-Date) -lt $until -and [System.Threading.Mutex]::TryOpenExisting($lockName, [ref]$m)) { $m.Dispose(); Start-Sleep -Milliseconds 500 }
  }
}

# Whatever of this program is still running (a helper started from a terminal,
# one that didn't quit in time): a node, PowerShell or script host whose command
# line names the program folder, and what those started. Never this script or
# what it started. -NoQuit (and a dry run) only names them.
Write-Host 'STEP leftovers : end what still runs out of the program folder'
$hosts = @('node.exe', 'powershell.exe', 'pwsh.exe', 'wscript.exe', 'cscript.exe')
# A busy PC can answer with only part of the list, and an error PowerShell keeps
# quiet about: a list that failed, or that this script is not in, is asked for again.
$all = @(); $whole = $false
for ($try = 0; $try -lt 8 -and -not $whole; $try++) {
  if ($try) { Start-Sleep -Milliseconds 1500 }
  $bad = $null
  $all = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue -ErrorVariable bad)
  $whole = -not $bad -and @($all | Where-Object { $_.ProcessId -eq $PID }).Count -eq 1
}
if (-not $whole) { Write-Host "  Windows gave only part of its list of running programs ($($all.Count)), so something of this one may still be running." }
$mine = @{}
foreach ($p in $all) { if ($p.ProcessId -ne $PID -and $hosts -contains ([string]$p.Name).ToLowerInvariant() -and (Into ([string]$p.CommandLine))) { $mine[[int]$p.ProcessId] = $p } }
do {
  $grew = $false
  foreach ($p in $all) {
    $id = [int]$p.ProcessId; $from = [int]$p.ParentProcessId
    # A child is newer than its parent: an old process whose parent's number was used again is not one.
    if ($id -ne $PID -and -not $mine.ContainsKey($id) -and $mine.ContainsKey($from) -and $p.CreationDate -ge $mine[$from].CreationDate) { $mine[$id] = $p; $grew = $true }
  }
} while ($grew)
$own = @{}; $own[[int]$PID] = $true
do {
  $grew = $false
  foreach ($p in $all) { if (-not $own.ContainsKey([int]$p.ProcessId) -and $own.ContainsKey([int]$p.ParentProcessId)) { $own[[int]$p.ProcessId] = $true; $grew = $true } }
} while ($grew)
$ended = 0
foreach ($id in @($mine.Keys)) {
  if ($own.ContainsKey($id)) { continue }
  Write-Host "END process $($mine[$id].Name) $id"
  if (-not $DryRun -and -not $NoQuit) { $ended++; try { Stop-Process -Id $id -Force -ErrorAction Stop } catch { } }
}
if ($ended) { Start-Sleep -Milliseconds 700 }

$repo = Join-Path $Root 'polio'
$keepRepo = $false
if (-not $Everything -and (Test-Path (Join-Path $repo '.git'))) {
  $trees = @(& git -C $repo worktree list --porcelain 2>$null | Where-Object { $_ -like 'worktree *' })
  if ($trees.Count -gt 1) {
    $keepRepo = $true
    Write-Host "  $($trees.Count - 1) lane folder(s) still use $repo, so it is kept. Say -Everything to remove it too."
    Write-Host "KEEP code $repo"
  }
}

Write-Host 'STEP remove : everything install added'
# A folder, but never the parts kept: settings (when asked) and the code lane folders use.
function Clear-Folder([string]$dir, [string[]]$spare) {
  if (-not $spare.Count) {
    # A file may be held a moment longer by something just ended: try again before saying so.
    for ($try = 1; $try -le 5; $try++) {
      try { Remove-Item -Path $dir -Recurse -Force -ErrorAction Stop; return }
      catch { if ($try -eq 5) { Write-Host "  not all of $dir could be removed: $($_.Exception.Message.Trim())" } else { Start-Sleep -Seconds 1 } }
    }
    return
  }
  foreach ($item in @(Get-ChildItem -Force $dir)) {
    $p = $item.FullName.TrimEnd('\')
    $inside = @($spare | Where-Object { $_.TrimEnd('\').StartsWith($p + '\', [StringComparison]::OrdinalIgnoreCase) })
    if ($spare -contains $p) { continue }
    elseif ($inside.Count) { Clear-Folder $p $spare }
    else { Remove-Item -Path $p -Recurse -Force }
  }
}
$spare = @()
if ($keep) { $spare += $StateDir.TrimEnd('\') }
if ($keepRepo) { $spare += $repo.TrimEnd('\') }
foreach ($t in $targets.Values) {
  $kind = $t.kind; $target = $t.target
  switch ($kind) {
    'task' {
      $has = Get-ScheduledTask -TaskName $target -ErrorAction SilentlyContinue
      if ($DryRun -or $has) { Write-Host "REMOVE task $target" }
      if (-not $DryRun -and $has) { Unregister-ScheduledTask -TaskName $target -Confirm:$false }
    }
    { $_ -in 'registry', 'apps' } {
      Write-Host "REMOVE $kind $target"
      if (-not $DryRun -and (Test-Path $target)) { Remove-Item -Path $target -Recurse -Force }
    }
    { $_ -in 'shortcut', 'desktop' } {
      Write-Host "REMOVE $kind $target"
      if (-not $DryRun -and (Test-Path -LiteralPath $target)) {
        Remove-Item -LiteralPath $target -Force
        # A Start menu folder of its own, now empty, goes with its last shortcut.
        $parent = Split-Path -Parent $target
        if ($kind -eq 'shortcut' -and $parent -and $parent.StartsWith($ProgramsDir.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase) -and $parent.TrimEnd('\') -ine $StartupDir.TrimEnd('\') -and -not @(Get-ChildItem -Force -LiteralPath $parent).Count) { Remove-Item -LiteralPath $parent -Force }
      }
    }
    'startmenu' {
      Write-Host "REMOVE startmenu $target"
      if (-not $DryRun -and (Test-Path $target)) { Remove-Item -Path $target -Recurse -Force }
    }
    'state' {
      if ($keep) { Write-Host "KEEP state $target" }
      else {
        Write-Host "REMOVE state $target"
        if (-not $DryRun -and (Test-Path $target)) { Remove-Item -Path $target -Recurse -Force }
      }
    }
    'folder' {
      Write-Host "REMOVE folder $target"
      if (-not $DryRun -and (Test-Path $target)) {
        $mine = @($spare | Where-Object { $_.StartsWith($target.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase) })
        Clear-Folder $target $mine
      }
    }
  }
}

# ---- the check: is each thing gone? -------------------------------------------------
$still = 0
if (-not $DryRun) {
  Write-Host 'STEP check : each thing, looked at again'
  foreach ($t in $targets.Values) {
    $kind = $t.kind; $target = $t.target
    if ($kind -eq 'state' -and $keep) { continue }
    if ($kind -eq 'folder' -and $spare.Count) { continue }
    $there = if ($kind -eq 'task') { [bool](Get-ScheduledTask -TaskName $target -ErrorAction SilentlyContinue) }
      elseif ($kind -in 'registry', 'apps') { Test-Path $target }
      else { Test-Path -LiteralPath $target }
    if ($there) { $still++; Write-Host "STILL $kind $target" } else { Write-Host "GONE $kind $target" }
  }
}

# ---- what stays, said plainly ------------------------------------------------------
# Each LEFT line names a thing this script does not remove, where it is, and
# how to remove it yourself if you want it gone.
Write-Host 'STEP left : what uninstall leaves on this PC, and how to remove it'
function Left([string]$what, [string]$how) { Write-Host "LEFT $what"; Write-Host "  $how" }
if ($keep -and (Test-Path $StateDir)) { Left "your settings in $StateDir" 'A later install picks them up. Delete that folder to drop them.' }
$pw = Join-Path $LocalAppData 'ms-playwright'
Left "the live-check browser (Playwright's Chromium) in $pw" $(if (Test-Path $pw) { 'Other tools on this PC may use it too. Delete that folder if nothing else needs it.' } else { 'Not there now.' })
$projects = Join-Path $UserHome '.claude\projects'
$agentsKey = ((Join-Path $Pleo 'agents') -replace '[^A-Za-z0-9]', '-')
$transcripts = @(Get-ChildItem -Path $projects -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -like "$agentsKey-*" })
Left "each lane's Claude Code transcript, under $projects ($($transcripts.Count) folder(s) named $agentsKey-<lane>)" 'Delete those folders to drop the lanes'' conversations. Your own chats are in the other folders there.'
Left 'the dock''s pairing token in your browser''s storage for http://127.0.0.1:47821, and Chrome''s "local network" permission for polio-two.vercel.app' 'Chrome: Settings, Privacy and security, Site settings: clear the data of 127.0.0.1:47821, and reset the permission of polio-two.vercel.app.'
Left "the lanes' folders in $(Join-Path $Pleo 'agents') and the handovers in Pleo" 'They are your work. Delete a lane folder once its branch is merged.'
Left 'the claude/<lane> branches on GitHub' 'Delete them on GitHub once they are merged.'

Write-Host ''
if ($SelfDelete -and -not $DryRun -and $PSCommandPath) {
  Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue
}
if ($DryRun) { Write-Host 'Dry run: nothing was changed.' }
elseif ($still) {
  Write-Host "$Name is removed, but $still thing(s) are still there (the STILL lines above). Close anything using them and run this again."
  exit 3
}
else {
  Write-Host "$Name is removed."
  if (-not $Quiet) { [void][System.Windows.Forms.MessageBox]::Show("$Name is removed.$(if ($keep) { "`n`nYour settings are kept in $StateDir." })", "Uninstall $Name", 'OK', 'Information') }
}
