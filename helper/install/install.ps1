# Polio Helper: install, or update in place (handovers/open/setup-audit.md).
#
# Double-click "Polio Helper Setup.cmd" (next to this file), or paste the line
# the Agents dock shows (helper/install/line.ts). Both run this file as the
# Builder hands it out (/api/helper/install.ps1) for one named commit (-Commit),
# so you can read it first at the same address and the helper's code is exactly
# that commit. The code is cloned with Git from the polio repository, which is
# private: Git on this PC must be signed in to GitHub (it uses your sign-in;
# this script never asks for, stores or passes one).
# Running it again updates in place: same folder, same settings, same pairing.
#
# What it does, as you (per-user, no admin rights, nothing elevated):
#   1. checks Node 24 and Git, and finds Claude Code: -Claude, else
#      ~\.local\bin\claude.exe, else claude on PATH, else the Claude desktop
#      app's own copy (%APPDATA%\Claude\claude-code\<version>\<hash>\claude.exe,
#      the newest version). It says which one it chose;
#   2. downloads the new code and packages while the old helper still runs, then
#      stops this install's helper and tray (only this install's: each has its own
#      lock and quit signal), swaps the new code in and starts it: seconds;
#   3. puts everything in ONE program folder, -Root, by default
#      %LOCALAPPDATA%\Programs\Polio Helper:
#        polio\          the helper's code: a clone of the polio repo held at -Commit
#        data\           settings, pairing, the daily cap, logs (kept by "keep settings")
#        helper.json     where Node, the code, Pleo and Claude Code are
#        version.json    the version and commit installed
#        launch.vbs      the only thing the link, Start menu and log-on run
#        update.ps1      Update Polio Helper: this installer at the live commit
#        uninstall.ps1   Uninstall Polio Helper
#        installed.json  every thing this install added outside the folder
#   4. registers it the normal Windows way, for you only (HKCU):
#        Settings > Apps > Installed apps: name, version, publisher, Uninstall;
#        Start menu: Polio Helper, Update Polio Helper, Uninstall Polio Helper;
#        the polio-helper:// link (it can start the helper or open its dock,
#        nothing else);
#        start with Windows only with -AtLogOn (a hidden "at log on" task, or a
#        shortcut in your Startup folder); an update keeps the earlier choice;
#   5. moves settings over from the old %USERPROFILE%\PolioHelper install
#      (pairing, daily cap) and points its desktop shortcuts here;
#   6. starts the tray icon: Open, Pause all, Quit.
#
# Pleo (lanes, handovers) is your work, never inside the program folder:
# -Pleo, else Downloads\Pleo if it is there, else Documents\Pleo.
#
# What it never does:
#   - ask for an API key, or read, store or pass on a Claude sign-in;
#   - touch certificates, trust stores, firewall, Defender, UAC, the execution
#     policy or any other security setting, or the machine-wide registry;
#   - write outside the program folder, your Pleo folder, your user's registry
#     (the link, the Installed apps entry), your Start menu, your own
#     scheduled task and Startup folder.
#
# -DryRun prints each step and what it would add, and changes nothing.
param(
  [string]$Name = 'Polio Helper',
  [string]$Root = '',
  [string]$Pleo = '',
  [string]$From = 'https://github.com/sparkygogo77-spec/polio.git',
  [string]$Branch = 'claude/template-ui-website-builder-11bfgl',
  [string]$Commit = '',
  [string]$Node = '',
  [string]$Git = '',
  [string]$Claude = '',
  [string]$AppData = $env:APPDATA,
  [string]$LocalAppData = $env:LOCALAPPDATA,
  [string]$UserHome = $env:USERPROFILE,
  [long]$TokensPerDay = 2000000,
  [int]$Port = 47821,
  [string]$ClassesKey = 'HKCU:\Software\Classes',
  [string]$AppsKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall',
  [string]$TaskName = '',
  [string]$StartupDir = '',
  [string]$StartMenuDir = '',
  [string]$DesktopDir = '',
  [string]$StateDir = '',
  [string]$OldRoot = (Join-Path $env:USERPROFILE 'PolioHelper'),
  [string]$OldState = (Join-Path $env:LOCALAPPDATA 'PolioHelper'),
  [switch]$NoDeps,
  [switch]$AtLogOn,
  [switch]$NoTask,
  [switch]$NoStart,
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'

$Version = '1'
$Publisher = 'Polio'
$About = 'https://polio-two.vercel.app'
$DefaultRoot = Join-Path $env:LOCALAPPDATA 'Programs\Polio Helper'
if (-not $Root) { $Root = $DefaultRoot }
$Root = [IO.Path]::GetFullPath($Root)
# The real install has the plain names; any other folder (a test) gets its own
# lock, quit signal and Installed apps key, so it can never stop or replace the real one.
$Instance = ''
if ($Root.TrimEnd('\') -ne ([IO.Path]::GetFullPath($DefaultRoot)).TrimEnd('\')) {
  $sha = [Security.Cryptography.SHA256]::Create()
  $Instance = (-join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($Root.ToLowerInvariant())) | Select-Object -First 4 | ForEach-Object { $_.ToString('x2') }))
}
$Suffix = if ($Instance) { "-$Instance" } else { '' }
$AppsId = "PolioHelper$Suffix"
# Shared names (Start menu folder, log-on task, Startup shortcut) get the test's
# mark too, so a test install never replaces or removes the real one's.
$Mark = if ($Instance) { " ($Instance)" } else { '' }
if (-not $TaskName) { $TaskName = "$Name$Mark" }
if (-not $StateDir) { $StateDir = Join-Path $Root 'data' }
if (-not $StartupDir) { $StartupDir = [Environment]::GetFolderPath('Startup') }
if (-not $StartMenuDir) { $StartMenuDir = Join-Path ([Environment]::GetFolderPath('Programs')) "$Name$Mark" }
# The polio-helper:// link is one per user: a test install takes it only in a -ClassesKey of its own.
$TakeLink = -not $Instance -or $PSBoundParameters.ContainsKey('ClassesKey')
# Moving the old install over is for the real install, or a test that names its own -OldRoot.
$MayMigrate = -not $Instance -or $PSBoundParameters.ContainsKey('OldRoot')
if (-not $DesktopDir) { $DesktopDir = [Environment]::GetFolderPath('Desktop') }
$Logs = Join-Path $StateDir 'logs'

