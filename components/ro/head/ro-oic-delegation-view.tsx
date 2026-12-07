"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import {
  ArrowLeft,
  Calendar,
  UserCheck,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  DataGrid,
  type DataGridColumn,
} from "@/components/shared/data-grid";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";
import {
  appointRoOicAction,
  revokeRoOicAction,
  updateSignatureStampAction,
} from "@/actions/ro.actions";
import {
  appointOicSchema,
  type AppointOicInput,
} from "@/schemas/ro-request.schema";
import type {
  RoOicDelegationLogItem,
  RoOicPageData,
} from "@/types/ro.types";

interface RoOicDelegationViewProps {
  data: RoOicPageData;
}

export function RoOicDelegationView({ data }: RoOicDelegationViewProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [stampUpload, setStampUpload] = useState<UploadedScanMeta | null>(null);
  const [isSavingStamp, setIsSavingStamp] = useState(false);

  const todayIso = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Manila",
  });

  const activeDelegation = data.activeDelegation;
  const isDelegationLocked = Boolean(activeDelegation);

  const form = useForm<AppointOicInput>({
    resolver: zodResolver(appointOicSchema),
    mode: "onSubmit",
    reValidateMode: "onSubmit",
    defaultValues: {
      oicUserId: activeDelegation?.oicUserId ?? data.staffOptions[0]?.id ?? 0,
      startDate: activeDelegation?.startDateIso || todayIso,
      endDate: activeDelegation?.endDateIso || todayIso,
      reason: activeDelegation?.reason || "",
    },
  });
  useSingleFormError(form);

  useEffect(() => {
    if (activeDelegation) {
      form.reset({
        oicUserId: activeDelegation.oicUserId,
        startDate: activeDelegation.startDateIso,
        endDate: activeDelegation.endDateIso,
        reason: activeDelegation.reason,
      });
    } else {
      form.reset({
        oicUserId: data.staffOptions[0]?.id ?? 0,
        startDate: todayIso,
        endDate: todayIso,
        reason: "",
      });
    }
  }, [activeDelegation, data.staffOptions, form, todayIso]);

  const watchedUserId = useWatch({ control: form.control, name: "oicUserId" });
  const watchedStart = useWatch({ control: form.control, name: "startDate" });
  const watchedEnd = useWatch({ control: form.control, name: "endDate" });

  const selectedStaff = data.staffOptions.find((s) => s.id === watchedUserId);

  const handleAppointSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    form.clearErrors();

    const values = form.getValues();
    const parsed = appointOicSchema.safeParse(values);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const path = first.path.join(".") as keyof AppointOicInput;
      form.setError(path, { type: "manual", message: first.message });
      try {
        form.setFocus(path);
      } catch {
        // Non-focusable custom select
      }
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await appointRoOicAction(parsed.data);
      if (!res.success) {
        toast.error("Delegation Blocked", {
          description: res.error || "Unable to appoint Acting OIC.",
        });
        return;
      }
      toast.success("Acting OIC Appointed", { description: res.message });
      form.reset({
        oicUserId: data.staffOptions[0]?.id ?? 0,
        startDate: todayIso,
        endDate: todayIso,
        reason: "",
      });
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevoke = async () => {
    if (!data.activeDelegation) return;
    try {
      setIsRevoking(true);
      const res = await revokeRoOicAction({ delegationId: data.activeDelegation.id });
      if (!res.success) {
        toast.error("Revocation Failed", { description: res.error });
        return;
      }
      toast.success("OIC Revoked", { description: res.message });
      setRevokeOpen(false);
      router.refresh();
    } finally {
      setIsRevoking(false);
    }
  };

  const handleSaveStamp = async (fileId: number | null) => {
    try {
      setIsSavingStamp(true);
      const res = await updateSignatureStampAction({ fileId });
      if (!res.success) {
        toast.error("Update Failed", { description: res.error });
        return;
      }
      toast.success("Signature Stamp Updated", { description: res.message });
      if (fileId === null) setStampUpload(null);
      router.refresh();
    } finally {
      setIsSavingStamp(false);
    }
  };

  const logColumns: DataGridColumn<RoOicDelegationLogItem>[] = [
    {
      id: "oicName",
      header: "Designated OIC",
      accessorKey: "oicName",
      sortable: true,
      cell: (item) => (
        <div>
          <div className="text-sm font-medium text-foreground">{item.oicName}</div>
          <div className="text-xs text-muted-foreground font-mono">
            {item.oicEmployeeId} &bull; {item.oicPosition}
          </div>
        </div>
      ),
    },
    {
      id: "windowLabel",
      header: "Effective Window",
      accessorKey: "startDateIso",
      sortable: true,
      cell: (item) => (
        <span className="text-sm font-mono text-foreground">{item.windowLabel}</span>
      ),
    },
    {
      id: "reason",
      header: "Reason / Authority",
      accessorKey: "reason",
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
      cell: (item) => <span className="text-sm text-muted-foreground">{item.reason}</span>,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      sortable: true,
      cell: (item) => (
        <div
          className={`inline-flex items-center gap-1.5 text-xs font-medium capitalize ${
            item.status === "revoked"
              ? "text-rose-600"
              : item.status === "active"
                ? "text-primary"
                : item.status === "scheduled"
                  ? "text-amber-600"
                  : "text-emerald-600"
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${
              item.status === "revoked"
                ? "bg-rose-600"
                : item.status === "active"
                  ? "bg-primary"
                  : item.status === "scheduled"
                    ? "bg-amber-600"
                    : "bg-emerald-600"
            }`}
          />
          <span>{item.status}</span>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0 max-w-2xl">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Acting Office Head (OIC) &amp; Signatory Stamp
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Delegate temporary approval authority to a {data.officeShort} staff member while you are away.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="h-10 px-4 rounded-lg border border-input bg-card hover:bg-muted text-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shrink-0 self-start md:self-auto"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Dashboard</span>
        </Link>
      </div>

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Appoint Acting OIC Form */}
        <div className="lg:col-span-7 bg-card border border-border rounded-xl shadow-xs overflow-hidden">
          <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                {isDelegationLocked
                  ? "Active Acting Office Head (OIC)"
                  : "Appoint Acting Office Head (OIC)"}
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                {isDelegationLocked
                  ? "Locked while active. Revoke below or wait until the End Date passes to update."
                  : "Only 1 active or scheduled OIC is permitted per department at a time."}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeDelegation && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    activeDelegation.status === "active"
                      ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20"
                      : "bg-amber-500/10 text-amber-700 border-amber-500/20"
                  }`}
                >
                  {activeDelegation.status === "active" ? "Active" : "Scheduled"}
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                {data.officeShort} Only
              </span>
            </div>
          </div>

          {!data.isPermanentHead ? (
            <div className="p-6 text-xs text-muted-foreground">
              Only the permanent {data.officeShort} Department Head can appoint or revoke an Acting OIC delegation.
            </div>
          ) : data.staffOptions.length === 0 ? (
            <div className="p-6 text-xs text-muted-foreground space-y-2">
              <p className="font-semibold text-foreground">
                No other active department staff accounts found under {data.officeName}.
              </p>
              <p>
                Ask PGSO Admin to provision a Requesting Office staff user under {data.officeShort} so you can delegate temporary OIC authority.
              </p>
            </div>
          ) : (
            <Form {...form}>
              <form
                onSubmit={handleAppointSubmit}
                onChangeCapture={(e) => {
                  const n = (e.target as HTMLElement)?.getAttribute("name");
                  if (n) form.clearErrors(n as keyof AppointOicInput);
                }}
              >
                <div className="px-4 sm:px-6 pt-6 pb-6 space-y-5 text-xs">
                  <FormField
                    control={form.control}
                    name="oicUserId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-bold">
                          Select {data.officeShort} Designee (Officer-in-Charge){" "}
                          <span className="text-destructive">*</span>
                        </FormLabel>
                        <Select
                          disabled={isDelegationLocked}
                          value={field.value ? String(field.value) : ""}
                          onValueChange={(val) => {
                            field.onChange(val ? parseInt(val, 10) || 0 : 0);
                            form.clearErrors("oicUserId");
                          }}
                        >
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs font-medium disabled:opacity-70">
                              <span
                                data-slot="select-value"
                                className="flex flex-1 text-left truncate"
                              >
                                {activeDelegation
                                  ? `${activeDelegation.oicName} • ${activeDelegation.oicPosition} (${activeDelegation.oicEmployeeId})`
                                  : selectedStaff
                                    ? `${selectedStaff.fullName} • ${selectedStaff.position} (${selectedStaff.employeeId})`
                                    : "-- Select Office Designee --"}
                              </span>
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {data.staffOptions.map((s) => (
                              <SelectItem key={s.id} value={String(s.id)}>
                                {s.fullName} &bull; {s.position} ({s.employeeId})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="startDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-bold">
                            Effective Start Date <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="date"
                              disabled={isDelegationLocked}
                              className="h-10 text-xs disabled:opacity-70"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="endDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-bold">
                            Effective End Date <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="date"
                              disabled={isDelegationLocked}
                              className="h-10 text-xs disabled:opacity-70"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="reason"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-bold">
                          Delegation Reason / Travel Order Ref{" "}
                          <span className="text-destructive">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            disabled={isDelegationLocked}
                            maxLength={80}
                            placeholder="e.g. Official Leave or Seminar Travel Order #"
                            className="h-10 text-xs disabled:opacity-70"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="p-4 rounded-xl border border-dashed border-border bg-muted/20 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Printout Preview
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {activeDelegation
                        ? `${activeDelegation.oicName} (Acting Head)`
                        : selectedStaff
                          ? `${selectedStaff.fullName} (Acting Head)`
                          : "Select a department designee above"}
                    </p>
                    <p className="text-[11px] text-muted-foreground font-mono flex items-center gap-1.5">
                      <Calendar className="size-3.5" />
                      <span>
                        {data.officeShort} &bull;{" "}
                        {activeDelegation
                          ? activeDelegation.windowLabel
                          : `${watchedStart} – ${watchedEnd}`}{" "}
                        (auto-expires)
                      </span>
                    </p>
                  </div>
                </div>

                <div className="px-4 sm:px-6 py-4 bg-muted/20 border-t border-border flex items-center justify-end gap-2.5">
                  {isDelegationLocked ? (
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={isRevoking}
                      onClick={() => setRevokeOpen(true)}
                      className="h-10 px-5 text-xs font-bold gap-2 cursor-pointer"
                    >
                      <XCircle className="size-4" />
                      <span>{isRevoking ? "Revoking..." : "Force Revoke OIC"}</span>
                    </Button>
                  ) : (
                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="h-10 px-5 text-xs font-bold gap-2 cursor-pointer"
                    >
                      <UserCheck className="size-4" />
                      <span>{isSubmitting ? "Saving..." : "Appoint Acting OIC"}</span>
                    </Button>
                  )}
                </div>
              </form>
            </Form>
          )}
        </div>

        {/* Right: Digital Signature Stamp */}
        <div
          id="signature-stamp"
          className="lg:col-span-5 bg-card border border-border rounded-xl shadow-xs overflow-hidden"
        >
          <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              Digital Signature Stamp
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Stamped onto Digital Trip Tickets &amp; RIS printouts upon your approval.
            </p>
          </div>

          <div className="px-4 sm:px-6 pt-6 pb-6 space-y-4 text-xs">
            {activeDelegation && activeDelegation.status === "active" && data.isPermanentHead ? (
              <div className="space-y-3">
                <div className="p-5 rounded-xl border border-primary/20 bg-primary/5 text-center space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    Active OIC Stamp Preview
                  </p>
                  {activeDelegation.oicSignatureImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeDelegation.oicSignatureImageUrl}
                      alt={`${activeDelegation.oicName} signature stamp`}
                      className="h-12 mx-auto object-contain my-1"
                    />
                  ) : (
                    <p className="text-lg font-semibold italic text-primary pt-1">
                      {activeDelegation.oicName}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-foreground">
                    {activeDelegation.oicName}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Acting Head &bull; {data.officeShort} ({activeDelegation.windowLabel})
                  </p>
                </div>
                <p className="text-[11px] text-muted-foreground text-center leading-relaxed">
                  {activeDelegation.oicName} is the active signatory for {data.officeShort}. Force revoke the OIC delegation to resume using your own signature stamp.
                </p>
              </div>
            ) : (
              <>
                <div className="p-5 rounded-xl border border-border bg-muted/15 text-center space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Active Stamp Preview
                  </p>
                  {stampUpload?.url || data.signatureImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={stampUpload?.url || data.signatureImageUrl || ""}
                      alt="Signature stamp preview"
                      className="h-12 mx-auto object-contain my-1"
                    />
                  ) : (
                    <p className="text-lg font-semibold italic text-primary pt-1">
                      {data.userName}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-foreground">{data.userName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {data.userPosition} &bull; {data.officeName}
                  </p>
                </div>

                <WalkinFileUploadBox
                  compact
                  imageOnly
                  label="Signature Photo"
                  placeholder="Upload photo on paper — crop & auto-clean included"
                  value={stampUpload}
                  onUploaded={(meta) => {
                    setStampUpload(meta);
                    void handleSaveStamp(meta.fileId);
                  }}
                  onClear={() => setStampUpload(null)}
                />

                {data.signatureImageUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSavingStamp}
                    onClick={() => void handleSaveStamp(null)}
                    className="w-full h-9 text-xs font-semibold text-rose-600 cursor-pointer"
                  >
                    Revert to Text Stamp Only
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* OIC Delegation Log */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
          <h2 className="text-base sm:text-lg font-bold text-foreground">
            OIC Delegation Log
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Audit history of Acting Office Head appointments and revocations.
          </p>
        </div>

        <DataGrid
          data={data.delegationHistory}
          columns={logColumns}
          getRowKey={(item) => item.id}
          searchPlaceholder="Search OIC staff, dates, or reason..."
          searchKey={(item) => `${item.oicName} ${item.oicEmployeeId} ${item.reason}`}
          pageSize={10}
          showPageSizeSelector={false}
          borderless
          emptyMessage="No OIC delegations recorded yet"
          emptySubMessage="When you appoint an Acting OIC above, every delegation window is logged here for audit."
        />
      </div>

      {/* Revoke Confirmation Dialog */}
      <Dialog open={revokeOpen} onOpenChange={setRevokeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Revoke Acting OIC Delegation?
            </DialogTitle>
            <DialogDescription className="text-xs">
              Revoking immediately ends Acting Head signing authority for{" "}
              <strong className="text-foreground">{data.activeDelegation?.oicName}</strong>. Previously signed tickets keep their audit stamp.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isRevoking}
              onClick={() => setRevokeOpen(false)}
              className="text-xs font-semibold cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isRevoking}
              onClick={() => void handleRevoke()}
              className="text-xs font-bold cursor-pointer"
            >
              {isRevoking ? "Revoking..." : "Revoke Now"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
