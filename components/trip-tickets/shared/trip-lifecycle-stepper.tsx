"use client";

import {
  ClipboardText,
  Files,
  Car,
  Speedometer,
  Check,
  CaretRight,
  Lock,
} from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

interface TripLifecycleStepperProps {
  currentStep: 1 | 2 | 3 | 4;
  activeStep?: 1 | 2 | 3 | 4;
  isArchivedOrLiquidated?: boolean;
  isEmergency?: boolean;
  className?: string;
  onStepClick?: (step: 1 | 2 | 3 | 4) => void;
}

interface StepItem {
  step: 1 | 2 | 3 | 4;
  title: string;
  badgeLabel: string;
  icon: typeof ClipboardText;
  description: string;
  summary: string;
  targetId?: string;
}

export function TripLifecycleStepper({
  currentStep = 1,
  activeStep,
  isArchivedOrLiquidated = false,
  isEmergency = false,
  className,
  onStepClick,
}: TripLifecycleStepperProps) {
  const selectedStep = activeStep ?? currentStep;

  // Titles with text numbers removed per user requirement
  const steps: StepItem[] = [
    {
      step: 1,
      title: "Trip Request Creation",
      badgeLabel: isArchivedOrLiquidated
        ? "Completed"
        : currentStep === 1
        ? "Current Step"
        : currentStep > 1
        ? "Completed"
        : "Drafting",
      icon: ClipboardText,
      description: "Mission purpose, destination itinerary, fleet category, and passenger manifest.",
      summary: "Requester & Mission",
      targetId: "request-details-section",
    },
    {
      step: 2,
      title: "Necessary Documents",
      badgeLabel: isArchivedOrLiquidated
        ? "Completed"
        : isEmergency && currentStep <= 2
        ? "Skipable"
        : currentStep === 2
        ? "Current Step"
        : currentStep > 2
        ? "Completed"
        : "Next Stage",
      icon: Files,
      description: isEmergency
        ? "Emergency bypass active: Travel Order, Trip Ticket & RIS documents can be submitted after dispatch."
        : "Attach Travel Order (TO), record Trip Ticket with initial itinerary, and issue RIS fuel release slip. Compliable in any order.",
      summary: isEmergency && currentStep <= 2 ? "Skipable for Emergency" : "TO, Trip Ticket & RIS",
      targetId: "necessary-documents-section",
    },
    {
      step: 3,
      title: "Dispatch",
      badgeLabel: isArchivedOrLiquidated
        ? "Completed"
        : isEmergency && currentStep <= 2
        ? "Fast-Track"
        : currentStep === 3
        ? "In Transit"
        : currentStep > 3
        ? "Completed"
        : "Stage 3",
      icon: Car,
      description: "Progressive itinerary route updates with kilometer logs and passenger manifest.",
      summary: "Itinerary & Passengers",
      targetId: "dispatch-section",
    },
    {
      step: 4,
      title: "Audit / Liquidation",
      badgeLabel: isArchivedOrLiquidated
        ? "Completed"
        : currentStep === 4
        ? "Audit Due"
        : currentStep === 3
        ? "Ready to Liquidate"
        : "Locked",
      icon: Speedometer,
      description: isArchivedOrLiquidated
        ? "Post-trip odometer reconciliation, attendance, and fuel consumption audit finalized and archived."
        : currentStep === 3
        ? "Click to conclude mission and perform post-trip odometer and fuel liquidation audit."
        : "Finalize odometer readings, passenger attendance, and actual fuel reconciliation.",
      summary: isArchivedOrLiquidated
        ? "Audited & Archived"
        : currentStep === 3
        ? "Proceed to Liquidation"
        : "Finalize Odometer & Logs",
      targetId: "audit-section",
    },
  ];

  const handleStepClick = (stepItem: StepItem) => {
    const isEmergencyBypass = isEmergency && stepItem.step === 3 && currentStep <= 2;
    const isLocked = !isArchivedOrLiquidated && stepItem.step > currentStep && !isEmergencyBypass;
    if (isLocked) {
      if (onStepClick) {
        onStepClick(stepItem.step);
      }
      return;
    }

    if (onStepClick) {
      onStepClick(stepItem.step);
      return;
    }
    if (stepItem.targetId) {
      const el = document.getElementById(stepItem.targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-card p-3 sm:p-4 shadow-2xs space-y-3",
        className
      )}
    >
      {/* Top Header Label */}
      <div className="flex items-center justify-between text-xs pb-1 border-b border-border/60">
        <span className="font-bold text-foreground tracking-tight flex items-center gap-1.5">
          <span
            className={cn(
              "size-2 rounded-full inline-block",
              isArchivedOrLiquidated
                ? "bg-emerald-500"
                : isEmergency
                ? "bg-destructive animate-pulse"
                : "bg-primary animate-pulse"
            )}
          />
          {isArchivedOrLiquidated
            ? "Provincial Mission Lifecycle • Completed & Archived"
            : isEmergency
            ? "Provincial Mission Lifecycle • Emergency Priority"
            : "Provincial Mission Lifecycle Progress"}
        </span>
        <span className="text-muted-foreground font-medium text-[11px]">
          {isArchivedOrLiquidated
            ? "All 4 Stages Completed"
            : isEmergency && currentStep <= 2
            ? "Emergency Mission • Stage 2 Skipable"
            : currentStep === 1
            ? "Stage 1 Active • Stages 2, 3 & 4 Locked"
            : currentStep === 2
            ? "Stage 2 Active • Stages 3 & 4 Locked"
            : currentStep === 3
            ? "Stage 3 Active • Ready for Liquidation"
            : `Viewing Stage ${selectedStep} of 4`}
        </span>
      </div>

      {/* 4 Steps Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 relative">
        {steps.map((item, index) => {
          const isCompleted = isArchivedOrLiquidated || currentStep > item.step;
          const isCurrent = !isArchivedOrLiquidated && currentStep === item.step;
          const isSelected = selectedStep === item.step;
          const isSkipable = isEmergency && item.step === 2 && currentStep <= 2;
          const isEmergencyBypass = isEmergency && item.step === 3 && currentStep <= 2;
          const isLiquidationTrigger = currentStep === 3 && item.step === 4;
          const isLocked = !isArchivedOrLiquidated && item.step > currentStep && !isEmergencyBypass && !isLiquidationTrigger;

          return (
            <div key={item.step} className="relative">
              <div
                role={isLocked ? undefined : "button"}
                tabIndex={isLocked ? -1 : 0}
                onClick={() => handleStepClick(item)}
                onKeyDown={(e) => {
                  if (!isLocked && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    handleStepClick(item);
                  }
                }}
                className={cn(
                  "p-3.5 rounded-xl border transition-all h-full flex flex-col justify-between gap-2.5 select-none ring-offset-background",
                  isLocked
                    ? "border-border/60 bg-muted/20 text-muted-foreground/60 opacity-60 cursor-not-allowed"
                    : isSelected
                    ? "border-primary bg-primary/10 text-foreground ring-2 ring-primary/40 shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    : isCurrent
                    ? "border-primary/50 bg-primary/5 text-foreground hover:bg-primary/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    : isLiquidationTrigger
                    ? "border-primary/40 bg-primary/5 hover:border-primary/70 hover:bg-primary/10 text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-2xs"
                    : isSkipable
                    ? "border-amber-500/30 bg-amber-500/5 text-foreground hover:border-amber-500/50 hover:bg-amber-500/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                    : isEmergencyBypass
                    ? "border-destructive/30 bg-destructive/5 text-foreground hover:border-destructive/50 hover:bg-destructive/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
                    : isCompleted
                    ? "border-emerald-500/30 bg-emerald-500/5 text-foreground hover:border-emerald-500/50 hover:bg-emerald-500/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/30 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                )}
                title={
                  isLiquidationTrigger
                    ? "Vehicle returned: click to conclude mission and proceed to Liquidation Audit"
                    : isLocked
                    ? `Stage ${item.step} (${item.title}) is locked until previous stages are completed`
                    : isSkipable
                    ? "Emergency dispatch active: Stage 2 (Necessary Documents) can be skipped"
                    : isEmergencyBypass
                    ? "Emergency fast-track: Proceed directly to Dispatch"
                    : `Switch to ${item.title} view`
                }
              >
                {/* Step Header: Number circle + Title on left, Status Badge on right */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        "size-7 rounded-lg flex items-center justify-center shrink-0 font-bold text-xs transition-colors",
                        isLocked
                          ? "bg-muted/60 border border-border/80 text-muted-foreground/60"
                          : isCompleted
                          ? "bg-emerald-500 text-white shadow-2xs"
                          : isCurrent || isSelected
                          ? "bg-primary text-primary-foreground shadow-2xs"
                          : isLiquidationTrigger
                          ? "bg-primary/20 text-primary border border-primary/30"
                          : isEmergencyBypass
                          ? "bg-destructive text-destructive-foreground shadow-2xs"
                          : "bg-muted border border-border text-muted-foreground"
                      )}
                    >
                      {isLocked ? (
                        <Lock className="size-3 text-muted-foreground/70" />
                      ) : isCompleted ? (
                        <Check className="size-3.5" />
                      ) : isLiquidationTrigger ? (
                        <Speedometer className="size-3.5" />
                      ) : (
                        item.step
                      )}
                    </span>
                    <span
                      className={cn(
                        "text-xs font-bold leading-tight truncate",
                        isLocked
                          ? "text-muted-foreground/70"
                          : isSelected
                          ? "text-primary font-extrabold"
                          : isLiquidationTrigger
                          ? "text-foreground font-bold"
                          : isEmergencyBypass
                          ? "text-destructive font-bold"
                          : "text-foreground"
                      )}
                    >
                      {item.title}
                    </span>
                  </div>

                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px] font-bold px-1.5 py-0.5 shrink-0",
                      isLocked
                        ? "border-border/60 text-muted-foreground/60 bg-muted/30"
                        : isSkipable
                        ? "border-amber-500/40 text-amber-600 bg-amber-500/10"
                        : isEmergencyBypass
                        ? "border-destructive/40 text-destructive bg-destructive/10"
                        : isCompleted
                        ? "border-emerald-500/30 text-emerald-600 bg-emerald-500/10"
                        : isLiquidationTrigger
                        ? "border-primary/40 text-primary bg-primary/10"
                        : isCurrent
                        ? "border-primary/40 text-primary bg-primary/10"
                        : "border-border text-muted-foreground bg-muted/30"
                    )}
                  >
                    {isLocked ? "Locked" : item.badgeLabel}
                  </Badge>
                </div>

                {/* Step Subtitle / Description */}
                <div className="space-y-0.5 my-0.5">
                  <p
                    className={cn(
                      "text-[11px] font-semibold",
                      isLocked ? "text-muted-foreground/70" : "text-foreground/90"
                    )}
                  >
                    {item.summary}
                  </p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed line-clamp-2">
                    {item.description}
                  </p>
                </div>

                {/* Step Footer status */}
                <div className="pt-2 border-t border-border/50 flex items-center justify-between text-[10px] mt-auto">
                  {isLocked ? (
                    <span className="flex items-center gap-1 text-muted-foreground/70 font-medium">
                      <Lock className="size-3 text-muted-foreground/60" />
                      <span>Locked Stage</span>
                    </span>
                  ) : isLiquidationTrigger ? (
                    <span className="flex items-center gap-1 text-primary font-semibold">
                      <Speedometer className="size-3" />
                      <span>Ready to Liquidate</span>
                    </span>
                  ) : isCompleted ? (
                    <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                      <Check className="size-3" />
                      <span>Stage Finished</span>
                    </span>
                  ) : isCurrent ? (
                    <span className="flex items-center gap-1 text-primary font-semibold">
                      <span className="size-1.5 rounded-full bg-primary animate-pulse" />
                      <span>Active Stage</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground/70">Pending Stage</span>
                  )}

                  {isLocked ? (
                    <span className="text-muted-foreground/50 text-[10px] italic">
                      Locked
                    </span>
                  ) : isLiquidationTrigger ? (
                    <span className="text-primary font-bold text-[10px] flex items-center gap-0.5 hover:underline">
                      <span>Liquidate →</span>
                    </span>
                  ) : isSelected ? (
                    <span className="text-primary font-bold text-[10px] flex items-center gap-1">
                      <span className="size-1.5 rounded-full bg-primary" />
                      <span>Active View</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground hover:text-foreground text-[10px] font-medium flex items-center gap-0.5">
                      <span>Switch View →</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Desktop Connector Arrow between Steps */}
              {index < steps.length - 1 && (
                <div className="hidden lg:flex absolute -right-2 top-1/2 -translate-y-1/2 z-10 pointer-events-none items-center justify-center size-5 rounded-full bg-background border border-border text-muted-foreground/60 shadow-2xs">
                  <CaretRight className="size-3" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
