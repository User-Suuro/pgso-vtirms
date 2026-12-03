"use client";

import { useWatch, type UseFormReturn } from "react-hook-form";
import { FileText, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Switch } from "@/components/ui/switch";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { FileUpload } from "@/components/shared/file-upload";
import type { VehicleFormData } from "@/schemas/vehicle.schema";

interface VehicleInitialComplianceSectionProps {
  form: UseFormReturn<VehicleFormData>;
  disabled?: boolean;
  ltoReceiptFile: File | null;
  onLtoReceiptFileChange: (file: File | null) => void;
  existingLtoReceiptUrl?: string | null;
  ltoCrFile: File | null;
  onLtoCrFileChange: (file: File | null) => void;
  existingLtoCrUrl?: string | null;
  gsisPolicyFile: File | null;
  onGsisPolicyFileChange: (file: File | null) => void;
  existingGsisPolicyUrl?: string | null;
  gsisReceiptFile: File | null;
  onGsisReceiptFileChange: (file: File | null) => void;
  existingGsisReceiptUrl?: string | null;
}

const COMPLIANCE_DOC_ACCEPT = ".pdf,image/jpeg,image/png,image/webp";

/**
 * Initial LTO registration (OR/CR) and GSIS insurance renewal inputs on Add / Edit Vehicle.
 */
