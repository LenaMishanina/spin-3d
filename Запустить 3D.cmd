@echo off
setlocal
cd /d "%~dp0Spin3D" || exit /b 1
title SPIN 3D
set "PYTHONUTF8=1"
if exist "C:\msys64\ucrt64\bin\gcc.exe" set "PATH=C:\msys64\ucrt64\bin;%PATH%"
set "MODE="
if /i "%~1"=="--no-browser" set "MODE=--no-browser"
python --version >nul 2>&1
if errorlevel 1 (
  py -3 server.py %MODE%
) else (
  python server.py %MODE%
)
if errorlevel 1 pause
