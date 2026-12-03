# PGSO-VTIRMS

**Provincial General Services Office — Vehicle Trip & Insurance Records Management System**  
*Provincial Government of Camarines Norte*

Built with **Next.js 16** (App Router, Turbopack), **React 19**, **Bun**, **Drizzle ORM**, **MySQL (XAMPP)**, and **Tailscale Funnel**.

---

## Table of Contents

1. [Software Requirements](#1-software-requirements)
2. [First-Time Setup Guide](#2-first-time-setup-guide)
3. [Starting & Updating the Project](#3-starting--updating-the-project)
4. [Manual CLI Reference](#4-manual-cli-reference)
5. [Troubleshooting & Documentation](#5-troubleshooting--documentation)

---

## 1. Software Requirements

Install the following software on the Windows host workstation before running the project:

| Software | Version / Path | Purpose | Verify Command |
| :--- | :--- | :--- | :--- |
| **Git for Windows** | Latest (`C:\Program Files\Git\cmd`) | Clone repository & pull GitHub updates | `git --version` |
| **Bun** | `v1.4.1+` (`%USERPROFILE%\.bun\bin`) | Package manager, script runner & runtime | `bun --version` |
| **Node.js** | LTS `v20+` (`C:\Program Files\nodejs`) | Supporting CLI tooling (`next` / `npx`) | `node --version` |
| **XAMPP for Windows** | `C:\xampp` (or custom `XAMPP_DIR`) | Local MySQL/MariaDB database & Apache/phpMyAdmin | `C:\xampp\mysql\bin\mysqld.exe --version` |
| **Tailscale for Windows** | Latest (`C:\Program Files\Tailscale`) | Optional for local use; required for public HTTPS via Tailscale Funnel | `tailscale --version` |

> **Installing Bun on Windows (PowerShell):**
> ```powershell
> powershell -c "irm bun.sh/install.ps1 | iex"
> ```
> Restart your terminal after installation so `bun` is available on `PATH`.

---

## 2. First-Time Setup Guide

### Step 1: Clone the Repository & Install Dependencies

```powershell
git clone https://github.com/User-Suuro/pgso-vtirms.git
cd pgso-vtirms
bun install
```

> **Note:** Always clone with `git clone` (rather than downloading a ZIP) so the GitHub auto-update check in `start-vtirms.bat` works.

### Step 2: Configure Environment Variables (`.env`)

Create a `.env` file in the project root (`pgso-vtirms\.env`). *(Never commit `.env` to GitHub.)*

```env
# --- Database (XAMPP MySQL) ---
SQL_SERVER=127.0.0.1
SQL_PORT=3306
SQL_DB=pgso_vtirms
SQL_USER=root
SQL_PASS=

# --- Optional Launcher Overrides ---
# PORT=3000
# XAMPP_DIR=C:\xampp

# --- Session & Encrypted File Vault ---
SESSION_SECRET=replace-with-a-long-random-64-char-secret
FILE_ENCRYPTION_KEY=replace-with-a-separate-long-random-64-char-secret
# FILE_BASE_DIR=C:\pgso-vtirms-storage\files

# --- Tailscale Funnel / Public HTTPS (Recommended for Online Use) ---
# APP_URL=https://your-machine.your-tailnet.ts.net
# FORCE_SECURE_COOKIES=true

# --- Optional Email Password Reset (Gmail SMTP) ---
# SMTP_HOST=smtp.gmail.com
# SMTP_PORT=465
# SMTP_SECURE=true
# SMTP_USER=your-pgso-mailer@gmail.com
# SMTP_PASS=your-16-char-gmail-app-password
# SMTP_FROM="PGSO-VTIRMS <your-pgso-mailer@gmail.com>"

# --- Optional Route Geocoding Fallback ---
# LOCATIONIQ_API_KEY=
```

Generate random 64-character hex secrets in PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 3: Initialize MySQL & Drizzle Schema

You can initialize the database manually below, or let [`start-vtirms.bat`](./start-vtirms.bat) start XAMPP and prompt to create the database and push tables automatically on first run:

1. Start **MySQL** in **XAMPP Control Panel** (and **Apache** if you want phpMyAdmin at `http://localhost/phpmyadmin`).
2. Create the database:
   ```powershell
   & "C:\xampp\mysql\bin\mysql.exe" -u root -e "CREATE DATABASE IF NOT EXISTS pgso_vtirms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   ```
3. Push the Drizzle schema (`db/schema/index.ts`):
   ```powershell
   bunx drizzle-kit push
   ```
4. **Initial Account Setup**:
   - **Clean Pilot / Production**: Do **not** run seed scripts. Start the app and open `http://localhost:3000` — the app opens **Initial System Setup — Create Super Administrator**.
   - **Demo / Training**: Populate sample Capitol offices, fleet vehicles, and default accounts (`password123`) with:
     ```powershell
     bun run db:seed
     ```

> **Important (Existing Databases with Data):** If `drizzle-kit push` ever prompts to truncate a non-empty table (such as `geo_routes` for `geo_routes_route_key_unique`), select **`No, abort`** and inspect [`drizzle/`](./drizzle) for additive `.sql` migrations.

### Step 4: Configure Tailscale Funnel (Optional for Public HTTPS)

Tailscale Funnel exposes `http://127.0.0.1:3000` on `https://<machine-name>.<tailnet-name>.ts.net` with automatic trusted TLS (required by mobile browsers for PWA installation and the offline Driver Portal Service Worker):

1. In the **Tailscale Admin Console** (`https://login.tailscale.com/admin`):
   - Under **DNS**, enable **MagicDNS** and **HTTPS Certificates**.
   - Under **Access Controls**, ensure **Funnel** is permitted for your host node.
2. Open the **Tailscale** desktop app on Windows and sign in to your tailnet.
3. Update `APP_URL` and `FORCE_SECURE_COOKIES=true` in `.env` to match your `https://...ts.net` URL (omit `FORCE_SECURE_COOKIES` if testing over plain `http://localhost:3000`).

---

## 3. Starting & Updating the Project

### Option A: One-Click Batch Launcher (`start-vtirms.bat`) — Recommended

Double-click [`start-vtirms.bat`](./start-vtirms.bat) (right-click -> **Run as administrator** if the `Tailscale` Windows service is stopped):

1. **`[1/6] GitHub`**: Fetches `origin` and checks for updates. If new commits exist, pulls with `git pull --ff-only` and reloads itself if the launcher changed.
2. **`[2/6] Packages`**: Runs `bun install` when updated or when `node_modules` is missing.
3. **`[3/6] XAMPP`**: Starts XAMPP **Apache** and **MySQL** (auto-detecting `C:\xampp`, `D:\xampp`, `E:\xampp`, or `C:\Program Files\xampp`).
4. **`[4/6] Drizzle`**: Runs `bunx drizzle-kit check` and inspects MySQL against `db/schema/index.ts`. Prompts to create the database if missing, sync empty/drifted schemas, or run `bunx drizzle-kit push` when schema/migration files updated.
5. **`[5/6] Build`**: Runs `bun run build` if updates were pulled, `--rebuild` was passed, or `.next\BUILD_ID` is missing.
6. **`[6/6] Funnel`**: Enables `tailscale funnel --bg --yes <PORT>` and highlights all three access links (`LOCAL`, `NETWORK`, `FUNNEL`) plus any warnings or errors before starting the Next.js server.

#### Launcher CLI Options

| Flag | Description |
| :--- | :--- |
| *(none)* | Run full production workflow (GitHub update check, XAMPP, Drizzle check, build if needed, Tailscale Funnel, `bun run start`) |
| `--skip-update` | Skip checking and pulling updates from GitHub |
| `--skip-db-check` | Skip the Drizzle schema check step |
| `--sync-db` | Run `bunx drizzle-kit push` before starting |
| `--rebuild` | Force a fresh production build (`bun run build`) |
| `--dev` | Start Next.js dev server (`bun run dev`) instead of production mode |
| `--no-funnel` | Skip Tailscale Funnel setup |
| `--no-apache` | Skip starting XAMPP Apache (MySQL still starts) |
| `--help`, `-h` | Show usage options |

### Option B: Desktop Shortcuts & Auto-Start (PowerShell)

To create **`Start PGSO-VTIRMS Server`** and **`Update PGSO-VTIRMS`** shortcuts on the Windows Desktop (with optional login auto-start):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-desktop-shortcuts.ps1
# Or include Windows login auto-start:
powershell -ExecutionPolicy Bypass -File .\scripts\install-desktop-shortcuts.ps1 -AutoStart
```

---

## 4. Manual CLI Reference

| Task | Command |
| :--- | :--- |
| Install dependencies | `bun install` |
| Development server | `bun run dev` |
| Production build | `bun run build` |
| Production server | `bun run start` |
| Lint codebase | `bun run lint` |
| Check Drizzle snapshots | `bunx drizzle-kit check` |
| Push Drizzle schema | `bunx drizzle-kit push` |
| Seed sample data | `bun run db:seed` |
| Enable Tailscale Funnel | `tailscale funnel --bg 3000` |
| Check Funnel status & URL | `tailscale funnel status` |
| Disable public Funnel | `tailscale funnel --https=443 off` |

---

## 5. Troubleshooting & Documentation

| Symptom | Fix |
| :--- | :--- |
| App redirects to `/unavailable` | Verify MySQL is running on port `3306` and `SQL_DB`, `SQL_USER`, `SQL_PASS` in `.env` match your XAMPP MySQL database. |
| Tailscale service is stopped error | Right-click [`start-vtirms.bat`](./start-vtirms.bat) and select **Run as administrator**, or open and sign in to the Tailscale desktop app first. |
| XAMPP Apache exits immediately | Port `80` or `443` is occupied by another program (such as IIS). Check XAMPP Control Panel or run `start-vtirms.bat --no-apache` if phpMyAdmin is not needed. |
| `drizzle-kit push` asks to truncate `geo_routes` | Choose **`No, abort`** and apply only additive SQL changes from [`drizzle/`](./drizzle). |

### Related Guides

- [Full Installation, Database & Tailscale Setup Guide](./docs/PGSO-VTIRMS-Setup-Guide.md)
- [One-Click Host Workstation Guide](./docs/PGSO-One-Click-Host-Setup-Guide.md)
- [PGSO-VTIRMS User Manual](./docs/PGSO-VTIRMS-User-Manual.md)
