@echo off
setlocal EnableExtensions
title PGSO-VTIRMS Launcher
cd /d "%~dp0"

:: ============================================================================
:: PGSO-VTIRMS Launcher (GitHub Update + XAMPP + Tailscale Funnel + Next.js)
:: ============================================================================
:: Usage:
::   start-vtirms.bat                Update check, XAMPP, Drizzle, Funnel, start
::   start-vtirms.bat --skip-update  Skip GitHub update check
::   start-vtirms.bat --skip-db-check Skip Drizzle schema check
::   start-vtirms.bat --sync-db      Run bunx drizzle-kit push before starting
::   start-vtirms.bat --rebuild      Force a fresh Next.js production build
::   start-vtirms.bat --dev          Run Next.js dev server (no prod build)
::   start-vtirms.bat --no-funnel    Skip Tailscale Funnel setup
::   start-vtirms.bat --no-apache    Skip starting XAMPP Apache (MySQL still starts)
::   start-vtirms.bat --help         Show this help message
:: ============================================================================

set "SKIP_UPDATE=0"
set "SKIP_DB_CHECK=0"
set "SYNC_DB=0"
set "FORCE_REBUILD=0"
set "DEV_MODE=0"
set "NO_FUNNEL=0"
set "NO_APACHE=0"
set "PROJECT_UPDATED=0"
set "PREV_SHA="
set "APP_PORT=3000"
set "SQL_SERVER=127.0.0.1"
set "SQL_PORT=3306"
set "SQL_DB=pgso_vtirms"
set "DB_REACHABLE=0"
set "FUNNEL_URL="
set "APACHE_STATUS=Skipped"
set "MYSQL_STATUS=Skipped"
if not defined XAMPP_DIR set "XAMPP_DIR="

if /I "%~1"=="--help" goto :show_help
if /I "%~1"=="-h" goto :show_help
if /I "%~1"=="/?" goto :show_help

:parse_args
if "%~1"=="" goto :args_done
if /I "%~1"=="--skip-update" set "SKIP_UPDATE=1"
if /I "%~1"=="--skip-db-check" set "SKIP_DB_CHECK=1"
if /I "%~1"=="--sync-db" set "SYNC_DB=1"
if /I "%~1"=="--rebuild" set "FORCE_REBUILD=1"
if /I "%~1"=="--dev" set "DEV_MODE=1"
if /I "%~1"=="--no-funnel" set "NO_FUNNEL=1"
if /I "%~1"=="--no-apache" set "NO_APACHE=1"
if /I "%~1"=="--post-update" (
  set "PROJECT_UPDATED=1"
  set "SKIP_UPDATE=1"
  set "PREV_SHA=%~2"
  shift
)
shift
goto :parse_args
:args_done

:: Ensure standard Windows tool locations are on PATH (including elevated runs)
where git >nul 2>&1
if errorlevel 1 if exist "C:\Program Files\Git\cmd\git.exe" set "PATH=C:\Program Files\Git\cmd;%PATH%"
where git >nul 2>&1
if errorlevel 1 if exist "C:\Program Files (x86)\Git\cmd\git.exe" set "PATH=C:\Program Files (x86)\Git\cmd;%PATH%"
where git >nul 2>&1
if errorlevel 1 if exist "%LOCALAPPDATA%\Programs\Git\cmd\git.exe" set "PATH=%LOCALAPPDATA%\Programs\Git\cmd;%PATH%"

where bun >nul 2>&1
if errorlevel 1 if exist "%USERPROFILE%\.bun\bin\bun.exe" set "PATH=%USERPROFILE%\.bun\bin;%PATH%"
where bun >nul 2>&1
if errorlevel 1 if defined BUN_INSTALL if exist "%BUN_INSTALL%\bin\bun.exe" set "PATH=%BUN_INSTALL%\bin;%PATH%"

where node >nul 2>&1
if errorlevel 1 if exist "C:\Program Files\nodejs\node.exe" set "PATH=C:\Program Files\nodejs;%PATH%"
where node >nul 2>&1
if errorlevel 1 if exist "C:\Program Files (x86)\nodejs\node.exe" set "PATH=C:\Program Files (x86)\nodejs;%PATH%"

