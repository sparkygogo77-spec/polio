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
param(
  [string]$Name = 'Polio Helper',
  [string]$Root = (Join-Path $env:LOCALAPPDATA 'Programs\Polio Helper'),
  [string]$ClassesKey = 'HKCU:\Software\Classes',
  [string]$AppsKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall',
  [string]$TaskName = '',
  [string]$StartupDir = '',
  [string]$StartMenuDir = '',
  [string]$StateDir = '',
  [string]$Pleo = '',
  [string]$UserHome = $env:USERPROFILE,
  [string]$LocalAppData = $env:LOCALAPPDATA,
  [switch]$Everything,
  [switch]$NoQuit,
  [switch]$Quiet,
  [switch]$KeepSettings,
  [switch]$RemoveSettings,
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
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
  if ([System.Threading.EventWaitHandle]::TryOpenExisting("Local\PolioHelperQuit$Instance", [ref]$quit)) {
    [void]$quit.Set()
    $until = (Get-Date).AddSeconds(30)
    $m = $null
    while ((Get-Date) -lt $until -and [System.Threading.Mutex]::TryOpenExisting("Local\PolioHelperTray$Instance", [ref]$m)) { $m.Dispose(); Start-Sleep -Milliseconds 500 }
  }
}

$repo = Join-Path $Root 'polio'
$keepRepo = $false
if (-not $Everything -and (Test-Path (Join-Path $repo '.git'))) {
  $trees = @(& git -C $repo worktree list --porcelain 2>$null | Where-Object { $_ -like 'worktree *' })
  if ($trees.Count -gt 1) {
    $keepRepo = $true
    Write-Host "  $($trees.Count - 1) lane folder(s) still use $repo, so it is kept. Say -Everything to remove it too."
  }
}

Write-Host 'STEP remove : everything install added'
# A folder, but never the parts kept: settings (when asked) and the code lane folders use.
function Clear-Folder([string]$dir, [string[]]$spare) {
  if (-not $spare.Count) { Remove-Item -Path $dir -Recurse -Force; return }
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
      if (-not $DryRun -and (Test-Path $target)) { Remove-Item -Path $target -Force }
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
if ($DryRun) { Write-Host 'Dry run: nothing was changed.' }
else {
  Write-Host "$Name is removed."
  if (-not $Quiet) { [void][System.Windows.Forms.MessageBox]::Show("$Name is removed.$(if ($keep) { "`n`nYour settings are kept in $StateDir." })", "Uninstall $Name", 'OK', 'Information') }
}
