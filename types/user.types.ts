export interface RoleOption {
  id: string;
  number: number;
  title: string;
  badge: string;
  features: string[];
}

export const CAPITOL_OFFICES: string[] = [
  "Provincial Health Office (PHO) — [Office #6 of 15]",
  "Provincial Governor's Office (PGO) — [Office #1 of 15]",
  "Provincial Administrator's Office (PAO) — [Office #2 of 15]",
  "Provincial General Services Office (PGSO) — [Office #3 of 15]",
  "Provincial Planning & Development Office (PPDO) — [Office #4 of 15]",
  "Provincial Engineering Office (PEO) — [Office #5 of 15]",
  "Provincial Agriculture Office (OPAg) — [Office #7 of 15]",
  "Provincial Disaster Risk Reduction & Management Office (PDRRMO) — [Office #8 of 15]",
  "Provincial Social Welfare & Development Office (PSWDO) — [Office #9 of 15]",
  "Provincial Treasurer's Office (PTO) — [Office #10 of 15]",
  "Provincial Accounting Office (PACCO) — [Office #11 of 15]",
  "Provincial Budget Office (PBO) — [Office #12 of 15]",
  "Provincial Assessor's Office (PASSO) — [Office #13 of 15]",
  "Provincial Legal Office (PLO) — [Office #14 of 15]",
  "Provincial Veterinary Office (ProVet) — [Office #15 of 15]",
];

export const DEFAULT_ROLES: RoleOption[] = [
  {
    id: "ro",
    number: 1,
    title: "Requesting Office",
    badge: "RO Role",
    features: [
      "Submit Official Trip Ticket Requests",
      "Borrow Available Office Vehicles",
      "Track Department Fleet Status",
      "Submit Type A Post-Trip Liquidation",
    ],
  },
  {
    id: "ttp",
    number: 2,
    title: "Trip Ticket Personnel",
    badge: "TTP Role",
    features: [
      "Process Central Queue & Assign Trip Numbers",
      "Dispatch PGSO Pool Fleet & Plantilla Drivers",
      "Reject Requests with Deficiency Remarks",
      "Review & Close Post-Trip Audits",
    ],
  },
  {
    id: "irp",
    number: 3,
    title: "Insurance & Registration",
    badge: "IRP Role",
    features: [
      "Vehicle Registry & Heavy Equipment (UR)",
      "LTO Registration Validity & Renewal Alerts",
      "GSIS Comprehensive Insurance Policies",
      "Fleet Maintenance & Inspection Records",
    ],
  },
  {
    id: "driver",
    number: 4,
    title: "Motorpool Driver",
    badge: "Driver Role",
    features: [
      "Mobile Web Responsive Interface",
      "View Assigned Missions & Passenger Manifest",
      "Log Intermediate Field Itinerary Stops",
    ],
  },
  {
    id: "admin",
    number: 5,
    title: "System Administrator",
    badge: "Admin Role",
    features: [
      "User Management & Account Provisioning",
      "Provincial Fleet & Dispatch Oversight",
      "Fuel Benchmark Rate Configuration",
    ],
  },
];
