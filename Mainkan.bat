@echo off
title If Deck - server (tutup jendela ini untuk berhenti)
cd /d "%~dp0"
echo.
echo   IF DECK: Conditional Sentences
echo   Buka di browser:  http://localhost:8805
echo   (Jangan buka alamat http://[::]:8805 - itu tidak bisa dibuka di Windows.)
echo   Tutup jendela ini untuk menghentikan game.
echo.
start "" http://localhost:8805
where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server 8805 --bind 127.0.0.1
) else (
  py -m http.server 8805 --bind 127.0.0.1
)
pause
