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
      "Encode Trip Tickets & upload Travel Orders",
      "Request Own, Borrowed, or PGSO Pool units",
      "Submit post-trip fuel & mileage liquidation",
      "Supports Office Head & Acting OIC sign-off",
    ],
  },
  {
    id: "ttp",
    number: 2,
    title: "Trip Ticket Officer",
    badge: "TTP Role",
    features: [
      "Validate requests & issue sequential RIS #",
      "Assign PGSO Pool vehicles & drivers",
      "Log walk-in & civilian lending trips",
      "Audit liquidations & close completed RIS",
    ],
  },
  {
    id: "irp",
    number: 3,
    title: "Insurance & Registration",
    badge: "IRP Role",
    features: [
      "Manage Capitol fleet OR/CR & tank baselines",
      "Track LTO & GSIS policy renewal cycles",
      "Verify external borrowed vehicles & drivers",
      "Enforce compliance holds on expired units",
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
      "Approve civilian lending endorsements",
    ],
  },
  {
    id: "driver",
    number: 5,
    title: "Motorpool Driver",
    badge: "Driver Role",
    features: [
      "Mobile driver schedule & trip view",
      "Offline/online itinerary & odometer entry",
      "View ratings & duty attendance logs",
    ],
  },
  {
    id: "admin",
    number: 6,
    title: "System Administrator",
    badge: "Admin Role",
    features: [
      "Manage users, offices, fleet & drivers",
      "Update Tuesday fuel rates & policies",
      "Review audit logs & COA reports",
    ],
  },
];
