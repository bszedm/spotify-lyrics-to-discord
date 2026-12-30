@echo off
setlocal
cd /d "%~dp0"
node --check start.cjs || exit /b 1
node test.cjs || exit /b 1
node cache-test.cjs || exit /b 1
node mode-test.cjs || exit /b 1
node planner-test.cjs || exit /b 1
node timing-test.cjs || exit /b 1
call Build.cmd
exit /b %errorlevel%
