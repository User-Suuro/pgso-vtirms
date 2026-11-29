"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  Camera,
  Car,
  CircleNotch,
  FloppyDisk,
  IdentificationCard,
  Key,
  SignOut,
  SlidersHorizontal,
  Star,
  Trash,
  UserCircle,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { formatPhContactNumber } from "@/lib/format-phone";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useDriverAccessibilityPrefs } from "@/lib/driver-accessibility";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { DriverPwaBridge } from "@/components/driver/driver-pwa-bridge";
import {
  loadDriverPortalSnapshot,
  useNetworkOnlineStatus,
} from "@/lib/driver-offline";
import { ProfileContactModal } from "@/components/layout/profile-contact-modal";
import { LogoutConfirmationModal } from "@/components/shared/logout-confirmation-modal";
import {
  notifyOwnAvatarUpdated,
  UserAvatar,
} from "@/components/shared/user-avatar";
import {
  removeOwnAvatarAction,
  updateOwnContactAction,
  uploadOwnAvatarAction,
} from "@/actions/auth.actions";
import {
  ALLOWED_AVATAR_MIME_TYPES,
  AVATAR_MAX_BYTES,
  updateOwnContactSchema,
  type UpdateOwnContactInput,
} from "@/schemas/profile.schema";
import type { DriverPortalData } from "@/types/driver-portal.types";
import type { TopHeaderUser } from "@/types/dashboard.types";

interface DriverProfileViewProps {
  initialData: DriverPortalData;
  userId: number;
}

/**
 * Mobile-first My Driver Profile screen with identity, avatar upload,
 * editable contact number, license credentials, stats, password change, and logout.
 */