$Link = 'polio-helper'
$Repo = Join-Path $Root 'polio'
$Launcher = Join-Path $Root 'launch.vbs'
$Wscript = Join-Path $env:SystemRoot 'System32\wscript.exe'
$PowerShell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$Manifest = Join-Path $Root 'installed.json'
$Added = New-Object System.Collections.ArrayList

function Step([string]$name, [string]$what) { Write-Host "STEP $name : $what" }
function Added([string]$kind, [string]$target) {
  [void]$Added.Add([ordered]@{ kind = $kind; target = $target })
  Write-Host "ADD $kind $target"
}
function Say([string]$text) { Write-Host "  $text" }
function Find([string]$given, [string]$name) {
  if ($given) { return $given }
  $c = Get-Command $name -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($c) { return $c.Source }
  return ''
}
function Shortcut([string]$file, [string]$target, [string]$arguments, [string]$about) {
  $ws = New-Object -ComObject WScript.Shell
  $lnk = $ws.CreateShortcut($file)
  $lnk.TargetPath = $target
  $lnk.Arguments = $arguments
  $lnk.WorkingDirectory = $Root
  $lnk.WindowStyle = 7
  $lnk.Description = $about
  $icon = Join-Path $Root 'polio-helper.ico'
  if (Test-Path $icon) { $lnk.IconLocation = "$icon,0" }
  $lnk.Save()
}

# What an earlier install here chose (start with Windows), so an update keeps it.
$before = $null
if (Test-Path $Manifest) { try { $before = Get-Content -Raw $Manifest | ConvertFrom-Json } catch { } }
$hadLogOn = $before -and @($before.added | Where-Object { $_.kind -in 'task', 'shortcut' }).Count -gt 0
$wantLogOn = if ($PSBoundParameters.ContainsKey('AtLogOn')) { [bool]$AtLogOn } else { [bool]$hadLogOn }

# ---- 1. checks --------------------------------------------------------------
Step 'check-node' 'Node 24 or newer'
$Node = Find $Node 'node'
if (-not $Node) { throw 'Node is not installed. Install Node 24 from https://nodejs.org, then run setup again.' }
$nodeVersion = (& $Node --version 2>$null | Out-String).Trim()
if ($nodeVersion -notmatch '^v(\d+)\.' -or [int]$Matches[1] -lt 24) {
  throw "Polio Helper needs Node 24 or newer; this PC has $(if ($nodeVersion) { $nodeVersion } else { 'none that answers' }). Install Node 24 from https://nodejs.org, then run setup again."
}
Say "Node $nodeVersion at $Node"

Step 'check-git' 'Git'
$Git = Find $Git 'git'
if (-not $Git) { throw 'Git is not installed. Install Git from https://git-scm.com, then run setup again.' }
$gitVersion = (& $Git --version 2>$null | Out-String).Trim()
if ($gitVersion -notmatch '^git version') { throw "Git at $Git doesn't answer. Install Git from https://git-scm.com, then run setup again." }
Say "$gitVersion at $Git"

