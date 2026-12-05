"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle,
  Eye,
  FileText,
  PencilSimple,
  ShieldCheck,
  Warning,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { Button } from "@/components/ui/button";
import {
  GoApproveSignModal,
  GoReturnRequestModal,
  GoSignatureStampModal,
} from "@/components/go/shared/go-decision-modals";
import { RoRequestStatusPill } from "@/components/ro/shared/ro-request-badges";
import {
  clusterByTravelOrder,
  getGroupableTravelOrderKey,
  type WithConvoyGroupMeta,
} from "@/lib/convoy-grouping";
import type { GoDashboardData, GoQueueRecord } from "@/types/go.types";

interface GoDashboardViewProps {
  data: GoDashboardData;
}

export function GoDashboardView({ data }: GoDashboardViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"pending" | "signed">("pending");
  const [approveTarget, setApproveTarget] = useState<GoQueueRecord | null>(null);
  const [approveOpen, setApproveOpen] = useState(false);
  const [returnTarget, setReturnTarget] = useState<GoQueueRecord | null>(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const [stampOpen, setStampOpen] = useState(false);

  const kpis: KpiItem[] = useMemo(
    () => [
      {
        label: "Pending RIS Sign-Off",
        value: String(data.kpis.pendingSignOffCount),
        description: `${data.kpis.digitalRisPendingCount} RIS • ${data.kpis.civilianGateCount} Civilian Memo`,
        icon: CheckCircle,
        isAlert: data.kpis.pendingSignOffCount > 0,
      },
      {
        label: "Civilian Lending Gate",
        value: String(data.kpis.civilianGateCount),
        description: "Public requests requiring GO memo verification",
        icon: ShieldCheck,
      },
      {
        label: "Signed RIS This Month",
        value: String(data.kpis.signedThisMonthCount),
        description: `${data.kpis.monthLabel} Governor / PA approvals`,
        icon: FileText,
      },
      {
        label: "Active Signatory",
        value: data.userPosition.toLowerCase().includes("governor")
          ? "Gov Active"
          : "PA Active",
        description: data.signerTitleLabel,
        icon: PencilSimple,
      },
    ],
    [data]
  );

  const visibleRows = useMemo(
    () =>
      clusterByTravelOrder(
        activeTab === "pending" ? data.pendingItems : data.signedItems,
        (r) => r.travelOrderGroupId || r.travelOrderNo
      ),
    [activeTab, data.pendingItems, data.signedItems]
  );
  const firstCivilian = data.pendingCivilianNotices[0];

  const columns: DataGridColumn<WithConvoyGroupMeta<GoQueueRecord>>[] = [
    {
      id: "identifier",
      header: "Ticket / Memo Ref",
      accessorKey: "identifier",
      sortable: true,
      cellOverflowVisible: true,
      className: "relative",
      cell: (item, _index, rowsInView) => {
        const myTo = getGroupableTravelOrderKey(item.travelOrderGroupId || item.travelOrderNo);
        const idx = rowsInView ? rowsInView.indexOf(item) : -1;
        const prevTo =
          idx > 0 && rowsInView
            ? getGroupableTravelOrderKey(
                rowsInView[idx - 1].travelOrderGroupId || rowsInView[idx - 1].travelOrderNo
              )
            : "";
        const nextTo =
          idx >= 0 && rowsInView && idx < rowsInView.length - 1
            ? getGroupableTravelOrderKey(
                rowsInView[idx + 1].travelOrderGroupId || rowsInView[idx + 1].travelOrderNo
              )
            : "";
        const hasAbove = Boolean(myTo && prevTo === myTo);
        const hasBelow = Boolean(myTo && nextTo === myTo);
        const isConnected = hasAbove || hasBelow;

        return (
          <>
            {isConnected && (
              <span
                className={`absolute left-2 sm:left-3 w-0.5 bg-primary z-10 pointer-events-none ${
                  hasAbove && hasBelow
                    ? "-top-px -bottom-px"
                    : hasBelow
                      ? "top-4 -bottom-px"
                      : "-top-px bottom-4"
                }`}
                aria-hidden="true"
              />
            )}
            <div className={isConnected ? "pl-3 min-w-0 space-y-0.5" : "min-w-0 space-y-0.5"}>
              <div className="font-mono text-sm font-medium text-primary truncate">
                {item.identifier}
              </div>
              <div className="text-[11px] font-mono text-muted-foreground truncate">
                {item.travelOrderNo ? `TO: ${item.travelOrderNo} • ` : ""}
                {item.departureDateLabel}
              </div>
              {item.convoyBadge && (
                <div className="pt-0.5">
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-primary border border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20 whitespace-nowrap">
                    {item.convoyBadge}
                  </span>
                </div>
              )}
            </div>
          </>
        );
      },
    },
    {
      id: "requestingOffice",
      header: "Requesting Office / Applicant",
      accessorKey: "requestingOffice",
      sortable: true,
      cell: (item) => (
        <div className="min-w-0 max-w-xs">
          <div className="text-sm text-foreground truncate">{item.requestingOffice}</div>
          <div className="text-xs text-muted-foreground truncate">
            {item.officeHeadName
              ? `Head: ${item.officeHeadName}`
              : `Req: ${item.requesterName}`}
          </div>
        </div>
      ),
    },
    {
      id: "destination",
      header: "Trip Scope & Fuel",
      accessorKey: "destination",
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
      cell: (item) => (
        <div className="min-w-0 max-w-xs">
          <div className="text-sm text-foreground truncate">{item.destination}</div>
          <div className="text-xs text-muted-foreground font-mono truncate">
            {item.fuelLabel}
          </div>
        </div>
      ),
    },
    {
      id: "statusLabel",
      header: "Status",
      accessorKey: "statusLabel",
      sortable: true,
      align: "right",
      cell: (item) => (
        <RoRequestStatusPill
          label={item.statusLabel}
          tone={item.statusTone}
          alignRight
        />
      ),
    },
  ];

  const getRowActions = (item: GoQueueRecord): DataGridRowAction<GoQueueRecord>[] => {
    const actions: DataGridRowAction<GoQueueRecord>[] = [
      {
        id: "review",
        label: "Inspect Travel Order / GO Memo",
        description: "Open full review layout with attached endorsement document",
        icon: Eye,
        onClick: (row) => {
          router.push(`/go/approvals/${encodeURIComponent(row.identifier)}`);
        },
      },
    ];

    if (item.bucket === "pending") {
      actions.push(
        {
          id: "approve",
          label: item.isCivilianLending
            ? "Verify GO Endorsement Memo"
            : "Approve & Sign RIS (Approved by:)",
          description: "Affix PA / Governor signature and release to PGSO TTP",
          icon: CheckCircle,
          onClick: (row) => {
            setApproveTarget(row);
            setApproveOpen(true);
          },
        },
        {
          id: "return",
          label: "Disapprove / Return with Reason",
          description: "Return to requesting office with zero RIS numbers consumed",
          icon: XCircle,
          variant: "destructive",
          onClick: (row) => {
            setReturnTarget(row);
            setReturnOpen(true);
          },
        }
      );
    }

    return actions;
  };

  return (
    <div className="space-y-6">
      {/* Header matching 01-go-dashboard.html */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
        <div className="space-y-1 min-w-0 max-w-2xl">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Governor&apos;s Office / Executive Approver Portal
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Digital sign-off on Requisition &amp; Issue Slips (Approved by:) and mandatory verification for Civilian Lending requests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => setStampOpen(true)}
            className="h-10 px-4 text-xs sm:text-sm font-semibold gap-2 cursor-pointer"
          >
            <PencilSimple className="size-4 text-muted-foreground" />
            <span>Signature Stamp</span>
          </Button>
          <Link
            href="/go/approvals"
            className="h-10 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center shadow-xs transition-colors"
          >
            Open Approval Queue &rarr;
          </Link>
        </div>
      </div>

      {/* Hard-Gate Civilian Lending Notice */}
      {firstCivilian && (
        <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Warning className="size-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-amber-900">
                {data.kpis.civilianGateCount} Civilian Lending Endorsement Memo Awaiting GO Verification
              </p>
              <p className="mt-0.5 leading-relaxed">
                <span className="font-mono font-bold">{firstCivilian.identifier}</span> (
                {firstCivilian.requestingOffice}) is held at the Governor&apos;s Office Gate before PGSO TTP can assign a pool unit.
              </p>
            </div>
          </div>
          <Link
            href={`/go/approvals/${encodeURIComponent(firstCivilian.identifier)}`}
            className="h-9 px-3.5 rounded-lg bg-card border border-amber-500/30 text-amber-900 hover:bg-amber-50 font-semibold text-xs inline-flex items-center justify-center shrink-0"
          >
            Verify Memo
          </Link>
        </div>
      )}

      {/* 4 KPI Cards */}
      <KpiGrid items={kpis} />

      {/* Executive Sign-Off Queue Card */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              Executive Sign-Off &amp; Endorsement Queue
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Click any row to sign RIS approval, verify Civilian GO Memos, or return with reason.
            </p>
          </div>

          <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-1 shadow-2xs self-start md:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab("pending")}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === "pending"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              For Executive Sign-Off ({data.pendingItems.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("signed")}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === "signed"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Signed History ({data.signedItems.length})
            </button>
          </div>
        </div>

        <DataGrid
          data={visibleRows}
          columns={columns}
          getRowKey={(item) => item.id}
          searchPlaceholder="Search ticket, requesting office, destination..."
          searchKey={(item) =>
            `${item.identifier} ${item.requestingOffice} ${item.destination} ${item.requesterName}`
          }
          pageSize={10}
          showPageSizeSelector={false}
          borderless
          rowActions={getRowActions}
          rowActionTitle={(item) => item.identifier}
          rowActionSubtitle={(item) => `${item.requestingOffice} • ${item.departureDateLabel}`}
          emptyMessage="No executive sign-off items in this view"
          emptySubMessage="Requests endorsed by Department Heads for Digital approval or Civilian lending appear here."
        />
      </div>

      {/* Bottom 2 Columns: Signatory Stamp Preview & Executive Gate Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                RIS Printout Signatory Preview
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Affixed to RIS Approved by: upon executive sign-off
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStampOpen(true)}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer shrink-0"
            >
              Configure Stamp
            </button>
          </div>

          <div className="px-4 sm:px-6 pt-6 pb-6 space-y-4 text-xs flex-1">
            <div className="p-4 rounded-xl border border-dashed border-border bg-muted/20 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Stamped On Digital RIS Printouts As
              </p>
              {data.signatureImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={data.signatureImageUrl}
                  alt="Executive digital stamp"
                  className="h-10 object-contain my-1"
                />
              ) : (
                <p className="text-base font-semibold italic text-primary pt-0.5">
                  {data.userName}
                </p>
              )}
              <p className="font-semibold text-foreground">{data.signerTitleLabel}</p>
              <p className="text-[11px] text-muted-foreground font-mono">
                Timestamp &amp; Reference Key auto-stamped upon sign-off
              </p>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              Executive Gate Summary
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              How GO / PA sign-offs interact with Office Heads &amp; PGSO TTP
            </p>
          </div>

          <div className="px-4 sm:px-6 pt-6 pb-6 space-y-3 text-xs text-muted-foreground flex-1">
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <p className="font-semibold text-foreground">1. Digital Mode RIS Approval</p>
              <p className="mt-0.5 leading-relaxed">
                Signing completes Approved by: on the RIS. PGSO TTP then generates the sequential RIS # and marks the ticket ready to print.
              </p>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <p className="font-semibold text-foreground">2. Civilian Lending Hard Gate</p>
              <p className="mt-0.5 leading-relaxed">
                Public/external vehicle lending cannot enter PGSO pool scheduling until the Governor&apos;s Office Endorsement Memo is verified here.
              </p>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <p className="font-semibold text-foreground">
                3. Zero RIS Counter Consumption on Return
              </p>
              <p className="mt-0.5 leading-relaxed">
                Disapproving or returning a request preserves its Trip Ticket / Request # and consumes zero sequential RIS numbers.
              </p>
            </div>
          </div>
        </div>
      </div>

      <GoApproveSignModal
        item={approveTarget}
        signerTitleLabel={data.signerTitleLabel}
        userName={data.userName}
        signatureImageUrl={data.signatureImageUrl}
        open={approveOpen}
        onOpenChange={setApproveOpen}
      />

      <GoReturnRequestModal
        item={returnTarget}
        open={returnOpen}
        onOpenChange={setReturnOpen}
      />

      <GoSignatureStampModal
        userName={data.userName}
        signerTitleLabel={data.signerTitleLabel}
        signatureImageUrl={data.signatureImageUrl}
        open={stampOpen}
        onOpenChange={setStampOpen}
      />
    </div>
  );
}