where tailscale >nul 2>&1
if errorlevel 1 if exist "C:\Program Files\Tailscale\tailscale.exe" set "PATH=C:\Program Files\Tailscale;%PATH%"
where tailscale >nul 2>&1
if errorlevel 1 if exist "C:\Program Files (x86)\Tailscale\tailscale.exe" set "PATH=C:\Program Files (x86)\Tailscale;%PATH%"

echo.
echo PGSO-VTIRMS Launcher
echo.

where bun >nul 2>&1
if errorlevel 1 (
  call :log_error "Bun is not installed or not found on PATH (https://bun.sh)."
  pause
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 call :log_warn "Node.js not found on PATH. Next.js tooling may require Node.js LTS."

if exist ".env" (
  for /f "usebackq tokens=1,2 delims==" %%A in (`findstr /R /I "^PORT= ^SQL_SERVER= ^SQL_PORT= ^SQL_DB=" ".env" 2^>nul`) do (
    for /f "tokens=1 delims=# " %%C in ("%%~B") do (
      if /I "%%A"=="PORT" set "APP_PORT=%%C"
      if /I "%%A"=="SQL_SERVER" set "SQL_SERVER=%%C"
      if /I "%%A"=="SQL_PORT" set "SQL_PORT=%%C"
      if /I "%%A"=="SQL_DB" set "SQL_DB=%%C"
    )
  )
  for /f "usebackq tokens=1,2 delims==" %%A in (`findstr /R /I "^XAMPP_DIR=" ".env" 2^>nul`) do (
    for /f "tokens=1 delims=#" %%C in ("%%~B") do (
      if /I "%%A"=="XAMPP_DIR" if not "%%~C"=="" set "XAMPP_DIR=%%~C"
    )
  )
) else (
  call :log_warn ".env file missing in %CD% (see docs\PGSO-VTIRMS-Setup-Guide.md)."
)

if "%XAMPP_DIR%"=="" (
  if exist "C:\Program Files\xampp\mysql\bin\mysqld.exe" set "XAMPP_DIR=C:\Program Files\xampp"
  if exist "E:\xampp\mysql\bin\mysqld.exe" set "XAMPP_DIR=E:\xampp"
  if exist "D:\xampp\mysql\bin\mysqld.exe" set "XAMPP_DIR=D:\xampp"
  if exist "C:\xampp\mysql\bin\mysqld.exe" set "XAMPP_DIR=C:\xampp"
)
if "%XAMPP_DIR%"=="" set "XAMPP_DIR=C:\xampp"

:: ============================================================================
:: [1/6] GitHub Update Check
:: ============================================================================
if "%SKIP_UPDATE%"=="1" (
  echo [1/6] GitHub ...... Skipped
  goto :step_2_deps
)

where git >nul 2>&1
if errorlevel 1 (
  call :log_warn "Git not found on PATH. Skipping GitHub update check."
  goto :step_2_deps
)

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
  call :log_warn "Not a Git repository. Skipping GitHub update check."
  goto :step_2_deps
)

set "GIT_BRANCH="
for /f "delims=" %%B in ('git rev-parse --abbrev-ref HEAD 2^>nul') do set "GIT_BRANCH=%%B"
if "%GIT_BRANCH%"=="" goto :git_detached
if "%GIT_BRANCH%"=="HEAD" goto :git_detached

set "GIT_UPSTREAM="
for /f "delims=" %%U in ('git rev-parse --abbrev-ref --symbolic-full-name @{u} 2^>nul') do set "GIT_UPSTREAM=%%U"
if "%GIT_UPSTREAM%"=="" set "GIT_UPSTREAM=origin/%GIT_BRANCH%"

set "GIT_REMOTE=origin"
set "GIT_REMOTE_BRANCH=%GIT_BRANCH%"
for /f "tokens=1,* delims=/" %%R in ("%GIT_UPSTREAM%") do (
  set "GIT_REMOTE=%%R"
  set "GIT_REMOTE_BRANCH=%%S"
)

git fetch %GIT_REMOTE% --prune --quiet >nul 2>&1
if errorlevel 1 (
  call :log_warn "Could not reach GitHub (%GIT_UPSTREAM%). Starting local version."
  goto :step_2_deps
)

