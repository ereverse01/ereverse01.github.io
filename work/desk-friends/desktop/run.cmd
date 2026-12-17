@echo off
rem 개발용으로 바로 실행 (처음엔 부품을 내려받느라 몇 분 걸립니다)
cd /d "%~dp0"
if not exist node_modules call npm install || exit /b 1
call npm start
