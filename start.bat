@echo off
setlocal
cd /d "%~dp0"
if not exist "dist\index.html" (
  call setup.bat
  if errorlevel 1 exit /b 1
)
echo Aqua Sentinel is available at http://127.0.0.1:4173/
call npm run preview -- --strictPort
exit /b %errorlevel%