set "LOCAL_SHA="
set "REMOTE_SHA="
for /f "delims=" %%H in ('git rev-parse HEAD 2^>nul') do set "LOCAL_SHA=%%H"
for /f "delims=" %%H in ('git rev-parse %GIT_UPSTREAM% 2^>nul') do set "REMOTE_SHA=%%H"

if "%REMOTE_SHA%"=="" (
  call :log_warn "Remote ref %GIT_UPSTREAM% not found. Skipping update."
  goto :step_2_deps
)

if "%LOCAL_SHA%"=="%REMOTE_SHA%" (
  echo [1/6] GitHub ...... Up to date ^(%GIT_BRANCH%^)
  goto :step_2_deps
)

set "AHEAD_COUNT=0"
set "BEHIND_COUNT=0"
for /f "tokens=1,2" %%A in ('git rev-list --left-right --count HEAD...%GIT_UPSTREAM% 2^>nul') do (
  set "AHEAD_COUNT=%%A"
  set "BEHIND_COUNT=%%B"
)

if "%BEHIND_COUNT%"=="0" (
  echo [1/6] GitHub ...... Local ahead by %AHEAD_COUNT% commit^(s^)
  goto :step_2_deps
)

echo [1/6] GitHub ...... %BEHIND_COUNT% update^(s^) available:
git --no-pager log --oneline -n 10 HEAD..%GIT_UPSTREAM%
echo.

git pull --ff-only %GIT_REMOTE% %GIT_REMOTE_BRANCH%
if errorlevel 1 (
  echo.
  call :log_error "Git fast-forward pull failed (conflicting local edits or diverged branch)."
  echo        Run "git status" to inspect local changes.
  choice /C YN /M "Start the current local version without updating"
  if errorlevel 2 exit /b 1
  goto :step_2_deps
)

set "PROJECT_UPDATED=1"
set "PREV_SHA=%LOCAL_SHA%"
echo [1/6] GitHub ...... Updated to latest %GIT_REMOTE_BRANCH%

:: Reload safely if this launcher script itself was updated by git pull
git diff --name-only %LOCAL_SHA% HEAD 2>nul | findstr /I /X "%~nx0" >nul 2>&1
if not errorlevel 1 (
  echo        Reloading updated %~nx0...
  call "%~f0" --post-update "%LOCAL_SHA%" %*
  exit /b
)
goto :step_2_deps

:git_detached
call :log_warn "Repository is in detached HEAD state. Skipping GitHub update check."

:: ============================================================================
:: [2/6] Dependencies (bun install)
:: ============================================================================
:step_2_deps
if "%PROJECT_UPDATED%"=="1" (
  echo [2/6] Packages .... Installing updates...
  bun install
  if errorlevel 1 (
    call :log_error "bun install failed."
    pause
    exit /b 1
  )
  goto :step_3_db
)

if not exist "node_modules" (
  echo [2/6] Packages .... Installing dependencies...
  bun install
  if errorlevel 1 (
    call :log_error "bun install failed."
    pause
    exit /b 1
  )
  goto :step_3_db
)

echo [2/6] Packages .... Ready

:: ============================================================================
:: [3/6] XAMPP (Apache & MySQL)
:: ============================================================================
:step_3_db
:: --- Apache ---
if "%NO_APACHE%"=="1" (
  set "APACHE_STATUS=Skipped"
  goto :check_mysql
)

tasklist /FI "IMAGENAME eq httpd.exe" 2>nul | findstr /I "httpd.exe" >nul 2>&1
if not errorlevel 1 (
  set "APACHE_STATUS=Running"
  goto :check_mysql
)

sc query Apache2.4 >nul 2>&1
if not errorlevel 1 net start Apache2.4 >nul 2>&1
sc query apache >nul 2>&1
if not errorlevel 1 net start apache >nul 2>&1

tasklist /FI "IMAGENAME eq httpd.exe" 2>nul | findstr /I "httpd.exe" >nul 2>&1
if not errorlevel 1 (
  set "APACHE_STATUS=Running"
  goto :check_mysql
)

if not exist "%XAMPP_DIR%\apache\bin\httpd.exe" (
  set "APACHE_STATUS=Not found"
  call :log_warn "XAMPP Apache not found at %XAMPP_DIR%\apache\bin\httpd.exe."
  goto :check_mysql
)