Step 'check-claude' 'Claude Code, signed in as you (your plan; no API key)'
# The newest claude.exe the Claude desktop app keeps for itself:
# <AppData>\Claude\claude-code\<version>\<hash>\claude.exe or
# <LocalAppData>\Claude-Data\<account>\claude-code\<version>\<hash>\claude.exe.
# The helper looks again each time it starts (helper/agents/find-claude.ts), so
# an app update that moves it doesn't stop the lanes.
function DesktopClaude([string]$appData, [string]$localAppData) {
  $bases = @()
  if ($appData) { $bases += Join-Path $appData 'Claude\claude-code' }
  if ($localAppData) {
    $data = Join-Path $localAppData 'Claude-Data'
    foreach ($a in @(Get-ChildItem -Path $data -Directory -ErrorAction SilentlyContinue)) { $bases += Join-Path $a.FullName 'claude-code' }
  }
  $best = ''; $bestVersion = $null
  foreach ($d in @($bases | Where-Object { Test-Path $_ } | ForEach-Object { Get-ChildItem -Path $_ -Directory -ErrorAction SilentlyContinue })) {
    $ver = $null
    if (-not [version]::TryParse($d.Name, [ref]$ver)) { continue }
    $exe = @(Get-ChildItem -Path $d.FullName -Directory -ErrorAction SilentlyContinue |
      ForEach-Object { Join-Path $_.FullName 'claude.exe' } | Where-Object { Test-Path $_ } |
      Sort-Object { (Get-Item $_).LastWriteTime } -Descending) | Select-Object -First 1
    if ($exe -and ($null -eq $bestVersion -or $ver -gt $bestVersion)) { $best = [string]$exe; $bestVersion = $ver }
  }
  return $best
}
$claudeFrom = 'given with -Claude'
# An update keeps the helper.json from the last install: its claude while that file is still there.
$hadConfig = $null
if (Test-Path (Join-Path $Root 'helper.json')) { try { $hadConfig = Get-Content -Raw (Join-Path $Root 'helper.json') | ConvertFrom-Json } catch { } }
if (-not $Claude -and $hadConfig -and $hadConfig.claude -and (Test-Path ([string]$hadConfig.claude))) { $Claude = [string]$hadConfig.claude; $claudeFrom = 'kept from the last install (helper.json)' }
if (-not $Claude) {
  $local = if ($UserHome) { Join-Path $UserHome '.local\bin\claude.exe' } else { '' }
  if ($local -and (Test-Path $local)) { $Claude = $local; $claudeFrom = 'the Claude Code install in your user folder' }
  else {
    $Claude = Find '' 'claude'
    if ($Claude) { $claudeFrom = 'claude on PATH' }
    else {
      $Claude = DesktopClaude $AppData $LocalAppData
      if ($Claude) { $claudeFrom = "the Claude desktop app's own copy, the newest version" }
    }
  }
}
if ($Claude) { Say "Claude Code at $Claude ($claudeFrom). The helper uses the sign-in it already has." }
else { Say 'Claude Code was not found. Install it and run "claude" once to sign in; the helper waits for it and never asks for a key.' }

if ($Commit -and $Commit -notmatch '^[0-9a-fA-F]{7,40}$') { throw "-Commit must be a commit id (7 to 40 hex digits), not '$Commit'." }

# ---- 3. the program folder ------------------------------------------------------
Step 'folder' "the program folder: $Root"
if (-not $DryRun) { foreach ($d in @($Root, $StateDir, $Logs)) { if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d | Out-Null } } }
Added 'folder' $Root

