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
      "Encode Trip Tickets & Travel Orders",
      "Request Own, Borrowed, or Pool units",
      "Submit fuel & mileage liquidation",
      "Supports Office Head & OIC sign-off",
    ],
  },
  {
    id: "ttp",
    number: 2,
    title: "Trip Ticket Officer",
    badge: "TTP Role",
    features: [
      "Validate requests & issue RIS #",
      "Assign PGSO Pool vehicles & drivers",
      "Log walk-in & civilian trips",
      "Audit liquidations & close RIS",
    ],
  },
  {
    id: "irp",
    number: 3,
    title: "Insurance & Registration",
    badge: "IRP Role",
    features: [
      "Manage fleet OR/CR & tank baselines",
      "Track LTO & GSIS policy renewals",
      "Verify external borrowed units",
      "Enforce holds on expired units",
    ],
  },
  {
    id: "go",
    number: 4,
    title: "Executive Approver",
    badge: "GO / PA Role",
    features: [
      "Digital RIS sign-off (Governor / PA)",
      "Endorse borrowed & regional trips",
      "Verify civilian lending memos",
    ],
  },
  {
    id: "driver",
    number: 5,
    title: "Motorpool Driver",
    badge: "Driver Role",
    features: [
      "Mobile schedule & trip view",
      "Offline itinerary & odometer logs",
      "View ratings & duty attendance",
    ],
  },
  {
    id: "admin",
    number: 6,
    title: "System Administrator",
    badge: "Admin Role",
    features: [
      "Manage users, offices, fleet & drivers",
      "Access Trip Tickets & Dispatch tools",
      "Update Tuesday fuel rates & policies",
      "Review audit logs & COA reports",
    ],
  },
];
