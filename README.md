# PGSO-VTIRMS

**Provincial General Services Office — Vehicle Trip & Insurance Records Management System**  
*Provincial Government of Camarines Norte*

Built with **Next.js 16** (App Router, Turbopack), **React 19**, **Bun**, **Drizzle ORM**, **MySQL (XAMPP)**, and **Tailscale Funnel**.

---

## Table of Contents

- [Tech Stack, Libraries & APIs](#tech-stack-libraries--apis)
1. [Software Requirements](#1-software-requirements)
2. [First-Time Setup Guide](#2-first-time-setup-guide)
3. [Starting & Updating the Project](#3-starting--updating-the-project)
4. [Manual CLI Reference](#4-manual-cli-reference)
5. [Troubleshooting & Documentation](#5-troubleshooting--documentation)

---

## Tech Stack, Libraries & APIs

### Frontend
- **Core Framework:** Next.js `16.4.6` (App Router, React Server Components, `cacheComponents`, `partialPrefetching`), React `19.3.0`, React DOM `19.3.0`, TypeScript `^5` (`strict: true`).
- **Styling & Typography:** Tailwind CSS `^4` (`@tailwindcss/turbopack`), `tw-animate-css` `^1.4.0`, `class-variance-authority` `^0.7.1`, `cn` `^0.4.0`, and Google Fonts (`Plus Jakarta Sans`, `JetBrains Mono`) via `next/font/google`.
- **UI Components & Icons:** shadcn/ui (`^4.21.4`, `base-nova` style) built on `@base-ui/react` `^1.8.0`, `@phosphor-icons/react` `^2.1.10` (primary), and `lucide-react` `^1.54.0` (fallback).
- **Forms, Validation & Dates:** `react-hook-form` `^7.89.0`, `@hookform/resolvers` `^5.9.1`, `zod` `^4.6.5`, `react-day-picker` `^10.0.2`, and `date-fns` `^4.4.0`.
- **Maps & Feedback:** `leaflet` `^1.9.4` for interactive GIS route mapping (`components/trip-tickets/new/leaflet-route-canvas.tsx`) and `sonner` `^2.0.8` for toast notifications.
- **Browser / PWA APIs:**
  - **Driver Portal PWA & Offline Sync:** Service Worker (`public/sw.js`), Web App Manifest (`public/manifest.webmanifest`), and `localStorage` offline queue (`lib/driver-offline.ts`).
  - **HTML5 Canvas 2D API:** Client-side e-signature cropping, rotation, and background removal (`lib/signature-processor.ts`).
  - **Web Audio API (`AudioContext`):** Notification chime synthesis (`lib/notification-sound.ts`).
  - **Print & CSV Export:** Browser print window templates and CSV export (`lib/export-print.ts`).

### Backend
- **Runtime & Package Manager:** Bun `1.4.1`, with Node.js `v20+` for supporting CLI tooling.
- **Server Layer:** Next.js App Router Route Handlers (`app/api/`) and Server Actions (`actions/`, guarded with `server-only`, `64mb` body size limit).
- **Database & ORM:** MySQL / MariaDB (XAMPP on port `3306`), `mysql2` `^3.24.5` connection pool (`db/index.ts`), `drizzle-orm` `^0.45.4`, and `drizzle-kit` `^0.31.11` (`db/schema/`).
- **Authentication, Security & File Vault:**
  - `bcryptjs` `^3.0.3` for password hashing.
  - Node.js `crypto` for HMAC-SHA256 signed HTTP-only session cookies (`vtirms_session` in `lib/auth.ts`) and **AES-256-GCM** encrypted file access tokens (`lib/file-security.ts`).
  - Local disk storage (`node:fs/promises`) under `FILE_BASE_DIR` with SHA-256 deduplication and size limits (`lib/file-storage.ts`).
- **Email & Backups:**
  - `nodemailer` `^10.6.1` for SMTP password-reset emails (Gmail SMTP by default in `lib/email.ts`).
  - Automated SQL backups via `mysqldump` (`node:child_process`) with a pure-Node `mysql2` SQL dump fallback (`lib/database-backup.ts`).

### Internal APIs
- **REST Route Handlers (`app/api/`):**
  - `GET /api/auth/session` — Validates the active session cookie and user status.
  - `GET /api/notifications` — Returns role- and OIC-scoped notifications for the active user.
  - `GET /api/files/[id]` — Decrypts AES-256-GCM file tokens, enforces RBAC checks, and streams stored files or generated SVG/HTML/PDF fallbacks.
  - `GET /api/admin/backups/download` — Admin-only `.sql` backup download.
  - `GET /api/geo/search` — Location search backed by MySQL cache and cascading geocoding providers.
  - `GET /api/geo/distance` — Driving distance, duration, and estimated fuel calculation (cached in MySQL `geo_routes`).
  - `GET /api/geo/route-geometry` — GeoJSON road polyline coordinates for Leaflet route rendering.
- **Next.js Server Actions (`actions/`):** Role- and module-scoped RPC mutations and queries validated with `zod` across auth, users, offices, settings, backups, audit/COA reports, vehicles, drivers, incidents, trip tickets, RO/GO/driver portals, dashboard, notifications, search, and health checks.

### External APIs & Services
- **Geocoding (`app/api/geo/search`):** OpenStreetMap Nominatim (`nominatim.openstreetmap.org`), Photon by Komoot (`photon.komoot.io`), Open-Meteo Geocoding (`geocoding-api.open-meteo.com`), and LocationIQ (`us1.locationiq.com`, optional via `LOCATIONIQ_API_KEY`).
- **Routing & Directions (`app/api/geo/distance`, `app/api/geo/route-geometry`):** Project OSRM (`router.project-osrm.org`), OpenStreetMap Germany Routing Mirror (`routing.openstreetmap.de`), and LocationIQ Directions (`us1.locationiq.com`, optional), with Haversine distance fallback.
- **Map Tiles:** OpenStreetMap Tile Server (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`) via Leaflet.
- **SMTP Mail:** Gmail SMTP (`smtp.gmail.com:465` by default) via `nodemailer`.
- **Public HTTPS Tunneling:** Tailscale Funnel (`*.ts.net`) for HTTPS access required by mobile PWA installation and Service Workers.

### Build, Linting & Testing Tooling
- **Bundler:** Turbopack (`next.config.ts`).
- **Linting:** ESLint `^9` with `eslint-config-next` `16.4.0` (`eslint.config.mjs`).
- **Automated & E2E Testing:** Playwright `^1.64.1` and test suites under `.tests/` and `scripts/`.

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