$what = if ($Commit) { "commit $Commit of $Branch" } else { "the tip of $Branch (no -Commit given)" }
Step 'fetch' "the helper's code, from $From, $what"
$head = ''; $stamp = ''
# Git's own words are read, not shown: a private repository answers "not found"
# to a Git that is not signed in, and that must be said plainly, not as a raw git error.
function GitFetch([string[]]$a) {
  $was = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { $said = @(& $Git @a 2>&1 | ForEach-Object { "$_" }) } finally { $ErrorActionPreference = $was }
  if ($LASTEXITCODE -eq 0) { return }
  $code = $LASTEXITCODE
  if (($said -join ' ') -match 'Authentication failed|could not read Username|Repository not found|terminal prompts disabled|returned error: 40[134]|Invalid username or (password|token)|Permission denied') {
    throw "Git on this PC is not signed in to GitHub with an account that can open the polio repository (it is private). Sign in to GitHub in Git (run: git credential-manager github login), then run this again."
  }
  $last = @($said | Where-Object { $_.Trim() }) | Select-Object -Last 1
  throw "Git couldn't fetch the helper (exit $code): $last"
}
if (-not $DryRun) {
  if (Test-Path (Join-Path $Repo '.git')) {
    GitFetch @('-C', $Repo, 'fetch', '-q', 'origin', $Branch)
  } else {
    GitFetch @('clone', '-q', '--branch', $Branch, $From, $Repo)
  }
  # The helper runs from this checkout, so it is held at one commit: the one
  # the line names. Lanes branch from origin/<branch>, never from here.
  # HELPERSTEADY: here it is only read; it is put in place after the stop below.
  $at = if ($Commit) { $Commit } else { "origin/$Branch" }
  $head = ((& $Git -C $Repo rev-parse -q --verify "$at^{commit}" 2>$null) | Out-String).Trim()
  if (-not $head) { throw "Git couldn't check out $at. Is it a commit of $Branch?" }
  $stamp = (& $Git -C $Repo log -1 --format=%cd --date=format:%Y.%m.%d $head | Out-String).Trim()
}
Say "into $Repo"
# Windows shows this in Installed apps: the date of the commit, then the commit.
$DisplayVersion = if ($stamp) { "$Version.$stamp" } else { "$Version.0" }

Step 'deps' 'the packages and the live-check browser'
# HELPERSTEADY (J: "helper turning on n off is annoying"): the same package list as the one installed needs nothing
# (it changes about twice a month); a new one is installed beside, in next\, and swapped in after the stop.
$Next = Join-Path $Root 'next'
$OldModules = Join-Path $Root 'old-modules'
$Modules = Join-Path $Repo 'node_modules'
$swapModules = $false
function Lock([string]$rev) { ((& $Git -C $Repo rev-parse -q --verify "${rev}:package-lock.json" 2>$null) | Out-String).Trim() }
if ($NoDeps) { Say 'skipped (-NoDeps)' }
elseif (-not $DryRun -and (Test-Path (Join-Path $Modules '.package-lock.json')) -and (Lock $head) -and (Lock $head) -eq (Lock 'HEAD')) { Say 'the same packages as now: nothing to install' }
elseif (-not $DryRun) {
  $npm = Join-Path (Split-Path $Node) 'npm.cmd'
  $into = $Repo
  if (Test-Path $Modules) {
    $swapModules = $true; $into = $Next
    foreach ($d in @($Next, $OldModules)) { if (Test-Path $d) { Remove-Item -Recurse -Force $d } }
    New-Item -ItemType Directory -Path $Next | Out-Null
    $zip = Join-Path $Next 'lists.zip'
    & $Git -C $Repo archive --format=zip -o $zip $head package.json package-lock.json
    if ($LASTEXITCODE -ne 0) { throw "Git couldn't read the package list of $head." }
    Expand-Archive -Path $zip -DestinationPath $Next -Force
  } else {
    # A first install: nothing runs from here yet, so the code goes in place now.
    $coErr = (& $Git -C $Repo -c advice.detachedHead=false checkout -f -q --detach $head 2>&1 | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) { throw "Git couldn't check out $head (exit $LASTEXITCODE): $coErr" }
  }
  Push-Location $into
  try {
    & $npm ci --no-audit --no-fund --loglevel=error
    if ($LASTEXITCODE -ne 0) { throw "npm ci failed (exit $LASTEXITCODE)." }
    if (-not (Test-Path (Join-Path $into 'node_modules'))) { New-Item -ItemType Directory -Path (Join-Path $into 'node_modules') | Out-Null }
    & $Node node_modules/playwright-core/cli.js install chromium-headless-shell
    if ($LASTEXITCODE -ne 0) { Say 'The live-check browser did not install; merges still work, the live check says it did not run.' }
  } finally { Pop-Location }
}

