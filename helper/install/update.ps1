# Update Polio Helper: runs the installer at the commit live on the Builder, in
# place (same folder, settings and pairing), then shows what changed in the helper.
# install.ps1 copies it into the program folder. The window stays open until you press Enter.
# -NoWait (HELPERBUTTON, Home's one-press Update starts it hidden) ends without waiting for Enter.
param([switch]$NoWait)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
# HELPERHOME: how it goes, for Home (GET /helper/update reads this file): running, done or failed, in plain words.
$stateDir = Join-Path $root 'data'
function Tell([string]$state, [string]$says) {
  try {
    if (-not (Test-Path $stateDir)) { New-Item -ItemType Directory -Force -Path $stateDir | Out-Null }
    $at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    [ordered]@{ state = $state; says = $says; at = $at } | ConvertTo-Json | Set-Content -Encoding UTF8 (Join-Path $stateDir 'update.json')
  } catch { }
}
Tell 'running' 'looking for the newest version'
try {
  $cfg = Get-Content -Raw (Join-Path $root 'helper.json') | ConvertFrom-Json
  $mine = Get-Content -Raw (Join-Path $root 'installed.json') | ConvertFrom-Json
  if ($cfg.state) { $stateDir = [string]$cfg.state; Tell 'running' 'looking for the newest version' }
  $old = (& git -C $cfg.repo rev-parse HEAD 2>$null)
  # The installer comes from the Builder itself (the repository is private: GitHub's raw address answers 404).
  function ReadWeb([string]$u) { try { Invoke-RestMethod $u } catch { throw "$u did not answer: $($_.Exception.Message)" } }
  $scriptUrl = if ($mine.scriptUrl) { $mine.scriptUrl } else { $mine.versionUrl -replace '/api/version$', '/api/helper/install.ps1' }
  $v = ReadWeb $mine.versionUrl
  if ($old -eq $v.commit) { Write-Host "`nPolio Helper is already on the live version ($($v.short)). Nothing to do." -ForegroundColor Green; Tell 'done' "already on the live version ($($v.short))" }
  # Installed by hand from a newer commit than the live site: never go back to an older one.
  elseif ($(& git -C $cfg.repo merge-base --is-ancestor $v.commit HEAD 2>$null; $LASTEXITCODE -eq 0)) { Write-Host "`nPolio Helper is newer than the live version ($($v.short)). Nothing to do." -ForegroundColor Green; Tell 'done' "already newer than the live version ($($v.short))" }
  else {
    Tell 'running' "updating to $($v.short)"
    Write-Host "The live Builder is $($v.short). Updating Polio Helper to it."
    $from = "$($scriptUrl)?commit=$($v.commit)"
    $install = ReadWeb $from
    # A wrong address on the Builder answers with a web page, not an error: never run that as a script.
    if ($install -isnot [string] -or $install -notmatch '^(# Polio Helper|throw )') { throw "$from did not hand out the installer." }
    & ([scriptblock]::Create($install)) -Commit $v.commit -Name $mine.name -Root $root -Pleo $cfg.pleo -Port $cfg.port
    $changes = @(& git -C $cfg.repo log --reverse --format='- %ad  %s' --date=format:'%d %b' "$old..$($v.commit)" -- helper 2>$null)
    Write-Host "`nWHAT CHANGED IN THE HELPER" -ForegroundColor Cyan
    if ($changes.Count) { $changes | ForEach-Object { Write-Host $_ } } else { Write-Host '- nothing in the Helper itself; only the Builder changed.' }
    Add-Content -Path (Join-Path $cfg.logs 'updates.md') -Encoding utf8 -Value ("`n## " + (Get-Date -Format 'd MMM yyyy h:mm') + "  updated to $($v.short)`n" + ($changes -join "`n"))
    Tell 'done' "updated to $($v.short)"
  }
} catch {
  $why = $_.Exception.Message
  Write-Host "`nUPDATE FAILED: $why" -ForegroundColor Red
  Tell 'failed' $why
  # The installer may have stopped the Helper before it failed: start it again (a running one keeps its lock, so this is then nothing).
  $launcher = Join-Path $root 'launch.vbs'
  if (Test-Path $launcher) { Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\wscript.exe') -ArgumentList "`"$launcher`"", 'start' }
}
Write-Host ''
if (-not $NoWait) { Read-Host 'Press Enter to close this window' }
