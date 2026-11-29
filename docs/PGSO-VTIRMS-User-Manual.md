# PGSO-VTIRMS User Manual
**Provincial General Services Office — Vehicle Trip & Insurance Records Management System**  
**Host Organization:** Provincial Government of Camarines Norte (PGSO)  
**Version:** 1.0 (Pilot Deployment Edition)  
**Prepared By:** Team GaDoWin  

---

## Table of Contents

1. [System Overview & User Roles](#1-system-overview--user-roles)
2. [Getting Started & Account Setup](#2-getting-started--account-setup)
3. [Configuring Your Digital Signature Stamp](#3-configuring-your-digital-signature-stamp)
4. [Requesting Office (RO Staff) Guide](#4-requesting-office-ro-staff-guide)
5. [Office Head & Acting OIC Guide](#5-office-head--acting-oic-guide)
6. [Governor's Office / Provincial Administrator (GO / PA) Guide](#6-governors-office--provincial-administrator-go--pa-guide)
7. [PGSO Trip Ticket Officer (TTP) Guide](#7-pgso-trip-ticket-officer-ttp-guide)
8. [Motorpool Driver Portal Guide (Mobile Web App)](#8-motorpool-driver-portal-guide-mobile-web-app)
9. [Insurance & Registration Personnel (IRP) Guide](#9-insurance--registration-personnel-irp-guide)
10. [PGSO System Administrator Guide](#10-pgso-system-administrator-guide)
11. [Reports & Printing Guide](#11-reports--printing-guide)
12. [Troubleshooting & Frequently Asked Questions](#12-troubleshooting--frequently-asked-questions)
13. [Support & Contact Information](#13-support--contact-information)

---

## 1. System Overview & User Roles

**PGSO-VTIRMS** is a web-based fleet management system built for the **Provincial Government of Camarines Norte**. It digitalizes vehicle trip requests, hybrid approvals (Digital & Paper), COA Appendix 63 Fuel Requisition and Issue Slips (RIS), driver field logs, post-trip liquidation, and LTO/GSIS vehicle registration and insurance monitoring.

### Who Uses the System?

| User Role | Primary Responsibilities |
| :--- | :--- |
| **Requesting Office (RO Staff)** | Encodes trip requests (Own Vehicle, PGSO Pool, or Borrowed), prints official slips, and submits post-trip liquidation & driver ratings. |
| **Office Head / Acting OIC** | Reviews and endorses office trip requests with a digital signature stamp, returns incomplete requests, and delegates Acting OIC authority when on leave. |
| **Governor's Office / Provincial Administrator (GO / PA)** | Reviews and digitally signs Fuel RIS approvals, verifies Civilian Lending Endorsement Memos, and reviews executive sign-off history. |
| **PGSO Trip Ticket Officer (TTP)** | Validates compliance (LTO/GSIS & driver license), generates sequential RIS numbers, dispatches vehicles, encodes walk-in requests, and audits liquidations. |
| **Motorpool Driver** | Uses the mobile-friendly Driver Portal (works online and offline) to start trips, log stops, record odometer & fuel receipts, and collect passenger signatures. |
| **Insurance & Registration Personnel (IRP)** | Manages Capitol vehicle records, tracks LTO registration and GSIS insurance renewals on a 12-month calendar, and generates renewal cost forecasts. |
| **PGSO System Administrator** | Provisions user accounts and Capitol offices, manages the driver roster, updates weekly Tuesday fuel prices, and generates COA compliance reports. |

### End-to-End Trip Workflow

```mermaid
flowchart LR
  A["1. RO Staff\nSubmits Request\n(Digital or Paper)"] --> B{"Approval Mode"}
  B -- "Digital Mode" --> C["2. Office Head / OIC\nEndorses & Stamps"]
  C --> D["3. GO / PA\nSigns RIS Digitally"]
  D --> E["4. PGSO TTP\nIssues RIS # & Dispatches"]
  B -- "Paper Mode" --> F["RO Prints Blank Forms\n& Collects Wet-Ink Signatures"]
  F --> E
  E --> G["5. Driver Portal\nStarts Trip, Logs Odometer\n& Passenger Signatures"]
  G --> H["6. RO Liquidation\nUploads Signed TT Scan\n& Rates Driver"]
  H --> I["7. PGSO TTP Audit\nVerifies Fuel Variance\n& Closes Ticket"]
```

### Device & Browser Requirements
- **Desktop / Laptop:** Google Chrome, Microsoft Edge, Firefox, or Safari (latest version). No software installation required.
- **Mobile Phone (Drivers):** Chrome (Android) or Safari (iOS). Supports offline logging when mobile signal drops during field missions.

---

## 2. Getting Started & Account Setup

### 2.1 Logging In
1. Open the **PGSO-VTIRMS** web link provided by PGSO Admin in your browser.
2. Enter your **Email Address** (or Employee ID) and **Password**.
3. Click **Sign In**. The system automatically opens the portal assigned to your role.

> *[Screenshot Placeholder: Login Page — `00-login.png`]*

### 2.2 Changing Your Default Password (First-Time Login)
New accounts start with a temporary password. A yellow banner appears at the top of the screen until you change it:
1. Click your **Name / Avatar** in the top-right corner of the blue header bar.
2. Select **Change Password**.
3. Enter your current temporary password, then enter and confirm your new password (at least 8 characters).
4. Click **Update Password**.

### 2.3 Updating Contact Details & Preferences
1. Click your **Name / Avatar** in the top-right corner.
2. Select **Profile & Contact** to update your mobile number or profile photo.
3. Select **Settings & Preferences** to set your **Default Table Rows Per Page** (5, 10, 25, or 50) and—for signing roles—configure your **Digital Signature Stamp**.

---

## 3. Configuring Your Digital Signature Stamp

**Who can use this:** Office Head / Acting OIC, Governor's Office / Provincial Administrator (GO / PA), PGSO Trip Ticket Officer (TTP), and PGSO Admin.

This is a **one-time setup** per user account.

### Step-by-Step Setup
1. **Sign on clean white paper** using a black or blue pen, then take a clear photo with your phone (PNG, JPG, or WEBP).
2. Open your signature settings:
   - **GO / PA, PGSO TTP, or Office Head / OIC:** Click your name in the top-right header → **Settings & Preferences**. *(GO/PA can also click **Configure Signature Stamp** on their dashboard; Office Heads can also use the **Acting OIC** tab.)*
   - **PGSO Admin:** Click your name in the top-right header → **System Settings** → **Personal Digital Signature Stamp**.
3. Click **Attach** (or **Replace**) inside the **Signature Photo** box and choose your photo.
4. The **Crop & Clean Signature Photo** studio opens automatically:
   - **Drag and resize the blue box** tightly around your signature (excluding desks, paper edges, or surrounding text).
   - Use **Rotate 90°** if the phone photo is sideways.
   - Keep **Remove Paper Background** turned **ON** and adjust the **Keep Faint Ink ↔ Clean Shadows** slider until the **Live Stamp Preview** looks crisp.
5. Click **Apply & Upload Signature** (and **Save Stamp** if prompted).

> *[Screenshot Placeholder: Crop & Clean Signature Studio & Live Stamp Preview — `01-signature-studio.png`]*

- **Note:** If you do not upload a photo, you can still approve requests—the system will automatically stamp your printed name, official title, and approval date. You can revert anytime by clicking **Revert to Text Stamp Only**.

---

## 4. Requesting Office (RO Staff) Guide

### 4.1 Dashboard & Navigation
- **Dashboard:** Shows active/scheduled trips, items needing liquidation or revision, your office's dedicated fleet readiness, and your **office-only** fuel & distance summary.
- **New Request:** Launches the 4-step travel request wizard.
- **My Requests:** Lists all travel requests filed by your office (filterable by *Pending*, *For Revision*, *Approved*, *For Liquidation*, *Liquidated*, and *Cancelled*).
- **My Fleet:** Read-only compliance view of vehicles assigned to your office (LTO & GSIS status synced from IRP).

### 4.2 Filing a New Trip Request (4-Step Wizard)

**Example Scenario:** Requesting 1 ProVet pickup truck for a field inspection at Vinzons Municipal Hall with 3 staff members.

1. **Step 1 — Travel Order & Schedule:**
   - Enter the **Travel Order No.** (e.g., `TO-2026-0015`), **Date Issued**, and **Approving Authority**.
   - Upload a clear scan or photo of the **Approved Travel Order** (PDF, JPG, PNG, or WEBP).
   - *(Optional)* Toggle **Urgent / Emergency Trip** if an emergency mission must depart immediately before a Travel Order is signed—you must provide a justification and upload the follow-up Travel Order within **1 working day**.
   - Enter **Destination**, **Purpose**, **Departure Date & Time**, **Return Date & Time**, and add all **Authorized Passengers** (Name & Designation).
   - Click **Next: Vehicle & Driver**.

2. **Step 2 — Vehicle & Driver Selection:**
   - Choose one of three vehicle sources:
     - **Own Office Vehicle:** Select your office's assigned vehicle and certified office driver. Click **Add Office Vehicle Unit** to create a **Multi-Vehicle Convoy** under the same Travel Order.
     - **Request PGSO Central Pool:** Choose *Both Vehicle & Driver*, *Vehicle Only* (with your office driver), or *Driver Only* (with your office vehicle).
     - **Borrowed / External Unit:** Encode the lending office, plate number, model, and upload the required **Lending Agreement (MOA)**, **LTO OR/CR**, and **External Driver's License** (if using an external driver).
   - **Automatic Safety Guards:** Vehicles with expired LTO/GSIS or `Condemned` status, drivers with expired licenses, duplicate drivers across convoy units, and vehicles/drivers already booked on overlapping dates/times are automatically blocked.
   - Click **Next: Fuel & RIS**.

3. **Step 3 — Fuel Estimate (RIS):**
   - Review or adjust the **Estimated Fuel Allocation (Liters)** based on route distance and current Tuesday Daet fuel rates.
   - *(Optional)* Enter the **DTS Routing Slip / Barcode No.** for cross-reference.
   - Click **Next: Review & Submit**.

4. **Step 4 — Review, Approval Channel & Submit:**
   - Choose your **Approval Mode**:
     - **Digital Approval (Recommended):** Routes online to **Office Head → GO / PA → PGSO TTP**, stamping digital signatures onto the final printouts.
     - **Paper Approval:** Skips online executive sign-off so you can print blank forms immediately, collect physical wet-ink signatures from your Office Head and GO/PA, and submit the signed paper to PGSO.
   - Click **Submit Request**. *(Need to add a different vehicle source under the same Travel Order? Click **Request with Same TO** on the confirmation screen before finalizing.)*

> *[Screenshot Placeholder: RO 4-Step New Request Wizard — `02-ro-new-request.png`]*

### 4.3 Printing Official Slips
- **Digital Mode:** Printing unlocks once **Office Head**, **GO / PA**, and **PGSO TTP** complete issuance. Open the request → click **Print Official Slips** → click **Print / Export PDF**.
- **Paper Mode:** Printing is unlocked immediately after submission so you can print the blank Trip Ticket and Fuel RIS for physical pen signatures.

### 4.4 Submitting Post-Trip Liquidation & Driver Rating
Once a trip is completed:
1. Go to **My Requests**, filter by **For Liquidation**, and click the completed Trip Ticket.
2. Click **Submit Liquidation**.
3. Upload the **Signed Physical Trip Ticket Scan** (required).
4. Confirm the **Starting & Ending Odometer** (pre-filled automatically if the driver used the Driver App) and **Actual Fuel Consumed (Liters)**.
5. Complete the **Driver Performance Rating** (Overall, Punctuality, Safety, Professionalism, and optional remarks).
6. Click **Submit Liquidation to PGSO** for final audit.

---

## 5. Office Head & Acting OIC Guide

Office Heads have all Requesting Office capabilities plus two executive tabs:

### 5.1 Reviewing & Endorsing Requests (`For My Approval`)
1. Open **For My Approval** to view all pending requests submitted by your staff.
2. Click any row to open the Action Options modal or click **Review Request** to inspect the Travel Order, passenger manifest, vehicle compliance, and fuel estimate.
3. Choose an action:
   - **Approve & Endorse:** Shows your **Digital Stamp Preview** (signature photo + name + title). Confirming forwards Digital requests to **GO / PA** (and Paper requests to **PGSO TTP**).
   - **Return to Staff:** Select a deficiency reason and write clear remarks so the staff member can edit and resubmit.

> *[Screenshot Placeholder: Office Head Approval Queue & Digital Stamp Preview — `03-office-head-approval.png`]*

*(Note: When an Office Head submits a trip request themselves, it is automatically endorsed without needing a second click.)*

### 5.2 Appointing an Acting OIC (`Acting OIC` Tab)
When the Office Head is on official travel or leave:
1. Open the **Acting OIC** tab.
2. Select one active staff member from your office, set the **Start Date** and **End Date**, and enter the delegation reference/remarks.
3. Click **Appoint Acting OIC**.
   - During the active date range, the appointed staff member sees **For My Approval** and signs documents as **`[Name] (Acting Head)`**.
   - Only **one** active OIC is allowed per office at a time. You can end the delegation early anytime by clicking **Revoke Active OIC**.

---

## 6. Governor's Office / Provincial Administrator (GO / PA) Guide

### 6.1 Executive Sign-Off Queue (`Executive Sign-Off`)
1. Log in to view the **GO / PA Dashboard** (KPIs for Pending Sign-Off, Digital RIS, Civilian Lending Memos, and Monthly Signed Count).
2. Open **Executive Sign-Off** and use the filter tabs:
   - **Pending Sign-Off:** Requests awaiting executive signature.
   - **Signed History:** Completed digital RIS approvals and PGSO-issued Paper trips (`Paper • PGSO Issued`).
   - **Returned / Disapproved:** Requests returned for correction.
   - Use category pills (*Digital RIS*, *Civilian Memos*, *Paper Routing*, *Out-of-Province*) to filter quickly.

### 6.2 Reviewing & Signing a Request
1. Click any pending request to open **Executive Review**.
2. **Multi-Vehicle Convoy Tabs:** If the Travel Order has 2 or more vehicles, a **Convoy Units** switcher bar appears at the top so you can switch between each companion vehicle and view its sign-off status.
3. Inspect the **Travel Schedule**, **Vehicle & Driver Readiness**, **Authorized Passengers**, **Travel Order Scan**, and **Estimated RIS Fuel Provision**.
4. Choose an action:
   - **Sign & Approve RIS** *(or **Verify GO Endorsement Memo** for Civilian Lending)*: Confirms your digital signature stamp and releases the request to **PGSO TTP** for sequential RIS numbering.
   - If another convoy vehicle under the same Travel Order is still pending, a non-blocking prompt offers **Review Next Unit** or **Dismiss / Stay Here**.
   - **Disapprove / Return (Reason Required):** Sends the request back to the Requesting Office with remarks.

> *[Screenshot Placeholder: GO Executive Review with Convoy Tabs — `04-go-review.png`]*

---

## 7. PGSO Trip Ticket Officer (TTP) Guide

### 7.1 Dashboard & Trip Tickets Queue (`Trip Tickets`)
- **Pending Requests:** Digital requests signed by GO/PA and Paper requests waiting for physical signed copies.
- **Active Dispatches:** Issued Trip Tickets currently `Scheduled` or `In Transit`.
- **Liquidation Due:** Completed trips awaiting RO liquidation or PGSO final audit.
- **Walk-In / Counter:** Requests encoded directly at the PGSO counter.

### 7.2 Verifying & Issuing Sequential RIS Numbers
1. Open a pending request from **Trip Tickets**.
2. For **PGSO Central Pool** requests, select a compliant pool vehicle and eligible driver from the recommendation dropdowns.
   - **Compliance Lockout:** Vehicles with expired LTO/GSIS, `Under Repair`, `Unserviceable`, or `Condemned` status are strictly blocked from dispatch.
3. Complete the **Verification Checklist** on the right:
   - **Digital Mode:** Office Head and GO/PA digital stamps are automatically marked **AUTO** verified.
   - **Paper Mode:** Visually inspect the physical wet-ink signed **Travel Order**, **Trip Ticket**, and **RIS** presented at the counter, then check each **Wet-Ink Verification Checkbox**.
4. Click **Generate RIS #[Number] & Approve**. The system atomically assigns the next sequential RIS Control Number and issues the Trip Ticket.
5. Click **Print Official Trip Ticket & RIS** to print triplicate copies:
   - (1) Requesting Office Original
   - (2) Gas Station PO Duplicate
   - (3) PGSO File Duplicate

> *[Screenshot Placeholder: PGSO TTP Verification Checklist & RIS Issuance — `05-ttp-review.png`]*

### 7.3 Walk-In / Counter Requests & Rescheduling
- **Walk-In / Counter (`+ New Walk-In Request`):** Used when an office or civilian organization brings physical documents directly to PGSO. Civilian Lending walk-ins require uploading the signed **GO Endorsement Memo** scan.
- **Rescheduling an Active Trip:** Open any `Scheduled` or `In Transit` Trip Ticket → click **Reschedule Date** (next to *View Uploaded TO*) to update departure/return dates and times.

### 7.4 Auditing & Closing Post-Trip Liquidation
1. Open a ticket under **Liquidation Due** and click **Audit Liquidation**.
2. Compare the **Odometer Reading**, **Driver Field Log Photos**, and **Actual Fuel Consumed** against the original estimate.
   - If actual fuel differs by more than **±20%**, an automatic **Fuel Variance Warning** highlights the discrepancy for review.
3. Confirm **Signed Physical Trip Ticket Copy Received**, review the driver rating, and click **Finalize & Close Liquidation**.

---

## 8. Motorpool Driver Portal Guide (Mobile Web App)

### 8.1 Viewing Assigned Trips (`My Trips`)
- **Active / Ready Trip Card:** Shows your current mission, destination, vehicle plate, starting odometer, and authorized fuel.
- **Main Driver vs. Relief Driver:** Both the Main Driver and any assigned Relief/Alternate Driver see the same Trip Ticket (synced to one shared record to prevent double entry). Normally the **Main Driver** logs and submits the trip; the **Relief Driver** can take over seamlessly on long trips.
- **Convoy Companion Card:** When traveling in a multi-vehicle convoy, a blue **Convoy Companion** card lists the other vehicle(s) and driver(s) departing on the same Travel Order.

### 8.2 Starting a Trip & After-Hours Policy
1. Open your assigned trip and tap **Start Trip Now**.
   - **Future Trips:** Locked until the authorized departure date.
   - **After 5:00 PM (Active Travel Day):** Permitted with an **After-Hours Departure** notice and logged automatically in PGSO's audit trail (supporting overnight and out-of-province missions).
   - **Lapsed Trips (Past Return Date):** Locked until PGSO TTP reschedules the trip.

### 8.3 Logging Stops, Odometer, Fuel & Passenger Signatures (Online & Offline)
1. Tap **Proceed to Field Trip Log & Stops**.
2. **Add Stops (`+ Add Stop`):** Record each destination leg, departure/arrival time, and distance.
3. **Passenger Signatures:** Tap **Sign** beside any listed passenger (or add an extra authorized passenger).
   - On supported Android phones, the signature pad automatically rotates to **Landscape** with a blurred background for comfortable signing, then returns to portrait upon saving.
4. **Arrival Odometer & Fuel:** Enter the ending odometer reading (or toggle **Odometer Damaged / Override** and enter estimated km), snap/attach the **Odometer Photo**, and log any **Fuel Consumed & Fuel Receipt Photo**.
5. **Works Offline:** If mobile signal drops in remote municipalities, keep logging normally—your draft and photos save locally on your phone and automatically sync to PGSO as soon as internet returns.
6. Tap **Complete & Submit Trip** to send your log to RO and PGSO for liquidation.

> *[Screenshot Placeholder: Mobile Driver Trip Log & Passenger Signature Pad — `06-driver-mobile.png`]*

### 8.4 Trip History & Accessibility Settings
- **History Tab:** Tap any completed or pending-liquidation trip to view the **Submitted Trip & Field Log Summary** (Actual Departure, Actual Arrival, Ending Odometer, Fuel Logged, and clickable **Odometer / Fuel Receipt Photos**).
- **Profile → Display & Accessibility:**
  - **Larger Text:** Increases text size across all Driver Portal screens for easier reading.
  - **High Contrast (Sunlight Mode):** Sharpens borders and darkens labels for outdoor readability in bright sunlight.

---

## 9. Insurance & Registration Personnel (IRP) Guide

### 9.1 Dashboard & Vehicle Management (`Vehicles`)
- **IRP Dashboard:** Highlights expiring/expired LTO registrations and GSIS insurance policies and displays the current month's LTO plate-ending renewal schedule.
- **Vehicles List:** Displays every Capitol unit with clean compliance dots:
  - Green (`Valid`) — Compliant & dispatch-ready
  - Amber (`Expiring Soon`) — Within the renewal warning window
  - Red (`Expired`) — Automatically locked from PGSO dispatch
  - Gray (`Unserviceable` / `Condemned`) — Excluded from dispatch and renewal forecasts
- **Registering / Renewing:** Click **+ Register Vehicle** to add new units, or click any vehicle row → **Process LTO / GSIS Renewal** to upload updated OR/CR, policy documents, renewal fees, and new expiry dates.

### 9.2 12-Month Calendar & Reports (`Event Calendar` & `Reports`)
- **Event Calendar:** Switch between **Validity Matrix** and the **12-Month Event Calendar** to plan monthly LTO (by plate ending digit) and GSIS (by policy anniversary) batch transmittals.
- **IRP Reports (`Reports`):**
  - Generate and print or export CSV for **Fleet Compliance Summary**, **Monthly Action List**, **GSIS Valuation**, and **Grounding Log**.
  - Review the **Monthly Renewal Cost Estimation** table for budget planning (automatically excludes `Condemned` units).

> *[Screenshot Placeholder: IRP 12-Month Calendar & Renewal Cost Forecast — `07-irp-calendar-reports.png`]*

---

## 10. PGSO System Administrator Guide

### 10.1 User & Office Management (`Users & Offices`)
- **Provision New User (`+ Add New User`):** Auto-generates the Employee ID (`EMP-[OFFICE]-[SEQ]`), assigns the Capitol Office and Role, and optionally enables **Certified Driver (`isDriver`)** or **Office Head (`isOfficeHead`)**.
  - *Guardrail:* Only **one active Office Head** is permitted per Capitol office.
- **Offices Tab (`Offices & Departments`):** Register or update Capitol offices and office short codes (up to 80 characters).

### 10.2 Driver Management (`Drivers`)
- Register certified motorpool and office drivers, upload front/back LTO Driver's License scans, track license expiry dates, record official leave dates (automatically blocking overlapping trip bookings), and view Hours/Week/Month duty schedules.

### 10.3 System Settings (`System Settings`)
- **Personal Digital Signature Stamp:** Upload and crop your personal e-signature for documents you issue or endorse.
- **Tuesday Daet Fuel Prices:** Update official weekly **Diesel** and **Gasoline** pump prices every Tuesday (a reminder banner appears on the Admin Dashboard every Tuesday).
- **Operational Thresholds:** Configure LTO/GSIS renewal warning windows, account inactivity threshold, maximum convoy vehicles per Travel Order, liquidation fuel variance alert (`±20%`), and emergency grace period (`1 working day`).

### 10.4 Audit & COA Compliance Reports (`Audit & Reports`)
- **System Audit Log:** Tracks user activity, vehicle updates, and trip request actions with CSV export.
- **COA Fuel & Operations Reports (`/audit-reports/coa`):** Generates printable and CSV-exportable tables for:
  1. *COA Monthly Fuel & Distance Ledger*
  2. *LTO & GSIS Expiry Forecast*
  3. *Capitol Office Travel Frequency*
  4. *Driver Duty & Shift Log*

---

## 11. Reports & Printing Guide

| Document / Report | Who Can Generate It | Format |
| :--- | :--- | :--- |
| **Official Driver's Trip Ticket** | RO, Office Head, GO/PA, PGSO TTP, Admin | Print / Save as PDF (Digital stamped or Paper blank) |
| **COA Appendix 63 Fuel RIS Voucher** | RO, Office Head, GO/PA, PGSO TTP, Admin | Print / Save as PDF (with sequential PGSO RIS #) |
| **COA Monthly Fuel & Operations Reports (4 Tabs)** | PGSO Admin | Print / Save as PDF & CSV Export |
| **IRP Audit & Monthly Renewal Cost Estimation** | IRP & PGSO Admin | Print / Save as PDF & CSV Export |
| **System Activity & Audit Logs** | PGSO Admin | CSV Export |

**Printing Tip:** When clicking **Print / Export PDF**, set margins to **Default** or **Minimum** and enable **Background graphics** in your browser's print dialog so official borders, headers, and digital signatures print clearly.

---

## 12. Troubleshooting & Frequently Asked Questions

| Issue / Question | Cause & Solution |
| :--- | :--- |
| **Forgot my password** | Click **Forgot Password?** on the login page or ask the **PGSO System Administrator** to reset your password in **User Management**. |
| **Vehicle cannot be selected or dispatched** | The vehicle has an expired **LTO Registration** or **GSIS Insurance**, or is marked **Under Repair / Unserviceable / Condemned**. Coordinate with **IRP** to process renewal, or select **PGSO Central Pool**. |
| **Driver is missing from the New Request dropdown** | The driver either has an **expired LTO license**, is on **official leave**, is already assigned to **another convoy unit** in your request, or is **already scheduled** on overlapping travel dates/times. |
| **Print button says "Print Locked (Preview Only)"** | For **Digital Mode** requests, printing unlocks only after **Office Head**, **GO/PA**, and **PGSO TTP** finish approval and RIS issuance. For **Paper Mode**, printing is unlocked immediately after submission. |
| **RIS shows "Net Issue: 0.0 L" after PGSO issuance** | This is normal when the vehicle's current **tank balance** already covers the requested trip fuel (tank deduction). The original requested allocation still displays above it. |
| **Signature photo still has a dark border or faint ink** | Re-upload the photo in **Settings & Preferences**, drag the **blue crop box** tightly around the signature only, and slide **Keep Faint Ink ↔ Clean Shadows** until the preview is crisp. |
| **Driver's "Start Trip" button is locked** | Either the trip's departure date is still in the **future**, or the trip's return date has already **lapsed**. If rescheduled, ask **PGSO TTP** to click **Reschedule Date** on the Trip Ticket. |
| **Driver lost internet during a trip** | Do **not** close/clear browser data. Continue logging stops, odometer, and signatures—the app queues everything locally and syncs automatically once internet returns. |

---

## 13. Support & Contact Information

For account provisioning, password resets, or operational questions, contact:

- **PGSO System Administrator:** `[Insert PGSO Admin Name & Position]`
- **Office Location:** Provincial General Services Office (PGSO), Provincial Capitol Compound, Daet, Camarines Norte
- **Office Phone / Local:** `[Insert PGSO Contact Number]`
- **Official Email:** `[Insert PGSO Support Email]`
- **Office Hours:** Monday – Friday, 8:00 AM – 5:00 PM *(Emergency dispatch support per Capitol protocol)*

For technical issues or software updates during pilot deployment:
- **Development Team:** Team GaDoWin
- **Technical Support Contact:** `[Insert Team Lead Name / Email / Contact Number]`
