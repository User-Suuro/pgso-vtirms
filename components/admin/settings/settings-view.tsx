"use client";

import { useState } from "react";
import { SettingsHeader } from "./settings-header";
import { ComplianceSettingsForm } from "./compliance-settings-form";
import { DatabaseBackupCard } from "./database-backup-card";
import { EmailSettingsCard } from "./email-settings-card";
import { SystemInfoCard } from "./system-info-card";
import { DigitalSignatureStampCard } from "@/components/shared/digital-signature-stamp-card";
import type { EmailSettingsSummary, SystemSettings } from "@/types/settings.types";
import type { BackupStatePayload } from "@/types/backup.types";

interface SettingsViewProps {
  initialSettings: SystemSettings;
  initialBackupState: BackupStatePayload;
  initialEmailSettings: EmailSettingsSummary;
  adminName: string;
  adminEmail?: string;
  adminSubtitle: string;
  signatureImageUrl: string | null;
}

export function SettingsView({
  initialSettings,
  initialBackupState,
  initialEmailSettings,
  adminName,
  adminEmail,
  adminSubtitle,
  signatureImageUrl,
}: SettingsViewProps) {
  const [currentSettings, setCurrentSettings] = useState<SystemSettings>(initialSettings);

  return (
    <div className="space-y-6">
      <SettingsHeader />
      <div className="space-y-6">
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              Personal Digital Signature Stamp
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Configure your e-signature for Digital Trip Tickets &amp; RIS documents you issue or endorse.
            </p>
          </div>
          <div className="px-4 sm:px-6 pt-6 pb-6">
            <DigitalSignatureStampCard
              userName={adminName}
              roleSubtitle={adminSubtitle}
              initialSignatureUrl={signatureImageUrl}
            />
          </div>
        </div>

        <ComplianceSettingsForm
          initialSettings={currentSettings}
          onSettingsUpdated={setCurrentSettings}
        />
        <EmailSettingsCard
          initialSummary={initialEmailSettings}
          adminEmail={adminEmail}
        />
        <DatabaseBackupCard initialState={initialBackupState} />
        <SystemInfoCard settings={currentSettings} />
      </div>
    </div>
  );
}
