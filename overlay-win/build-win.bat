@echo off
setlocal enabledelayedexpansion

where dotnet >nul 2>&1
if errorlevel 1 (
  echo [ERROR] .NET 8 SDK ^(dotnet^) is not installed.
  echo Download .NET 8 Desktop SDK from: https://dotnet.microsoft.com/download/dotnet/8.0
  exit /b 1
)

if not exist "%~dp0Assets\snow-village.html" (
  echo [ERROR] Missing Assets\snow-village.html. Run "npm run build:all" first.
  exit /b 1
)

set "SELF_CONTAINED=false"
if /i "%~1"=="standalone" set "SELF_CONTAINED=true"

echo Building XmasOverlay.exe ^(self-contained=%SELF_CONTAINED%^) ...
dotnet publish "%~dp0XmasOverlay.csproj" -c Release -r win-x64 --self-contained %SELF_CONTAINED% -p:PublishSingleFile=true -o "%~dp0publish"

if errorlevel 1 (
  echo [ERROR] dotnet publish failed.
  exit /b 1
)

echo.
echo Built successfully: "%~dp0publish\XmasOverlay.exe"
echo Run it to place the transparent pixel-art snow village over Antigravity!
