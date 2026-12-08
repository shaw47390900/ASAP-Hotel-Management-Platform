# ASAP Asset Management Platform — Windows PowerShell start script
# Starts C# LeadsApi (:5011) and Next.js web UI (:3000).

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

$env:DATA_ROOT = Join-Path $Root "data"
$env:LEADS_API_URL = "http://localhost:5011"
$env:ASPNETCORE_ENVIRONMENT = "Development"

Write-Host ""
Write-Host "============================================"
Write-Host " ASAP Asset Management Platform - starting"
Write-Host "============================================"
Write-Host " Repo: $Root"
Write-Host " Data: $($env:DATA_ROOT)"
Write-Host ""

function Assert-Command([string]$Name, [string]$Hint) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "$Name not found. $Hint"
  }
}

Assert-Command "dotnet" "Install .NET SDK from https://dotnet.microsoft.com/download"
Assert-Command "node" "Install Node.js 20+ from https://nodejs.org/"

if (-not (Get-Command "pnpm" -ErrorAction SilentlyContinue)) {
  Write-Host "[INFO] Enabling pnpm via corepack..."
  corepack enable
  corepack prepare pnpm@9.15.0 --activate
  Assert-Command "pnpm" "Run: npm install -g pnpm"
}

if (-not (Test-Path (Join-Path $Root "node_modules"))) {
  Write-Host "[INFO] Installing JS dependencies (pnpm install)..."
  pnpm install
}

$webEnv = Join-Path $Root "apps\web\.env.local"
$example = Join-Path $Root ".env.example"
if (-not (Test-Path $webEnv) -and (Test-Path $example)) {
  Write-Host "[INFO] Creating apps\web\.env.local from .env.example"
  Copy-Item $example $webEnv
}

Write-Host "[INFO] Starting LeadsApi on http://localhost:5011"
Start-Process powershell -WorkingDirectory (Join-Path $Root "apps\LeadsApi") -ArgumentList @(
  "-NoExit",
  "-Command",
  "`$env:DATA_ROOT='$($env:DATA_ROOT)'; `$env:ASPNETCORE_ENVIRONMENT='Development'; if (`$env:TICKETMASTER_API_KEY) { `$env:TICKETMASTER_API_KEY=`$env:TICKETMASTER_API_KEY }; dotnet run --launch-profile http"
)

Start-Sleep -Seconds 3

Write-Host "[INFO] Starting Web UI on http://localhost:3000"
Start-Process powershell -WorkingDirectory $Root -ArgumentList @(
  "-NoExit",
  "-Command",
  "`$env:LEADS_API_URL='$($env:LEADS_API_URL)'; `$env:DATA_ROOT='$($env:DATA_ROOT)'; if (`$env:GOOGLE_PLACES_API_KEY) { `$env:GOOGLE_PLACES_API_KEY=`$env:GOOGLE_PLACES_API_KEY }; pnpm --filter @ahm/web exec next dev -p 3000"
)

Write-Host ""
Write-Host "============================================"
Write-Host " Open in browser:"
Write-Host "   UI:  http://localhost:3000"
Write-Host "   API: http://localhost:5011/api/health"
Write-Host ""
Write-Host " Optional before start:"
Write-Host "   `$env:TICKETMASTER_API_KEY='...'"
Write-Host "   `$env:GOOGLE_PLACES_API_KEY='...'"
Write-Host ""
Write-Host " Close the two new PowerShell windows to stop."
Write-Host "============================================"
