@echo off
cd /d "%~dp0"
where node >nul 2>nul || (
 echo Bitte Node.js 24 LTS von https://nodejs.org installieren.
 pause
 exit /b 1
)
set "PORT=3210"
set "LIVE=0"
if /I "%~1"=="live" (
 set "LIVE=1"
 if not exist "node_modules\mineflayer\package.json" (
  call npm ci --omit=dev --no-audit --no-fund
  if errorlevel 1 goto failed
 )
)
node server.js --open
if not errorlevel 1 exit /b 0
:failed
echo Start fehlgeschlagen. Bitte Fehlermeldung oben beachten.
pause
exit /b 1
