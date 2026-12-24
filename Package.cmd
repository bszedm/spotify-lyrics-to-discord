@echo off
setlocal
cd /d "%~dp0"
call Build.cmd
if errorlevel 1 exit /b 1
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /out:Sorjel-Setup.exe /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:Microsoft.CSharp.dll /resource:SorjelAuto.exe /resource:bridge.cjs /resource:sorjel.js /resource:start.cjs /resource:Start.cmd /resource:README.md /resource:README.hu.md Setup.cs
exit /b %errorlevel%
