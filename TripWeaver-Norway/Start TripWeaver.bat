@echo off
setlocal EnableExtensions
title TripWeaver Norway
cd /d "%~dp0"

rem Use the Node.js that ships with the app, or an installed Node.js 18 or newer.
set "NODE_EXE="
if exist "%~dp0runtime\node.exe" set "NODE_EXE=%~dp0runtime\node.exe"
if defined NODE_EXE goto run

where node >nul 2>nul
if errorlevel 1 goto nonode
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 18 ? 0 : 1)" >nul 2>nul
if errorlevel 1 goto nonode
set "NODE_EXE=node"

:run
echo.
echo  Starting TripWeaver Norway. Your browser opens in a moment.
echo  Keep this window open while you use the app. Close it to stop.
"%NODE_EXE%" "%~dp0server\server.js" --open
if errorlevel 1 (
  echo.
  echo  TripWeaver stopped with an error. Read the message above.
  pause
)
endlocal
exit /b 0

:nonode
echo.
echo  TripWeaver needs Node.js 18 or newer.
echo  The bundled copy in the runtime folder is missing. Install the LTS version
echo  from https://nodejs.org and start this file again.
echo.
pause
endlocal
exit /b 1
