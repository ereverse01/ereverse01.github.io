@echo off
rem Build MyEmoticon.exe with the C# compiler that ships with Windows (.NET Framework 4). No extra DLL needed.
cd /d "%~dp0"
if not exist bin mkdir bin
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 ^
  /win32icon:app.ico /out:bin\MyEmoticon.exe ^
  /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.VisualBasic.dll MyEmoticon.cs || exit /b 1
echo Build OK: bin\MyEmoticon.exe
