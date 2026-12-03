"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Database,
  DownloadSimple,
  Clock,
  CheckCircle,
  CircleNotch,
  Trash,
  HardDrives,
  ShieldCheck,
  Play,
} from "@phosphor-icons/react/dist/ssr";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { toast } from "@/lib/toast";
import { formatDateTime } from "@/lib/format-date";
import {
  backupScheduleSchema,
  type BackupScheduleFormData,
} from "@/schemas/backup.schema";
import {
  deleteBackupFileAction,
  forceDatabaseBackupAction,
  updateBackupScheduleAction,
} from "@/actions/backup.actions";
import {
  BACKUP_FREQUENCY_OPTIONS,
  type BackupFileEntry,
  type BackupFrequency,
  type BackupScheduleConfig,
  type BackupStatePayload,
} from "@/types/backup.types";

interface DatabaseBackupCardProps {
  initialState: BackupStatePayload;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function getTriggerLabel(trigger: BackupFileEntry["trigger"]): string {
  if (trigger === "auto") return "Scheduled";
  if (trigger === "pre_import") return "Pre-Import";
  return "Manual";
}

export function DatabaseBackupCard({ initialState }: DatabaseBackupCardProps) {
  const [config, setConfig] = useState<BackupScheduleConfig>(initialState.config);
  const [files, setFiles] = useState<BackupFileEntry[]>(initialState.files);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);
  const [pendingDeleteFilename, setPendingDeleteFilename] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const form = useForm<BackupScheduleFormData>({
    resolver: zodResolver(backupScheduleSchema),
    defaultValues: {
      enabled: initialState.config.enabled,
      frequency: initialState.config.frequency,
      scheduledTime: initialState.config.scheduledTime,
      retentionCount: initialState.config.retentionCount,
    },
    mode: "onTouched",
  });
  useSingleFormError(form);

  const watchedEnabled = useWatch({ control: form.control, name: "enabled" });
  const watchedFrequency = useWatch({ control: form.control, name: "frequency" });
  const watchedTime = useWatch({ control: form.control, name: "scheduledTime" });
  const watchedRetention = useWatch({ control: form.control, name: "retentionCount" });

  const isScheduleModified =
    watchedEnabled !== config.enabled ||
    watchedFrequency !== config.frequency ||
    watchedTime !== config.scheduledTime ||
    Number(watchedRetention) !== config.retentionCount;

  async function handleForceBackup() {
    setIsBackingUp(true);
    const toastId = toast.loading("Running database backup...", {
      description: "Exporting live pgso_vtirms SQL snapshot into backups/...",
    });

    try {
      const result = await forceDatabaseBackupAction();
      toast.dismiss(toastId);

      if (!result.success) {
        toast.error("Database Backup Failed", {
          description: result.error || "Could not create SQL backup.",
        });
        return;
      }

      if (result.config) setConfig(result.config);
      if (result.files) setFiles(result.files);

      toast.success("Database Backup Created", {
        description: result.createdFilename
          ? `Saved ${result.createdFilename} safely in backups/.`
          : "SQL backup saved safely in backups/.",
      });
    } catch (error) {
      toast.dismiss(toastId);
      toast.error("Unexpected Backup Error", {
        description:
          error instanceof Error ? error.message : "An error occurred while creating the backup.",
      });
    } finally {
      setIsBackingUp(false);
    }
  }

