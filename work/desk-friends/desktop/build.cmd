@echo off
rem dist\DeskFriends-win32-x64\DeskFriends.exe 를 만든다 (Node.js 필요)
cd /d "%~dp0"
call npm install || exit /b 1
call npm run build || exit /b 1
echo.
echo 완성: dist\DeskFriends-win32-x64\DeskFriends.exe
pause