# ---- stop this install's helper, put the new code in, start it again ------------
# HELPERSTEADY: everything slow (the download, the packages) is done by now, while the old one still answered.
$downFrom = Get-Date
Step 'stop' "this install's helper and tray, if running (an update)"
$quitName = "Local\PolioHelperQuit$Instance"
$trayName = "Local\PolioHelperTray$Instance"
$wasRunning = $false
if (-not $DryRun) {
  $quit = $null
  if ([System.Threading.EventWaitHandle]::TryOpenExisting($quitName, [ref]$quit)) {
    $wasRunning = $true
    [void]$quit.Set()
    $until = (Get-Date).AddSeconds(30)
    $m = $null
    while ((Get-Date) -lt $until -and [System.Threading.Mutex]::TryOpenExisting($trayName, [ref]$m)) { $m.Dispose(); Start-Sleep -Milliseconds 500 }
    Say 'stopped; it starts again at the end'
  } else { Say 'not running' }
}
if (-not $DryRun) {
  if ($swapModules) {
    # A rename, not a copy. A program that still holds a file gets 15 s to let go.
    $until = (Get-Date).AddSeconds(15)
    while ($true) { try { [IO.Directory]::Move($Modules, $OldModules); break } catch { if ((Get-Date) -gt $until) { throw "The old packages are in use by another program: $($_.Exception.Message)" }; Start-Sleep -Milliseconds 500 } }
    try { [IO.Directory]::Move((Join-Path $Next 'node_modules'), $Modules) } catch { [IO.Directory]::Move($OldModules, $Modules); throw }
  }
  $coErr = (& $Git -C $Repo -c advice.detachedHead=false checkout -f -q --detach $head 2>&1 | Out-String).Trim()
  if ($LASTEXITCODE -ne 0) { throw "Git couldn't check out $head (exit $LASTEXITCODE): $coErr" }
  Say "the code is in place, held at $head"
}

# ---- 4. settings ----------------------------------------------------------------
Step 'config' 'helper.json: where Node, the code, Pleo and Claude Code are, the port and the daily token cap'
if ($TokensPerDay -lt 10000) { throw "-TokensPerDay must be at least 10000 (it was $TokensPerDay)." }
# Which Pleo folder: -Pleo; else the last install's (helper.json) if it holds
# handovers\lanes.json; else the folder under Downloads (Downloads\Pleo,
# Downloads\*\Pleo, Downloads\Pleo*) with the newest lanes.json; else the last
# install's anyway; else Downloads\Pleo if it is there; else Documents\Pleo.
# An old install that picked an empty folder is moved to the real one.
function FindPleo([string]$userHome, [string]$documents, [string]$had) {
  $isPleo = { param($p) $p -and (Test-Path (Join-Path $p 'handovers\lanes.json')) }
  if (& $isPleo $had) { return @($had, 'kept from the last install (helper.json)') }
  $downloads = if ($userHome) { Join-Path $userHome 'Downloads' } else { '' }
  if ($downloads -and (Test-Path $downloads)) {
    $tops = @(Get-ChildItem -Path $downloads -Directory -ErrorAction SilentlyContinue)
    $cands = @($tops | Where-Object { $_.Name -like 'Pleo*' } | ForEach-Object { $_.FullName }) +
      @($tops | ForEach-Object { Join-Path $_.FullName 'Pleo' })
    $best = @($cands | Where-Object { & $isPleo $_ } |
      Sort-Object { (Get-Item (Join-Path $_ 'handovers\lanes.json')).LastWriteTime } -Descending) | Select-Object -First 1
    if ($best) { return @([string]$best, 'the Pleo folder in Downloads with the newest lanes.json') }
  }
  if ($had -and (Test-Path $had)) { return @($had, 'kept from the last install (helper.json)') }
  if ($downloads -and (Test-Path (Join-Path $downloads 'Pleo'))) { return @((Join-Path $downloads 'Pleo'), 'Downloads\Pleo') }
  return @((Join-Path $documents 'Pleo'), 'a new folder in Documents')
}
$pleoFrom = 'given with -Pleo'
if (-not $Pleo) {
  $hadPleo = if ($hadConfig -and $hadConfig.pleo) { [string]$hadConfig.pleo } else { '' }
  $Pleo, $pleoFrom = FindPleo $UserHome ([Environment]::GetFolderPath('MyDocuments')) $hadPleo
}
Say "Pleo (your lanes and handovers, never removed by uninstall): $Pleo ($pleoFrom)"
if (-not $DryRun) { foreach ($d in @((Join-Path $Pleo 'handovers'), (Join-Path $Pleo 'agents'))) { if (-not (Test-Path $d)) { New-Item -ItemType Directory -Force -Path $d | Out-Null } } }

