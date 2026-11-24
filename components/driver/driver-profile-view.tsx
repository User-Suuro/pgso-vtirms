"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Car,
  IdentificationCard,
  Key,
  Phone,
  SignOut,
  SlidersHorizontal,
  Star,
  UserCircle,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { DriverPwaBridge } from "@/components/driver/driver-pwa-bridge";
import {
  ProfileContactModal,
  type ProfileModalTab,
} from "@/components/layout/profile-contact-modal";
import { UserPreferencesModal } from "@/components/layout/user-preferences-modal";
import { LogoutConfirmationModal } from "@/components/shared/logout-confirmation-modal";
import type { DriverPortalData } from "@/types/driver-portal.types";
import type { TopHeaderUser } from "@/types/dashboard.types";

interface DriverProfileViewProps {
  initialData: DriverPortalData;
  userId: number;
}

/**
 * Mobile-first My Driver Profile screen matching Figma Screen 5.
 */
export function DriverProfileView({
  initialData,
  userId,
}: DriverProfileViewProps) {
  const { profile } = initialData;
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactModalTab, setContactModalTab] =
    useState<ProfileModalTab>("contact");
  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const profileModalUser: TopHeaderUser = {
    name: profile.fullName,
    role: "Motorpool Driver",
    avatarText: profile.avatarText,
    roleKey: "driver",
    employeeId: profile.employeeId,
    email: profile.email,
    contactNumber: profile.contactNumber,
    capitolOffice: profile.capitolOffice,
    position: profile.position,
    isDriver: true,
  };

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

      {/* Header Identity Card */}
      <section className="rounded-xl border border-border bg-card p-6 text-center space-y-3 shadow-xs">
        <div className="size-16 rounded-full bg-primary text-primary-foreground font-bold text-lg flex items-center justify-center mx-auto shadow-xs">
          {profile.avatarText}
        </div>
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
            <span className="text-muted-foreground">Restriction Codes</span>
            <span className="font-semibold text-foreground">
              {profile.licenseType || "—"}
            </span>
          </div>
          <div className="pt-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Medical Status</span>
            <span className="font-semibold text-foreground">{profile.medicalStatus}</span>
          </div>
        </div>
      </section>

      {/* Employment & Contact */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center gap-2">
          <UserCircle className="size-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">Employment &amp; Contact</h2>
        </div>

        <div className="p-4 sm:p-6 divide-y divide-border text-xs">
          <div className="pb-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Employee ID</span>
            <span className="font-mono font-bold text-foreground">
              {profile.employeeId}
            </span>
          </div>
          <div className="py-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Capitol Office</span>
            <span className="font-semibold text-foreground text-right">
              {profile.capitolOffice}
            </span>
          </div>
          <div className="py-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <Car className="size-3.5" />
              <span>Assigned Vehicle</span>
            </span>
            <span className="font-semibold text-foreground text-right">
              {profile.assignedVehicleLabel || "PGSO Pool Rotation"}
            </span>
          </div>
          <div className="pt-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Mobile Contact</span>
            <span className="font-mono font-semibold text-foreground">
              {profile.contactNumber || "—"}
            </span>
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

      {/* Settings, Preferences & Account Session */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center gap-2">
          <SlidersHorizontal className="size-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">
            Settings &amp; Account
          </h2>
        </div>

        <div className="p-4 sm:p-6 space-y-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setContactModalTab("contact");
              setContactModalOpen(true);
            }}
            className="w-full h-11 px-4 justify-start gap-3 text-xs font-semibold cursor-pointer"
          >
            <Phone className="size-4 text-muted-foreground shrink-0" />
            <span>Profile &amp; Contact Number</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setContactModalTab("password");
              setContactModalOpen(true);
            }}
            className="w-full h-11 px-4 justify-start gap-3 text-xs font-semibold cursor-pointer"
          >
            <Key className="size-4 text-muted-foreground shrink-0" />
            <span>Change Account Password</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setPreferencesModalOpen(true)}
            className="w-full h-11 px-4 justify-start gap-3 text-xs font-semibold cursor-pointer"
          >
            <SlidersHorizontal className="size-4 text-muted-foreground shrink-0" />
            <span>Settings &amp; Preferences</span>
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
        className="w-full h-10 px-4 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
      >
        <ArrowLeft className="size-4" />
        <span>Back to Dashboard</span>
      </Link>

      <ProfileContactModal
        user={profileModalUser}
        open={contactModalOpen}
        onOpenChange={setContactModalOpen}
        defaultTab={contactModalTab}
      />

      <UserPreferencesModal
        open={preferencesModalOpen}
        onOpenChange={setPreferencesModalOpen}
      />

      <LogoutConfirmationModal
        open={logoutModalOpen}
        onOpenChange={setLogoutModalOpen}
      />
    </div>
  );
}
