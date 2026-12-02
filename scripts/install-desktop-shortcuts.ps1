<#
.SYNOPSIS
  One-time workstation setup helper for the PGSO host PC.
  Creates two user-friendly Desktop shortcuts:
    1) "Start PGSO-VTIRMS Server"
    2) "Update PGSO-VTIRMS"
  Pass -AutoStart to also register Windows login auto-start via Task Scheduler.
#>

param(
  [switch]$AutoStart
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$Desktop = [Environment]::GetFolderPath("Desktop")
$WshShell = New-Object -ComObject WScript.Shell

function New-DesktopShortcut($Name, $ScriptFile, $Description) {
  $lnkPath = Join-Path $Desktop "$Name.lnk"
  $shortcut = $WshShell.CreateShortcut($lnkPath)
  $shortcut.TargetPath = "powershell.exe"
  $shortcut.Arguments = "-ExecutionPolicy Bypass -NoProfile -File `"$ScriptFile`""
  $shortcut.WorkingDirectory = $ProjectRoot
  $shortcut.Description = $Description
  $shortcut.WindowStyle = 1

  $icoPath = Join-Path $ProjectRoot "public\favicon.ico"
  if (Test-Path $icoPath) {
    $shortcut.IconLocation = "$icoPath,0"
  }
  $shortcut.Save()
  Write-Host "  Created shortcut: $lnkPath" -ForegroundColor Green
}

Write-Host "`nCreating PGSO-VTIRMS Desktop Shortcuts..." -ForegroundColor Cyan
New-DesktopShortcut `
  -Name "Start PGSO-VTIRMS Server" `
  -ScriptFile (Join-Path $PSScriptRoot "start-vtirms.ps1") `
  -Description "Starts MySQL, checks GitHub for updates, enables Tailscale Funnel, and launches PGSO-VTIRMS."

New-DesktopShortcut `
  -Name "Update PGSO-VTIRMS" `
  -ScriptFile (Join-Path $PSScriptRoot "update-vtirms.ps1") `
  -Description "Stops server, pulls latest updates from GitHub, rebuilds, and restarts PGSO-VTIRMS."

if ($AutoStart) {
  Write-Host "`nRegistering Windows Login Auto-Start Task..." -ForegroundColor Cyan
  $taskName = "PGSO-VTIRMS-AutoStart"
  $startScript = Join-Path $PSScriptRoot "start-vtirms.ps1"
  $action = New-ScheduledTaskAction `
    -Execute "powershell.exe" `
    -Argument "-ExecutionPolicy Bypass -NoProfile -WindowStyle Minimized -File `"$startScript`"" `
    -WorkingDirectory $ProjectRoot
  $trigger = New-ScheduledTaskTrigger -AtLogOn
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable

  Register-ScheduledTask `
    -TaskName $taskName `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Description "Automatically starts PGSO-VTIRMS server, MySQL, and Tailscale Funnel at Windows login." `
    -Force | Out-Null

  Write-Host "  Registered scheduled task: $taskName" -ForegroundColor Green
}

Write-Host "`nSetup complete! PGSO staff can now double-click 'Start PGSO-VTIRMS Server' on the Desktop." -ForegroundColor Green
