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
import { ConfirmationModal } from "@/components/shared/confirmation-modal"
import { toast } from "@/lib/toast"

function ConfirmationModalSection() {
  const [isDestructiveOpen, setIsDestructiveOpen] = React.useState(false)
  const [isWarningOpen, setIsWarningOpen] = React.useState(false)
  const [isPrimaryOpen, setIsPrimaryOpen] = React.useState(false)
  const [isAsyncOpen, setIsAsyncOpen] = React.useState(false)
  const [isAsyncLoading, setIsAsyncLoading] = React.useState(false)

  const handleConfirmDestructive = () => {
    setIsDestructiveOpen(false)
    toast.error("Driver Profile Deleted", {
      description: "The record has been permanently removed from the system.",
    })
  }

  const handleConfirmWarning = () => {
    setIsWarningOpen(false)
    toast.warning("Trip Ticket Archived", {
      description: "Ticket #TT-2026-0812 was moved to the historical archive.",
    })
  }

  const handleConfirmPrimary = () => {
    setIsPrimaryOpen(false)
    toast.success("Dispatch Approved", {
      description: "Vehicle release authorization generated for Driver Cruz.",
    })
  }

  const handleConfirmAsync = async () => {
    setIsAsyncLoading(true)
    await new Promise((resolve) => setTimeout(resolve, 1500))
    setIsAsyncLoading(false)
    setIsAsyncOpen(false)
    toast.success("Batch Sync Complete", {
      description: "Vehicle registration statuses synced with LTO database.",
    })
  }

  return (
    <Card className="border border-border">
      <CardHeader>
        <CardTitle>2. Confirmation Modal Component</CardTitle>
        <CardDescription>
          Built upon the general Modal component to handle critical user
          confirmations with semantic icons, styles, and asynchronous action
          states.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="destructive"
            onClick={() => setIsDestructiveOpen(true)}
            className="h-10"
          >
            Destructive Confirm
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsWarningOpen(true)}
            className="h-10 text-amber-600 hover:text-amber-700 dark:text-amber-400"
          >
            Warning Confirm
          </Button>
          <Button
            variant="default"
            onClick={() => setIsPrimaryOpen(true)}
            className="h-10"
          >
            Primary Action Confirm
          </Button>
          <Button
            variant="secondary"
            onClick={() => setIsAsyncOpen(true)}
            className="h-10"
          >
            Async Loading State
          </Button>
        </div>

        {/* Destructive Variant */}
        <ConfirmationModal
          isOpen={isDestructiveOpen}
          onOpenChange={setIsDestructiveOpen}
          variant="destructive"
          title="Delete Driver Profile?"
          description="Are you sure you want to delete this driver? All associated logbooks will be detached and this action cannot be undone."
          confirmText="Yes, Delete Driver"
          cancelText="Cancel"
          onConfirm={handleConfirmDestructive}
        />

        {/* Warning Variant */}
        <ConfirmationModal
          isOpen={isWarningOpen}
          onOpenChange={setIsWarningOpen}
          variant="warning"
          title="Archive Trip Ticket?"
          description="Archiving this ticket will lock all mileage logs and prevent further modifications by assigned drivers."
          confirmText="Archive Ticket"
          cancelText="Dismiss"
          onConfirm={handleConfirmWarning}
        />

        {/* Primary Variant */}
        <ConfirmationModal
          isOpen={isPrimaryOpen}
          onOpenChange={setIsPrimaryOpen}
          variant="primary"
          title="Approve Vehicle Dispatch?"
          description="Please confirm that the requisition form has been validated and the requested vehicle has cleared pre-departure inspection."
          confirmText="Approve Dispatch"
          cancelText="Go Back"
          onConfirm={handleConfirmPrimary}
        />

        {/* Async Variant */}
        <ConfirmationModal
          isOpen={isAsyncOpen}
          onOpenChange={setIsAsyncOpen}
          variant="primary"
          isLoading={isAsyncLoading}
          title="Synchronize LTO Registration Data?"
          description="This will query external registration statuses for all 48 provincial fleet vehicles. The request may take a moment to process."
          confirmText="Start Synchronization"
          cancelText="Cancel"
          onConfirm={handleConfirmAsync}
        />
      </CardContent>
    </Card>
  )
}

export { ConfirmationModalSection }
