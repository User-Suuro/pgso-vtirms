import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import {
  getEmailSettingsAction,
  getSystemSettingsAction,
} from "@/actions/settings.actions";
import { getBackupStateAction } from "@/actions/backup.actions";
import { SettingsView } from "@/components/admin/settings/settings-view";

export const metadata: Metadata = {
  title: "System Settings | PGSO-VTIRMS",
  description: "Configure provincial vehicle compliance thresholds and operational settings.",
};

export const instant = false;

export default async function SettingsPage() {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "admin") {
    redirect("/unauthorized");
  }

  const [settings, backupState, emailSettings, dbUser] = await Promise.all([
    getSystemSettingsAction(),
    getBackupStateAction(),
    getEmailSettingsAction(),
    db
      .select({
        fullName: schema.users.fullName,
        email: schema.users.email,
        position: schema.users.position,
        capitolOffice: schema.users.capitolOffice,
        signatureImageId: schema.users.signatureImageId,
      })
      .from(schema.users)
      .where(eq(schema.users.id, session.id))
      .then((r) => r[0] || null),
  ]);

  const signatureImageUrl = dbUser?.signatureImageId
    ? getEncryptedFileUrl(dbUser.signatureImageId, { scope: "trip_ticket_doc" })
    : null;

  return (
    <SettingsView
      initialSettings={settings}
      initialBackupState={backupState}
      initialEmailSettings={emailSettings}
      adminName={dbUser?.fullName || session.fullName}
      adminEmail={dbUser?.email || session.email}
      adminSubtitle={dbUser?.position || dbUser?.capitolOffice || "PGSO System Administrator"}
      signatureImageUrl={signatureImageUrl}
    />
  );
}