export function DriverProfileView({
  initialData,
  userId,
}: DriverProfileViewProps) {
  const router = useRouter();
  const isOnline = useNetworkOnlineStatus();
  const data = (!isOnline ? loadDriverPortalSnapshot(userId) : null) || initialData;
  const { profile } = data;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [a11yPrefs, updateA11yPrefs] = useDriverAccessibilityPrefs();
  const [avatarOverride, setAvatarOverride] = useState<string | null | undefined>(
    undefined
  );
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [isAvatarUpdating, setIsAvatarUpdating] = useState(false);

  const currentAvatarUrl =
    avatarOverride !== undefined ? avatarOverride : (profile.avatarUrl ?? null);

  const contactForm = useForm<UpdateOwnContactInput>({
    resolver: zodResolver(updateOwnContactSchema),
    mode: "onTouched",
    values: {
      contactNumber: profile.contactNumber || "",
    },
  });
  useSingleFormError(contactForm);

  const isContactSubmitting = contactForm.formState.isSubmitting;

  const profileModalUser: TopHeaderUser = {
    name: profile.fullName,
    role: "Motorpool Driver",
    avatarText: profile.avatarText,
    avatarUrl: currentAvatarUrl,
    roleKey: "driver",
    employeeId: profile.employeeId,
    email: profile.email,
    contactNumber: profile.contactNumber,
    capitolOffice: profile.capitolOffice,
    position: profile.position,
    isDriver: true,
  };

  const handleAvatarSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setAvatarError(null);

    if (
      !ALLOWED_AVATAR_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_AVATAR_MIME_TYPES)[number]
      )
    ) {
      setAvatarError("Upload a JPG, PNG, or WEBP profile picture.");
      return;
    }

    if (file.size > AVATAR_MAX_BYTES) {
      setAvatarError("Profile picture must be 2 MB or smaller.");
      return;
    }

    setIsAvatarUpdating(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await uploadOwnAvatarAction(formData);
      if (!res.success) {
        const msg = res.error || "Unable to update profile picture.";
        setAvatarError(msg);
        toast.error("Upload Failed", { description: msg });
        return;
      }

      setAvatarOverride(res.avatarUrl ?? null);
      notifyOwnAvatarUpdated(
        profile.employeeId || profile.email,
        res.avatarUrl ?? null
      );
      toast.success("Profile Picture Updated", {
        description: res.message || "Your profile photo has been saved.",
      });
      router.refresh();
    } catch {
      const msg = "Unable to upload profile picture right now.";
      setAvatarError(msg);
      toast.error("Upload Failed", { description: msg });
    } finally {
      setIsAvatarUpdating(false);
    }
  };

  const handleAvatarRemove = async () => {
    setAvatarError(null);
    setIsAvatarUpdating(true);
    try {
      const res = await removeOwnAvatarAction();
      if (!res.success) {
        const msg = res.error || "Unable to remove profile picture.";
        setAvatarError(msg);
        toast.error("Remove Failed", { description: msg });
        return;
      }

      setAvatarOverride(null);
      notifyOwnAvatarUpdated(profile.employeeId || profile.email, null);
      toast.success("Profile Picture Removed", {
        description: res.message || "Profile picture reset to initials.",
      });
      router.refresh();
    } catch {
      const msg = "Unable to remove profile picture right now.";
      setAvatarError(msg);
      toast.error("Remove Failed", { description: msg });
    } finally {
      setIsAvatarUpdating(false);
    }
  };

  const handleContactSubmit = contactForm.handleSubmit(
    async (values) => {
      const res = await updateOwnContactAction(values);
      if (!res.success) {
        contactForm.setError("contactNumber", {
          type: "server",
          message: res.error || "Unable to update contact number.",
        });
        contactForm.setFocus("contactNumber");
        toast.error("Update Failed", {
          description: res.error || "Unable to save contact number.",
        });
        return;
      }

      toast.success("Contact Updated", { description: res.message });
      router.refresh();
    },
    (errors) => {
      const firstField = Object.keys(errors)[0] as
        | keyof UpdateOwnContactInput
        | undefined;
      if (firstField) {
        contactForm.setFocus(firstField);
      }
    }
  );

  const licStatusLabel =
    profile.licenseStatus === "expired"
      ? "Expired"
      : profile.licenseStatus === "expiring_soon"
        ? "Expiring Soon"
        : profile.licenseStatus === "valid"
          ? "Valid"
          : "Not Encoded";

  const licStatusColor =
    profile.licenseStatus === "expired"
      ? "text-rose-600"
      : profile.licenseStatus === "expiring_soon"
        ? "text-amber-600"
        : profile.licenseStatus === "valid"
          ? "text-emerald-600"
          : "text-muted-foreground";

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-10">
      <DriverPwaBridge userId={userId} portalData={initialData} />

      {/* Header Identity & Profile Picture Card */}
      <section className="rounded-xl border border-border bg-card p-6 text-center space-y-3 shadow-xs">
        <UserAvatar
          name={profile.fullName}
          avatarText={profile.avatarText}
          avatarUrl={currentAvatarUrl}
          syncKey={profile.employeeId || profile.email}
          className="size-16 text-lg mx-auto shadow-xs border border-border"
          fallbackClassName="bg-primary text-primary-foreground"
        />

        <div>
          <h1 className="text-lg font-bold text-foreground">{profile.fullName}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {profile.position} &bull; {profile.employmentType}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-xs font-semibold">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          <span>
            {profile.dutyStatus === "on_duty"
              ? "Active on Trip"
              : profile.dutyStatus === "on_leave"
                ? "On Leave"
                : "Active & Cleared for Dispatch"}
          </span>
        </span>

        <div className="pt-2 flex flex-col items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAvatarSelected}
            disabled={isAvatarUpdating}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isAvatarUpdating}
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
            >
              {isAvatarUpdating ? (
                <CircleNotch className="size-3.5 animate-spin" />
              ) : (
                <Camera className="size-3.5" />
              )}
              <span>{currentAvatarUrl ? "Change Photo" : "Upload Photo"}</span>
            </Button>

            {currentAvatarUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isAvatarUpdating}
                onClick={handleAvatarRemove}
                className="h-9 px-2.5 text-xs font-semibold text-destructive hover:text-destructive hover:bg-destructive/10 gap-1 cursor-pointer"
              >
                <Trash className="size-3.5" />
                <span>Remove</span>
              </Button>
            )}
          </div>

          <p className="text-[11px] text-muted-foreground">
            JPG, PNG, or WEBP &bull; Max 2 MB
          </p>

          {avatarError && (
            <p className="text-xs font-medium text-destructive">{avatarError}</p>
          )}
        </div>
      </section>

      {/* LTO Professional License */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center gap-2">
          <IdentificationCard className="size-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">LTO Professional License</h2>
        </div>

        <div className="p-4 sm:p-6 divide-y divide-border text-xs">
          <div className="pb-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">License Number</span>
            <span className="font-mono font-bold text-foreground">
              {profile.licenseNo || "—"}
            </span>
          </div>
          <div className="py-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">License Expiry</span>
            <span className={`font-semibold ${licStatusColor}`}>
              {profile.licenseExpiryLabel
                ? `${profile.licenseExpiryLabel} (${licStatusLabel})`
                : licStatusLabel}
            </span>
          </div>
          <div className="py-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground shrink-0">Restriction Codes</span>
            <span className="font-semibold text-foreground text-right">
              {profile.licenseType
                ? profile.licenseType.replace(/\(\s*Codes?\s+/i, "(")
                : "—"}
            </span>
          </div>
          <div className="pt-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Medical Status</span>
            <span className="font-semibold text-foreground">{profile.medicalStatus}</span>
          </div>
        </div>
      </section>

      {/* Profile, Employment & Contact */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center gap-2">
          <UserCircle className="size-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">Profile, Employment &amp; Contact</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-4 text-xs">
          <div className="divide-y divide-border">
            <div className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
              <span className="text-muted-foreground shrink-0">Employee ID</span>
              <span className="font-mono font-bold text-foreground sm:text-right">
                {profile.employeeId}
              </span>
            </div>
            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
              <span className="text-muted-foreground shrink-0">Official Email</span>
              <span className="font-mono font-semibold text-foreground sm:text-right break-words">
                {profile.email || "—"}
              </span>
            </div>
            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
              <span className="text-muted-foreground shrink-0">Capitol Office</span>
              <span className="font-semibold text-foreground sm:text-right">
                {profile.capitolOffice}
              </span>
            </div>
            <div className="pt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
              <span className="text-muted-foreground flex items-center gap-1.5 shrink-0">
                <Car className="size-3.5" />
                <span>Assigned Vehicle</span>
              </span>
              <span className="font-semibold text-foreground sm:text-right">
                {profile.assignedVehicleLabel || "PGSO Pool Rotation"}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-border">
            <Form {...contactForm}>
              <form
                onSubmit={handleContactSubmit}
                noValidate
                className="space-y-3"
              >
                <FormField
                  control={contactForm.control}
                  name="contactNumber"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel className="text-xs font-bold">
                        Mobile Contact Number <span className="text-destructive">*</span>
                      </FormLabel>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <FormControl>
                          <Input
                            {...field}
                            type="tel"
                            placeholder="09XX-XXX-XXXX"
                            onChange={(e) => {
                              field.onChange(formatPhContactNumber(e.target.value));
                            }}
                            className="h-10 w-full sm:flex-1 text-sm sm:text-xs font-mono"
                          />
                        </FormControl>
                        <Button
                          type="submit"
                          disabled={isContactSubmitting || !isOnline}
                          className="h-10 w-full sm:w-auto px-4 text-xs font-bold gap-1.5 cursor-pointer shrink-0"
                        >
                          {isContactSubmitting ? (
                            <CircleNotch className="size-4 animate-spin" />
                          ) : (
                            <FloppyDisk className="size-4" />
                          )}
                          <span>
                            {isContactSubmitting ? "Saving..." : "Save Contact"}
                          </span>
                        </Button>
                      </div>
                      {!isOnline && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300">
                          Offline Mode — reconnect to update contact number or password.
                        </p>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </form>
            </Form>
          </div>
        </div>
      </section>

      {/* Career Stats & Ratings */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center gap-2">
          <Star className="size-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">
            Performance &amp; Trip Stats
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-3 gap-3 text-center">
          <div className="p-3 rounded-lg border border-border bg-muted/20">
            <p className="text-xl font-bold font-mono text-primary">
              {profile.stats.tripsCompleted}
            </p>
            <p className="text-[11px] font-semibold text-muted-foreground mt-0.5">
              Trips Done
            </p>
          </div>
          <div className="p-3 rounded-lg border border-border bg-muted/20">
            <p className="text-xl font-bold font-mono text-emerald-600">
              {profile.stats.totalDistanceKm.toLocaleString("en-US")}
            </p>
            <p className="text-[11px] font-semibold text-muted-foreground mt-0.5">
              Total km
            </p>
          </div>
          <div className="p-3 rounded-lg border border-border bg-muted/20">
            <p className="text-xl font-bold font-mono text-amber-600">
              {profile.stats.averageRating ? `${profile.stats.averageRating}★` : "—"}
            </p>
            <p className="text-[11px] font-semibold text-muted-foreground mt-0.5">
              {profile.stats.ratingCount > 0
                ? `${profile.stats.ratingCount} Rating(s)`
                : "No Ratings Yet"}
            </p>
          </div>
        </div>
      </section>

      {/* Display & Accessibility */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center gap-2">
          <SlidersHorizontal className="size-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">
            Display &amp; Accessibility
          </h2>
        </div>

        <div className="p-4 sm:p-6 divide-y divide-border text-xs">
          <div className="pb-3.5 flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold text-foreground">Larger Text</p>
              <p className="text-[11px] text-muted-foreground">
                Increases text size across the Driver Portal for easier reading.
              </p>
            </div>
            <Switch
              checked={a11yPrefs.largeText}
              onCheckedChange={(checked) => {
                updateA11yPrefs({ largeText: checked });
                toast.success(checked ? "Larger Text Enabled" : "Standard Text Restored");
              }}
            />
          </div>

          <div className="pt-3.5 flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold text-foreground">High Contrast (Sunlight Mode)</p>
              <p className="text-[11px] text-muted-foreground">
                Sharpens borders and darker labels for better outdoor visibility.
              </p>
            </div>
            <Switch
              checked={a11yPrefs.highContrast}
              onCheckedChange={(checked) => {
                updateA11yPrefs({ highContrast: checked });
                toast.success(
                  checked ? "High Contrast Enabled" : "Standard Contrast Restored"
                );
              }}
            />
          </div>
        </div>
      </section>

      {/* Security & Account Session */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center gap-2">
          <SlidersHorizontal className="size-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">
            Account Security
          </h2>
        </div>

        <div className="p-4 sm:p-6 space-y-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => setPasswordModalOpen(true)}
            className="w-full h-11 px-4 justify-start gap-3 text-xs font-semibold cursor-pointer"
          >
            <Key className="size-4 text-muted-foreground shrink-0" />
            <span>Change Account Password</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setLogoutModalOpen(true)}
            className="w-full h-11 px-4 justify-start gap-3 text-xs font-semibold text-rose-600 border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-700 cursor-pointer"
          >
            <SignOut className="size-4 shrink-0" />
            <span>Log out</span>
          </Button>
        </div>
      </section>

      <Link
        href="/driver"
        onClick={() => router.refresh()}
        className="w-full h-10 px-4 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
      >
        <ArrowLeft className="size-4" />
        <span>Back to Dashboard</span>
      </Link>

      <ProfileContactModal
        user={profileModalUser}
        open={passwordModalOpen}
        onOpenChange={setPasswordModalOpen}
        defaultTab="password"
        passwordOnly
      />

      <LogoutConfirmationModal
        open={logoutModalOpen}
        onOpenChange={setLogoutModalOpen}
      />
    </div>
  );
}