start "XAMPP Apache" /min /D "%XAMPP_DIR%" "%XAMPP_DIR%\apache\bin\httpd.exe"
set /a APACHE_WAIT=0
:wait_apache_loop
tasklist /FI "IMAGENAME eq httpd.exe" 2>nul | findstr /I "httpd.exe" >nul 2>&1
if not errorlevel 1 (
  ping -n 2 127.0.0.1 >nul
  tasklist /FI "IMAGENAME eq httpd.exe" 2>nul | findstr /I "httpd.exe" >nul 2>&1
  if not errorlevel 1 (
    set "APACHE_STATUS=Running"
    goto :check_mysql
  )
)
if %APACHE_WAIT% GEQ 6 (
  set "APACHE_STATUS=Failed"
  call :log_warn "XAMPP Apache failed to stay running (possible port 80/443 conflict)."
  goto :check_mysql
)
set /a APACHE_WAIT+=1
ping -n 2 127.0.0.1 >nul
goto :wait_apache_loop

:: --- MySQL ---
:check_mysql
set "IS_LOCAL_DB=0"
if /I "%SQL_SERVER%"=="127.0.0.1" set "IS_LOCAL_DB=1"
if /I "%SQL_SERVER%"=="localhost" set "IS_LOCAL_DB=1"

if "%IS_LOCAL_DB%"=="0" (
  set "MYSQL_STATUS=Remote (%SQL_SERVER%:%SQL_PORT%)"
  set "DB_REACHABLE=1"
  goto :print_xampp_summary
)

netstat -ano | findstr /C:":%SQL_PORT% " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
  set "MYSQL_STATUS=Running (%SQL_SERVER%:%SQL_PORT%)"
  set "DB_REACHABLE=1"
  goto :print_xampp_summary
)

sc query mysql >nul 2>&1
if not errorlevel 1 net start mysql >nul 2>&1

netstat -ano | findstr /C:":%SQL_PORT% " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
  set "MYSQL_STATUS=Running (%SQL_SERVER%:%SQL_PORT%)"
  set "DB_REACHABLE=1"
  goto :print_xampp_summary
)

if not exist "%XAMPP_DIR%\mysql\bin\mysqld.exe" (
  set "MYSQL_STATUS=Not found"
  call :log_error "XAMPP MySQL not found at %XAMPP_DIR%\mysql\bin\mysqld.exe."
  goto :print_xampp_summary
)

if exist "%XAMPP_DIR%\mysql\bin\my.ini" (
  start "XAMPP MySQL" /min /D "%XAMPP_DIR%" "%XAMPP_DIR%\mysql\bin\mysqld.exe" --defaults-file="%XAMPP_DIR%\mysql\bin\my.ini" --standalone
) else (
  start "XAMPP MySQL" /min /D "%XAMPP_DIR%" cmd /c "%XAMPP_DIR%\mysql_start.bat"
)

set /a MYSQL_WAIT=0
:wait_mysql_loop
netstat -ano | findstr /C:":%SQL_PORT% " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
  set "MYSQL_STATUS=Running (%SQL_SERVER%:%SQL_PORT%)"
  set "DB_REACHABLE=1"
  goto :print_xampp_summary
)
if %MYSQL_WAIT% GEQ 10 (
  set "MYSQL_STATUS=Stopped"
  call :log_error "MySQL failed to start on port %SQL_PORT%. Start MySQL in XAMPP Control Panel."
  goto :print_xampp_summary
)
set /a MYSQL_WAIT+=1
ping -n 2 127.0.0.1 >nul
goto :wait_mysql_loop

:print_xampp_summary
echo [3/6] XAMPP ....... Apache: %APACHE_STATUS% ^| MySQL: %MYSQL_STATUS%

:: ============================================================================
:: [4/6] Drizzle Schema Check & Update
:: ============================================================================
:step_4_drizzle
if "%SKIP_DB_CHECK%"=="1" (
  echo [4/6] Drizzle ..... Skipped ^(--skip-db-check^)
  goto :step_5_build
)

if "%DB_REACHABLE%"=="0" (
  echo [4/6] Drizzle ..... Skipped ^(MySQL not running^)
  goto :step_5_build
)