# Settings from the old install (%USERPROFILE%\PolioHelper): pairing, caps, the cap in helper.json.
$oldConfig = $null
$migrate = $MayMigrate -and $OldRoot -and ((Test-Path (Join-Path $OldRoot 'helper.json'))) -and ([IO.Path]::GetFullPath($OldRoot).TrimEnd('\') -ne $Root.TrimEnd('\'))
if ($migrate) { try { $oldConfig = Get-Content -Raw (Join-Path $OldRoot 'helper.json') | ConvertFrom-Json } catch { } }

# A cap set by an earlier install is kept unless -TokensPerDay is given again.
$configFile = Join-Path $Root 'helper.json'
if (-not $PSBoundParameters.ContainsKey('TokensPerDay')) {
  foreach ($f in @($configFile)) {
    if (Test-Path $f) { try { $had = (Get-Content -Raw $f | ConvertFrom-Json).tokensPerDay; if ($had -ge 10000) { $TokensPerDay = [long]$had } } catch { } }
  }
  if (-not (Test-Path $configFile) -and $oldConfig -and $oldConfig.tokensPerDay -ge 10000) { $TokensPerDay = [long]$oldConfig.tokensPerDay }
}
$config = [ordered]@{
  name = $Name; instance = $Instance
  node = $Node; repo = $Repo; pleo = $Pleo
  handovers = (Join-Path $Pleo 'handovers'); agents = (Join-Path $Pleo 'agents')
  claude = $Claude; port = $Port; dock = "http://127.0.0.1:$Port/dock/"
  state = $StateDir; logs = $Logs
  tokensPerDay = $TokensPerDay
}
Say "Daily cap: $TokensPerDay tokens. Lanes pause there; the dock shows it and can change it."
if (-not $DryRun) { $config | ConvertTo-Json | Set-Content -Encoding ASCII $configFile }

Step 'version' 'version.json: the version and commit installed (the helper reports them)'
if (-not $DryRun) {
  [ordered]@{ name = $Name; version = $DisplayVersion; commit = $head; branch = $Branch; installedAt = (Get-Date).ToString('o') } | ConvertTo-Json |
    Set-Content -Encoding ASCII (Join-Path $Root 'version.json')
}
Say "version $DisplayVersion$(if ($head) { ", commit $($head.Substring(0, 7))" })"

if ($migrate) {
  Step 'migrate' "settings from the old install in $OldRoot"
  foreach ($n in @('pairing.json', 'caps.json')) {
    $src = Join-Path $OldState $n; $dst = Join-Path $StateDir $n
    if ((Test-Path $src) -and -not (Test-Path $dst)) { if (-not $DryRun) { Copy-Item $src $dst }; Say "kept $n (you stay paired)" }
  }
  Say "The old folder stays until you remove it (lane folders may still use its code): $OldRoot"
}

# ---- 5. the launcher, the update and the uninstall --------------------------------
# The launcher is the only thing the link, the Start menu, the log-on task and
# the Startup shortcut run. It takes exactly one word, start or open (as
# itself or as polio-helper://start or polio-helper://open), refuses anything
# else, and never passes any part of the link on: the command it runs is fixed here.
Step 'launcher' 'launch.vbs: starts the tray hidden, or opens the dock'
$tray = Join-Path $Repo 'helper\install\tray.ps1'
$run = "powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File """"$tray"""" -Root """"$Root"""""
$vbs = @"
' Polio Helper launcher, written by install.ps1. Accepts start or open only.
Option Explicit
Dim sh, arg, act
act = ""
arg = ""
If WScript.Arguments.Count = 1 Then arg = LCase(WScript.Arguments(0))
Select Case arg
  Case "start", "polio-helper://start", "polio-helper://start/" : act = "start"
  Case "open", "polio-helper://open", "polio-helper://open/" : act = "open"
End Select
If act = "" Then WScript.Quit 2
Set sh = CreateObject("WScript.Shell")
Dim cmd
cmd = "$run"
If act = "open" Then cmd = cmd & " -Open"
If sh.Environment("PROCESS")("POLIO_HELPER_LINK_DRYRUN") = "1" Then
  WScript.Echo act & " | " & cmd
  WScript.Quit 0
End If
sh.Run cmd, 0, False
"@
if (-not $DryRun) { Set-Content -Path $Launcher -Value ($vbs -replace "`r?`n", "`r`n") -Encoding ASCII -NoNewline }
Say $Launcher

Step 'programs' 'update.ps1, uninstall.ps1 and the icon, in the program folder'
# Both come from the code just fetched (the same commit), else from beside this file.
function FromCode([string]$n) {
  @((Join-Path $Repo "helper\install\$n"), $(if ($PSScriptRoot) { Join-Path $PSScriptRoot $n } else { '' })) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
}
$uninstallSrc = FromCode 'uninstall.ps1'
$updateSrc = FromCode 'update.ps1'
$Uninstaller = Join-Path $Root 'uninstall.ps1'
if (-not $DryRun) {
  if ($updateSrc) { Copy-Item -Force $updateSrc (Join-Path $Root 'update.ps1') } else { Say 'update.ps1 was not in the code; Update will not work until setup runs again' }
  if ($uninstallSrc) { Copy-Item -Force $uninstallSrc $Uninstaller } else { Say 'uninstall.ps1 was not in the code; Uninstall will not work until the next update' }
  # The tray's round icon as a file, for the Start menu and Installed apps.
  try {
    Add-Type -AssemblyName System.Drawing
    $bmp = New-Object System.Drawing.Bitmap 32, 32
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.FillEllipse((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 99, 102, 241))), 2, 2, 28, 28)
    $g.FillEllipse([System.Drawing.Brushes]::White, 10, 10, 12, 12)
    $g.Dispose()
    $ico = [System.Drawing.Icon]::FromHandle($bmp.GetHicon())
    $fs = [IO.File]::Create((Join-Path $Root 'polio-helper.ico')); $ico.Save($fs); $fs.Close()
  } catch { Say 'no icon (System.Drawing refused); the shortcuts use the default one' }
}
$uninstallCmd = "`"$PowerShell`" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Uninstaller`" -Root `"$Root`""

# HELPERSTEADY: an update starts the new one here; what is left only writes names for Windows. A first install starts at the end
# (installed.json has to be there for the helper to know its folder).
$started = $false
function Start-Now {
  if ($script:started) { return }
  Step 'start' 'the tray icon: Open, Pause all, Quit'
  if ($NoStart -or $DryRun) { Say 'not started now' }
  else { Start-Process -FilePath $Wscript -ArgumentList "`"$Launcher`"", 'start'; if ($wasRunning) { Say "it was away for $([int]((Get-Date) - $downFrom).TotalSeconds) s" } }
  $script:started = $true
}
if ($before) { Start-Now }

