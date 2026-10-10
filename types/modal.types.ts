import type { ReactNode } from "react"

export type ModalSize = "sm" | "md" | "lg" | "xl"

export interface ModalProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  title?: ReactNode
  description?: ReactNode
  trigger?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  size?: ModalSize
  hasCloseButton?: boolean
  className?: string
}

export type ConfirmationVariant = "destructive" | "warning" | "primary"

export interface ConfirmationModalProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description: ReactNode
  confirmText?: string
  cancelText?: string
  variant?: ConfirmationVariant
  isLoading?: boolean
  onConfirm: () => void | Promise<void>
  onCancel?: () => void
}
