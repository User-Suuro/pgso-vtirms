"use client";

import {
  Plus,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VehicleComboboxField } from "@/components/trip-tickets/new/vehicle-combobox-field";
import { DriverComboboxField } from "@/components/trip-tickets/new/driver-combobox-field";
import { OfficeComboboxField } from "@/components/trip-tickets/new/office-combobox-field";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import type {
  AvailableDriverOption,
  AvailableVehicleOption,
} from "@/types/trip-ticket.types";
import type { OfficeOptionItem } from "@/components/trip-tickets/new/office-combobox-field";
import type {
  WalkInPoolSubmode,
  WalkInUnitDraft,
  WalkInUnitHighLevelSource,
} from "@/components/trip-tickets/new/walkin-wizard-types";

interface WalkinConvoyUnitCardProps {
  unit: WalkInUnitDraft;
  index: number;
  unitCode: string;
  officeId?: number;
  officeName?: string;
  officeShort: string;
  isCivilian: boolean;
  offices: OfficeOptionItem[];
  vehicles: AvailableVehicleOption[];
  drivers: AvailableDriverOption[];
  onChange: (patch: Partial<WalkInUnitDraft>) => void;
  onRemove?: () => void;
}

function mapSourceType(
  highLevelSource: WalkInUnitHighLevelSource,
  poolSubmode: WalkInPoolSubmode
): WalkInUnitDraft["sourceType"] {
  if (highLevelSource === "own") return "own_vehicle";
  if (highLevelSource === "capitol") return "capitol_borrowed";
  if (highLevelSource === "external") return "borrowed_external";
  if (poolSubmode === "vehicle-only") return "pgso_pool_vehicle";
  if (poolSubmode === "driver-only") return "ro_vehicle_pgso_driver";
  return "pgso_pool_both";
}