  async function handleSaveSchedule(data: BackupScheduleFormData) {
    setIsSavingSchedule(true);
    const toastId = toast.loading("Saving backup schedule...", {
      description: "Updating automated database backup policy...",
    });

    try {
      const result = await updateBackupScheduleAction(data);
      toast.dismiss(toastId);

      if (!result.success) {
        toast.error("Schedule Save Failed", {
          description: result.error || "Could not update backup settings.",
        });
        return;
      }

      if (result.config) {
        setConfig(result.config);
      }

      toast.success("Auto-Backup Schedule Saved", {
        description: data.enabled
          ? `Scheduled ${data.frequency.replace("_", " ")} at ${data.scheduledTime} PHT (keeps last ${data.retentionCount} files).`
          : "Automated backups paused. You can still run manual backups anytime.",
      });
    } catch (error) {
      toast.dismiss(toastId);
      toast.error("Unexpected Error", {
        description:
          error instanceof Error ? error.message : "Failed to save backup schedule.",
      });
    } finally {
      setIsSavingSchedule(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDeleteFilename) return;
    setIsDeleting(true);
    try {
      const result = await deleteBackupFileAction(pendingDeleteFilename);
      if (!result.success) {
        toast.error("Delete Failed", {
          description: result.error || "Could not remove backup file.",
        });
        return;
      }
      if (result.files) setFiles(result.files);
      toast.success("Backup Removed", {
        description: `Deleted ${pendingDeleteFilename} from backups/.`,
      });
      setPendingDeleteFilename(null);
    } finally {
      setIsDeleting(false);
    }
  }

  const lastBackupDisplay = config.lastBackupAt
    ? formatDateTime(config.lastBackupAt)
    : "No backup run yet";

  return (
    <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden p-0">
      <CardHeader className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border bg-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="size-10 rounded-lg bg-muted border border-border text-muted-foreground flex items-center justify-center shrink-0">
              <Database className="size-5" />
            </div>
            <div className="space-y-1">
              <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                Database Backup &amp; Auto-Backup Schedule
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm text-muted-foreground">
                Run on-demand SQL backups for USB / network archiving and configure automated daily snapshots.
              </CardDescription>
            </div>
          </div>

          <Button
            type="button"
            onClick={handleForceBackup}
            disabled={isBackingUp}
            className="h-10 px-4 text-xs sm:text-sm font-semibold gap-2 shrink-0 cursor-pointer"
          >
            {isBackingUp ? (
              <>
                <CircleNotch className="size-4 animate-spin" />
                <span>Backing Up...</span>
              </>
            ) : (
              <>
                <Play className="size-4" />
                <span>Force Backup Now</span>
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="px-4 sm:px-6 pt-6 pb-6 space-y-6">
        {/* Live Telemetry Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground font-medium block">Last Backup</span>
            <p className="font-bold text-foreground">{lastBackupDisplay}</p>
            <p
              className={
                config.lastBackupStatus === "failed"
                  ? "text-[11px] font-semibold text-destructive"
                  : config.lastBackupStatus === "success"
                    ? "text-[11px] font-semibold text-emerald-700 dark:text-emerald-400"
                    : "text-[11px] text-muted-foreground"
              }
            >
              {config.lastBackupStatus === "success"
                ? "● Verified SQL snapshot"
                : config.lastBackupStatus === "failed"
                  ? "● Last run failed — retry now"
                  : "● Ready to run first backup"}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground font-medium block">Auto-Backup Policy</span>
            <p className="font-bold text-foreground">
              {config.enabled
                ? `${BACKUP_FREQUENCY_OPTIONS.find((o) => o.value === config.frequency)?.label ?? config.frequency}`
                : "Paused (Manual Only)"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {config.enabled
                ? `Scheduled around ${config.scheduledTime} PHT • Keep last ${config.retentionCount}`
                : "Turn on below to resume automated snapshots"}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground font-medium block">Saved Snapshots</span>
            <p className="font-bold text-foreground font-mono">
              {files.length} {files.length === 1 ? "File" : "Files"}
            </p>
            <p className="text-[11px] text-muted-foreground font-mono">
              Host folder: {initialState.backupsDirLabel}
            </p>
          </div>
        </div>

        {/* Auto-Backup Schedule Form */}
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSaveSchedule)}
            className="p-4 sm:p-5 rounded-xl border border-border bg-muted/10 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="size-8 rounded-lg bg-muted border border-border text-muted-foreground flex items-center justify-center shrink-0">
                  <Clock className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    Automated Backup Schedule
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Runs automatically in the background while the PGSO Host PC server is online.
                  </p>
                </div>
              </div>

              <FormField
                control={form.control}
                name="enabled"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2.5 space-y-0">
                    <FormLabel className="text-xs font-semibold text-foreground cursor-pointer">
                      {field.value ? "Auto-Backup On" : "Auto-Backup Off"}
                    </FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                        aria-label="Enable automated database backups"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="frequency"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold">
                      Backup Frequency <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Select
                        value={field.value}
                        onValueChange={(val) => {
                          if (val) field.onChange(val as BackupFrequency);
                        }}
                        disabled={!watchedEnabled}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select frequency" />
                        </SelectTrigger>
                        <SelectContent>
                          {BACKUP_FREQUENCY_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormDescription className="text-[11px]">
                      {BACKUP_FREQUENCY_OPTIONS.find((o) => o.value === field.value)?.description}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="scheduledTime"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold">
                      Preferred Time (Manila PHT) <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="time"
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        disabled={!watchedEnabled}
                        className="h-10 font-mono text-xs sm:text-sm bg-background"
                      />
                    </FormControl>
                    <FormDescription className="text-[11px]">
                      Recommended: 17:30 (end of Capitol office hours)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="retentionCount"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-semibold">
                      Max Snapshots to Keep <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={3}
                        max={90}
                        value={field.value ?? 14}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                        onBlur={field.onBlur}
                        className="h-10 font-mono font-bold text-xs sm:text-sm bg-background"
                      />
                    </FormControl>
                    <FormDescription className="text-[11px]">
                      Older .sql files are pruned automatically (3–90)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-border/60">
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <ShieldCheck className="size-4 text-emerald-600 shrink-0" />
                <span>
                  Copy downloaded .sql backups regularly to PGSO&apos;s external USB drive or restricted network folder.
                </span>
              </div>

              <Button
                type="submit"
                variant="outline"
                disabled={isSavingSchedule || !isScheduleModified}
                className="h-9 px-4 text-xs font-semibold gap-2 shrink-0 cursor-pointer"
              >
                {isSavingSchedule ? (
                  <>
                    <CircleNotch className="size-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="size-4" />
                    <span>Save Backup Schedule</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>

        {/* Recent Backup Files List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-2">
              <HardDrives className="size-4 text-muted-foreground" />
              <span>Recent SQL Backup Snapshots ({files.length})</span>
            </h3>
            <span className="text-[11px] text-muted-foreground">
              Download any file for off-site archival or disaster recovery
            </span>
          </div>

          {files.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-border bg-muted/10 text-center space-y-1">
              <p className="text-xs font-semibold text-foreground">No SQL backup files saved yet</p>
              <p className="text-xs text-muted-foreground">
                Click &ldquo;Force Backup Now&rdquo; above to generate your first verifiable backup snapshot.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-border divide-y divide-border overflow-hidden bg-card">
              {files.slice(0, 10).map((file) => (
                <div
                  key={file.filename}
                  className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/20 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground truncate">
                        {file.filename}
                      </span>
                      <Badge
                        variant="outline"
                        className="text-[10px] font-semibold px-2 py-0 bg-muted/40"
                      >
                        {getTriggerLabel(file.trigger)}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {formatDateTime(file.createdAt)} • {formatBytes(file.sizeBytes)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`/api/admin/backups/download?file=${encodeURIComponent(file.filename)}`}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-background hover:bg-muted text-xs font-semibold text-foreground transition-colors"
                    >
                      <DownloadSimple className="size-3.5" />
                      <span>Download .sql</span>
                    </a>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setPendingDeleteFilename(file.filename)}
                      className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                      title="Delete backup file"
                    >
                      <Trash className="size-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>

      <ConfirmationModal
        isOpen={Boolean(pendingDeleteFilename)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setPendingDeleteFilename(null);
        }}
        title="Delete Backup Snapshot?"
        description={`Permanently remove "${pendingDeleteFilename}" from the Host PC's backups/ folder? Make sure you have another verified copy before deleting.`}
        confirmText="Delete Backup"
        variant="destructive"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </Card>
  );
}
