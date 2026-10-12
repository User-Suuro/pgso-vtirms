"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Car,
  FileText,
  Building2,
  Gauge,
  Camera,
  Loader2,
  CheckCircle2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { toast } from "@/lib/toast";
import {
  vehicleSchema,
  type VehicleFormData,
  VEHICLE_BRANDS,
  VEHICLE_TYPES,
  FUEL_TYPES,
  OWNERSHIP_TYPES,
} from "@/schemas/vehicle.schema";
import { createVehicleAction } from "@/actions/vehicle.actions";
import { VehicleImageUpload } from "@/components/vehicles/vehicle-image-upload";
import type { OfficeWithEmployees } from "@/actions/office.actions";

interface AddVehicleFormProps {
  offices: OfficeWithEmployees[];
}

export function AddVehicleForm({ offices }: AddVehicleFormProps) {
  const router = useRouter();
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string | undefined>(undefined);

  const form = useForm<VehicleFormData>({
    resolver: zodResolver(vehicleSchema),
    mode: "onTouched",
    defaultValues: {
      plateNo: "",
      chassisNo: "",
      engineNo: "",
      brand: "",
      model: "",
      yearModel: new Date().getFullYear().toString(),
      vehicleType: "",
      fuelType: "Diesel",
      color: "",
      assignedOffice: "Provincial General Services Office (PGSO)",
      officeId: null,
      ownershipType: "pgcn_owned",
      odometerKm: 0,
      fuelBalanceLiters: "0.0",
      dateAcquired: new Date().toISOString().split("T")[0],
    },
  });

  const { isSubmitting } = form.formState;

  async function onSubmit(data: VehicleFormData) {
    setImageError(undefined);

    if (selectedImageFile) {
      if (selectedImageFile.size === 0) {
        const errorMsg = `File "${selectedImageFile.name}" is empty (0 bytes). Empty files are rejected.`;
        setImageError(errorMsg);
        toast.error("File Rejected", { description: errorMsg });
        return;
      }

      const maxMb = 10;
      if (selectedImageFile.size > maxMb * 1024 * 1024) {
        const sizeFormatted = (selectedImageFile.size / (1024 * 1024)).toFixed(2);
        const errorMsg = `File "${selectedImageFile.name}" (${sizeFormatted} MB) exceeds the limit of ${maxMb} MB.`;
        setImageError(errorMsg);
        toast.error("File Limit Exceeded", { description: errorMsg });
        return;
      }
    }

    const formData = new FormData();
    formData.append("plateNo", data.plateNo);
    formData.append("chassisNo", data.chassisNo);
    formData.append("engineNo", data.engineNo);
    formData.append("brand", data.brand);
    formData.append("model", data.model);
    formData.append("yearModel", data.yearModel);
    formData.append("vehicleType", data.vehicleType);
    formData.append("fuelType", data.fuelType);
    formData.append("color", data.color);
    formData.append("assignedOffice", data.assignedOffice);
    if (data.officeId !== null && data.officeId !== undefined) {
      formData.append("officeId", String(data.officeId));
    }
    formData.append("ownershipType", data.ownershipType);
    formData.append("odometerKm", String(data.odometerKm));
    formData.append("fuelBalanceLiters", data.fuelBalanceLiters);
    formData.append("dateAcquired", data.dateAcquired);

    if (selectedImageFile) {
      formData.append("image", selectedImageFile);
    }

    const result = await createVehicleAction(formData);

    if (!result.success) {
      if (result.fieldError) {
        if (result.fieldError.field === "image") {
          setImageError(result.fieldError.message);
        } else {
          form.setError(result.fieldError.field, {
            type: "server",
            message: result.fieldError.message,
          });
        }
      }
      toast.error("Registration Failed", {
        description: result.error || "Please verify the vehicle information.",
      });
      return;
    }

    toast.success("Vehicle Registered Successfully", {
      description: `${data.plateNo} (${data.model}) has been added to the fleet inventory.`,
    });

    router.push("/vehicles");
    router.refresh();
  }

  function handleOfficeChange(
    value: string,
    onChange: (val: string) => void
  ) {
    onChange(value);
    if (value.includes("PGSO")) {
      form.setValue("officeId", null);
    } else {
      const match = offices.find((o) => o.officeName === value);
      form.setValue("officeId", match ? match.id : null);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" noValidate>
        {/* Section 1: Vehicle Identification */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <FileText className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Vehicle Identification & Plate Details
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Official registration credentials assigned by LTO and manufacturer serials.
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="plateNo"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Plate Number <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. SAB-3412"
                      className="h-10 px-3 text-xs sm:text-sm uppercase font-mono tracking-wider"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="chassisNo"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Chassis Number (VIN) <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. MR0JB8DD2L3534390"
                      className="h-10 px-3 text-xs sm:text-sm uppercase font-mono tracking-wider"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="engineNo"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Engine Number <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. 2GD-839102"
                      className="h-10 px-3 text-xs sm:text-sm uppercase font-mono tracking-wider"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Section 2: Classification & Specs */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Car className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Classification & Mechanical Specifications
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Make, model, classification category, and engine propulsion fuel.
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="brand"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Make / Brand <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <div className="relative">
                      <select
                        {...field}
                        className="h-10 px-3 w-full rounded-lg border border-input bg-card text-foreground text-xs sm:text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer shadow-2xs"
                      >
                        <option value="">Select Vehicle Brand</option>
                        {VEHICLE_BRANDS.map((brand) => (
                          <option key={brand} value={brand}>
                            {brand}
                          </option>
                        ))}
                      </select>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="model"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Model Name <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. Hilux 4x4 Double Cab"
                      className="h-10 px-3 text-xs sm:text-sm font-semibold"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="yearModel"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Year Model <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. 2024"
                      maxLength={4}
                      className="h-10 px-3 text-xs sm:text-sm font-mono"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="vehicleType"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Vehicle Category / Type <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <select
                      {...field}
                      className="h-10 px-3 w-full rounded-lg border border-input bg-card text-foreground text-xs sm:text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer shadow-2xs"
                    >
                      <option value="">Select Category</option>
                      {VEHICLE_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="fuelType"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Fuel Type <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <select
                      {...field}
                      className="h-10 px-3 w-full rounded-lg border border-input bg-card text-foreground text-xs sm:text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer shadow-2xs"
                    >
                      {FUEL_TYPES.map((fuel) => (
                        <option key={fuel} value={fuel}>
                          {fuel}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Exterior Color <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. Silver Metallic"
                      className="h-10 px-3 text-xs sm:text-sm"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Section 3: Custody & Department Assignment */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Building2 className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Custody, Department Assignment & Ownership
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Designate whether the vehicle is in the PGSO central motor pool or assigned to an office.
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="assignedOffice"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Assigned Department / Pool <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <select
                      value={field.value}
                      onChange={(e) => handleOfficeChange(e.target.value, field.onChange)}
                      className="h-10 px-3 w-full rounded-lg border border-input bg-card text-foreground text-xs sm:text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer shadow-2xs"
                    >
                      <option value="Provincial General Services Office (PGSO)">
                        PGSO Central Motor Pool (General Fleet)
                      </option>
                      {offices.map((office) => (
                        <option key={office.id} value={office.officeName}>
                          {office.officeName}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <p className="text-[11px] text-muted-foreground">
                    Vehicles assigned to PGSO serve the central pool. Requester office assignments designate dedicated departmental units.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="ownershipType"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Acquisition Ownership Type <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <select
                      {...field}
                      className="h-10 px-3 w-full rounded-lg border border-input bg-card text-foreground text-xs sm:text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer shadow-2xs"
                    >
                      {OWNERSHIP_TYPES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <p className="text-[11px] text-muted-foreground">
                    Determines depreciation, insurance policy category, and COA asset reporting.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Section 4: Initial Readings & Acquisition */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Gauge className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Initial Readings & Acquisition Date
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Baseline odometer kilometers and fuel reservoir level upon receipt.
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="odometerKm"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Initial Odometer (KM) <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={0}
                      value={field.value}
                      onChange={(e) => field.onChange(Number(e.target.value) || 0)}
                      className="h-10 px-3 text-xs sm:text-sm font-mono"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="fuelBalanceLiters"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Initial Fuel Balance (Liters) <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. 15.0"
                      className="h-10 px-3 text-xs sm:text-sm font-mono"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="dateAcquired"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Acquisition Date <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="date"
                      className="h-10 px-3 text-xs sm:text-sm"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Section 5: Vehicle Image (File Entity) */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Camera className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Vehicle Official Photo
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Upload front or three-quarters photo for visual inspection and gate clearance.
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            <VehicleImageUpload
              onFileSelect={(file) => {
                setSelectedImageFile(file);
                setImageError(undefined);
              }}
              error={imageError}
            />
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-border">
          <Link href="/vehicles" className="w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              className="w-full sm:w-auto h-10 px-5 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Cancel
            </Button>
          </Link>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto h-10 px-6 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs sm:text-sm gap-2 rounded-lg shadow-sm cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Registering Vehicle...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="size-4" />
                <span>Register Vehicle</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