if not exist "drizzle.config.ts" (
  echo [4/6] Drizzle ..... Skipped ^(no drizzle.config.ts^)
  goto :step_5_build
)

if exist "scripts\add-trip-ticket-doc-columns.ts" (
  bun run scripts/add-trip-ticket-doc-columns.ts >nul 2>&1
)

set "DZ_CHK_LOG=%TEMP%\vtirms_dz_chk_%RANDOM%.tmp"
bunx drizzle-kit check >"%DZ_CHK_LOG%" 2>&1
if errorlevel 1 (
  call :log_warn "drizzle-kit check reported migration snapshot issues:"
  if exist "%DZ_CHK_LOG%" type "%DZ_CHK_LOG%"
)
del /q "%DZ_CHK_LOG%" >nul 2>&1

set "DZ_OUT=%TEMP%\vtirms_dz_%RANDOM%.tmp"
bun -e "import path from 'node:path'; import mysql from 'mysql2/promise'; import { getTableConfig, MySqlTable } from 'drizzle-orm/mysql-core'; const host=process.env.SQL_SERVER||'127.0.0.1', port=Number(process.env.SQL_PORT||'3306'), user=process.env.SQL_USER||'root', password=process.env.SQL_PASS||'', database=process.env.SQL_DB||'pgso_vtirms'; try { const conn=await mysql.createConnection({host,port,user,password,database}); const schema=await import(path.resolve(process.cwd(),'db/schema/index.ts')); const [rows]=await conn.query('SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ?',[database]); await conn.end(); const cols=new Map(); for(const r of rows){const t=String(r.TABLE_NAME).toLowerCase(); if(!cols.has(t))cols.set(t,new Set()); cols.get(t).add(String(r.COLUMN_NAME).toLowerCase());} const mt=[], mc=[]; for(const v of Object.values(schema)){if(v&&typeof v==='object'&&v instanceof MySqlTable){const cfg=getTableConfig(v); const ex=cols.get(cfg.name.toLowerCase()); if(!ex)mt.push(cfg.name); else for(const c of cfg.columns)if(!ex.has(c.name.toLowerCase()))mc.push(cfg.name+'.'+c.name);}} console.log('DZ_TABLES='+cols.size); if(cols.size===0)console.log('DZ_STATE=EMPTY'); else if(mt.length||mc.length){console.log('DZ_STATE=DRIFT'); if(mt.length)console.log('DZ_MISSING_TABLES='+mt.join(', ')); if(mc.length)console.log('DZ_MISSING_COLS='+mc.join(', '));} else console.log('DZ_STATE=OK'); } catch(e){ if(e&&e.code==='ER_BAD_DB_ERROR')console.log('DZ_STATE=NO_DB'); else{console.log('DZ_STATE=ERROR'); console.log('DZ_ERR='+String(e&&e.message?e.message:e).replace(/[\x22\r\n]/g,' '));} }" >"%DZ_OUT%" 2>&1

set "DZ_STATE=ERROR"
set "DZ_TABLES=0"
set "DZ_MISSING_TABLES="
set "DZ_MISSING_COLS="
set "DZ_ERR="

if exist "%DZ_OUT%" (
  for /f "usebackq tokens=1,* delims==" %%A in ("%DZ_OUT%") do (
    if /I "%%A"=="DZ_STATE" set "DZ_STATE=%%B"
    if /I "%%A"=="DZ_TABLES" set "DZ_TABLES=%%B"
    if /I "%%A"=="DZ_MISSING_TABLES" set "DZ_MISSING_TABLES=%%B"
    if /I "%%A"=="DZ_MISSING_COLS" set "DZ_MISSING_COLS=%%B"
    if /I "%%A"=="DZ_ERR" set "DZ_ERR=%%B"
  )
)
del /q "%DZ_OUT%" >nul 2>&1

