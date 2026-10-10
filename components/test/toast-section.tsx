"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { toast } from "@/lib/toast"

function ToastSection() {
  const triggerSuccess = () => {
    toast.success("Trip Ticket Generated", {
      description: "Ticket #TT-2026-1049 is active and ready for dispatch.",
    })
  }

  const triggerError = () => {
    toast.error("Database Connection Timed Out", {
      description: "Unable to reach the provincial server. Retrying in 5s.",
    })
  }

  const triggerWarning = () => {
    toast.warning("Vehicle Insurance Expiring Soon", {
      description: "Insurance policy for Ambulance 03 expires in 7 days.",
    })
  }

  const triggerInfo = () => {
    toast.info("System Maintenance Scheduled", {
      description: "Server backup will initiate at 11:00 PM tonight.",
    })
  }

  const triggerPromise = () => {
    const simulateAsync = new Promise<{ id: string }>((resolve, reject) => {
      const isSuccess = Math.random() > 0.2
      setTimeout(() => {
        if (isSuccess) {
          resolve({ id: "DOC-9841" })
        } else {
          reject(new Error("Network gateway response timeout"))
        }
      }, 2000)
    })

    toast.promise(simulateAsync, {
      loading: "Uploading liquidation report...",
      success: (data) => `Report ${data.id} uploaded successfully!`,
      error: "Failed to upload liquidation report.",
      description: "Provincial General Services Audit Pipeline",
    })
  }

  const triggerLoading = () => {
    const toastId = toast.loading("Processing Requisition File...", {
      description: "Non-dismissible: verifying digital signatures and checksum.",
    })
    setTimeout(() => {
      toast.success("Requisition Verified", {
        id: toastId,
        description: "File checksum validated. Ready for archiving.",
      })
    }, 3500)
  }

  const triggerAction = () => {
    toast.info("Logbook entry moved to archive", {
      description: "Record can be restored within 30 seconds.",
      action: {
        label: "Undo",
        onClick: () => {
          toast.success("Archival cancelled", {
            description: "Logbook entry restored to active table.",
          })
        },
      },
    })
  }

  return (
    <Card className="border border-border">
      <CardHeader>
        <CardTitle>3. Toast Notification System</CardTitle>
        <CardDescription>
          Positioned bottom-right with top-to-bottom entrance and exit-to-right
          animations. Click any toast card to dismiss it instantly, or watch the
          loading bar deplete from 100% to 0%.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-foreground">
            Semantic Notifications
          </h4>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={triggerSuccess}
              className="h-10 border-emerald-600/30 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/20"
            >
              Success Toast
            </Button>
            <Button
              variant="outline"
              onClick={triggerError}
              className="h-10 border-destructive/30 text-destructive hover:bg-destructive/10"
            >
              Error Toast
            </Button>
            <Button
              variant="outline"
              onClick={triggerWarning}
              className="h-10 border-amber-600/30 text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/20"
            >
              Warning Toast
            </Button>
            <Button
              variant="outline"
              onClick={triggerInfo}
              className="h-10 border-primary/30 text-primary hover:bg-primary/10"
            >
              Info Toast
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-foreground">
            Async & Interactive Toasts
          </h4>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              onClick={triggerPromise}
              className="h-10"
            >
              Promise / Async Toast
            </Button>
            <Button
              variant="secondary"
              onClick={triggerLoading}
              className="h-10"
            >
              Loading Toast (Resolves in 3.5s)
            </Button>
            <Button
              variant="outline"
              onClick={triggerAction}
              className="h-10"
            >
              Toast with &quot;Undo&quot; Action
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                toast.success("Extended Notification (6s)", {
                  description:
                    "Watch the loading bar at the bottom deplete from 100% to 0% over 6 seconds.",
                  duration: 6000,
                })
              }
              className="h-10"
            >
              6s Custom Duration Bar
            </Button>
            <Button
              variant="default"
              onClick={() => {
                toast.info("1. Fuel Request Logged", {
                  description: "Requisition #F-102 submitted.",
                })
                setTimeout(() => {
                  toast.warning("2. Preventive Maintenance", {
                    description: "Inspection due for PGSO-01.",
                  })
                }, 150)
                setTimeout(() => {
                  toast.error("3. Dispatch Alert", {
                    description: "Driver assigned to Trip #200.",
                  })
                }, 300)
                setTimeout(() => {
                  toast.success("4. Trip Ticket Approved", {
                    description: "Vehicle release pass generated.",
                  })
                }, 450)
              }}
              className="h-10"
            >
              Test Queue (4 Toasts)
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export { ToastSection }
