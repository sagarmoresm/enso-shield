@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.18 or newer and rerun setup.bat.
  exit /b 1
)
call npm ci
if errorlevel 1 exit /b 1
call npm run build
exit /b %errorlevel%