if "%DZ_STATE%"=="NO_DB" (
  call :log_warn "Database '%SQL_DB%' does not exist yet on %SQL_SERVER%:%SQL_PORT%."
  choice /C YN /M "Create database '%SQL_DB%' and push Drizzle schema now"
  if errorlevel 2 goto :step_5_build
  bun -e "import mysql from 'mysql2/promise'; const c=await mysql.createConnection({host:process.env.SQL_SERVER||'127.0.0.1',port:Number(process.env.SQL_PORT||'3306'),user:process.env.SQL_USER||'root',password:process.env.SQL_PASS||''}); await c.query('CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci',[process.env.SQL_DB||'pgso_vtirms']); await c.end();"
  if errorlevel 1 (
    call :log_error "Failed to create database '%SQL_DB%'."
    pause
    goto :step_5_build
  )
  bunx drizzle-kit push
  if errorlevel 1 (
    call :log_error "drizzle-kit push failed."
    pause
  ) else (
    echo [4/6] Drizzle ..... Created '%SQL_DB%' and pushed schema
  )
  goto :step_5_build
)

if "%DZ_STATE%"=="ERROR" (
  call :log_error "Drizzle schema check failed: %DZ_ERR%"
  goto :step_5_build
)

if "%DZ_STATE%"=="EMPTY" (
  call :log_warn "Database '%SQL_DB%' has 0 tables."
  if "%SYNC_DB%"=="1" goto :run_drizzle_push
  choice /C YN /M "Push Drizzle schema now (bunx drizzle-kit push)"
  if errorlevel 2 goto :step_5_build
  goto :run_drizzle_push
)

if "%DZ_STATE%"=="DRIFT" (
  call :log_warn "Database schema is out of sync with db/schema:"
  if not "%DZ_MISSING_TABLES%"=="" echo        Missing tables : %DZ_MISSING_TABLES%
  if not "%DZ_MISSING_COLS%"=="" echo        Missing columns: %DZ_MISSING_COLS%
  if "%SYNC_DB%"=="1" goto :run_drizzle_push
  call :log_warn "If drizzle-kit asks to truncate a non-empty table (e.g. geo_routes), choose 'No, abort'!"
  choice /C YN /M "Update database schema now (bunx drizzle-kit push)"
  if errorlevel 2 goto :step_5_build
  goto :run_drizzle_push
)

if "%SYNC_DB%"=="1" goto :run_drizzle_push

if "%PROJECT_UPDATED%"=="1" if not "%PREV_SHA%"=="" (
  git diff --quiet %PREV_SHA% HEAD -- db/schema drizzle >nul 2>&1
  if errorlevel 1 (
    call :log_warn "Schema or migration files changed in GitHub update:"
    git --no-pager diff --name-only %PREV_SHA% HEAD -- db/schema drizzle
    call :log_warn "If drizzle-kit asks to truncate a non-empty table (e.g. geo_routes), choose 'No, abort'!"
    choice /C YN /M "Run bunx drizzle-kit push to check/apply index or type updates"
    if errorlevel 2 goto :step_5_build
    goto :run_drizzle_push
  )
)

echo [4/6] Drizzle ..... OK ^(%DZ_TABLES% tables synced^)
goto :step_5_build

:run_drizzle_push
call :log_warn "Review statements carefully. NEVER confirm destructive table truncation."
bunx drizzle-kit push
if errorlevel 1 (
  call :log_error "drizzle-kit push failed. Check MySQL connection and drizzle/*.sql."
  pause
) else (
  echo [4/6] Drizzle ..... Synced
)

:: ============================================================================
:: [5/6] Next.js Build
:: ============================================================================
:step_5_build
if "%DEV_MODE%"=="1" (
  echo [5/6] Build ....... Skipped ^(--dev^)
  goto :step_6_tailscale
)

set "DO_BUILD=0"
if "%PROJECT_UPDATED%"=="1" set "DO_BUILD=1"
if "%FORCE_REBUILD%"=="1" set "DO_BUILD=1"
if not exist ".next\BUILD_ID" set "DO_BUILD=1"

:: Always rebuild if current Git commit differs from the last built commit
set "CUR_HEAD_SHA="
set "BUILT_SHA="
for /f "delims=" %%H in ('git rev-parse HEAD 2^>nul') do set "CUR_HEAD_SHA=%%H"
if exist ".next\BUILD_SHA" set /p BUILT_SHA=<".next\BUILD_SHA"
if not "%CUR_HEAD_SHA%"=="" if /I not "%CUR_HEAD_SHA%"=="%BUILT_SHA%" set "DO_BUILD=1"