export function VehicleInitialComplianceSection({
  form,
  disabled = false,
  ltoReceiptFile,
  onLtoReceiptFileChange,
  existingLtoReceiptUrl,
  ltoCrFile,
  onLtoCrFileChange,
  existingLtoCrUrl,
  gsisPolicyFile,
  onGsisPolicyFileChange,
  existingGsisPolicyUrl,
  gsisReceiptFile,
  onGsisReceiptFileChange,
  existingGsisReceiptUrl,
}: VehicleInitialComplianceSectionProps) {
  const includeLto = useWatch({ control: form.control, name: "includeLtoRegistration" });
  const includeGsis = useWatch({ control: form.control, name: "includeGsisInsurance" });

  return (
    <div className="space-y-6">
      {/* LTO Registration & OR/CR */}
      <Card
        id="compliance-lto"
        className="border-border bg-card shadow-xs rounded-xl overflow-visible relative scroll-mt-24"
      >
        <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center justify-between gap-3 space-y-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <FileText className="size-4" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-sm font-bold text-foreground">
                LTO Registration &amp; OR / CR Details
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Encode the Official Receipt (OR), Certificate of Registration (CR), and renewal deadline.
              </p>
            </div>
          </div>

          <FormField
            control={form.control}
            name="includeLtoRegistration"
            render={({ field }) => (
              <FormItem className="flex items-center gap-2 space-y-0 shrink-0">
                <FormLabel className="text-xs font-semibold text-foreground cursor-pointer">
                  {field.value ? "Encode Now" : "Pending"}
                </FormLabel>
                <FormControl>
                  <Switch
                    checked={field.value}
                    disabled={disabled}
                    onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                    aria-label="Encode initial LTO registration and OR/CR details"
                  />
                </FormControl>
              </FormItem>
            )}
          />
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          {!includeLto ? (
            <p className="text-xs text-muted-foreground rounded-lg border border-dashed border-border bg-muted/20 p-4">
              Initial LTO registration and OR/CR details are marked pending. You can record them later from the Vehicle Renewal page.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="ltoRegistrationOrNo"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-semibold">
                        LTO Official Receipt (OR) No. <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          placeholder="e.g. 0504-0000000353747"
                          className="h-10 px-3 text-xs sm:text-sm font-mono uppercase"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="ltoCrNo"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-semibold">
                        Certificate of Registration (CR) No. <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          placeholder="e.g. 39903510-3"
                          className="h-10 px-3 text-xs sm:text-sm font-mono uppercase"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="ltoDateRegistered"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-semibold">
                        Date Registered <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <DatePicker
                          value={field.value ?? ""}
                          onChange={field.onChange}
                          placeholder="Select registration date"
                          className="h-10 text-xs sm:text-sm bg-background"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="ltoExpiryDate"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-semibold">
                        LTO Expiry / Renewal Date <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <DatePicker
                          value={field.value ?? ""}
                          onChange={field.onChange}
                          placeholder="Select renewal date"
                          className="h-10 text-xs sm:text-sm bg-background"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="ltoMvFileNo"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-medium">
                        MV File No. (Optional)
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          placeholder="e.g. 0501-0000192834"
                          className="h-10 px-3 text-xs sm:text-sm font-mono uppercase"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="ltoEmissionOrNo"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-medium">
                        Emission OR No. (Optional)
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          placeholder="e.g. 14416"
                          className="h-10 px-3 text-xs sm:text-sm font-mono uppercase"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="ltoAmount"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-medium">
                        LTO Fee Amount (PHP, Optional)
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          inputMode="decimal"
                          placeholder="e.g. 2170.00"
                          className="h-10 px-3 text-xs sm:text-sm font-mono"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border/60">
                <FileUpload
                  id="lto-receipt-upload"
                  label="Official Receipt (OR) Scan (Optional)"
                  helperText="PDF or clear photo (Max 25 MB)"
                  value={ltoReceiptFile}
                  existingUrl={existingLtoReceiptUrl}
                  onChange={onLtoReceiptFileChange}
                  fileType="any"
                  accept={COMPLIANCE_DOC_ACCEPT}
                  maxSizeMb={25}
                  compact
                  disabled={disabled}
                />
                <FileUpload
                  id="lto-cr-upload"
                  label="Certificate of Registration (CR) Scan (Optional)"
                  helperText="PDF or clear photo (Max 25 MB)"
                  value={ltoCrFile}
                  existingUrl={existingLtoCrUrl}
                  onChange={onLtoCrFileChange}
                  fileType="any"
                  accept={COMPLIANCE_DOC_ACCEPT}
                  maxSizeMb={25}
                  compact
                  disabled={disabled}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* GSIS Insurance Policy */}
      <Card
        id="compliance-gsis"
        className="border-border bg-card shadow-xs rounded-xl overflow-visible relative scroll-mt-24"
      >
        <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center justify-between gap-3 space-y-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="size-4" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-sm font-bold text-foreground">
                GSIS Insurance &amp; Renewal Schedule
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Record the initial GSIS policy number, effectivity date, and renewal expiration date.
              </p>
            </div>
          </div>

          <FormField
            control={form.control}
            name="includeGsisInsurance"
            render={({ field }) => (
              <FormItem className="flex items-center gap-2 space-y-0 shrink-0">
                <FormLabel className="text-xs font-semibold text-foreground cursor-pointer">
                  {field.value ? "Encode Now" : "Pending"}
                </FormLabel>
                <FormControl>
                  <Switch
                    checked={field.value}
                    disabled={disabled}
                    onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                    aria-label="Encode initial GSIS insurance details"
                  />
                </FormControl>
              </FormItem>
            )}
          />
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          {!includeGsis ? (
            <p className="text-xs text-muted-foreground rounded-lg border border-dashed border-border bg-muted/20 p-4">
              Initial GSIS insurance details are marked pending. You can record them later from the Vehicle Renewal page.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="gsisPolicyNo"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-semibold">
                        GSIS Policy Number <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          placeholder="e.g. MV-CV-GSISNAG-0007010"
                          className="h-10 px-3 text-xs sm:text-sm font-mono uppercase"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="gsisCocNo"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-medium">
                        COC No. (Optional)
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          placeholder="e.g. 21E3-3302-C17C-81CS"
                          className="h-10 px-3 text-xs sm:text-sm font-mono uppercase"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="gsisOrNo"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-medium">
                        GSIS Official Receipt No. (Optional)
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          placeholder="e.g. 5700029020"
                          className="h-10 px-3 text-xs sm:text-sm font-mono uppercase"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="gsisDateInsured"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-semibold">
                        Date Insured / Effectivity <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <DatePicker
                          value={field.value ?? ""}
                          onChange={field.onChange}
                          placeholder="Select effectivity date"
                          className="h-10 text-xs sm:text-sm bg-background"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="gsisExpiryDate"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-semibold">
                        Policy Expiry / Renewal Date <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <DatePicker
                          value={field.value ?? ""}
                          onChange={field.onChange}
                          placeholder="Select renewal date"
                          className="h-10 text-xs sm:text-sm bg-background"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="gsisAmount"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-xs font-medium">
                        Premium / Insured Amount (PHP, Optional)
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          inputMode="decimal"
                          placeholder="e.g. 5240.50"
                          className="h-10 px-3 text-xs sm:text-sm font-mono"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border/60">
                <FileUpload
                  id="gsis-policy-upload"
                  label="GSIS Policy Certificate Scan (Optional)"
                  helperText="PDF or clear photo (Max 25 MB)"
                  value={gsisPolicyFile}
                  existingUrl={existingGsisPolicyUrl}
                  onChange={onGsisPolicyFileChange}
                  fileType="any"
                  accept={COMPLIANCE_DOC_ACCEPT}
                  maxSizeMb={25}
                  compact
                  disabled={disabled}
                />
                <FileUpload
                  id="gsis-receipt-upload"
                  label="GSIS Official Receipt Scan (Optional)"
                  helperText="PDF or clear photo (Max 25 MB)"
                  value={gsisReceiptFile}
                  existingUrl={existingGsisReceiptUrl}
                  onChange={onGsisReceiptFileChange}
                  fileType="any"
                  accept={COMPLIANCE_DOC_ACCEPT}
                  maxSizeMb={25}
                  compact
                  disabled={disabled}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
