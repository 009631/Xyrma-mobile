@echo off
chcp 65001 >nul
if not exist "%~dp0game\index.html" goto nopage
start "" powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0server.ps1"
exit /b
:nopage
echo Сначала распакуйте архив: правой кнопкой - "Извлечь все", затем запустите Play.bat из распакованной папки.
pause
