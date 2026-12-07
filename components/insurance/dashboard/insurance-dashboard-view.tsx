"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { Car, ShieldCheck, Clock, WarningOctagon } from "@phosphor-icons/react/dist/ssr";
import { InsuranceDashboardHeader } from "./insurance-dashboard-header";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import { ComplianceActionTable } from "./compliance-action-table";
import { IrpBorrowedVerificationCard } from "./irp-borrowed-verification-card";
import { LtoMonthlyScheduleCard } from "./lto-monthly-schedule-card";
import { GsisQuickOverviewCard } from "./gsis-quick-overview-card";
import type { VehicleWithDetails } from "@/types/vehicle.types";
import type { IrpBorrowedVerificationItem } from "@/actions/irp-borrowed.actions";

interface InsuranceDashboardViewProps {
  vehicles: VehicleWithDetails[];
  borrowedChecks?: IrpBorrowedVerificationItem[];
  isLoading?: boolean;
}

export function InsuranceDashboardView({
  vehicles,
  borrowedChecks = [],
  isLoading = false,
}: InsuranceDashboardViewProps) {
  const router = useRouter();

  const totalUnits = vehicles.length;
  const validRegCount = vehicles.filter((v) => {
    const reg = v.expiringRegistration || v.latestRegistration;
    return (
      v.ownershipType === "donated" ||
      v.status === "exempt_active" ||
      (reg?.documentStatus !== "pending_documents" &&
        (reg?.status === "valid" || reg?.status === "exempt_perpetual"))
    );
  }).length;
  const expiringRegCount = vehicles.filter((v) => {
    const reg = v.expiringRegistration || v.latestRegistration;
    if (v.ownershipType === "donated" || v.status === "exempt_active") return false;
    return (
      v.latestRegistration?.documentStatus === "pending_documents" ||
      reg?.status === "expiring_soon" ||
      (reg?.daysRemaining !== undefined &&
        reg.daysRemaining <= 60 &&
        reg.daysRemaining > 0)
    );
  }).length;
  const expiredRegCount = vehicles.filter((v) => {
    const reg = v.expiringRegistration || v.latestRegistration;
    if (v.ownershipType === "donated" || v.status === "exempt_active") return false;
    return (
      reg?.status === "expired" ||
      (reg?.daysRemaining !== undefined && reg.daysRemaining <= 0)
    );
  }).length;

  const activeInsuranceCount = vehicles.filter((v) => {
    const ins = v.expiringInsurance || v.latestInsurance;
    return ins?.status === "valid" || ins?.status === "one_time_initial";
  }).length;
  const donatedCount = vehicles.filter((v) => v.ownershipType === "donated").length;
  const repairCount = vehicles.filter((v) => v.status === "under_repair").length;

  // Filter vehicles requiring compliance action
  const complianceVehicles = useMemo(() => {
    return vehicles
      .filter((v) => {
        const latestReg = v.latestRegistration;
        const latestIns = v.latestInsurance;
        const reg = v.expiringRegistration || latestReg;
        const ins = v.expiringInsurance || latestIns;
        const isExempt = v.ownershipType === "donated" || v.status === "exempt_active";

        const isRegPending = !isExempt && latestReg?.documentStatus === "pending_documents";
        const isInsPending = latestIns?.documentStatus === "pending_documents";
        const isRegOverdue =
          !isExempt &&
          (reg?.status === "expired" ||
            (reg?.daysRemaining !== undefined && reg.daysRemaining <= 0));
        const isRegExpiring =
          !isExempt &&
          (reg?.status === "expiring_soon" ||
            (reg?.daysRemaining !== undefined && reg.daysRemaining <= 60));
        const isInsOverdue =
          ins?.status === "expired" ||
          (ins?.daysRemaining !== undefined && ins.daysRemaining <= 0);
        const isInsExpiring =
          ins?.status === "expiring_soon" ||
          (ins?.daysRemaining !== undefined && ins.daysRemaining <= 60);
        const isRepair = v.status === "under_repair";
        const isMissingDocs = (!isExempt && !reg) || !ins;

        return (
          isRegPending ||
          isInsPending ||
          isRegOverdue ||
          isRegExpiring ||
          isInsOverdue ||
          isInsExpiring ||
          isRepair ||
          isMissingDocs
        );
      })
      .sort((a, b) => {
        const regA = a.expiringRegistration || a.latestRegistration;
        const regB = b.expiringRegistration || b.latestRegistration;
        const insA = a.expiringInsurance || a.latestInsurance;
        const insB = b.expiringInsurance || b.latestInsurance;
        const aExpired =
          regA?.status === "expired" ||
          insA?.status === "expired" ||
          (regA?.daysRemaining !== undefined && regA.daysRemaining <= 0) ||
          (insA?.daysRemaining !== undefined && insA.daysRemaining <= 0);
        const bExpired =
          regB?.status === "expired" ||
          insB?.status === "expired" ||
          (regB?.daysRemaining !== undefined && regB.daysRemaining <= 0) ||
          (insB?.daysRemaining !== undefined && insB.daysRemaining <= 0);
        if (aExpired && !bExpired) return -1;
        if (!aExpired && bExpired) return 1;
        return 0;
      });
  }, [vehicles]);

  // Unified KPI grid items with clickable quick links
  const kpis: KpiItem[] = useMemo(
    () => [
      {
        label: "Total Vehicles",
        value: String(totalUnits),
        description: "All registered vehicles",
        icon: Car,
        hasIconBox: true,
        href: "/vehicles",
      },
      {
        label: "Valid & Insured",
        value: String(validRegCount),
        description: "Cleared for trips",
        icon: ShieldCheck,
        hasIconBox: true,
        href: "/vehicles",
      },
      {
        label: "Due for Renewal",
        value: String(expiringRegCount),
        description:
          expiringRegCount > 0
            ? `${expiringRegCount} due within 60 days`
            : "No upcoming renewals",
        icon: Clock,
        isAlert: expiringRegCount > 0,
        hasIconBox: true,
        href: "/vehicles",
      },
      {
        label: "Expired",
        value: String(expiredRegCount),
        description:
          expiredRegCount > 0
            ? `${expiredRegCount} blocked from dispatch`
            : "All vehicles up to date",
        icon: WarningOctagon,
        isAlert: expiredRegCount > 0,
        hasIconBox: true,
        href: "/vehicles",
      },
    ],
    [totalUnits, validRegCount, expiringRegCount, expiredRegCount]
  );

  const handleRenewVehicle = (vehicle: VehicleWithDetails) => {
    startRouteProgress();
    router.push(`/vehicles/${encodeURIComponent(vehicle.chassisNo)}/renewal`);
  };

  const handleViewProfile = (vehicle: VehicleWithDetails) => {
    startRouteProgress();
    router.push(`/vehicles/${encodeURIComponent(vehicle.chassisNo)}`);
  };

  const { currentMonthName, currentEndingDigit, nextMonthName, nextEndingDigit } = useMemo(() => {
    const now = new Date();
    const curMonthIdx = now.getMonth(); // 0-11
    const nxtMonthIdx = (curMonthIdx + 1) % 12;
    const monthNames = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    // LTO plate ending digits: Jan=1..Sep=9, Oct=0, Nov=1 (special/extension), Dec=2
    const toDigit = (mIdx: number) => String((mIdx + 1) % 10);
    return {
      currentMonthName: monthNames[curMonthIdx],
      currentEndingDigit: toDigit(curMonthIdx),
      nextMonthName: monthNames[nxtMonthIdx],
      nextEndingDigit: toDigit(nxtMonthIdx),
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* 1. Executive Header matching Admin style */}
      <InsuranceDashboardHeader totalUnits={totalUnits} />

      {/* 2. 4-card KPI Metric Grid matching Admin KpiGrid */}
      <KpiGrid items={kpis} isLoading={isLoading} />

      {/* 2b. Borrowed Vehicle Compliance Verification Queue */}
      <IrpBorrowedVerificationCard items={borrowedChecks} />

      {/* 3. Primary Compliance Table (Full Width, matching DispatchesTable) */}
      <ComplianceActionTable
        vehicles={complianceVehicles.length > 0 ? complianceVehicles : vehicles.slice(0, 5)}
        isLoading={isLoading}
        onRenew={handleRenewVehicle}
        onViewProfile={handleViewProfile}
        onViewAll={() => router.push("/vehicles")}
      />

      {/* 4. Secondary Grid: LTO Monthly Schedule + GSIS Insurance Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        <LtoMonthlyScheduleCard
          currentMonthName={currentMonthName}
          currentEndingDigit={currentEndingDigit}
          nextMonthName={nextMonthName}
          nextEndingDigit={nextEndingDigit}
        />
        <GsisQuickOverviewCard
          activeCount={activeInsuranceCount}
          donatedCount={donatedCount}
          underRepairCount={repairCount}
        />
      </div>
    </div>
  );
}
