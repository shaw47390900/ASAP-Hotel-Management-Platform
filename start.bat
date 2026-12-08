@echo off
setlocal EnableExtensions

REM ASAP Asset Management Platform — Windows start script
REM Starts C# LeadsApi (:5011) and Next.js web UI (:3000) in separate windows.

cd /d "%~dp0"
set "ROOT=%CD%"
set "DATA_ROOT=%ROOT%\data"
set "LEADS_API_URL=http://localhost:5011"
set "ASPNETCORE_ENVIRONMENT=Development"

echo.
echo ============================================
echo  ASAP Asset Management Platform - starting
echo ============================================
echo  Repo: %ROOT%
echo  Data: %DATA_ROOT%
echo.

where dotnet >nul 2>&1
if errorlevel 1 (
  echo [ERROR] dotnet not found. Install .NET SDK 8+ from https://dotnet.microsoft.com/download
  goto :fail
)

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] node not found. Install Node.js 20+ from https://nodejs.org/
  goto :fail
)

where pnpm >nul 2>&1
if errorlevel 1 (
  echo [INFO] pnpm not found. Enabling via corepack...
  call corepack enable
  call corepack prepare pnpm@9.15.0 --activate
  where pnpm >nul 2>&1
  if errorlevel 1 (
    echo [ERROR] Could not enable pnpm. Run: npm install -g pnpm
    goto :fail
  )
)

if not exist "%ROOT%\node_modules\" (
  echo [INFO] Installing JS dependencies ^(pnpm install^)...
  call pnpm install
  if errorlevel 1 (
    echo [ERROR] pnpm install failed.
    goto :fail
  )
)

if not exist "%ROOT%\apps\web\.env.local" (
  if exist "%ROOT%\.env.example" (
    echo [INFO] Creating apps\web\.env.local from .env.example
    copy /Y "%ROOT%\.env.example" "%ROOT%\apps\web\.env.local" >nul
  )
)

echo [INFO] Starting LeadsApi on http://localhost:5011
start "ASAP LeadsApi" /D "%ROOT%\apps\LeadsApi" cmd /k "dotnet run --launch-profile http"

timeout /t 3 /nobreak >nul

echo [INFO] Starting Web UI on http://localhost:3000
start "ASAP Web" /D "%ROOT%" cmd /k "pnpm --filter @ahm/web exec next dev -p 3000"

echo.
echo ============================================
echo  Open in browser:
echo    UI:  http://localhost:3000
echo    API: http://localhost:5011/api/health
echo.
echo  Optional env vars before running:
echo    set TICKETMASTER_API_KEY=...
echo    set GOOGLE_PLACES_API_KEY=...
echo.
echo  Close the two new terminal windows to stop.
echo ============================================
echo.
goto :eof

:fail
echo.
pause
exit /b 1
