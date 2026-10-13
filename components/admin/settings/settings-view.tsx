"use client";

import { useState } from "react";
import { SettingsHeader } from "./settings-header";
import { ComplianceSettingsForm } from "./compliance-settings-form";
import { SystemInfoCard } from "./system-info-card";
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
