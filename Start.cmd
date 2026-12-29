@echo off
rem Opens the viewer. With Node.js (in the runtime folder, or installed) it can also convert files. Without it, it only views.
if not exist "%~dp0server.js" goto zip
if not exist "%~dp0app\index.html" goto zip
set "NODE=%~dp0runtime\node.exe"
if exist "%NODE%" goto run
set "NODE="
for %%N in (node.exe) do set "NODE=%%~$PATH:N"
if not defined NODE goto view
rem An installed Node.js that is too old cannot run the converter
"%NODE%" -e "process.exit(+(+process.versions.node.split('.')[0]<20))" || goto view
:run
start "Freo (this closes by itself)" /min "%NODE%" "%~dp0server.js"
exit /b
:view
set "P=%~dp0app/index.html"
set "P=%P:\=/%"
reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe" >nul 2>&1 && start "" msedge --app="file:///%P%" --window-size=1500,950 || start "" "%~dp0app\index.html"
exit /b
:zip
echo.
echo   Some files are missing. If you opened this inside the zip file, extract the zip first:
echo   right-click it, choose Extract All, then run Start.cmd in the new folder.
echo.
pause
