"use client";

import { User } from "@phosphor-icons/react/dist/ssr";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { formatSpecificLoginTime } from "@/lib/format-last-active";

interface UserProfileOverviewProps {
  user: {
    id: number;
    fullName: string;
    employeeId: string;
    email: string;
    contactNumber: string | null;
    capitolOffice: string;
    position: string | null;
    role: string;
    licenseNo: string | null;
    licenseType: string | null;
    licenseExpiry: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    lastActiveAt: string | null;
  };
  office?: {
    id: number;
    officeName: string;
    shortCode: string | null;
    contactPerson: string | null;
  } | null;
}

export function UserProfileOverview({ user, office }: UserProfileOverviewProps) {
  const createdDateStr = new Date(user.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden p-0">
      <CardHeader className="p-4 sm:p-5 border-b border-border bg-muted/15 flex flex-row items-center gap-2.5">
        <div className="size-8 rounded-lg bg-muted text-muted-foreground border border-border flex items-center justify-center shrink-0">
          <User className="size-4" />
        </div>
        <div>
          <CardTitle className="text-sm sm:text-base font-semibold text-foreground">
            Personnel Details &amp; Office Assignment
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Official credentials, contact details, and department parameters
          </p>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider">
              Capitol Office
            </span>
            <p className="font-semibold text-foreground text-xs leading-snug">
              {user.capitolOffice}
            </p>
            {office?.shortCode && (
              <p className="text-[11px] text-muted-foreground font-mono">
                Code: {office.shortCode}
              </p>
            )}
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider">
              Designation / Position
            </span>
            <p className="font-semibold text-foreground text-xs leading-snug">
              {user.position || "Provincial Staff"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Authorized System User
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider">
              Official Email
            </span>
            <p className="font-semibold text-foreground text-xs truncate" title={user.email}>
              {user.email}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Portal Login Identifier
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider">
              Contact Hotline
            </span>
            <p className="font-semibold text-foreground text-xs tabular-nums">
              {user.contactNumber || "None recorded"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Mobile / Dispatch Number
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider">
              Account Provisioned
            </span>
            <p className="font-semibold text-foreground text-xs">
              {createdDateStr}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Registry Activation Date
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider">
              Last Login Recorded
            </span>
            <p className="font-semibold text-foreground text-xs tabular-nums">
              {formatSpecificLoginTime(user.lastActiveAt)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Latest Session Timestamp
            </p>
          </div>

          {/* License details only if driver */}
          {(user.role === "driver" || user.licenseNo) && (
            <div className="sm:col-span-2 lg:col-span-3 p-3.5 rounded-xl border border-border bg-muted/20 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider mb-0.5">
                  Driver License No.
                </span>
                <span className="font-mono font-semibold text-foreground text-xs">
                  {user.licenseNo || "DRV-LIC-ONFILE"}
                </span>
              </div>
              {user.licenseExpiry && (
                <div>
                  <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider mb-0.5">
                    License Expiry
                  </span>
                  <span className="font-semibold text-xs text-foreground">
                    {user.licenseExpiry}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
