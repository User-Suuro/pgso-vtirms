import type { ReactNode } from "react"
import type { ExternalToast } from "sonner"

export type ToastVariant =
  | "success"
  | "error"
  | "warning"
  | "info"
  | "default"
  | "loading"

export interface ToastOptions extends Omit<ExternalToast, "icon"> {
  description?: ReactNode
  duration?: number
  dismissible?: boolean
}
