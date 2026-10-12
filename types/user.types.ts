export interface RoleOption {
  id: string;
  number: number;
  title: string;
  badge: string;
  features: string[];
}

export const CAPITOL_OFFICES: string[] = [
  "Provincial Governor's Office (PGO)",
  "Provincial Administrator's Office (PAO)",
  "Provincial General Services Office (PGSO)",
  "Provincial Planning and Development Office (PPDO)",
  "Provincial Engineering Office (PEO)",
  "Provincial Health Office (PHO)",
  "Office of the Provincial Agriculturist (OPAg)",
  "Provincial Disaster Risk Reduction and Management Office (PDRRMO)",
  "Provincial Social Welfare and Development Office (PSWDO)",
  "Provincial Treasurer's Office (PTO)",
  "Provincial Accounting Office (PACCO)",
  "Provincial Budget Office (PBO)",
  "Provincial Assessor's Office (PASSO)",
  "Provincial Legal Office (PLO)",
  "Provincial Veterinary Office (ProVet)",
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
