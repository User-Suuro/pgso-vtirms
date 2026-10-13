"use client";

import { useState } from "react";
import { SettingsHeader } from "@/components/settings/settings-header";
import { ComplianceSettingsForm } from "@/components/settings/compliance-settings-form";
import { SystemInfoCard } from "@/components/settings/system-info-card";
import type { SystemSettings } from "@/types/settings.types";

interface SettingsViewProps {
  initialSettings: SystemSettings;
}

export function SettingsView({ initialSettings }: SettingsViewProps) {
  const [currentSettings, setCurrentSettings] = useState<SystemSettings>(initialSettings);

  return (
    <div className="space-y-6">
      <SettingsHeader />
      <div className="space-y-6">
        <ComplianceSettingsForm
          initialSettings={currentSettings}
          onSettingsUpdated={setCurrentSettings}
        />
        <SystemInfoCard settings={currentSettings} />
      </div>
    </div>
  );
}
