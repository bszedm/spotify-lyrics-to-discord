@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
if exist "%~dp0node.exe" ( "%~dp0node.exe" start.cjs ) else ( node start.cjs )
pause
