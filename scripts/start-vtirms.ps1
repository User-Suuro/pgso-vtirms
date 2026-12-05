<#
.SYNOPSIS
  One-click launcher for PGSO-VTIRMS on the PGSO host workstation.
  1) Ensures XAMPP MySQL is running on port 3306
  2) Checks GitHub (origin/main) for new updates -> backs up DB, pulls, installs, builds
  3) Ensures Tailscale Funnel is active on port 3000
  4) Starts Next.js production server (bun run start)
#>

param(
  [switch]$SkipUpdateCheck
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

$Host.UI.RawUI.WindowTitle = "PGSO-VTIRMS Server"

function Write-Step($msg) {
  Write-Host "`n==> $msg" -ForegroundColor Cyan
}

function Test-TcpPort($port) {
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $iar = $client.BeginConnect("127.0.0.1", $port, $null, $null)
    $ok = $iar.AsyncWaitHandle.WaitOne(800, $false)
    if ($ok -and $client.Connected) {
      $client.EndConnect($iar)
      $client.Close()
      return $true
    }
    $client.Close()
  } catch {}
  return $false
}

function Load-DotEnv {
  $envPath = Join-Path $ProjectRoot ".env"
  $map = @{}
  if (Test-Path $envPath) {
    Get-Content $envPath | ForEach-Object {
      $line = $_.Trim()
      if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
        $idx = $line.IndexOf("=")
        $k = $line.Substring(0, $idx).Trim()
        $v = $line.Substring($idx + 1).Trim().Trim('"').Trim("'")
        $map[$k] = $v
      }
    }
  }
  return $map
}

function Backup-Database {
  $mysqldump = "C:\xampp\mysql\bin\mysqldump.exe"
  if (-not (Test-Path $mysqldump)) {
    Write-Host "    (Skipping DB backup: mysqldump.exe not found at $mysqldump)" -ForegroundColor DarkGray
    return
  }
  $envMap = Load-DotEnv
  $dbName = if ($envMap["SQL_DB"]) { $envMap["SQL_DB"] } else { "pgso_vtirms" }
  $dbUser = if ($envMap["SQL_USER"]) { $envMap["SQL_USER"] } else { "root" }
  $dbPass = if ($envMap["SQL_PASS"]) { $envMap["SQL_PASS"] } else { "" }

  $backupDir = Join-Path $ProjectRoot "backups"
  if (-not (Test-Path $backupDir)) { New-Item -ItemType Directory -Path $backupDir | Out-Null }
  $stamp = Get-Date -Format "yyyy-MM-dd_HHmmss"
  $outFile = Join-Path $backupDir "${dbName}_${stamp}.sql"

  $argsList = @("-u", $dbUser)
  if ($dbPass) { $argsList += "-p$dbPass" }
  $argsList += @("--single-transaction", "--routines", "--triggers", $dbName)

  try {
    & $mysqldump @argsList | Out-File -FilePath $outFile -Encoding utf8
    Write-Host "    Database backup saved: $outFile" -ForegroundColor Green
  } catch {
    Write-Host "    Warning: Database backup failed ($($_.Exception.Message)). Continuing..." -ForegroundColor Yellow
  }
}

Write-Host "============================================================" -ForegroundColor Blue
Write-Host "   PGSO-VTIRMS | Provincial Government of Camarines Norte   " -ForegroundColor White
Write-Host "============================================================" -ForegroundColor Blue