if "%DO_BUILD%"=="1" (
  echo [5/6] Build ....... Building production bundle...
  bun run build
  if errorlevel 1 (
    call :log_error "Next.js production build failed. Fix the errors above."
    pause
    exit /b 1
  )
  if not "%CUR_HEAD_SHA%"=="" >".next\BUILD_SHA" echo %CUR_HEAD_SHA%
  echo [5/6] Build ....... Complete
) else (
  echo [5/6] Build ....... Ready ^(.next\BUILD_ID^)
)

:: ============================================================================
:: [6/6] Tailscale Funnel
:: ============================================================================
:step_6_tailscale
if "%NO_FUNNEL%"=="1" (
  echo [6/6] Funnel ...... Skipped ^(--no-funnel^)
  goto :step_7_start
)

where tailscale >nul 2>&1
if errorlevel 1 (
  call :log_warn "Tailscale CLI not found. Skipping Tailscale Funnel."
  goto :step_7_start
)

tailscale status >nul 2>&1
if not errorlevel 1 goto :enable_funnel

sc query Tailscale | findstr /I "RUNNING" >nul 2>&1
if errorlevel 1 (
  net start Tailscale >nul 2>&1
  if errorlevel 1 (
    if exist "C:\Program Files\Tailscale\tailscale-ipn.exe" (
      start "" "C:\Program Files\Tailscale\tailscale-ipn.exe"
    )
  )
)

set /a TS_WAIT=0
:wait_tailscale_loop
tailscale status >nul 2>&1
if not errorlevel 1 goto :enable_funnel
if %TS_WAIT% GEQ 8 goto :tailscale_unavailable
set /a TS_WAIT+=1
ping -n 2 127.0.0.1 >nul
goto :wait_tailscale_loop

:tailscale_unavailable
sc query Tailscale | findstr /I "RUNNING" >nul 2>&1
if errorlevel 1 (
  call :log_error "Tailscale service is stopped. Run %~nx0 as Administrator or open Tailscale."
) else (
  call :log_error "Tailscale is not connected or signed in:"
  tailscale status
)
goto :step_7_start

:enable_funnel
set "TS_LOG=%TEMP%\vtirms_ts_%RANDOM%.tmp"
tailscale funnel --bg --yes %APP_PORT% >"%TS_LOG%" 2>&1
if errorlevel 1 (
  call :log_error "Tailscale Funnel failed on port %APP_PORT% (check MagicDNS / HTTPS / Funnel ACL)."
  if exist "%TS_LOG%" type "%TS_LOG%"
  del /q "%TS_LOG%" >nul 2>&1
  goto :step_7_start
)
del /q "%TS_LOG%" >nul 2>&1

for /f "tokens=1" %%U in ('tailscale funnel status 2^>nul ^| findstr /R /I /C:"^ *https://"') do (
  if not defined FUNNEL_URL set "FUNNEL_URL=%%U"
)

if "%FUNNEL_URL%"=="" (
  call :log_warn "Tailscale Funnel enabled on port %APP_PORT%, but no HTTPS URL was reported."
) else (
  echo [6/6] Funnel ...... Active
)

:: ============================================================================
:: Links Summary & Server Startup
:: ============================================================================
:step_7_start
call :show_links

netstat -ano | findstr /C:":%APP_PORT% " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
  call :log_warn "Port %APP_PORT% is already in use by another process."
  choice /C YN /M "Attempt to start PGSO-VTIRMS anyway"
  if errorlevel 2 exit /b 0
)

if "%DEV_MODE%"=="1" (
  bun run dev -p %APP_PORT%
) else (
  bun run start -p %APP_PORT%
)

set "APP_EXIT=%ERRORLEVEL%"
if not "%APP_EXIT%"=="0" (
  echo.
  call :log_error "Server stopped unexpectedly with exit code %APP_EXIT%."
  pause
)
exit /b %APP_EXIT%

:: ============================================================================
:: Subroutines
:: ============================================================================
:log_error
set "_MSG=%~1"
where powershell >nul 2>&1
if errorlevel 1 (
  echo [ERROR] %_MSG%
  exit /b 0
)
powershell -NoProfile -Command "Write-Host ' ERROR ' -BackgroundColor DarkRed -ForegroundColor White -NoNewline; Write-Host (' ' + $env:_MSG) -ForegroundColor Red"
exit /b 0

