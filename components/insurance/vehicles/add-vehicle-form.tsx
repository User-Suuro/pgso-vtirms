"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { OfficeCombobox } from "@/components/shared/office-combobox";
import { BrandCombobox } from "@/components/shared/brand-combobox";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { Car, FileText, Buildings, Gauge, Camera, CircleNotch, CheckCircle } from "@phosphor-icons/react/dist/ssr";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { VehiclePhotoUploadGrid } from "./vehicle-photo-upload-grid";
import type { OfficeWithEmployees } from "@/actions/office.actions";

interface AddVehicleFormProps {
  offices: OfficeWithEmployees[];
  existingBrands?: string[];
}

export function AddVehicleForm({ offices, existingBrands = [] }: AddVehicleFormProps) {
  const router = useRouter();

  // 4 Photographic Angle File States
  const [frontImage, setFrontImage] = useState<File | null>(null);
  const [frontImageError, setFrontImageError] = useState<string | undefined>(undefined);

  const [angleImage, setAngleImage] = useState<File | null>(null);
  const [angleImageError, setAngleImageError] = useState<string | undefined>(undefined);

  const [sideImage, setSideImage] = useState<File | null>(null);
  const [sideImageError, setSideImageError] = useState<string | undefined>(undefined);

  const [rearImage, setRearImage] = useState<File | null>(null);
  const [rearImageError, setRearImageError] = useState<string | undefined>(undefined);

  // Dynamic brand list with basic data cleaning (case-insensitive unique, sorted)
  const [availableBrands, setAvailableBrands] = useState<string[]>(() => {
    const brandMap = new Map<string, string>();
    for (const b of VEHICLE_BRANDS) {
      brandMap.set(b.trim().toLowerCase(), b.trim());
    }
    for (const b of existingBrands) {
      const trimmed = b.trim();
      if (trimmed && !brandMap.has(trimmed.toLowerCase())) {
        brandMap.set(trimmed.toLowerCase(), trimmed);
      }
    }
    return Array.from(brandMap.values()).sort((a, b) => a.localeCompare(b));
  });

  const [isOtherBrand, setIsOtherBrand] = useState(false);

  function handleToggleOtherBrand(checked: boolean, currentBrand: string) {
    setIsOtherBrand(checked);
    if (!checked && currentBrand?.trim()) {
      const trimmed = currentBrand.trim();
      setAvailableBrands((prev) => {
        if (!prev.some((b) => b.toLowerCase() === trimmed.toLowerCase())) {
          return [...prev, trimmed].sort((a, b) => a.localeCompare(b));
        }
        return prev;
      });
    }
  }

  function handleCustomBrandInput(val: string, formOnChange: (v: string) => void) {
    formOnChange(val);
    if (val.trim()) {
      const trimmed = val.trim();
      setAvailableBrands((prev) => {
        if (!prev.some((b) => b.toLowerCase() === trimmed.toLowerCase())) {
          return [...prev, trimmed].sort((a, b) => a.localeCompare(b));
        }
        return prev;
      });
    }
  }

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
  useSingleFormError(form);

  const { isSubmitting } = form.formState;

  function onInvalid(errors: FieldErrors<VehicleFormData>) {
    const errorKeys = Object.keys(errors) as (keyof VehicleFormData)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please fill in all required fields.";
      toast.warning("Incomplete Form", {
        description: String(firstError),
      });
      form.setFocus(firstKey);
    }
  }

  async function onSubmit(data: VehicleFormData) {
    setFrontImageError(undefined);
    setAngleImageError(undefined);
    setSideImageError(undefined);
    setRearImageError(undefined);

    const imageSlots = [
      { file: frontImage, setError: setFrontImageError, label: "Front View" },
      { file: angleImage, setError: setAngleImageError, label: "Front 3/4 Angle" },
      { file: sideImage, setError: setSideImageError, label: "Side Profile" },
      { file: rearImage, setError: setRearImageError, label: "Rear / Cargo Bed" },
    ];

    let hasClientFileError = false;
    for (const slot of imageSlots) {
      if (slot.file) {
        if (slot.file.size === 0) {
          const errorMsg = `File "${slot.file.name}" is empty (0 bytes). Empty files are rejected.`;
          slot.setError(errorMsg);
          toast.warning("File Rejected", { description: errorMsg });
          hasClientFileError = true;
        } else if (slot.file.size > 10 * 1024 * 1024) {
          const sizeFormatted = (slot.file.size / (1024 * 1024)).toFixed(2);
          const errorMsg = `File "${slot.file.name}" (${sizeFormatted} MB) exceeds the limit of 10 MB.`;
          slot.setError(errorMsg);
          toast.warning("File Limit Exceeded", { description: errorMsg });
          hasClientFileError = true;
        }
      }
    }

    if (hasClientFileError) {
      return;
    }

    const toastId = toast.loading("Registering vehicle...", {
      description: `Uploading photos and registering ${data.plateNo} (${data.model}) into fleet...`,
    });

    try {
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

      if (frontImage) {
        formData.append("frontImage", frontImage);
        formData.append("image", frontImage);
      }
      if (angleImage) {
        formData.append("angleImage", angleImage);
      }
      if (sideImage) {
        formData.append("sideImage", sideImage);
      }
      if (rearImage) {
        formData.append("rearImage", rearImage);
      }

      const result = await createVehicleAction(formData);

      if (!result.success) {
        toast.dismiss(toastId);
        if (result.fieldError) {
          if (result.fieldError.field === "frontImage" || result.fieldError.field === "image") {
            setFrontImageError(result.fieldError.message);
          } else if (result.fieldError.field === "angleImage") {
            setAngleImageError(result.fieldError.message);
          } else if (result.fieldError.field === "sideImage") {
            setSideImageError(result.fieldError.message);
          } else if (result.fieldError.field === "rearImage") {
            setRearImageError(result.fieldError.message);
          } else {
            form.setError(result.fieldError.field, {
              type: "server",
              message: result.fieldError.message,
            });
            form.setFocus(result.fieldError.field);
          }
        }
        toast.error("Registration Failed", {
          description: result.error || "Please verify the vehicle information.",
        });
        return;
      }

      toast.dismiss(toastId);
      toast.success("Vehicle Registered Successfully", {
        description: `${data.plateNo} (${data.model}) has been added to the fleet inventory.`,
      });

      router.push("/vehicles");
      router.refresh();
    } catch (err) {
      toast.dismiss(toastId);
      toast.error("Registration Error", {
        description:
          err instanceof Error
            ? err.message
            : "An unexpected network or server error occurred. Please try again.",
      });
    }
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

  const vehicleOfficeOptions = useMemo(
    () => [
      {
        officeName: "Provincial General Services Office (PGSO)",
        shortCode: "PGSO",
        logoUrl: "/logo.svg",
      },
      ...offices,
    ],
    [offices]
  );

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-6" noValidate>
        {/* Section 1: Vehicle Identification */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-visible relative">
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
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-visible relative z-20">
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
                  <div className="flex items-center justify-between">
                    <FormLabel className="text-xs font-semibold">
                      Make / Brand <span className="text-destructive">*</span>
                    </FormLabel>
                    <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer select-none transition-colors">
                      <input
                        type="checkbox"
                        checked={isOtherBrand}
                        onChange={(e) => handleToggleOtherBrand(e.target.checked, field.value)}
                        className="size-4 rounded border-input text-primary focus:ring-primary/40 cursor-pointer accent-primary"
                      />
                      <span className="font-medium">Other brand</span>
                    </label>
                  </div>
                  <FormControl>
                    {isOtherBrand ? (
                      <div className="relative">
                        <Input
                          value={field.value}
                          onChange={(e) => handleCustomBrandInput(e.target.value, field.onChange)}
                          placeholder="Type custom brand name (e.g. Mazda, Subaru)..."
                          className="h-10 px-3 text-xs sm:text-sm font-semibold"
                          autoFocus
                        />
                      </div>
                    ) : (
                      <BrandCombobox
                        value={field.value}
                        onChange={(val) => {
                          field.onChange(val);
                          if (val && !availableBrands.some((b) => b.toLowerCase() === val.toLowerCase())) {
                            setAvailableBrands((prev) => [...prev, val].sort((a, b) => a.localeCompare(b)));
                          }
                        }}
                        brands={availableBrands}
                        onSelectOther={(customVal) => {
                          setIsOtherBrand(true);
                          if (customVal) {
                            field.onChange(customVal);
                            if (!availableBrands.some((b) => b.toLowerCase() === customVal.toLowerCase())) {
                              setAvailableBrands((prev) => [...prev, customVal].sort((a, b) => a.localeCompare(b)));
                            }
                          }
                        }}
                        placeholder="Select or search vehicle brand..."
                        error={Boolean(form.formState.errors.brand)}
                      />
                    )}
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
                    <Select
                      value={field.value || ""}
                      onValueChange={(val) => {
                        if (val !== null) field.onChange(val);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select Category" />
                      </SelectTrigger>
                      <SelectContent>
                        {VEHICLE_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {type}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                    <Select
                      value={field.value}
                      onValueChange={(val) => {
                        if (val !== null) field.onChange(val);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select Fuel Type" />
                      </SelectTrigger>
                      <SelectContent>
                        {FUEL_TYPES.map((fuel) => (
                          <SelectItem key={fuel} value={fuel}>
                            {fuel}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-visible relative z-10">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Buildings className="size-4" />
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
                    <OfficeCombobox
                      value={field.value}
                      onChange={(val) => handleOfficeChange(val, field.onChange)}
                      offices={vehicleOfficeOptions}
                      placeholder="Search and select Department or Pool..."
                    />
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
                    <Select
                      value={field.value}
                      items={OWNERSHIP_TYPES}
                      onValueChange={(val) => {
                        if (val !== null) field.onChange(val);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select ownership type" />
                      </SelectTrigger>
                      <SelectContent>
                        {OWNERSHIP_TYPES.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-visible relative">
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
                      name={field.name}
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
                    <DatePicker
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Select acquisition date"
                      className="h-10 text-xs sm:text-sm bg-background"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Section 5: Vehicle Photographic Records (4 Exterior Angles) */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-visible relative z-0">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Camera className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold text-foreground">
                  Vehicle Photographic Records (4 Exterior Angles)
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Upload photos for the 4 standard vehicle inspection angles (Front, 3/4 Angle, Side Profile, and Rear / Cargo Bed).
                </p>
              </div>
            </div>
            <span className="hidden sm:inline-flex text-[11px] font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 shrink-0">
              4 Angles Supported
            </span>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            <VehiclePhotoUploadGrid
              frontImage={frontImage}
              onFrontImageChange={(file) => {
                setFrontImage(file);
                setFrontImageError(undefined);
              }}
              frontImageError={frontImageError}
              angleImage={angleImage}
              onAngleImageChange={(file) => {
                setAngleImage(file);
                setAngleImageError(undefined);
              }}
              angleImageError={angleImageError}
              sideImage={sideImage}
              onSideImageChange={(file) => {
                setSideImage(file);
                setSideImageError(undefined);
              }}
              sideImageError={sideImageError}
              rearImage={rearImage}
              onRearImageChange={(file) => {
                setRearImage(file);
                setRearImageError(undefined);
              }}
              rearImageError={rearImageError}
              disabled={isSubmitting}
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
                <CircleNotch className="size-4 animate-spin" />
                <span>Registering Vehicle...</span>
              </>
            ) : (
              <>
                <CheckCircle className="size-4" />
                <span>Register Vehicle</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
