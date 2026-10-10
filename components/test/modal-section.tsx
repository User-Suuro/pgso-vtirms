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
import { Input } from "@/components/ui/input"
import { Modal } from "@/components/shared/modal"
import { toast } from "@/lib/toast"
import type { ModalSize } from "@/types/modal.types"

function ModalSection() {
  const [activeModalSize, setActiveModalSize] = React.useState<ModalSize | null>(
    null
  )
  const [isFormModalOpen, setIsFormModalOpen] = React.useState(false)
  const [vehicleName, setVehicleName] = React.useState("")

  const handleOpenSize = (size: ModalSize) => {
    setActiveModalSize(size)
  }

  const handleCloseSize = () => {
    setActiveModalSize(null)
  }

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!vehicleName.trim()) {
      toast.error("Validation error", {
        description: "Please enter a vehicle description.",
      })
      return
    }
    setIsFormModalOpen(false)
    toast.success("Vehicle registered", {
      description: `Added "${vehicleName}" to the fleet database.`,
    })
    setVehicleName("")
  }

  return (
    <Card className="border border-border">
      <CardHeader>
        <CardTitle>1. General Modal Component</CardTitle>
        <CardDescription>
          A flexible, accessible dialog built on shadcn primitives supporting
          multiple sizes, headers, custom children, and footers.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {/* Size variations demo */}
        <div className="flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-foreground">
            Size Variations
          </h4>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={() => handleOpenSize("sm")}
              className="h-10"
            >
              Small Modal (sm - 384px)
            </Button>
            <Button
              variant="outline"
              onClick={() => handleOpenSize("md")}
              className="h-10"
            >
              Medium Modal (md - 448px)
            </Button>
            <Button
              variant="outline"
              onClick={() => handleOpenSize("lg")}
              className="h-10"
            >
              Large Modal (lg - 512px)
            </Button>
            <Button
              variant="outline"
              onClick={() => handleOpenSize("xl")}
              className="h-10"
            >
              Extra Large Modal (xl - 576px)
            </Button>
          </div>
        </div>

        {/* Content & Form demo */}
        <div className="flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-foreground">
            Interactive Form Modal
          </h4>
          <div>
            <Button
              onClick={() => setIsFormModalOpen(true)}
              className="h-10"
            >
              Open Form Modal Demo
            </Button>
          </div>
        </div>

        {/* Active Size Modal Instance */}
        <Modal
          isOpen={activeModalSize !== null}
          onOpenChange={(open) => !open && handleCloseSize()}
          size={activeModalSize ?? "md"}
          title={`Modal Size: ${activeModalSize?.toUpperCase()}`}
          description={`This demonstrates the ${activeModalSize} sizing variant with standard layout rules.`}
          footer={
            <Button
              variant="default"
              onClick={handleCloseSize}
              className="w-full sm:w-auto"
            >
              Close Modal
            </Button>
          }
        >
          <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            Content area is completely customizable. Padding, typography, and
            buttons align precisely with the 4px grid design tokens.
          </div>
        </Modal>

        {/* Form Modal Instance */}
        <Modal
          isOpen={isFormModalOpen}
          onOpenChange={setIsFormModalOpen}
          size="md"
          title="Register New Fleet Vehicle"
          description="Enter vehicle specifications to provision it into the monitoring system."
          footer={
            <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFormModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="default"
                onClick={handleFormSubmit}
              >
                Save Vehicle
              </Button>
            </div>
          }
        >
          <form onSubmit={handleFormSubmit} className="flex flex-col gap-4 py-1">
            <div className="flex flex-col gap-2">
              <label
                htmlFor="vehicle-desc"
                className="text-xs font-semibold text-foreground"
              >
                Vehicle Description <span className="text-destructive">*</span>
              </label>
              <Input
                id="vehicle-desc"
                placeholder="e.g. Toyota Hilux 4x4 (PGSO-01)"
                value={vehicleName}
                onChange={(e) => setVehicleName(e.target.value)}
                autoFocus
              />
            </div>
          </form>
        </Modal>
      </CardContent>
    </Card>
  )
}

export { ModalSection }
