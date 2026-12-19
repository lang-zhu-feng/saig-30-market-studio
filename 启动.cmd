@echo off
setlocal
cd /d "%~dp0"
node.exe -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)" || (echo Please install Node.js 24 or later. & if not defined SAIG_HEADLESS pause & exit /b 1)
set "BIND=127.0.0.1"
if not defined PORT set "PORT=8630"
node.exe launch.cjs --open
set "STATUS=%errorlevel%"
if not "%STATUS%"=="0" if not defined SAIG_HEADLESS pause
exit /b %STATUS%
