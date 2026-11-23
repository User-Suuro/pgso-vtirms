"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle,
  Eye,
  PencilSimple,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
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
import type {
  GoApprovalsPageData,
  GoBucket,
  GoQueueRecord,
  GoRequestCategory,
} from "@/types/go.types";

interface GoApprovalsViewProps {
  data: GoApprovalsPageData;
  initialCategory?: "all" | GoRequestCategory;
}

export function GoApprovalsView({
  data,
  initialCategory = "all",
}: GoApprovalsViewProps) {
  const router = useRouter();
  const [activeBucket, setActiveBucket] = useState<GoBucket>("pending");
  const [categoryFilter, setCategoryFilter] = useState<"all" | GoRequestCategory>(
    initialCategory
  );
  const [approveTarget, setApproveTarget] = useState<GoQueueRecord | null>(null);
  const [approveOpen, setApproveOpen] = useState(false);
  const [returnTarget, setReturnTarget] = useState<GoQueueRecord | null>(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const [stampOpen, setStampOpen] = useState(false);

  const filteredItems = useMemo(() => {
    return data.items.filter((item) => {
      if (item.bucket !== activeBucket) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      return true;
    });
  }, [data.items, activeBucket, categoryFilter]);

  const columns: DataGridColumn<GoQueueRecord>[] = [
    {
      id: "identifier",
      header: "Ticket / Ref",
      accessorKey: "identifier",
      sortable: true,
      cell: (item) => (
        <div>
          <div className="font-mono text-sm font-medium text-primary">
            {item.identifier}
          </div>
          <div className="text-xs text-muted-foreground">{item.departureDateLabel}</div>
        </div>
      ),
    },
    {
      id: "requestingOffice",
      header: "Office / Civilian Applicant",
      accessorKey: "requestingOffice",
      sortable: true,
      cell: (item) => (
        <div className="min-w-0 max-w-xs">
          <div className="text-sm text-foreground truncate">{item.requestingOffice}</div>
          <div className="text-xs text-muted-foreground truncate">
            {item.officeHeadName
              ? `Head: ${item.officeHeadName}`
              : item.requesterName}
          </div>
        </div>
      ),
    },
    {
      id: "destination",
      header: "Route & Endorsement",
      accessorKey: "destination",
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
      cell: (item) => (
        <div className="min-w-0 max-w-xs">
          <div className="text-sm text-foreground truncate">{item.destination}</div>
          <div className="text-xs text-muted-foreground font-mono truncate">
            {item.fuelLabel} &bull; {item.approvalMode === "digital" ? "Digital" : "Paper"}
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
        id: "inspect",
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
          description: "Return without consuming sequential RIS counters",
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
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0 max-w-2xl">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Executive Sign-Off &amp; Civilian Memos
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Review Digital RIS approvals and verify Governor&apos;s Office endorsement memos for Civilian Lending requests.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => setStampOpen(true)}
          className="h-10 px-4 text-xs sm:text-sm font-semibold gap-2 shrink-0 self-start md:self-auto cursor-pointer"
        >
          <PencilSimple className="size-4 text-muted-foreground" />
          <span>Configure Signature Stamp</span>
        </Button>
      </div>

      {/* Main Queue Card */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="inline-flex flex-wrap items-center rounded-xl border border-border bg-muted/40 p-1 shadow-2xs self-start">
            {[
              {
                key: "pending" as const,
                label: `Pending Sign-Off (${data.counts.pending})`,
              },
              {
                key: "signed" as const,
                label: `Signed History (${data.counts.signed})`,
              },
              {
                key: "returned" as const,
                label: `Returned / Disapproved (${data.counts.returned})`,
              },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveBucket(tab.key)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeBucket === tab.key
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "all" as const, label: "All Types" },
              { key: "ris" as const, label: "Digital RIS" },
              { key: "civilian" as const, label: "Civilian Memos" },
              { key: "paper" as const, label: "Paper Routing" },
              { key: "out_of_province" as const, label: "Out-of-Province" },
            ].map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategoryFilter(cat.key)}
                className={`h-9 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  categoryFilter === cat.key
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <DataGrid
          data={filteredItems}
          columns={columns}
          getRowKey={(item) => item.id}
          searchPlaceholder="Search ticket, office, applicant, or destination..."
          searchKey={(item) =>
            `${item.identifier} ${item.requestingOffice} ${item.destination} ${item.requesterName}`
          }
          pageSize={15}
          showPageSizeSelector={false}
          borderless
          rowActions={getRowActions}
          rowActionTitle={(item) => item.identifier}
          rowActionSubtitle={(item) => `${item.requestingOffice} • ${item.departureDateLabel}`}
          emptyMessage="No executive items match this filter"
          emptySubMessage="Switch tabs or category chips above to inspect signed history or civilian memos."
        />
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
