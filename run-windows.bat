@echo off
title Smart Cal Windows Launcher
cd /d "%~dp0"
if not exist "node_modules" (
  echo Installing dependencies for Smart Cal Windows...
  call npm install
)
call npm start
