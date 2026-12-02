# PGSO-VTIRMS Installation, Database & Tailscale Deployment Guide
**Provincial General Services Office — Vehicle Trip & Insurance Records Management System**  
**Host Environment:** Windows 10 / 11 + XAMPP (MySQL) + Bun + Next.js + Tailscale Funnel  
**Repository:** `https://github.com/User-Suuro/pgso-vtirms.git`  
**Prepared By:** Team GaDoWin

---

## Table of Contents

1. [Architecture & Prerequisites](#1-architecture--prerequisites)
2. [Cloning or Updating from GitHub](#2-cloning-or-updating-from-github)
3. [Setting Up MySQL in XAMPP](#3-setting-up-mysql-in-xampp)
4. [Configuring Environment Variables (`.env`)](#4-configuring-environment-variables-env)
5. [Syncing Database Schema & Initial Data](#5-syncing-database-schema--initial-data)
6. [Building & Running the Application](#6-building--running-the-application)
7. [Publishing Online with Tailscale Funnel](#7-publishing-online-with-tailscale-funnel)
8. [Routine Updates, Verification & Troubleshooting](#8-routine-updates-verification--troubleshooting)

---

## 1. Architecture & Prerequisites

**PGSO-VTIRMS** runs directly on a Windows host machine using four core components:

1. **Next.js 16 Application (`Bun` runtime):** Serves the web portals, Server Actions, and API routes on `http://127.0.0.1:3000`.
2. **XAMPP MySQL / MariaDB:** Stores all relational records (`pgso_vtirms` database) on `127.0.0.1:3306`.
3. **Encrypted Local File Vault:** Stores uploaded Travel Orders, OR/CR scans, GSIS policies, signatures, and odometer/fuel photos in `%LOCALAPPDATA%\pgso-vtirms\files` (or `FILE_BASE_DIR`).
4. **Tailscale Funnel:** Terminates HTTPS (Let's Encrypt TLS) and securely exposes `http://127.0.0.1:3000` to the internet via `https://<machine-name>.<tailnet-name>.ts.net` without router port forwarding.

### Required Software

Install the following on the host Windows workstation before starting:

| Software | Purpose | Verification Command |
| :--- | :--- | :--- |
| **Git for Windows** | Clone and pull repository updates | `git --version` |
| **Bun** (`v1.4.1+`) | Package manager, script runner, and runtime | `bun --version` |
| **Node.js** (LTS `v20+`) | Supporting CLI tooling (`npx` / `next`) | `node --version` |
| **XAMPP for Windows** | Local MySQL database & phpMyAdmin | `C:\xampp\mysql\bin\mysqld.exe --version` |
| **Tailscale for Windows** | Tailnet connectivity, TLS certs & Funnel | `tailscale --version` |

> **Installing Bun on Windows (PowerShell):**  
> `powershell -c "irm bun.sh/install.ps1 | iex"`  
> Restart your terminal after installing so `bun` is available on `PATH`.

---

## 2. Cloning or Updating from GitHub

### 2.1 First-Time Clone (New Workstation)

Open **PowerShell**, navigate to your target projects folder, and clone the repository:

```powershell
cd "C:\Coding Projects\web-projects"
git clone https://github.com/User-Suuro/pgso-vtirms.git
cd pgso-vtirms
```

Install all project dependencies using Bun:

```powershell
bun install
```

### 2.2 Pulling Latest Code (Existing Workstation)

Whenever new updates are pushed to GitHub (`main` branch):

```powershell
cd "C:\Coding Projects\web-projects\pgso-vtirms"
git fetch origin
git pull origin main
bun install
```

> **Note:** After pulling updates, always check `drizzle/` for new schema changes (Section 5) and rebuild before restarting production (`bun run build`, Section 6).

---

## 3. Setting Up MySQL in XAMPP

### 3.1 Start MySQL in XAMPP

1. Open **XAMPP Control Panel** *(right-click → Run as Administrator if you want to install MySQL as an automatic Windows Service)*.
2. Click **Start** next to **MySQL** (and **Start** next to **Apache** if you want to use the **phpMyAdmin** web interface).
3. Confirm MySQL is running on port **3306** (`127.0.0.1:3306`).
   - *(Recommended for deployment hosts)*: Click the **Svc** checkbox next to **MySQL** in XAMPP Control Panel (when run as Administrator) so MySQL starts automatically whenever Windows reboots.

### 3.2 Create the `pgso_vtirms` Database

**Option A — Using phpMyAdmin (GUI):**
1. Open `http://localhost/phpmyadmin` in your browser.
2. Click **New** in the left sidebar.
3. Enter Database name: `pgso_vtirms`
4. Select Collation: `utf8mb4_unicode_ci`
5. Click **Create**.

**Option B — Using XAMPP MySQL CLI (PowerShell):**

```powershell
& "C:\xampp\mysql\bin\mysql.exe" -u root -e "CREATE DATABASE IF NOT EXISTS pgso_vtirms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

### 3.3 Security Hardening (Recommended for Live/Online Servers)

XAMPP defaults to user `root` with an empty password. Because you will expose the app online via Tailscale Funnel (even though MySQL itself stays bound to `127.0.0.1:3306`), configure a strong MySQL password or a dedicated database user for pilot/production:

```sql
CREATE USER IF NOT EXISTS 'pgso_app'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_STRONG_DB_PASSWORD';
GRANT ALL PRIVILEGES ON pgso_vtirms.* TO 'pgso_app'@'127.0.0.1';
FLUSH PRIVILEGES;
```

---

## 4. Configuring Environment Variables (`.env`)

Create a `.env` file in the root of `pgso-vtirms` (`C:\Coding Projects\web-projects\pgso-vtirms\.env`).  
*(Note: `.env*` is listed in `.gitignore` and must never be committed to GitHub.)*

### 4.1 `.env` Template

```env
# --- Database (XAMPP MySQL) ---
SQL_SERVER=127.0.0.1
SQL_PORT=3306
SQL_DB=pgso_vtirms
SQL_USER=root
SQL_PASS=

# --- Session & Encrypted File Vault ---
SESSION_SECRET=replace-with-a-long-random-64-char-secret
FILE_ENCRYPTION_KEY=replace-with-a-separate-long-random-64-char-secret
# Optional: override where uploaded files are stored (defaults to %LOCALAPPDATA%\pgso-vtirms\files)
# FILE_BASE_DIR=C:\pgso-vtirms-storage\files

# --- Public URL & HTTPS Cookies (for Tailscale Funnel) ---
APP_URL=https://your-machine.your-tailnet.ts.net
FORCE_SECURE_COOKIES=true

# --- Email Password Reset (Optional Gmail SMTP) ---
# SMTP_HOST=smtp.gmail.com
# SMTP_PORT=465
# SMTP_SECURE=true
# SMTP_USER=your-pgso-mailer@gmail.com
# SMTP_PASS=your-16-char-gmail-app-password
# SMTP_FROM="PGSO-VTIRMS <your-pgso-mailer@gmail.com>"

# --- Optional Route Geocoding Fallback ---
# LOCATIONIQ_API_KEY=
```

### 4.2 Environment Variable Reference

| Variable | Required | Default / Behavior | Notes |
| :--- | :--- | :--- | :--- |
| `SQL_SERVER`, `SQL_PORT`, `SQL_DB`, `SQL_USER`, `SQL_PASS` | Yes | `127.0.0.1`, `3306`, `pgso_vtirms`, `root`, `""` | Must match your XAMPP MySQL database and credentials. |
| `SESSION_SECRET` | Recommended | Built-in dev fallback | HMAC-SHA256 key for signing `vtirms_session` cookies. Generate a strong random string in production. |
| `FILE_ENCRYPTION_KEY` | Recommended | Falls back to `SESSION_SECRET` | AES-256-GCM key for `/api/files/[id]` file tokens. Keep consistent so existing links remain valid. |
| `FILE_BASE_DIR` | Optional | `%LOCALAPPDATA%\pgso-vtirms\files` | Stores encrypted/validated uploaded attachments (`MAX_IMAGE_SIZE_MB=10`, `MAX_DOCUMENT_SIZE_MB=25`, `MAX_TOTAL_STORAGE_GB=50`). |
| `APP_URL` | Recommended (Online) | Derived from request headers | Ensures **Forgot Password** email links always point to your public `https://...ts.net` URL. |
| `FORCE_SECURE_COOKIES` | Optional | Auto-detected via `x-forwarded-proto` | Set `true` when exclusively serving over Tailscale Funnel HTTPS; omit or `false` if testing on plain `http://localhost:3000`. |
| `SMTP_*` | Optional | Disabled if `SMTP_USER`/`SMTP_PASS` unset | Enables self-service **Forgot Password?** email delivery (`lib/email.ts`). For Gmail, use an App Password. |
| `LOCATIONIQ_API_KEY` | Optional | Falls back to built-in geo tiers | Optional Tier 3/4 geocoding & route distance lookup (`/api/geo/search`, `/api/geo/distance`). |

> **Generating Secrets in PowerShell:**  
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

---

## 5. Syncing Database Schema & Initial Data

### 5.1 Create Tables (Fresh Database)

With XAMPP MySQL running and `.env` configured, push the Drizzle schema (`db/schema/index.ts`) to create all tables:

```powershell
bunx drizzle-kit push
```

> **Important (Existing Databases with Data):**  
> When updating an existing database after `git pull`, avoid blindly confirming any destructive prompt (such as table truncation for unique constraints). Inspect `drizzle/*.sql` for new migration files (e.g., `drizzle/0011_add_renewal_pipeline_and_vehicle_activity_logs.sql`) or run `bunx drizzle-kit push` carefully and review statements before confirming.

### 5.2 Initialize Accounts & Reference Data

Choose **one** of the two paths below depending on your environment:

#### Option A — Clean Live / Pilot Deployment (Recommended for Production)
1. Do **not** run dummy sample seeds if you want a clean database.
2. Start the application (Section 6) and open the root URL (`/`).
3. Because no `admin` user exists in `users`, the app automatically opens **Initial System Setup — Create Super Administrator**.
4. Create the official PGSO Super Admin account, then sign in and configure **Offices & Departments**, **System Settings** (Tuesday Daet fuel prices), **Users**, **Drivers**, and **Vehicles** via the Admin UI.

#### Option B — Demo / QA / Training Environment
To populate sample Capitol offices, fleet vehicles, system settings, and default accounts (`password123`):

```powershell
bun run db:seed
```

To also seed the standardized manual QA role accounts (`demo.admin@pgso.gov.ph`, `demo.irp@pgso.gov.ph`, `demo.ttp@pgso.gov.ph`, `demo.ro@pgso.gov.ph`, `demo.ro.head@pgso.gov.ph`, `demo.ro.oic@pgso.gov.ph`, `demo.go@pgso.gov.ph`, `demo.driver@pgso.gov.ph`, all using password `DemoPass@2026`):

```powershell
bun .tests/env/seed-manual-accounts.ts
```

---

## 6. Building & Running the Application

### 6.1 Production Mode (Recommended for Tailscale Funnel)

Build the optimized Next.js production bundle first, then start the server on port `3000`:

```powershell
bun run build
bun run start
```

Verify locally by opening **`http://localhost:3000`** in a browser.

> **Note:** `serverActions.bodySizeLimit` is configured to `64mb` in `next.config.ts` to support multi-file uploads (Travel Orders, OR/CR scans, license photos, and liquidation packets).

### 6.2 Development Mode (Local Testing Only)

```powershell
bun run dev
```

*(Note: `next.config.ts` already allows `**.ts.net` in `allowedDevOrigins`, though production mode `bun run build && bun run start` is strongly recommended for reliability and speed when accessed online.)*

---

## 7. Publishing Online with Tailscale Funnel

**Tailscale Funnel** routes public HTTPS traffic from `https://<your-machine>.<your-tailnet>.ts.net` directly to your local server at `http://127.0.0.1:3000`, complete with an automatic trusted TLS certificate—no router port forwarding or static public IP required.

> **Why HTTPS Matters for PGSO-VTIRMS:**  
> Mobile browsers require a trusted **HTTPS** origin for Service Workers (`public/sw.js`) and PWA installation. Serving via Tailscale Funnel enables offline field logging for the **Motorpool Driver Portal** on Android and iOS.

### 7.1 Prerequisites in Tailscale Admin Console

1. Sign in to the **Tailscale Admin Console** (`https://login.tailscale.com/admin`).
2. Go to the **DNS** tab:
   - Enable **MagicDNS**.
   - Enable **HTTPS Certificates**.
3. Go to **Access Controls** (ACL policy) and ensure Funnel is permitted for your host node (for example, adding `"funnel"` under `nodeAttrs` for `autogroup:member` or your host tag). Tailscale CLI will also display a one-click approval link if Funnel is not yet enabled on your tailnet.

### 7.2 Sign In and Verify Tailscale on the Host

1. Open the **Tailscale** desktop app on Windows and sign in to your tailnet.
2. Verify connectivity in PowerShell:

```powershell
tailscale status
```

### 7.3 Start Tailscale Funnel for Port `3000`

Run the following command in PowerShell (as Administrator if prompted):

```powershell
tailscale funnel --bg 3000
```

- `--bg` runs Funnel persistently in the background via the Windows Tailscale service (surviving terminal closes).
- To run temporarily in the foreground during testing, omit `--bg`: `tailscale funnel 3000`.

Check the active Funnel configuration and public URL:

```powershell
tailscale funnel status
```

You should see output showing your public URL, for example:
`https://<machine-name>.<tailnet-name>.ts.net` forwarding to `http://127.0.0.1:3000`.

### 7.4 Align `.env` with Your Tailscale URL

1. Copy your exact `https://<machine-name>.<tailnet-name>.ts.net` URL from `tailscale funnel status`.
2. Update `APP_URL` in `.env`:
   ```env
   APP_URL=https://<machine-name>.<tailnet-name>.ts.net
   FORCE_SECURE_COOKIES=true
   ```
3. Restart `bun run start` so Next.js picks up the updated `.env`.
4. Open `https://<machine-name>.<tailnet-name>.ts.net` from a mobile phone on cellular data (off Wi-Fi) to confirm public internet access.

### 7.5 Useful Tailscale Commands

| Action | Command |
| :--- | :--- |
| Check Funnel status & public URL | `tailscale funnel status` |
| Turn off public Funnel (keep local app running) | `tailscale funnel --https=443 off` |
| Reset all Tailscale Serve/Funnel rules | `tailscale funnel reset` |
| Switch to private tailnet-only access (no public internet) | `tailscale serve --bg 3000` |

---

## 8. Routine Updates, Verification & Troubleshooting

### 8.1 Post-Setup Verification Checklist

- [ ] XAMPP MySQL is running and listening on `127.0.0.1:3306`.
- [ ] `http://localhost:3000` loads cleanly with no database error (`/unavailable`).
- [ ] `https://<machine-name>.<tailnet-name>.ts.net` loads over mobile data / external browser with a valid HTTPS padlock.
- [ ] Signing in persists your session across page reloads (`vtirms_session` cookie set cleanly).
- [ ] Uploading a file (e.g., Travel Order or Signature Photo) saves to `FILE_BASE_DIR` / `%LOCALAPPDATA%\pgso-vtirms\files` and previews properly.
- [ ] *(Optional)* **Forgot Password?** sends a reset link pointing to `https://<machine-name>.<tailnet-name>.ts.net/reset-password?...`.

### 8.2 Routine Update Workflow (When New Code Is Pushed)

```powershell
# 1. Stop running Next.js process (Ctrl+C in its terminal)
# 2. Pull latest code and install updated packages
git pull origin main
bun install

# 3. Sync any new database tables/columns (check drizzle/ folder first)
bunx drizzle-kit push

# 4. Rebuild production bundle and restart server
bun run build
bun run start
```

### 8.3 Troubleshooting

| Symptom | Likely Cause & Fix |
| :--- | :--- |
| App redirects to `/unavailable` | XAMPP MySQL is stopped, or `SQL_DB`/`SQL_USER`/`SQL_PASS` in `.env` do not match. Start MySQL in XAMPP Control Panel and verify `pgso_vtirms` exists. |
| `ER_BAD_FIELD_ERROR: Unknown column ...` after `git pull` | New schema columns/tables were pulled from GitHub. Run `bunx drizzle-kit push` (or apply the new `drizzle/*.sql` file) and restart the server. |
| `tailscale funnel` says ACL / Funnel not enabled | Enable **MagicDNS** and **HTTPS Certificates** in Tailscale Admin Console → DNS, and approve Funnel in Access Controls (or follow the URL printed by the CLI). |
| Login fails or loops on HTTPS URL when `FORCE_SECURE_COOKIES=true` on `localhost` | If testing over plain `http://localhost:3000`, set `FORCE_SECURE_COOKIES=false` (or remove it so `lib/auth.ts` auto-detects HTTPS from Tailscale's `x-forwarded-proto` header). |
| Forgot Password email link points to `http://localhost:3000` | Set `APP_URL=https://<machine-name>.<tailnet-name>.ts.net` in `.env` and restart `bun run start`. |
| `drizzle-kit push` asks to truncate a non-empty table | Press **No / Ctrl+C** to abort truncation. Inspect the exact missing column/table and apply an additive `ALTER TABLE` / `CREATE TABLE` statement manually or via the new `drizzle/*.sql` file. |
