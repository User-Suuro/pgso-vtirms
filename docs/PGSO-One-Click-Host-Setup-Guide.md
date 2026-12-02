# PGSO-VTIRMS — One-Click Host Workstation Setup Guide
**Target Machine:** Designated PGSO Host PC (Windows 11)  
**Architecture:** Local XAMPP MySQL + Bun / Next.js 16 + Tailscale Funnel + GitHub Auto-Update  

This guide replaces manual PowerShell commands with **two Desktop shortcuts** so PGSO personnel never have to open XAMPP, PowerShell, or any code editor.

---

## Part 1: One-Time Setup on the PGSO Host PC (Done by Team GaDoWin — ~10 Minutes)

### Step 1: Install Required Tools (Once Only)
Verify or install these 4 tools on the PGSO PC:
1. **Git for Windows** (`git --version`)
2. **XAMPP for Windows** (with MySQL — `C:\xampp\mysql\bin\mysqld.exe`)
3. **Bun** (`powershell -c "irm bun.sh/install.ps1 | iex"`) + **Node.js LTS**
4. **Tailscale for Windows** (signed in to your tailnet, with **MagicDNS**, **HTTPS Certificates**, and **Funnel** enabled in the Tailscale Admin Console)

### Step 2: Clone the Repository & Create `.env`
Open PowerShell **once** as your team:
```powershell
mkdir C:\PGSO-VTIRMS -ErrorAction SilentlyContinue
cd C:\PGSO-VTIRMS
git clone https://github.com/User-Suuro/pgso-vtirms.git .
bun install
```
Create `C:\PGSO-VTIRMS\.env` with your local MySQL credentials, generated `SESSION_SECRET` / `FILE_ENCRYPTION_KEY`, and your Tailscale `APP_URL` (`https://<pc-name>.<tailnet>.ts.net`).

### Step 3: Initialize the Database (Once Only)
1. Start MySQL in XAMPP once (or run `Start PGSO-VTIRMS Server`), then create the database and push tables:
   ```powershell
   & "C:\xampp\mysql\bin\mysql.exe" -u root -e "CREATE DATABASE IF NOT EXISTS pgso_vtirms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   bunx drizzle-kit push
   ```
2. For a **clean pilot deployment**, skip dummy seeding—simply open `http://localhost:3000` and create the official PGSO Super Admin account. *(For a demo/training database, run `bun run db:seed`.)*

### Step 4: Create the Desktop Shortcuts (and Optional Auto-Start on Boot)
Run this **single command** from `C:\PGSO-VTIRMS`:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-desktop-shortcuts.ps1
```
*(Want the server to start automatically every morning when the PGSO PC turns on? Add `-AutoStart`:)*
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-desktop-shortcuts.ps1 -AutoStart
```

Two clean shortcuts now appear on the Windows Desktop:
- **`Start PGSO-VTIRMS Server`**
- **`Update PGSO-VTIRMS`**

### Step 5: Set Windows Power Settings (Important!)
- Open **Windows Settings → System → Power & battery → Screen and sleep**:
  - Set **When plugged in, put my device to sleep after** → **Never**.
- Ensure the PGSO PC stays connected to **Ethernet** (or stable office Wi-Fi).

---

## Part 2: Daily Use for PGSO Staff (Zero Technical Knowledge Needed)

- **Starting the System (Every Morning):**
  - If `-AutoStart` was enabled, PGSO staff do **nothing**—just open Chrome and go to the bookmarked `https://...ts.net` link.
  - Otherwise, double-click **`Start PGSO-VTIRMS Server`** on the Desktop and minimize the window (do not close it).
- **What `Start PGSO-VTIRMS Server` Does Automatically:**
  1. Starts XAMPP MySQL if it isn't running yet.
  2. Checks GitHub for any new updates pushed by the development team.
     - If **no update** → starts immediately in ~2 seconds.
     - If **an update is available** → saves a timestamped database backup in `backups/`, pulls the new code, installs packages, and rebuilds automatically.
  3. Ensures Tailscale Funnel HTTPS is active and starts the server.

---

## Part 3: How Your Team Pushes Updates From Home (Zero Hassle for PGSO)

1. On your own laptop at home, make your fixes, test them locally, and run:
   ```powershell
   git push origin main
   ```
2. On the PGSO PC:
   - **Automatic on next morning start:** The next time the PC boots or `Start PGSO-VTIRMS Server` runs, it automatically backs up the database, pulls your update, rebuilds, and starts!
   - **Immediate mid-day update:** If you want an urgent fix applied right away, simply tell Sir Victor or Ma'am Donna to double-click **`Update PGSO-VTIRMS`** on the Desktop—takes ~30 seconds, zero typing required.
   - **End Users (RO, Office Head, GO/PA, IRP, Drivers):** Never install or update anything—they just refresh their browser!
