# Update Polio Helper: runs the installer at the commit live on the Builder, in
# place (same folder, settings and pairing), then shows what changed in the helper.
# install.ps1 copies it into the program folder. The window stays open until you press Enter.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
try {
  $cfg = Get-Content -Raw (Join-Path $root 'helper.json') | ConvertFrom-Json
  $mine = Get-Content -Raw (Join-Path $root 'installed.json') | ConvertFrom-Json
  $old = (& git -C $cfg.repo rev-parse HEAD 2>$null)
  $v = Invoke-RestMethod $mine.versionUrl
  if ($old -eq $v.commit) { Write-Host "`nPolio Helper is already on the live version ($($v.short)). Nothing to do." -ForegroundColor Green }
  else {
    Write-Host "The live Builder is $($v.short). Updating Polio Helper to it."
    $install = Invoke-RestMethod "$($mine.rawUrl)/$($v.commit)/helper/install/install.ps1"
    & ([scriptblock]::Create($install)) -Commit $v.commit -Name $mine.name -Root $root -Pleo $cfg.pleo -Port $cfg.port
    $changes = @(& git -C $cfg.repo log --reverse --format='- %ad  %s' --date=format:'%d %b' "$old..$($v.commit)" -- helper 2>$null)
    Write-Host "`nWHAT CHANGED IN THE HELPER" -ForegroundColor Cyan
    if ($changes.Count) { $changes | ForEach-Object { Write-Host $_ } } else { Write-Host '- nothing in the Helper itself; only the Builder changed.' }
    Add-Content -Path (Join-Path $cfg.logs 'updates.md') -Encoding utf8 -Value ("`n## " + (Get-Date -Format 'd MMM yyyy h:mm') + "  updated to $($v.short)`n" + ($changes -join "`n"))
  }
} catch { Write-Host "`nUPDATE FAILED: $($_.Exception.Message)" -ForegroundColor Red }
Write-Host ''
Read-Host 'Press Enter to close this window'
