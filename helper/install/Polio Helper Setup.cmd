@echo off
rem Polio Helper Setup: double-click to install, or to update in place.
rem It asks the Builder which commit is live, then runs helper/install/install.ps1
rem as the Builder hands it out for that commit (read it first at the same address:
rem https://polio-two.vercel.app/api/helper/install.ps1). The code itself is cloned
rem with Git from the polio repository, which is private: Git must be signed in to GitHub.
rem Per-user: no admin rights. Everything goes in %LOCALAPPDATA%\Programs\Polio Helper.
title Polio Helper Setup
echo Polio Helper Setup
echo.
choice /c YN /m "Start Polio Helper when Windows starts"
if errorlevel 2 (set "POLIO_LOGON=$false") else (set "POLIO_LOGON=$true")
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference = 'Stop'; function Read-Web($u) { try { Invoke-RestMethod $u } catch { throw ($u + ' did not answer: ' + $_.Exception.Message) } }; try { $v = Read-Web 'https://polio-two.vercel.app/api/version'; if ($v.commit -notmatch '^[0-9a-f]{40}$') { throw 'The Builder did not say which version is live.' }; Write-Host ('Installing the live version ' + $v.short); $a = 'https://polio-two.vercel.app/api/helper/install.ps1?commit=' + $v.commit; $s = Read-Web $a; if ($s -isnot [string] -or $s -notmatch '^(# Polio Helper|throw )') { throw ($a + ' did not hand out the installer.') }; & ([scriptblock]::Create($s)) -Commit $v.commit -AtLogOn:%POLIO_LOGON% } catch { Write-Host ('SETUP FAILED: ' + $_.Exception.Message) -ForegroundColor Red; exit 1 }"
echo.
pause
