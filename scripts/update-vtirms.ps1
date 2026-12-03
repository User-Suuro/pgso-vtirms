<#
.SYNOPSIS
  One-click updater for PGSO-VTIRMS on the PGSO host workstation.
  Stops the running server on port 3000, backs up MySQL, pulls latest main
  from GitHub, installs dependencies, rebuilds, and restarts the server.
#>

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

$Host.UI.RawUI.WindowTitle = "Updating PGSO-VTIRMS..."

Write-Host "============================================================" -ForegroundColor Blue
Write-Host "   PGSO-VTIRMS | Safe One-Click Update from GitHub          " -ForegroundColor White
Write-Host "============================================================" -ForegroundColor Blue

# 1. Stop any process currently listening on port 3000
Write-Host "`n==> 1/3 Stopping running PGSO-VTIRMS server (if active)..." -ForegroundColor Cyan
try {
  $conns = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
  foreach ($conn in $conns) {
    if ($conn.OwningProcess -gt 0) {
      Write-Host "    Stopping PID $($conn.OwningProcess)..."
      Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue
    }
  }
  Start-Sleep -Seconds 2
} catch {
  Write-Host "    No active server found on port 3000." -ForegroundColor DarkGray
}

# 2. Force pull & rebuild via start-vtirms.ps1 (which automatically backs up DB first)
Write-Host "`n==> 2/3 Pulling latest code and rebuilding..." -ForegroundColor Cyan
git fetch origin main
git pull origin main
if ($LASTEXITCODE -ne 0) {
  Write-Host "    ERROR: git pull failed. Please check internet connection or local changes." -ForegroundColor Red
  Read-Host "Press Enter to exit"
  exit 1
}

bun install
if (Test-Path (Join-Path $ProjectRoot "scripts\add-trip-ticket-doc-columns.ts")) {
  bun run scripts/add-trip-ticket-doc-columns.ts
}
bun run build
if ($LASTEXITCODE -ne 0) {
  Write-Host "    ERROR: Build failed." -ForegroundColor Red
  Read-Host "Press Enter to exit"
  exit 1
}

# 3. Relaunch server
Write-Host "`n==> 3/3 Launching updated PGSO-VTIRMS server..." -ForegroundColor Cyan
& (Join-Path $PSScriptRoot "start-vtirms.ps1") -SkipUpdateCheck
