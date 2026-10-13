export interface AuditEventItem {
  id: string;
  timestamp: string;
  module: "users" | "offices" | "vehicles" | "registration" | "security";
  action: string;
  performedBy: string;
  targetEntity: string;
  details: string;
  severity: "info" | "warning" | "success" | "critical";
}

export interface AuditKpis {
  totalEvents: number;
  userActions: number;
  fleetComplianceEvents: number;
  securityLogins: number;
}
