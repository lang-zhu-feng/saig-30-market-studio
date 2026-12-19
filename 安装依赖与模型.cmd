@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "PYTHONDONTWRITEBYTECODE=1"
set "PYTHONUTF8=1"
if not defined PYTHON_EXE set "PYTHON_EXE=python"
"%PYTHON_EXE%" install_model.py %*
set "STATUS=%errorlevel%"
if not defined SAIG_HEADLESS pause
exit /b %STATUS%