# ---- 6. registered the normal Windows way -------------------------------------
Step 'link' "the ${Link}:// link, for you only"
$key = Join-Path $ClassesKey $Link
if (-not $TakeLink) { Say 'not taken: this is a test install (another folder), and the link belongs to the real one. Give -ClassesKey to register it elsewhere.' }
else {
  if (-not $DryRun) {
    New-Item -Path "$key\shell\open\command" -Force | Out-Null
    Set-ItemProperty -Path $key -Name '(default)' -Value 'URL:Polio Helper'
    Set-ItemProperty -Path $key -Name 'URL Protocol' -Value ''
    Set-ItemProperty -Path "$key\shell\open\command" -Name '(default)' -Value "`"$Wscript`" `"$Launcher`" `"%1`""
  }
  Added 'registry' $key
}

Step 'apps' "Settings > Apps > Installed apps: $Name"
$appKey = Join-Path $AppsKey $AppsId
if (-not $DryRun) {
  New-Item -Path $appKey -Force | Out-Null
  $kb = 0
  try { $kb = [int]((Get-ChildItem -Path $Root -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum / 1KB) } catch { }
  $values = [ordered]@{
    DisplayName = $Name; DisplayVersion = $DisplayVersion; Publisher = $Publisher
    InstallLocation = $Root; UninstallString = $uninstallCmd; QuietUninstallString = "$uninstallCmd -Quiet"
    DisplayIcon = (Join-Path $Root 'polio-helper.ico'); URLInfoAbout = $About; HelpLink = $About
    Comments = "Commit $head"; InstallDate = (Get-Date -Format 'yyyyMMdd')
  }
  foreach ($k in $values.Keys) { Set-ItemProperty -Path $appKey -Name $k -Value ([string]$values[$k]) }
  foreach ($k in @('NoModify', 'NoRepair')) { New-ItemProperty -Path $appKey -Name $k -Value 1 -PropertyType DWord -Force | Out-Null }
  New-ItemProperty -Path $appKey -Name 'EstimatedSize' -Value $kb -PropertyType DWord -Force | Out-Null
}
Added 'apps' $appKey

Step 'startmenu' "Start menu: $Name, Update $Name, Uninstall $Name"
if (-not $DryRun) {
  if (-not (Test-Path $StartMenuDir)) { New-Item -ItemType Directory -Force -Path $StartMenuDir | Out-Null }
  Shortcut (Join-Path $StartMenuDir "$Name.lnk") $Wscript "`"$Launcher`" start" 'Start Polio Helper (the tray icon by the clock)'
  Shortcut (Join-Path $StartMenuDir "Update $Name.lnk") $PowerShell "-NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $Root 'update.ps1')`"" 'Update Polio Helper to the version live on the Builder'
  Shortcut (Join-Path $StartMenuDir "Uninstall $Name.lnk") $PowerShell "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Uninstaller`" -Root `"$Root`"" 'Remove Polio Helper from this PC'
}
Added 'startmenu' $StartMenuDir

# The old install's desktop shortcuts (made by hand) now point here.
if ($migrate -and (Test-Path $DesktopDir)) {
  Step 'desktop' 'the old desktop shortcuts, pointed at this install'
  $oldLauncher = Join-Path $OldRoot 'launch.vbs'
  $lnkFile = Join-Path $DesktopDir 'Polio Helper.lnk'
  if (Test-Path $lnkFile) {
    $ws = New-Object -ComObject WScript.Shell
    if ($ws.CreateShortcut($lnkFile).Arguments -like "*$oldLauncher*") {
      if (-not $DryRun) { Shortcut $lnkFile $Wscript "`"$Launcher`" start" 'Start Polio Helper' }
      Added 'desktop' $lnkFile
    }
  }
  $cmdFile = Join-Path $DesktopDir 'Update Polio Helper.cmd'
  if ((Test-Path $cmdFile) -and ((Get-Content -Raw $cmdFile) -like "*$(Join-Path $OldRoot 'update-helper.ps1')*")) {
    if (-not $DryRun) { Set-Content -Path $cmdFile -Encoding ASCII -Value "@echo off`r`n`"$PowerShell`" -NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $Root 'update.ps1')`"" }
    Added 'desktop' $cmdFile
  }
}

# Desktop shortcuts an earlier run here pointed at this install stay on the list, so uninstall removes them.
if ($before) {
  foreach ($a in @($before.added | Where-Object { $_.kind -eq 'desktop' -and (Test-Path $_.target) })) {
    if (-not @($Added | Where-Object { $_.kind -eq 'desktop' -and $_.target -eq $a.target }).Count) { Added 'desktop' $a.target }
  }
}

Step 'logon' 'start with Windows: only with -AtLogOn (an update keeps the earlier choice)'
$shortcut = Join-Path $StartupDir "$TaskName.lnk"
# Only with -AtLogOn, or the earlier choice an update keeps.
if ($NoTask -or -not $wantLogOn) {
  Say 'not added: the helper starts when you press Start the helper in the Builder, or from the Start menu. Say -AtLogOn to start it with Windows.'
  if ($hadLogOn -and -not $DryRun) {
    if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) { Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false }
    if (Test-Path $shortcut) { Remove-Item -Force $shortcut }
    Say 'the earlier start-with-Windows entry is removed'
  }
}
elseif ($DryRun) { Added 'task' $TaskName }
else {
  try {
    $me = "$env:USERDOMAIN\$env:USERNAME"
    $action = New-ScheduledTaskAction -Execute $Wscript -Argument "`"$Launcher`" start"
    $trigger = New-ScheduledTaskTrigger -AtLogOn -User $me
    $principal = New-ScheduledTaskPrincipal -UserId $me -LogonType Interactive -RunLevel Limited
    $settings = New-ScheduledTaskSettingsSet -Hidden -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero)
    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description 'Starts Polio Helper (tray) when you log on. Added by helper/install/install.ps1.' -Force | Out-Null
    Added 'task' $TaskName
  } catch {
    Say "Windows didn't take a log-on task without admin ($($_.Exception.Message.Trim())); using your Startup folder instead."
    Shortcut $shortcut $Wscript "`"$Launcher`" start" 'Polio Helper'
    Added 'shortcut' $shortcut
  }
}

# Settings, pairing, the job helper and logs live in data\ (inside the folder by default).
Added 'state' $StateDir

if (-not $DryRun) {
  [ordered]@{
    name = $Name; instance = $Instance; version = $DisplayVersion; commit = $head
    installedAt = (Get-Date).ToString('o'); root = $Root; state = $StateDir
    versionUrl = "$About/api/version"; scriptUrl = "$About/api/helper/install.ps1"
    added = $Added
  } | ConvertTo-Json -Depth 4 | Set-Content -Encoding ASCII $Manifest
}

# ---- 7. start it -----------------------------------------------------------------
Start-Now
foreach ($d in @($Next, $OldModules)) { if (-not $DryRun -and (Test-Path $d)) { try { Remove-Item -Recurse -Force $d } catch { Say "$d is still in use; the next update removes it" } } }

Write-Host ''
if ($DryRun) { Write-Host 'Dry run: nothing was changed.' }
elseif ($before) { Write-Host "Polio Helper is updated to $DisplayVersion." }
else { Write-Host "Polio Helper $DisplayVersion is installed. It is in the Start menu and in Settings > Apps. In the Builder, open Agents and press Show a code on my PC." }