# 1. Start XAMPP MySQL if not already running
Write-Step "1/4 Checking MySQL database (port 3306)..."
if (-not (Test-TcpPort 3306)) {
  $svc = Get-Service -Name "mysql*" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($svc) {
    Write-Host "    Starting Windows MySQL service ($($svc.Name))..."
    try { Start-Service $svc.Name } catch {}
  }

  if (-not (Test-TcpPort 3306)) {
    $mysqld = "C:\xampp\mysql\bin\mysqld.exe"
    $myIni  = "C:\xampp\mysql\bin\my.ini"
    if (Test-Path $mysqld) {
      Write-Host "    Starting XAMPP MySQL in background..."
      Start-Process -FilePath $mysqld -ArgumentList "--defaults-file=`"$myIni`" --standalone" -WindowStyle Hidden
    } else {
      Write-Host "    ERROR: MySQL is not running and XAMPP was not found at $mysqld." -ForegroundColor Red
      Write-Host "    Please start MySQL in XAMPP Control Panel, then run this shortcut again." -ForegroundColor Yellow
      Read-Host "Press Enter to exit"
      exit 1
    }
  }

  $waited = 0
  while (-not (Test-TcpPort 3306) -and $waited -lt 20) {
    Start-Sleep -Seconds 1
    $waited++
  }

  if (-not (Test-TcpPort 3306)) {
    Write-Host "    ERROR: MySQL did not respond on port 3306 after 20 seconds." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
  }
}
Write-Host "    MySQL is running on 127.0.0.1:3306." -ForegroundColor Green

# 2. Check GitHub for updates
$needsBuild = -not (Test-Path (Join-Path $ProjectRoot ".next\BUILD_ID"))

if (-not $SkipUpdateCheck) {
  Write-Step "2/4 Checking GitHub for new updates..."
  try {
    git fetch origin main --quiet 2>$null
    $localSha  = (git rev-parse HEAD 2>$null).Trim()
    $remoteSha = (git rev-parse origin/main 2>$null).Trim()

    if ($localSha -and $remoteSha -and ($localSha -ne $remoteSha)) {
      Write-Host "    New update found on GitHub! Backing up database and updating..." -ForegroundColor Yellow
      Backup-Database
      git pull origin main
      if ($LASTEXITCODE -ne 0) {
        Write-Host "    Warning: git pull encountered an issue. Starting current local version..." -ForegroundColor Yellow
      } else {
        Write-Host "    Installing updated packages (bun install)..."
        bun install
        $needsBuild = $true
      }
    } else {
      Write-Host "    Already up to date with GitHub." -ForegroundColor Green
    }
  } catch {
    Write-Host "    Offline or GitHub unreachable — starting local installed version." -ForegroundColor Yellow
  }
}

if (Test-Path (Join-Path $ProjectRoot "scripts\add-trip-ticket-doc-columns.ts")) {
  Write-Host "    Checking document columns in MySQL..." -ForegroundColor DarkGray
  bun run scripts/add-trip-ticket-doc-columns.ts
}

if ($needsBuild) {
  Write-Step "Building production bundle (bun run build)..."
  bun run build
  if ($LASTEXITCODE -ne 0) {
    Write-Host "    ERROR: Production build failed. Check the messages above." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
  }
}

# 3. Ensure Tailscale Funnel is active on port 3000
Write-Step "3/4 Checking Tailscale Funnel (HTTPS public access)..."
$tsCmd = Get-Command tailscale -ErrorAction SilentlyContinue
if ($tsCmd) {
  try {
    & tailscale funnel --bg 3000 | Out-Null
    Write-Host "    Tailscale Funnel is active on port 3000." -ForegroundColor Green
    $funnelInfo = (& tailscale funnel status 2>$null | Select-String -Pattern "https://" | Select-Object -First 1)
    if ($funnelInfo) {
      Write-Host "    Public HTTPS URL: $($funnelInfo.Line.Trim())" -ForegroundColor Green
    }
  } catch {
    Write-Host "    Warning: Could not configure Tailscale Funnel automatically. Ensure Tailscale is signed in." -ForegroundColor Yellow
  }
} else {
  Write-Host "    Tailscale CLI not found — running locally on http://localhost:3000 only." -ForegroundColor Yellow
}

# 4. Start Next.js production server
Write-Step "4/4 Starting PGSO-VTIRMS Production Server..."
if (Test-TcpPort 3000) {
  Write-Host "    PGSO-VTIRMS is already running on http://localhost:3000!" -ForegroundColor Green
  Write-Host "    To restart with updates, double-click 'Update PGSO-VTIRMS' on the Desktop." -ForegroundColor DarkGray
  Read-Host "Press Enter to close this window"
  exit 0
}

Write-Host ""
Write-Host "  PGSO-VTIRMS IS ONLINE — KEEP THIS WINDOW MINIMIZED (DO NOT CLOSE)" -ForegroundColor Green
Write-Host "  Local URL:  http://localhost:3000" -ForegroundColor White
Write-Host ""

bun run start
