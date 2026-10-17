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
        <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <User className="size-4" />
        </div>
        <div>
          <CardTitle className="text-sm sm:text-base font-bold text-foreground">
            Personnel Details &amp; Office Assignment
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Official credentials, contact details, and department parameters
          </p>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-y-4 gap-x-6 text-xs">
          <div>
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider mb-1">
              Capitol Office
            </span>
            <p className="font-semibold text-foreground text-sm">
              {user.capitolOffice}
              {office?.shortCode && (
                <span className="text-muted-foreground ml-1.5 font-mono text-xs font-normal">
                  ({office.shortCode})
                </span>
              )}
            </p>
          </div>

          <div>
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider mb-1">
              Designation / Position
            </span>
            <p className="font-semibold text-foreground text-sm">
              {user.position || "Provincial Staff"}
            </p>
          </div>

          <div>
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider mb-1">
              Official Email
            </span>
            <p className="font-mono text-foreground font-medium text-xs">
              {user.email}
            </p>
          </div>

          <div>
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider mb-1">
              Contact Hotline
            </span>
            <p className="font-mono text-foreground font-medium text-xs">
              {user.contactNumber || "None recorded"}
            </p>
          </div>

          <div>
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider mb-1">
              Account Provisioned
            </span>
            <p className="text-foreground font-medium text-xs">
              {createdDateStr}
            </p>
          </div>

          <div>
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider mb-1">
              Last Login Recorded
            </span>
            <p className="font-mono text-foreground font-medium text-xs">
              {formatSpecificLoginTime(user.lastActiveAt)}
            </p>
          </div>

          {/* License details only if driver */}
          {(user.role === "driver" || user.licenseNo) && (
            <div className="sm:col-span-2 md:col-span-3 pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider mb-0.5">
                  Driver License No.
                </span>
                <span className="font-mono font-bold text-foreground text-xs">
                  {user.licenseNo || "DRV-LIC-ONFILE"}
                </span>
              </div>
              {user.licenseExpiry && (
                <div>
                  <span className="text-muted-foreground block text-[11px] font-semibold uppercase tracking-wider mb-0.5">
                    License Expiry
                  </span>
                  <span className="font-mono text-xs text-foreground">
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