export function WalkinConvoyUnitCard({
  unit,
  index,
  unitCode,
  officeId,
  officeName,
  officeShort,
  isCivilian,
  offices,
  vehicles,
  drivers,
  onChange,
  onRemove,
}: WalkinConvoyUnitCardProps) {
  const officeDrivers = drivers.filter((d) => {
    if (officeId && d.officeId) return d.officeId === officeId;
    if (officeName && d.capitolOffice) {
      return d.capitolOffice.toLowerCase() === officeName.toLowerCase();
    }
    return false;
  });
  const ownScopedDrivers = officeDrivers.length > 0 ? officeDrivers : drivers;

  const selectedVehicle = vehicles.find((v) => v.id === unit.assignedVehicleId);
  const selectedDriver = drivers.find((d) => d.id === unit.assignedDriverId);

  const isExternal = unit.highLevelSource === "external";
  const isComplianceOk = isExternal ? unit.extIrpCleared : Boolean(selectedVehicle);

  const handleSwitchHighLevel = (src: WalkInUnitHighLevelSource) => {
    if (isCivilian && src !== "own") return;
    const nextSubmode = isCivilian ? "vehicle-and-driver" : unit.poolSubmode;
    onChange({
      highLevelSource: src,
      poolSubmode: nextSubmode,
      sourceType: isCivilian ? "pgso_pool_both" : mapSourceType(src, nextSubmode),
    });
  };

  const handleSwitchPoolSubmode = (sub: WalkInPoolSubmode) => {
    onChange({
      poolSubmode: sub,
      sourceType: mapSourceType("pool", sub),
    });
  };

  return (
    <div
      className={`p-4 sm:p-5 rounded-xl border ${index === 0 ? "border-border" : "border-primary/30"
        } bg-card space-y-5 shadow-2xs`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded bg-primary text-primary-foreground text-[11px] font-bold">
            Vehicle Unit #{index + 1}
          </span>
          <span className="text-xs font-bold text-foreground">
            {index === 0 ? "Lead / Primary Vehicle" : "Companion Convoy Vehicle"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono font-bold text-primary bg-primary/10 border border-primary/20 px-2.5 py-0.5 rounded">
            {unitCode}
          </span>
          {onRemove && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRemove}
              className="h-7 px-2 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 cursor-pointer gap-1"
            >
              <Trash className="size-3.5" />
              <span>Remove</span>
            </Button>
          )}
        </div>
      </div>

      {/* 3-Column Visual Vehicle Source Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            id: "own" as const,
            disabled: false,
            title: isCivilian
              ? "PGSO Own Assigned Fleet"
              : `${officeShort}’s Own Assigned Vehicle`,
            sub: isCivilian
              ? "Assign PGSO vehicle & driver for Civilian Lending"
              : `Units assigned to ${officeShort} (select PGSO office for borrowed PGSO fleet)`,
          },
          {
            id: "capitol" as const,
            disabled: isCivilian,
            title: "Capitol Inter-Office Borrowed",
            sub: "Borrow another Capitol office’s unit",
          },
          {
            id: "external" as const,
            disabled: isCivilian,
            title: "External Borrowed Vehicle",
            sub: "Requires PGSO IRP OR/CR verification",
          },
        ].map((card) => {
          const active = unit.highLevelSource === card.id;
          return (
            <button
              key={card.id}
              type="button"
              disabled={card.disabled}
              onClick={() => handleSwitchHighLevel(card.id)}
              className={`text-left rounded-xl p-3.5 transition-all space-y-1 ${card.disabled
                ? "opacity-45 cursor-not-allowed border border-border bg-muted/40"
                : active
                  ? "border-2 border-primary bg-primary/5 cursor-pointer shadow-2xs"
                  : "border border-border bg-card hover:border-primary/40 cursor-pointer"
                }`}
            >
              <span className="text-xs font-bold text-foreground block">
                {card.title}
              </span>
              <span className="text-[11px] text-muted-foreground block">
                {card.sub}
              </span>
            </button>
          );
        })}
      </div>

      {/* SOURCE A: OWN VEHICLE */}
      {unit.highLevelSource === "own" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-border/70">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-foreground">
              Select {officeShort} Assigned Vehicle{" "}
              <span className="text-destructive">*</span>
            </label>
            <VehicleComboboxField
              vehicles={vehicles}
              value={unit.assignedVehicleId}
              onChange={(vehicleId, veh) =>
                onChange({
                  assignedVehicleId: vehicleId,
                  fuelType: veh.fuelType || unit.fuelType || "Diesel",
                })
              }
              onClear={() => onChange({ assignedVehicleId: undefined })}
            />
            {selectedVehicle && <VehicleBadges vehicle={selectedVehicle} />}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-foreground">
              Designated {officeShort} Driver{" "}
              <span className="text-destructive">*</span>
            </label>
            <DriverComboboxField
              hideHeader
              drivers={ownScopedDrivers}
              excludeIds={unit.relayDriverId ? [unit.relayDriverId] : []}
              value={unit.assignedDriverId}
              onChange={(driverId, drv) =>
                onChange({
                  assignedDriverId: driverId,
                  roDriverName: drv.fullName,
                  ...(unit.relayDriverId === driverId
                    ? { relayDriverId: undefined }
                    : {}),
                })
              }
              onClear={() =>
                onChange({ assignedDriverId: undefined, roDriverName: undefined })
              }
              placeholder={`Search ${officeShort} driver...`}
            />
            <DriverBadges
              driverName={selectedDriver?.fullName || unit.roDriverName}
              assignedDriverId={unit.assignedDriverId}
              licenseNo={selectedDriver?.licenseNo || undefined}
              isCompliant={Boolean(selectedDriver || unit.roDriverName?.trim())}
              reliefEnabled={unit.reliefEnabled}
              relayDriverId={unit.relayDriverId}
              drivers={ownScopedDrivers}
              onToggleRelief={(enabled) =>
                onChange({
                  reliefEnabled: enabled,
                  relayDriverId: enabled ? unit.relayDriverId : undefined,
                })
              }
              onSelectRelay={(driverId) => onChange({ relayDriverId: driverId })}
            />
          </div>
        </div>
      )}

      {/* SOURCE B: CAPITOL INTER-OFFICE BORROWED */}
      {unit.highLevelSource === "capitol" && (
        <div className="space-y-4 pt-3 border-t border-border/70">
          <div className="p-3.5 rounded-xl border border-primary/25 bg-primary/5 text-xs text-foreground">
            <strong className="text-primary">Capitol Inter-Office Borrowing:</strong>{" "}
            Both units belong to Provincial Capitol offices (LTO/GSIS auto-verified
            &mdash; no IRP gate). Attach the signed{" "}
            <strong>Lending Office Head Consent Memo</strong> below.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">
                Lending Capitol Office <span className="text-destructive">*</span>
              </label>
              <OfficeComboboxField
                offices={offices}
                value={
                  offices.find((o) => o.name === unit.borrowedLendingOffice)?.id
                }
                onChange={(_id, name) =>
                  onChange({ borrowedLendingOffice: name })
                }
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-foreground">
                Lending Office Unit <span className="text-destructive">*</span>
              </label>
              <VehicleComboboxField
                vehicles={vehicles}
                value={unit.assignedVehicleId}
                onChange={(vehicleId, veh) =>
                  onChange({
                    assignedVehicleId: vehicleId,
                    fuelType: veh.fuelType || unit.fuelType || "Diesel",
                  })
                }
                onClear={() => onChange({ assignedVehicleId: undefined })}
              />
              {selectedVehicle && <VehicleBadges vehicle={selectedVehicle} />}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-foreground">
                Capitol Staff Driver <span className="text-destructive">*</span>
              </label>
              <DriverComboboxField
                hideHeader
                drivers={drivers}
                excludeIds={unit.relayDriverId ? [unit.relayDriverId] : []}
                value={unit.assignedDriverId}
                onChange={(driverId) =>
                  onChange({
                    assignedDriverId: driverId,
                    ...(unit.relayDriverId === driverId
                      ? { relayDriverId: undefined }
                      : {}),
                  })
                }
                onClear={() => onChange({ assignedDriverId: undefined })}
                placeholder="Search Capitol chauffeur..."
              />
            </div>
          </div>

          <WalkinFileUploadBox
            label="Lending Office Head Consent Memo"
            placeholder="Attach signed inter-office consent memo (PDF/JPG/PNG)"
            required
            value={unit.consentScan}
            onUploaded={(meta) =>
              onChange({
                consentScan: meta,
                borrowedAgreementFileId: meta.fileId,
              })
            }
            onClear={() =>
              onChange({
                consentScan: null,
                borrowedAgreementFileId: undefined,
              })
            }
          />
        </div>
      )}

      {/* SOURCE C: PGSO CENTRAL POOL */}
      {unit.highLevelSource === "pool" && (
        <div className="space-y-4 pt-3 border-t border-border/70">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border/60">
            <div>
              <span className="text-xs font-bold text-foreground block">
                Dispatch Provision / Sourcing Requirement{" "}
                <span className="text-destructive">*</span>
              </span>
              <span className="text-[11px] text-muted-foreground">
                {unit.poolSubmode === "vehicle-only"
                  ? `PGSO provides the pool unit; ${officeShort} deploys its own staff driver.`
                  : unit.poolSubmode === "driver-only"
                    ? "PGSO assigns a certified pool driver to operate a Capitol/RO vehicle."
                    : "PGSO allocates both a pool vehicle and certified pool chauffeur."}
              </span>
            </div>

            <div className="inline-flex items-center gap-1 bg-muted p-1 rounded-lg border border-border text-[11px] font-semibold flex-wrap self-start sm:self-auto">
              <button
                type="button"
                onClick={() => handleSwitchPoolSubmode("vehicle-and-driver")}
                className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${unit.poolSubmode === "vehicle-and-driver"
                  ? "bg-primary text-primary-foreground shadow-xs font-bold"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                Both Vehicle &amp; Driver
              </button>
              {!isCivilian && (
                <>
                  <button
                    type="button"
                    onClick={() => handleSwitchPoolSubmode("vehicle-only")}
                    className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${unit.poolSubmode === "vehicle-only"
                      ? "bg-primary text-primary-foreground shadow-xs font-bold"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    Pool Vehicle Only ({officeShort} Driver)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchPoolSubmode("driver-only")}
                    className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${unit.poolSubmode === "driver-only"
                      ? "bg-primary text-primary-foreground shadow-xs font-bold"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    Driver / Drivers Only (RO Vehicle)
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-foreground">
                {unit.poolSubmode === "driver-only"
                  ? "Select RO Vehicle (Capitol Fleet)"
                  : "Assign PGSO Pool Vehicle"}{" "}
                <span className="text-destructive">*</span>
              </label>
              <VehicleComboboxField
                vehicles={vehicles}
                value={unit.assignedVehicleId}
                onChange={(vehicleId, veh) =>
                  onChange({
                    assignedVehicleId: vehicleId,
                    fuelType: veh.fuelType || unit.fuelType || "Diesel",
                  })
                }
                onClear={() => onChange({ assignedVehicleId: undefined })}
              />
              {selectedVehicle && <VehicleBadges vehicle={selectedVehicle} />}
            </div>

            {unit.poolSubmode === "vehicle-only" ? (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-foreground">
                  Designated {officeShort} Driver{" "}
                  <span className="text-destructive">*</span>
                </label>
                <DriverComboboxField
                  hideHeader
                  drivers={ownScopedDrivers}
                  excludeIds={unit.relayDriverId ? [unit.relayDriverId] : []}
                  value={unit.assignedDriverId}
                  onChange={(driverId, drv) =>
                    onChange({
                      assignedDriverId: driverId,
                      roDriverName: drv.fullName,
                      ...(unit.relayDriverId === driverId
                        ? { relayDriverId: undefined }
                        : {}),
                    })
                  }
                  onClear={() =>
                    onChange({ assignedDriverId: undefined, roDriverName: undefined })
                  }
                  placeholder={`Search ${officeShort} driver...`}
                />
                <DriverBadges
                  driverName={selectedDriver?.fullName || unit.roDriverName}
                  assignedDriverId={unit.assignedDriverId}
                  licenseNo={selectedDriver?.licenseNo || undefined}
                  isCompliant={Boolean(selectedDriver || unit.roDriverName?.trim())}
                  reliefEnabled={unit.reliefEnabled}
                  relayDriverId={unit.relayDriverId}
                  drivers={ownScopedDrivers}
                  onToggleRelief={(enabled) =>
                    onChange({
                      reliefEnabled: enabled,
                      relayDriverId: enabled ? unit.relayDriverId : undefined,
                    })
                  }
                  onSelectRelay={(driverId) =>
                    onChange({ relayDriverId: driverId })
                  }
                />
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-foreground">
                  Assign Primary PGSO Pool Driver{" "}
                  <span className="text-destructive">*</span>
                </label>
                <DriverComboboxField
                  hideHeader
                  drivers={drivers}
                  excludeIds={unit.relayDriverId ? [unit.relayDriverId] : []}
                  value={unit.assignedDriverId}
                  onChange={(driverId) =>
                    onChange({
                      assignedDriverId: driverId,
                      ...(unit.relayDriverId === driverId
                        ? { relayDriverId: undefined }
                        : {}),
                    })
                  }
                  onClear={() => onChange({ assignedDriverId: undefined })}
                  placeholder="Search available driver..."
                />
                <DriverBadges
                  driverName={selectedDriver?.fullName}
                  assignedDriverId={unit.assignedDriverId}
                  licenseNo={selectedDriver?.licenseNo || undefined}
                  isCompliant={Boolean(selectedDriver)}
                  reliefEnabled={unit.reliefEnabled}
                  relayDriverId={unit.relayDriverId}
                  drivers={drivers}
                  onToggleRelief={(enabled) =>
                    onChange({
                      reliefEnabled: enabled,
                      relayDriverId: enabled ? unit.relayDriverId : undefined,
                    })
                  }
                  onSelectRelay={(driverId) =>
                    onChange({ relayDriverId: driverId })
                  }
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* SOURCE D: EXTERNAL BORROWED VEHICLE + REAL UPLOADS */}
      {unit.highLevelSource === "external" && (
        <div className="space-y-4 pt-3 border-t border-border/70">
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <WarningCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>IRP Clearance Required:</strong>{" "}
                {unit.extDriverMode === "external"
                  ? "External borrowed vehicles with an outside chauffeur require 3 files (Lending Consent Memo, External LTO OR/CR, and External Driver License) verified by PGSO IRP before RIS issuance."
                  : `External borrowed vehicles driven by ${officeShort} Staff require 2 files (Lending Consent Memo & External LTO OR/CR).`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onChange({ extIrpCleared: !unit.extIrpCleared })}
              className={`h-8 px-3 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 whitespace-nowrap transition-colors ${unit.extIrpCleared
                ? "bg-emerald-600 text-white"
                : "bg-card border border-amber-400 text-amber-900 hover:bg-amber-100"
                }`}
            >
              {unit.extIrpCleared
                ? "✓ IRP Verified at Counter"
                : "Mark IRP Verified at Counter"}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border/60">
            <div>
              <span className="text-xs font-bold text-foreground block">
                Driver Assignment Source <span className="text-destructive">*</span>
              </span>
              <span className="text-[11px] text-muted-foreground">
                {unit.extDriverMode === "external"
                  ? "Lending agency provides external chauffeur (requires license scan)."
                  : `Using verified ${officeShort} staff driver.`}
              </span>
            </div>
            <div className="flex items-center gap-1 bg-muted p-1 rounded-lg border border-border text-[11px] font-semibold self-start sm:self-auto">
              <button
                type="button"
                onClick={() => onChange({ extDriverMode: "own" })}
                className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${unit.extDriverMode !== "external"
                  ? "bg-primary text-primary-foreground shadow-xs font-bold"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                Office’s Own Driver ({officeShort} Staff)
              </button>
              <button
                type="button"
                onClick={() => onChange({ extDriverMode: "external" })}
                className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${unit.extDriverMode === "external"
                  ? "bg-primary text-primary-foreground shadow-xs font-bold"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                External Driver (Lending Agency)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1">
                Lending Office / Agency <span className="text-destructive">*</span>
              </label>
              <Input
                value={unit.borrowedLendingOffice || ""}
                maxLength={120}
                onChange={(e) =>
                  onChange({ borrowedLendingOffice: e.target.value })
                }
                placeholder="e.g. DPWH Camarines Norte"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-foreground mb-1">
                External Plate No. <span className="text-destructive">*</span>
              </label>
              <Input
                value={unit.borrowedPlateNo || ""}
                maxLength={15}
                onChange={(e) =>
                  onChange({ borrowedPlateNo: e.target.value.toUpperCase() })
                }
                placeholder="e.g. SAA-1021"
                className="h-9 text-xs font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-foreground mb-1">
                Vehicle Make &amp; Model <span className="text-destructive">*</span>
              </label>
              <Input
                value={unit.borrowedModel || ""}
                maxLength={100}
                onChange={(e) => onChange({ borrowedModel: e.target.value })}
                placeholder="e.g. Mitsubishi Strada 4x4"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-foreground mb-1">
                {unit.extDriverMode === "external"
                  ? "External Driver Name"
                  : `${officeShort} Staff Driver`}{" "}
                <span className="text-destructive">*</span>
              </label>
              <Input
                value={unit.borrowedDriverName || ""}
                maxLength={100}
                onChange={(e) =>
                  onChange({ borrowedDriverName: e.target.value })
                }
                placeholder="e.g. Danilo Ramos"
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* 2 or 3 Real External Upload Dropzones */}
          <div
            className={`grid grid-cols-1 ${unit.extDriverMode === "external"
              ? "lg:grid-cols-3"
              : "sm:grid-cols-2"
              } gap-3`}
          >
            <WalkinFileUploadBox
              compact
              required
              label="Lending Consent Letter"
              placeholder="Attach signed memo (PDF/IMG)"
              value={unit.consentScan}
              onUploaded={(meta) =>
                onChange({
                  consentScan: meta,
                  borrowedAgreementFileId: meta.fileId,
                })
              }
              onClear={() =>
                onChange({
                  consentScan: null,
                  borrowedAgreementFileId: undefined,
                })
              }
            />
            <WalkinFileUploadBox
              compact
              required
              label="External LTO OR / CR"
              placeholder="Attach OR/CR scan (PDF/IMG)"
              value={unit.orcrScan}
              onUploaded={(meta) =>
                onChange({
                  orcrScan: meta,
                  borrowedOrcrFileId: meta.fileId,
                })
              }
              onClear={() =>
                onChange({
                  orcrScan: null,
                  borrowedOrcrFileId: undefined,
                })
              }
            />
            {unit.extDriverMode === "external" && (
              <WalkinFileUploadBox
                compact
                required
                label="External Driver License"
                placeholder="Attach license scan (PDF/IMG)"
                value={unit.licenseScan}
                onUploaded={(meta) =>
                  onChange({
                    licenseScan: meta,
                    borrowedDriverLicenseFileId: meta.fileId,
                  })
                }
                onClear={() =>
                  onChange({
                    licenseScan: null,
                    borrowedDriverLicenseFileId: undefined,
                  })
                }
              />
            )}
          </div>
        </div>
      )}

      {/* 3-Column Telemetry Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border/60 text-xs">
        <div className="p-2.5 rounded-lg bg-muted/30 border border-border">
          <span className="text-[11px] text-muted-foreground block">
            Current Odometer:
          </span>
          <span className="font-mono font-bold text-foreground">
            {isExternal
              ? "Verified on Hardcopy"
              : selectedVehicle
                ? `${(selectedVehicle.odometerKm || 0).toLocaleString()} km`
                : "Select vehicle"}
          </span>
        </div>
        <div className="p-2.5 rounded-lg bg-muted/30 border border-border">
          <span className="text-[11px] text-muted-foreground block">
            Tank Balance:
          </span>
          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
            {isExternal
              ? "Visual Check at Depot"
              : selectedVehicle
                ? `${selectedVehicle.fuelBalanceLiters || "0.0"} L (${selectedVehicle.fuelType})`
                : "—"}
          </span>
        </div>
        <div className="p-2.5 rounded-lg bg-muted/30 border border-border">
          <span className="text-[11px] text-muted-foreground block">
            Compliance Status:
          </span>
          <span
            className={`font-bold flex items-center gap-1.5 ${isComplianceOk
              ? "text-emerald-700 dark:text-emerald-400"
              : "text-amber-700 dark:text-amber-400"
              }`}
          >
            <span
              className={`size-1.5 rounded-full ${isComplianceOk ? "bg-emerald-500" : "bg-amber-500"
                }`}
            />
            <span>
              {isExternal
                ? unit.extIrpCleared
                  ? "IRP Verified at Counter"
                  : "IRP OR/CR & License Check Pending"
                : selectedVehicle
                  ? "Valid • LTO & GSIS Active"
                  : "Awaiting Selection"}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

function VehicleBadges({ vehicle }: { vehicle: AvailableVehicleOption }) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
      <Badge
        variant="outline"
        className="text-[11px] font-bold bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
      >
        Active Unit
      </Badge>
      <Badge
        variant="outline"
        className="text-[11px] font-bold bg-primary/10 text-primary border-primary/25"
      >
        Available for Dispatch
      </Badge>
      <Badge variant="outline" className="text-[11px] font-semibold">
        {vehicle.vehicleType}
      </Badge>
    </div>
  );
}

function DriverBadges({
  driverName,
  assignedDriverId,
  licenseNo,
  isCompliant,
  reliefEnabled,
  relayDriverId,
  drivers,
  onToggleRelief,
  onSelectRelay,
}: {
  driverName?: string;
  assignedDriverId?: number;
  licenseNo?: string;
  isCompliant: boolean;
  reliefEnabled: boolean;
  relayDriverId?: number;
  drivers: AvailableDriverOption[];
  onToggleRelief: (enabled: boolean) => void;
  onSelectRelay: (driverId: number | undefined) => void;
}) {
  return (
    <div className="space-y-2 pt-0.5">
      {driverName && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge
            variant="outline"
            className={`text-[11px] font-bold ${isCompliant
              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300"
              : "bg-amber-50 text-amber-800 border-amber-300"
              }`}
          >
            Cleared &amp; Eligible
          </Badge>
          {licenseNo && (
            <Badge variant="outline" className="text-[11px] font-mono font-bold">
              {licenseNo}
            </Badge>
          )}
        </div>
      )}

      {!reliefEnabled ? (
        <button
          type="button"
          onClick={() => onToggleRelief(true)}
          className="text-xs text-primary font-bold hover:underline inline-flex items-center gap-1.5 cursor-pointer py-0.5"
        >
          <Plus className="size-3.5" />
          <span>Add Alternate / Relief Driver</span>
        </button>
      ) : (
        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">
              Alternate / Relief Driver
            </span>
            <button
              type="button"
              onClick={() => onToggleRelief(false)}
              className="text-[11px] font-semibold text-destructive hover:underline cursor-pointer"
            >
              Remove
            </button>
          </div>
          <DriverComboboxField
            drivers={drivers}
            excludeIds={assignedDriverId ? [assignedDriverId] : []}
            value={relayDriverId === assignedDriverId ? undefined : relayDriverId}
            onChange={(dId) => {
              if (dId !== assignedDriverId) {
                onSelectRelay(dId);
              }
            }}
            onClear={() => onSelectRelay(undefined)}
            placeholder="Search alternate / relief driver..."
            label="Relief Chauffeur"
          />
        </div>
      )}
    </div>
  );
}
