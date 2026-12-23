@echo off
setlocal
cd /d "%~dp0"
title CanopyLoop local development
set "PORT=4173"
set "APP_ORIGIN=http://127.0.0.1:4173"
set "NODE_ENV=development"
where node.exe >nul 2>&1
if errorlevel 1 (
    echo This project requires Node.js 22.14 or newer. Install a current Node.js LTS from https://nodejs.org and run this launcher again.
    pause
    exit /b 1
)
if not exist "node_modules\vite\bin\vite.js" (
    echo Installing project dependencies for the first run...
    call npm install
    if errorlevel 1 (pause & exit /b 1)
)
echo Keep this window open while using CanopyLoop.
echo Open http://127.0.0.1:4173 in your browser. Press Ctrl+C to stop.
call npm run dev
if errorlevel 1 pause
