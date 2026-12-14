@echo off
setlocal EnableExtensions
title TripWeaver Norway
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
node -e "process.exit(Number(process.versions.node.split('.')[0]) === 24 ? 0 : 1)" >nul 2>nul
if errorlevel 1 goto nonode
echo Starting TripWeaver Norway. Keep this window open while using the app.
node "%~dp0server\server.js" --open
set "EXITCODE=%ERRORLEVEL%"
if not "%EXITCODE%"=="0" pause
exit /b %EXITCODE%
:nonode
echo Install Node.js 24 LTS from https://nodejs.org/ and reopen this file.
echo Node.js 24 is the declared runtime for this project.
pause
exit /b 1