:log_warn
set "_MSG=%~1"
where powershell >nul 2>&1
if errorlevel 1 (
  echo [WARN]  %_MSG%
  exit /b 0
)
powershell -NoProfile -Command "Write-Host ' WARN  ' -BackgroundColor Yellow -ForegroundColor Black -NoNewline; Write-Host (' ' + $env:_MSG) -ForegroundColor Yellow"
exit /b 0

:show_links
where powershell >nul 2>&1
if errorlevel 1 (
  echo ----------------------------------------------------------------------
  echo   Local   : http://localhost:%APP_PORT%
  echo   Network : ^(PowerShell unavailable to detect LAN IP^)
  if "%FUNNEL_URL%"=="" (
    echo   Funnel  : Inactive
  ) else (
    echo   Funnel  : %FUNNEL_URL%
  )
  echo ----------------------------------------------------------------------
  exit /b 0
)
powershell -NoProfile -Command "$port = $env:APP_PORT; $localUrl = 'http://localhost:' + $port; $lanIp = $null; try { $r = Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric, InterfaceMetric | Select-Object -First 1; if ($r) { $lanIp = (Get-NetIPAddress -InterfaceIndex $r.InterfaceIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notmatch '^169\.254\.' } | Select-Object -First 1).IPAddress }; if (-not $lanIp) { $lanIp = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.InterfaceAlias -notmatch 'Loopback|Tailscale|vEthernet|WSL|Bluetooth' -and $_.IPAddress -notmatch '^(127\.|169\.254\.|100\.)' } | Select-Object -First 1).IPAddress } } catch {}; $netUrl = if ($lanIp) { 'http://' + $lanIp + ':' + $port } else { $null }; $funnelUrl = $env:FUNNEL_URL; $mode = if ($env:DEV_MODE -eq '1') { 'DEVELOPMENT' } else { 'PRODUCTION' }; Write-Host ''; Write-Host '----------------------------------------------------------------------' -ForegroundColor DarkGray; Write-Host '  PGSO-VTIRMS ' -ForegroundColor White -NoNewline; Write-Host (' ' + $mode + ' ') -BackgroundColor DarkGreen -ForegroundColor White -NoNewline; Write-Host '  (Press Ctrl+C to stop)' -ForegroundColor DarkGray; Write-Host '----------------------------------------------------------------------' -ForegroundColor DarkGray; Write-Host '  LOCAL   ' -BackgroundColor DarkGreen -ForegroundColor White -NoNewline; Write-Host '  ' -NoNewline; Write-Host $localUrl -ForegroundColor Green; Write-Host '  NETWORK ' -BackgroundColor DarkCyan -ForegroundColor White -NoNewline; Write-Host '  ' -NoNewline; if ($netUrl) { Write-Host $netUrl -ForegroundColor Cyan } else { Write-Host 'Unavailable (no active LAN IPv4)' -ForegroundColor Yellow }; Write-Host '  FUNNEL  ' -BackgroundColor DarkYellow -ForegroundColor White -NoNewline; Write-Host '  ' -NoNewline; if ($funnelUrl) { Write-Host $funnelUrl -ForegroundColor Yellow } elseif ($env:NO_FUNNEL -eq '1') { Write-Host 'Skipped (--no-funnel)' -ForegroundColor DarkGray } else { Write-Host 'Inactive (see error above)' -ForegroundColor Red }; Write-Host '----------------------------------------------------------------------' -ForegroundColor DarkGray; Write-Host ''"
exit /b 0

:show_help
echo.
echo Usage: %~nx0 [options]
echo.
echo Options:
echo   --skip-update    Skip checking and pulling updates from GitHub
echo   --skip-db-check  Skip Drizzle schema check
echo   --sync-db        Run bunx drizzle-kit push before starting
echo   --rebuild        Force a fresh production build ^(bun run build^)
echo   --dev            Start Next.js dev server instead of production server
echo   --no-funnel      Skip starting/configuring Tailscale Funnel
echo   --no-apache      Skip starting XAMPP Apache ^(MySQL still starts^)
echo   --help, -h       Show this help message
echo.
exit /b 0
