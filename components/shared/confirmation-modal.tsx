"use client"

import * as React from "react"
import { WarningCircle, Warning, Question, CircleNotch } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button"
import { Modal } from "@/components/shared/modal"
import { cn } from "cn"
import type {
  ConfirmationModalProps,
  ConfirmationVariant,
} from "@/types/modal.types"

interface VariantStyle {
  icon: React.ComponentType<{ className?: string }>
  iconContainerClass: string
  buttonVariant: "destructive" | "default" | "secondary"
  buttonClassName?: string
}

const variantStyles: Record<ConfirmationVariant, VariantStyle> = {
  destructive: {
    icon: Warning,
    iconContainerClass:
      "bg-destructive/10 text-destructive border-destructive/20",
    buttonVariant: "destructive",
  },
  warning: {
    icon: WarningCircle,
    iconContainerClass: "bg-warning/10 text-warning border-warning/20",
    buttonVariant: "default",
    buttonClassName: "bg-warning text-warning-foreground hover:bg-warning/90",
  },
  primary: {
    icon: Question,
    iconContainerClass: "bg-primary/10 text-primary border-primary/20",
    buttonVariant: "default",
  },
}

function ConfirmationModal({
  isOpen,
  onOpenChange,
  title,
  description,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "primary",
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmationModalProps) {
  const config = variantStyles[variant]
  const IconComponent = config.icon

  const handleCancel = () => {
    if (isLoading) return
    onCancel?.()
    onOpenChange(false)
  }

  const handleConfirm = async () => {
    if (isLoading) return
    await onConfirm()
  }

  const footerActions = (
    <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
      <Button
        type="button"
        variant="outline"
        onClick={handleCancel}
        disabled={isLoading}
      >
        {cancelText}
      </Button>
      <Button
        type="button"
        variant={config.buttonVariant}
        className={config.buttonClassName}
        onClick={handleConfirm}
        disabled={isLoading}
      >
        {isLoading && <CircleNotch className="size-4 animate-spin" />}
        {confirmText}
      </Button>
    </div>
  )

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      size="sm"
      hasCloseButton={!isLoading}
      footer={footerActions}
    >
      <div className="flex items-start gap-4 py-2">
        <div
          className={cn(
            "flex size-12 shrink-0 items-center justify-center rounded-xl border",
            config.iconContainerClass
          )}
        >
          <IconComponent className="size-6" />
        </div>
        <div className="flex flex-col gap-1 pt-1">
          <h3 className="font-heading text-base font-semibold tracking-tight text-foreground">
            {title}
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {description}
          </p>
        </div>
      </div>
    </Modal>
  )
}

export { ConfirmationModal }
