"use client";

import { useState } from "react";
import Image from "next/image";
import { Car, FileText, Buildings, Gauge, GasPump, Hash, ImageBroken, WarningCircle, ArrowSquareOut, Clock } from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PesoAmount } from "@/components/shared/peso-amount";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleProfileModalProps {
  vehicle: VehicleWithDetails | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRenew: (vehicle: VehicleWithDetails) => void;
}

export function VehicleProfileModal({
  vehicle,
  open,
  onOpenChange,
  onRenew,
}: VehicleProfileModalProps) {
  const [failedImageUrls, setFailedImageUrls] = useState<Record<string, boolean>>({});

  if (!vehicle) return null;

  const hasValidImage = Boolean(vehicle.imageUrl && !failedImageUrls[vehicle.imageUrl]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="border-b border-border pb-3">
          <div className="flex items-center justify-between gap-3 pr-6">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                <Car className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-foreground">
                  {vehicle.plateNo} — {vehicle.brand} {vehicle.model}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground font-mono">
                  VIN / Chassis: {vehicle.chassisNo}
                </DialogDescription>
              </div>
            </div>

            <Badge
              variant="outline"
              className={`font-semibold text-xs capitalize ${
                !vehicle.latestRegistration && !vehicle.latestInsurance
                  ? "border-rose-500/30 text-rose-600 bg-rose-500/10"
                  : !vehicle.latestRegistration
                  ? "border-rose-500/30 text-rose-600 bg-rose-500/10"
                  : !vehicle.latestInsurance
                  ? "border-rose-500/30 text-rose-600 bg-rose-500/10"
                  : vehicle.latestRegistration.documentStatus === "pending_documents" ||
                    vehicle.latestInsurance.documentStatus === "pending_documents"
                  ? "border-amber-500/30 text-amber-600 bg-amber-500/10"
                  : "border-emerald-500/30 text-emerald-600 bg-emerald-500/10"
              }`}
            >
              {!vehicle.latestRegistration && !vehicle.latestInsurance
                ? "Unregistered & Uninsured"
                : !vehicle.latestRegistration
                ? "LTO Missing"
                : !vehicle.latestInsurance
                ? "Insurance Missing"
                : vehicle.latestRegistration.documentStatus === "pending_documents" ||
                  vehicle.latestInsurance.documentStatus === "pending_documents"
                ? "Pending Documents"
                : vehicle.status.replace("_", " ")}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          {/* Vehicle Photo Banner */}
          {hasValidImage && vehicle.imageUrl ? (
            <div className="relative w-full h-48 sm:h-56 rounded-xl overflow-hidden border border-border bg-muted/20 shadow-xs">
              <Image
                src={vehicle.imageUrl}
                alt={`${vehicle.brand} ${vehicle.model}`}
                fill
                unoptimized
                sizes="(max-width: 768px) 100vw, 672px"
                className="object-cover"
                onError={() => {
                  if (vehicle.imageUrl) {
                    setFailedImageUrls((prev) => ({
                      ...prev,
                      [vehicle.imageUrl!]: true,
                    }));
                  }
                }}
              />
              <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-black/70 backdrop-blur-xs text-[10px] font-bold text-white shadow-xs">
                Official Fleet Photo
              </div>
            </div>
          ) : (
            <div className="w-full h-36 sm:h-44 rounded-xl border-2 border-dashed border-border bg-muted/20 flex flex-col items-center justify-center p-4 text-center gap-2 select-none">
              <div className="size-10 rounded-full bg-muted border border-border flex items-center justify-center text-muted-foreground shadow-2xs">
                <ImageBroken className="size-5" />
              </div>
              <div className="space-y-0.5 max-w-xs">
                <p className="text-xs sm:text-sm font-semibold text-foreground">
                  Vehicle image not found
                </p>
                <p className="text-[11px] text-muted-foreground">
                  No official photograph on file for unit {vehicle.plateNo}.
                </p>
              </div>
            </div>
          )}

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-0.5">
              <p className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                <Gauge className="size-3 text-muted-foreground" />
                Odometer
              </p>
              <p className="text-sm font-bold text-foreground font-mono">
                {vehicle.odometerKm.toLocaleString()} km
              </p>
            </div>

            <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-0.5">
              <p className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                <GasPump className="size-3 text-muted-foreground" />
                Fuel in Tank
              </p>
              <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                {vehicle.fuelBalanceLiters} Liters
              </p>
            </div>

            <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-0.5">
              <p className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                <Hash className="size-3 text-muted-foreground" />
                Year / Fuel
              </p>
              <p className="text-sm font-bold text-foreground">
                {vehicle.yearModel} · {vehicle.fuelType}
              </p>
            </div>

            <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-0.5">
              <p className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                <Buildings className="size-3 text-muted-foreground" />
                Ownership
              </p>
              <p className="text-sm font-bold text-foreground capitalize">
                {vehicle.ownershipType.replace("_", " ")}
              </p>
            </div>
          </div>

          {/* Allocation & Identification */}
          <div className="p-4 rounded-xl border border-border bg-card space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Buildings className="size-3.5 text-primary" />
              Allocation & Physical Identification
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-muted-foreground">Assigned Provincial Office:</span>
                <p className="font-semibold text-foreground">{vehicle.assignedOffice}</p>
              </div>

              <div>
                <span className="text-muted-foreground">Engine Number:</span>
                <p className="font-semibold text-foreground font-mono">{vehicle.engineNo}</p>
              </div>

              <div>
                <span className="text-muted-foreground">Vehicle Classification:</span>
                <p className="font-semibold text-foreground">{vehicle.vehicleType}</p>
              </div>

              <div>
                <span className="text-muted-foreground">Body Color / Finish:</span>
                <p className="font-semibold text-foreground">{vehicle.color || "Standard Factory"}</p>
              </div>
            </div>
          </div>

          {/* LTO Registration Record */}
          <div className="p-4 rounded-xl border border-border bg-card space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h4 className="font-bold text-xs uppercase tracking-wider text-foreground flex items-center gap-2">
                <div className="size-5 rounded bg-white border border-border p-0.5 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden">
                  <Image
                    src="/images/logos/lto-logo.png"
                    alt="LTO Logo"
                    width={18}
                    height={18}
                    className="size-full object-contain"
                  />
                </div>
                Land Transportation Office (LTO) Record
              </h4>
              <Badge
                variant={vehicle.latestRegistration ? "outline" : "destructive"}
                className={`text-[10px] ${
                  !vehicle.latestRegistration
                    ? ""
                    : vehicle.latestRegistration.documentStatus === "pending_documents"
                    ? "border-amber-500/30 text-amber-600 bg-amber-500/10"
                    : "border-emerald-500/30 text-emerald-600 bg-emerald-500/10"
                }`}
              >
                {!vehicle.latestRegistration
                  ? "Registration Missing"
                  : vehicle.latestRegistration.documentStatus === "pending_documents"
                  ? "Pending Documents"
                  : "Complete & Verified"}
              </Badge>
            </div>

            {vehicle.latestRegistration ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-muted-foreground">Disbursement Voucher (DV):</span>
                    <p className="font-semibold text-foreground font-mono">
                      {vehicle.latestRegistration.disbursementVoucherNo || "Pending DV"}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground">Official Receipt (OR):</span>
                    <p className="font-semibold text-foreground font-mono">
                      {vehicle.latestRegistration.registrationOrNo || "Pending OR"}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground">Certificate of Reg. (CR):</span>
                    <p className="font-semibold text-foreground font-mono">
                      {vehicle.latestRegistration.crNo || "Pending CR"}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground">Emission OR #:</span>
                    <p className="font-semibold text-foreground font-mono">
                      {vehicle.latestRegistration.emissionOrNo || "Pending Emission OR"}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground">Registration Expiry:</span>
                    <p className="font-semibold text-foreground">
                      {vehicle.latestRegistration.expiryDate || "Perpetual / Exempt"}
                    </p>
                  </div>

                  {vehicle.latestRegistration.ltoAmount && (
                    <div>
                      <span className="text-muted-foreground block text-xs">LTO Registration Fee:</span>
                      <PesoAmount amount={vehicle.latestRegistration.ltoAmount} className="font-semibold text-foreground text-sm" />
                    </div>
                  )}

                  {vehicle.latestRegistration.checkNo && (
                    <div>
                      <span className="text-muted-foreground">Disbursement Check #:</span>
                      <p className="font-semibold text-foreground font-mono">
                        {vehicle.latestRegistration.checkNo}
                      </p>
                    </div>
                  )}

                  {vehicle.latestRegistration.dateRegistered && (
                    <div>
                      <span className="text-muted-foreground">Date Registered:</span>
                      <p className="font-semibold text-foreground">
                        {vehicle.latestRegistration.dateRegistered}
                      </p>
                    </div>
                  )}

                  <div>
                    <span className="text-muted-foreground">LTO Status:</span>
                    <p className="font-semibold text-foreground capitalize">
                      {vehicle.latestRegistration.status.replace("_", " ")}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground">Document Status:</span>
                    <p
                      className={`font-semibold capitalize ${
                        vehicle.latestRegistration.documentStatus === "complete"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {vehicle.latestRegistration.documentStatus.replace("_", " ")}
                    </p>
                  </div>

                  {vehicle.latestRegistration.mvisrNo && (
                    <div>
                      <span className="text-muted-foreground">MVISR No (Optional):</span>
                      <p className="font-semibold text-foreground font-mono">
                        {vehicle.latestRegistration.mvisrNo}
                      </p>
                    </div>
                  )}

                  {vehicle.latestRegistration.mvisrDateInspected && (
                    <div>
                      <span className="text-muted-foreground">MVISR Inspected:</span>
                      <p className="font-semibold text-foreground font-mono">
                        {vehicle.latestRegistration.mvisrDateInspected}
                      </p>
                    </div>
                  )}
                </div>

                {/* Uploaded PDF Documents for LTO */}
                <div className="pt-2 border-t border-border space-y-2">
                  <span className="font-bold text-[11px] uppercase tracking-wider text-muted-foreground block">
                    Uploaded Registration Documents:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                    {/* DV Document */}
                    <div className="p-3 rounded-lg border border-border bg-muted/20 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                          <FileText className="size-3.5 text-primary" />
                          Disbursement Voucher
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {vehicle.latestRegistration.voucherFileName || "Disbursement Voucher PDF"}
                        </p>
                      </div>
                      {vehicle.latestRegistration.voucherFileUrl ? (
                        <a
                          href={vehicle.latestRegistration.voucherFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 min-h-10 sm:min-h-8 sm:h-8 px-3 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>View DV PDF</span>
                          <ArrowSquareOut className="size-3" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 py-1">
                          <Clock className="size-3" />
                          Not Uploaded (Pending)
                        </span>
                      )}
                    </div>

                    {/* Official Receipt (OR) Document */}
                    <div className="p-3 rounded-lg border border-border bg-muted/20 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                          <FileText className="size-3.5 text-primary" />
                          Official Receipt (OR)
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {vehicle.latestRegistration.receiptFileName || "LTO Official Receipt PDF"}
                        </p>
                      </div>
                      {vehicle.latestRegistration.receiptFileUrl ? (
                        <a
                          href={vehicle.latestRegistration.receiptFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 min-h-10 sm:min-h-8 sm:h-8 px-3 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>View Receipt PDF</span>
                          <ArrowSquareOut className="size-3" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 py-1">
                          <Clock className="size-3" />
                          Not Uploaded (Pending)
                        </span>
                      )}
                    </div>

                    {/* Emission Document */}
                    <div className="p-3 rounded-lg border border-border bg-muted/20 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                          <FileText className="size-3.5 text-primary" />
                          Emission Cert. & OR
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {vehicle.latestRegistration.emissionFileName || "Certificate of Emission PDF"}
                        </p>
                      </div>
                      {vehicle.latestRegistration.emissionFileUrl ? (
                        <a
                          href={vehicle.latestRegistration.emissionFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 min-h-10 sm:min-h-8 sm:h-8 px-3 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>View Emission PDF</span>
                          <ArrowSquareOut className="size-3" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 py-1">
                          <Clock className="size-3" />
                          Not Uploaded (Pending)
                        </span>
                      )}
                    </div>

                    {/* Certificate of Registration (CR) Document */}
                    <div className="p-3 rounded-lg border border-border bg-muted/20 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                          <FileText className="size-3.5 text-primary" />
                          Cert. of Registration (CR)
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {vehicle.latestRegistration.crFileName || "Certificate of Registration PDF"}
                        </p>
                      </div>
                      {vehicle.latestRegistration.crFileUrl ? (
                        <a
                          href={vehicle.latestRegistration.crFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 min-h-10 sm:min-h-8 sm:h-8 px-3 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>View CR PDF</span>
                          <ArrowSquareOut className="size-3" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 py-1">
                          <Clock className="size-3" />
                          Not Uploaded (Pending)
                        </span>
                      )}
                    </div>

                    {/* MVISR Document (Optional) */}
                    <div className="p-3 rounded-lg border border-border bg-muted/20 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-foreground flex items-center justify-between gap-1.5">
                          <span className="flex items-center gap-1.5">
                            <Gauge className="size-3.5 text-primary" />
                            MVISR
                          </span>
                          <span className="text-[9px] text-muted-foreground font-normal">Optional</span>
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate" title={vehicle.latestRegistration.mvisrFileName || (vehicle.latestRegistration.mvisrNo ? `No: ${vehicle.latestRegistration.mvisrNo}` : "Not required (OP)")}>
                          {vehicle.latestRegistration.mvisrFileName || (vehicle.latestRegistration.mvisrNo ? `No: ${vehicle.latestRegistration.mvisrNo}` : "Not required (OP)")}
                        </p>
                      </div>
                      {vehicle.latestRegistration.mvisrFileUrl ? (
                        <a
                          href={vehicle.latestRegistration.mvisrFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 min-h-10 sm:min-h-8 sm:h-8 px-3 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>View MVISR</span>
                          <ArrowSquareOut className="size-3" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground py-1">
                          {vehicle.latestRegistration.mvisrNo ? `No: ${vehicle.latestRegistration.mvisrNo}` : "Optional (Not Uploaded)"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {vehicle.latestRegistration.remarks && (
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300">
                    <span className="font-bold text-[11px] uppercase tracking-wider block">
                      Document Remarks / Unfinished Notes:
                    </span>
                    <p className="text-xs mt-0.5">{vehicle.latestRegistration.remarks}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-lg border border-destructive/20 bg-destructive/5 text-destructive space-y-1">
                <p className="font-semibold text-xs flex items-center gap-1.5">
                  <WarningCircle className="size-3.5" />
                  LTO Registration Missing
                </p>
                <p className="text-[11px] text-muted-foreground">
                  No Official Receipt (OR) or Certificate of Registration (CR) has been recorded for this unit.
                </p>
              </div>
            )}
          </div>

          {/* GSIS Insurance Policy Record */}
          <div className="p-4 rounded-xl border border-border bg-card space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h4 className="font-bold text-xs uppercase tracking-wider text-foreground flex items-center gap-2">
                <div className="size-5 rounded bg-white border border-border p-0.5 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden">
                  <Image
                    src="/images/logos/gsis-logo.png"
                    alt="GSIS Logo"
                    width={18}
                    height={18}
                    className="size-full object-contain"
                  />
                </div>
                Government Service Insurance System (GSIS) Policy
              </h4>
              <Badge
                variant={vehicle.latestInsurance ? "outline" : "destructive"}
                className={`text-[10px] ${
                  !vehicle.latestInsurance
                    ? ""
                    : vehicle.latestInsurance.documentStatus === "pending_documents"
                    ? "border-amber-500/30 text-amber-600 bg-amber-500/10"
                    : "border-emerald-500/30 text-emerald-600 bg-emerald-500/10"
                }`}
              >
                {!vehicle.latestInsurance
                  ? "Insurance Missing"
                  : vehicle.latestInsurance.documentStatus === "pending_documents"
                  ? "Pending Documents"
                  : "Complete & Verified"}
              </Badge>
            </div>

            {vehicle.latestInsurance ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-muted-foreground">Disbursement Voucher (DV):</span>
                    <p className="font-semibold text-foreground font-mono">
                      {vehicle.latestInsurance.disbursementVoucherNo || "Pending DV"}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground">Policy Number:</span>
                    <p className="font-semibold text-foreground font-mono">
                      {vehicle.latestInsurance.policyNo || "Pending Policy"}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground">Certificate of Cover (COC):</span>
                    <p className="font-semibold text-foreground font-mono">
                      {vehicle.latestInsurance.cocNo || "Pending COC"}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground">GSIS Receipt / OR:</span>
                    <p className="font-semibold text-foreground font-mono">
                      {vehicle.latestInsurance.gsisOrNo || "Pending Receipt"}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground">Policy Expiration:</span>
                    <p className="font-semibold text-foreground">
                      {vehicle.latestInsurance.expiryDate || "Perpetual / Active"}
                    </p>
                  </div>

                  {vehicle.latestInsurance.gsisAmount && (
                    <div>
                      <span className="text-muted-foreground block text-xs">Premium Paid:</span>
                      <PesoAmount amount={vehicle.latestInsurance.gsisAmount} className="font-semibold text-foreground text-sm" />
                    </div>
                  )}

                  {vehicle.latestInsurance.checkNo && (
                    <div>
                      <span className="text-muted-foreground">Disbursement Check #:</span>
                      <p className="font-semibold text-foreground font-mono">
                        {vehicle.latestInsurance.checkNo}
                      </p>
                    </div>
                  )}

                  {vehicle.latestInsurance.dateInsured && (
                    <div>
                      <span className="text-muted-foreground">Issue Date:</span>
                      <p className="font-semibold text-foreground">
                        {vehicle.latestInsurance.dateInsured}
                      </p>
                    </div>
                  )}

                  <div>
                    <span className="text-muted-foreground">Coverage Status:</span>
                    <p className="font-semibold text-foreground capitalize">
                      {vehicle.latestInsurance.status.replace("_", " ")}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground">Document Status:</span>
                    <p
                      className={`font-semibold capitalize ${
                        vehicle.latestInsurance.documentStatus === "complete"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {vehicle.latestInsurance.documentStatus.replace("_", " ")}
                    </p>
                  </div>
                </div>

                {/* Uploaded PDF Documents for GSIS */}
                <div className="pt-2 border-t border-border space-y-2">
                  <span className="font-bold text-[11px] uppercase tracking-wider text-muted-foreground block">
                    Mandatory Uploaded PDF Documents:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {/* DV Document */}
                    <div className="p-3 rounded-lg border border-border bg-muted/20 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                          <FileText className="size-3.5 text-primary" />
                          Disbursement Voucher
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {vehicle.latestInsurance.voucherFileName || "Disbursement Voucher PDF"}
                        </p>
                      </div>
                      {vehicle.latestInsurance.voucherFileUrl ? (
                        <a
                          href={vehicle.latestInsurance.voucherFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 min-h-10 sm:min-h-8 sm:h-8 px-3 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>View DV PDF</span>
                          <ArrowSquareOut className="size-3" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 py-1">
                          <Clock className="size-3" />
                          Not Uploaded (Pending)
                        </span>
                      )}
                    </div>

                    {/* GSIS Receipt */}
                    <div className="p-3 rounded-lg border border-border bg-muted/20 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                          <FileText className="size-3.5 text-primary" />
                          GSIS Official Receipt
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {vehicle.latestInsurance.receiptFileName || "GSIS Official Receipt PDF"}
                        </p>
                      </div>
                      {vehicle.latestInsurance.receiptFileUrl ? (
                        <a
                          href={vehicle.latestInsurance.receiptFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 min-h-10 sm:min-h-8 sm:h-8 px-3 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>View Receipt PDF</span>
                          <ArrowSquareOut className="size-3" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 py-1">
                          <Clock className="size-3" />
                          Not Uploaded (Pending)
                        </span>
                      )}
                    </div>

                    {/* Policy / COC Document */}
                    <div className="p-3 rounded-lg border border-border bg-muted/20 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                          <FileText className="size-3.5 text-primary" />
                          Policy / Cover (COC)
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {vehicle.latestInsurance.policyFileName || "Policy / COC Document PDF"}
                        </p>
                      </div>
                      {vehicle.latestInsurance.policyFileUrl ? (
                        <a
                          href={vehicle.latestInsurance.policyFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 min-h-10 sm:min-h-8 sm:h-8 px-3 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>View Policy PDF</span>
                          <ArrowSquareOut className="size-3" />
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 py-1">
                          <Clock className="size-3" />
                          Not Uploaded (Pending)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {vehicle.latestInsurance.remarks && (
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300">
                    <span className="font-bold text-[11px] uppercase tracking-wider block">
                      Policy Remarks / Unfinished Notes:
                    </span>
                    <p className="text-xs mt-0.5">{vehicle.latestInsurance.remarks}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-lg border border-destructive/20 bg-destructive/5 text-destructive space-y-1">
                <p className="font-semibold text-xs flex items-center gap-1.5">
                  <WarningCircle className="size-3.5" />
                  GSIS Insurance Policy Missing
                </p>
                <p className="text-[11px] text-muted-foreground">
                  No active GSIS comprehensive policy or Certificate of Cover (COC) on file for this vehicle.
                </p>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="border-t border-border pt-3">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            Close Profile
          </Button>

          <Button
            onClick={() => {
              onOpenChange(false);
              onRenew(vehicle);
            }}
            className="h-10 px-4 gap-2 text-xs sm:text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-xs"
          >
            <span>Renew / Update Records</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
