@echo off
rem Polio Helper Setup: double-click to install, or to update in place.
rem It asks the Builder which commit is live, then runs helper/install/install.ps1
rem from GitHub at exactly that commit (read it first at the same address).
rem Per-user: no admin rights. Everything goes in %LOCALAPPDATA%\Programs\Polio Helper.
title Polio Helper Setup
echo Polio Helper Setup
echo.
choice /c YN /m "Start Polio Helper when Windows starts"
if errorlevel 2 (set "POLIO_LOGON=$false") else (set "POLIO_LOGON=$true")
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference = 'Stop'; try { $v = Invoke-RestMethod 'https://polio-two.vercel.app/api/version'; if ($v.commit -notmatch '^[0-9a-f]{40}$') { throw 'The Builder did not say which version is live.' }; Write-Host ('Installing the live version ' + $v.short); $s = Invoke-RestMethod ('https://raw.githubusercontent.com/sparkygogo77-spec/polio/' + $v.commit + '/helper/install/install.ps1'); & ([scriptblock]::Create($s)) -Commit $v.commit -AtLogOn:%POLIO_LOGON% } catch { Write-Host ('SETUP FAILED: ' + $_.Exception.Message) -ForegroundColor Red; exit 1 }"
echo.
pause
