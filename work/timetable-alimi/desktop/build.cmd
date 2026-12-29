@echo off
rem Build TimetableAlimi.exe with the C# compiler that ships with Windows (.NET Framework 4).
rem lib\ holds Microsoft.Web.WebView2.Core.dll, Microsoft.Web.WebView2.WinForms.dll (NuGet Microsoft.Web.WebView2 1.0.2903.40, lib\net462)
rem and WebView2Loader.dll (runtimes\win-x64\native). The same files are inside ..\download\TimetableAlimi.zip.
cd /d "%~dp0"
if not exist bin mkdir bin
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 ^
  /win32icon:app.ico /out:bin\TimetableAlimi.exe ^
  /r:lib\Microsoft.Web.WebView2.Core.dll /r:lib\Microsoft.Web.WebView2.WinForms.dll ^
  /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.IO.Compression.dll TimetableAlimi.cs || exit /b 1
copy /y lib\*.dll bin\ >nul
copy /y app.ico bin\ >nul
copy /y TimetableAlimi.exe.config bin\ >nul
echo Build OK: bin\TimetableAlimi.exe
