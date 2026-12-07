import bcrypt from "bcryptjs";
import { and, eq, gte, inArray, lte, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { TopHeader } from "@/components/layout/top-header";
import { Navbar } from "@/components/layout/navbar";
import { DefaultPasswordBanner } from "@/components/layout/default-password-banner";
import { AppShellMain } from "@/components/layout/app-shell-main";
import { SessionWatchdog } from "@/components/layout/session-watchdog";
import { getNotificationsForSession } from "@/actions/notification.actions";
import { getEncryptedFileUrl } from "@/lib/file-security";
import {
  getNavLinksForRole,
  getRoleLabel,
  type TopHeaderUser,
} from "@/types/dashboard.types";
import { getOfficeShortcut } from "@/lib/format-office";
import type { AuthSessionUser } from "@/lib/auth";

interface AppShellProps {
  session: AuthSessionUser;
  children: React.ReactNode;
}

const defaultPasswordCheckCache = new Map<string, boolean>();

async function checkIsDefaultPassword(passwordHash?: string | null): Promise<boolean> {
  if (!passwordHash) return false;
  const cached = defaultPasswordCheckCache.get(passwordHash);
  if (cached !== undefined) return cached;
  try {
    const matches = await bcrypt.compare("password123", passwordHash);
    if (defaultPasswordCheckCache.size > 500) {
      defaultPasswordCheckCache.clear();
    }
    defaultPasswordCheckCache.set(passwordHash, matches);
    return matches;
  } catch {
    return false;
  }
}

export async function AppShell({ session, children }: AppShellProps) {
  let effectiveIsHead = Boolean(session.isOfficeHead);
  let effectiveIsPermHead = Boolean(session.isOfficeHead);
  let effectiveIsActingOic = false;
  let effectiveRoleLabel = getRoleLabel(session.role);
  let pendingBadgeCount = 0;

  let dbUser: schema.User | null = null;
  let activeOicRows: (typeof schema.officeHeadDelegations.$inferSelect)[] = [];
  let pendingExecCount = 0;

  try {
    const todayStr = new Date().toISOString().slice(0, 10);
    const [foundUser, oicRows, execRows] = await Promise.all([
      db
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, session.id))
        .then((r) => r[0] || null),
      session.role === "ro"
        ? db
            .select()
            .from(schema.officeHeadDelegations)
            .where(
              and(
                eq(schema.officeHeadDelegations.oicUserId, session.id),
                inArray(schema.officeHeadDelegations.status, ["active", "scheduled"]),
                lte(schema.officeHeadDelegations.startDate, new Date(todayStr)),
                gte(schema.officeHeadDelegations.endDate, new Date(todayStr))
              )
            )
        : Promise.resolve([]),
      session.role === "go"
        ? db
            .select({ id: schema.tripRequests.id })
            .from(schema.tripRequests)
            .where(eq(schema.tripRequests.status, "pending_executive"))
        : Promise.resolve([]),
    ]);
    dbUser = foundUser;
    activeOicRows = oicRows;
    pendingExecCount = execRows.length;
  } catch {
    // Fallback safely to session values if DB read transiently fails
  }

  if (dbUser && !dbUser.isActive) {
    redirect("/?deactivated=1");
  }

  if (session.role === "ro") {
    try {
      const isPermHead = Boolean(dbUser?.isOfficeHead || session.isOfficeHead);
      const isOic = activeOicRows.length > 0;
      effectiveIsPermHead = isPermHead;
      effectiveIsActingOic = isOic && !isPermHead;
      effectiveIsHead = isPermHead || isOic;

      const officeShort = getOfficeShortcut(
        dbUser?.capitolOffice || session.capitolOffice || ""
      );
      if (isPermHead) {
        effectiveRoleLabel = `Office Head • ${officeShort}`;
      } else if (isOic) {
        effectiveRoleLabel = `Acting OIC • ${officeShort}`;
      } else {
        effectiveRoleLabel = `Requesting Office • ${officeShort}`;
      }

      if (effectiveIsHead) {
        const officeName = dbUser?.capitolOffice || session.capitolOffice;
        const officeWhere = dbUser?.officeId
          ? or(
              eq(schema.tripRequests.officeId, dbUser.officeId),
              eq(schema.tripRequests.requestingOffice, officeName)
            )
          : eq(schema.tripRequests.requestingOffice, officeName);

        const pendingHead = await db
          .select({ id: schema.tripRequests.id })
          .from(schema.tripRequests)
          .where(and(officeWhere, eq(schema.tripRequests.status, "pending_office_head")));
        pendingBadgeCount = pendingHead.length;
      }
    } catch {
      // Fallback safely to session values if DB read transiently fails
    }
  } else if (session.role === "go") {
    pendingBadgeCount = pendingExecCount;
  }

  const [isUsingDefaultPassword, notifications] = await Promise.all([
    checkIsDefaultPassword(dbUser?.passwordHash),
    getNotificationsForSession({
      session,
      dbUser,
      isOfficeHead: effectiveIsHead,
    }),
  ]);
  const displayFullName = dbUser?.fullName || session.fullName;
  const currentUser: TopHeaderUser = {
    name: displayFullName,
    role: effectiveRoleLabel,
    avatarText: displayFullName.slice(0, 2).toUpperCase(),
    avatarUrl: getEncryptedFileUrl(dbUser?.avatarImageId, { scope: "user_avatar" }),
    signatureImageUrl: dbUser?.signatureImageId
      ? getEncryptedFileUrl(dbUser.signatureImageId, { scope: "trip_ticket_doc" })
      : null,
    roleKey: session.role,
    employeeId: dbUser?.employeeId || session.employeeId,
    email: dbUser?.email || session.email,
    contactNumber: dbUser?.contactNumber || null,
    capitolOffice: dbUser?.capitolOffice || session.capitolOffice,
    position: dbUser?.position || null,
    isOfficeHead: effectiveIsPermHead,
    isActingOic: effectiveIsActingOic,
    isDriver: Boolean(dbUser?.isDriver || session.isDriver),
    isUsingDefaultPassword,
  };

  const navLinks = getNavLinksForRole(session.role, {
    isOfficeHead: effectiveIsHead,
    isPermanentHead: effectiveIsPermHead,
    pendingBadgeCount,
  });

  return (
    <div className="min-h-screen bg-background print:bg-white print:min-h-0 flex flex-col font-sans">
      <SessionWatchdog />
      <div className="sticky top-0 z-40 print:hidden">
        <TopHeader
          user={currentUser}
          notifications={notifications}
          notificationCount={notifications.length}
        />
        <Navbar links={navLinks} />
      </div>
      <DefaultPasswordBanner user={currentUser} />
      <AppShellMain>{children}</AppShellMain>
    </div>
  );
}
