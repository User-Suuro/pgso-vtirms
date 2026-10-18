import * as React from "react"
import { toast as sonnerToast } from "sonner"
import { CheckCircle, WarningOctagon, Warning, Info, CircleNotch } from "@phosphor-icons/react/dist/ssr";
import { cn } from "cn"
import type { ToastVariant, ToastOptions } from "@/types/toast.types"

export type { ToastVariant, ToastOptions }

const DEFAULT_TOAST_DURATION = 5000

const variantColorMap: Record<ToastVariant, string> = {
  success: "bg-emerald-600 dark:bg-emerald-400",
  accepted: "bg-emerald-600 dark:bg-emerald-400",
  error: "bg-destructive",
  warning: "bg-amber-600 dark:bg-amber-400",
  info: "bg-primary",
  default: "bg-primary",
  loading: "bg-primary",
}

function ToastProgressBar({
  variant,
  duration = DEFAULT_TOAST_DURATION,
  toastId,
}: {
  variant: ToastVariant
  duration?: number
  toastId?: string
}) {
  React.useEffect(() => {
    if (!toastId || duration === Infinity) return
    const timer = setTimeout(() => {
      sonnerToast.dismiss(toastId)
    }, duration)
    return () => clearTimeout(timer)
  }, [toastId, duration])

  return (
    <div
      className="pointer-events-none absolute bottom-0 left-0 right-0 h-1 overflow-hidden rounded-b-xl bg-border/40"
      aria-hidden="true"
    >
      <div
        className={cn(
          "h-full w-full origin-left animate-toast-progress",
          variantColorMap[variant]
        )}
        style={{ animationDuration: `${duration}ms` }}
      />
    </div>
  )
}

function ToastIndeterminateBar() {
  return (
    <div
      className="pointer-events-none absolute bottom-0 left-0 right-0 h-1 overflow-hidden rounded-b-xl bg-border/40"
      aria-hidden="true"
    >
      <div className="h-full w-1/3 bg-primary animate-toast-indeterminate" />
    </div>
  )
}

function withProgressBar(
  message: React.ReactNode,
  variant: ToastVariant,
  duration = DEFAULT_TOAST_DURATION,
  toastId: string,
  isIndeterminate = false,
  isDismissible = true
) {
  const handleCardClick = (e: React.MouseEvent) => {
    if (!isDismissible) return
    if ((e.target as HTMLElement).closest("button, [data-button]")) {
      return
    }
    sonnerToast.dismiss(toastId)
  }

  return (
    <>
      {/* Invisible overlay covering the card for click-to-dismiss only when dismissible */}
      {isDismissible && (
        <div
          className="absolute inset-0 z-10 cursor-pointer rounded-xl"
          aria-hidden="true"
          onClick={handleCardClick}
        />
      )}
      <div
        className={cn(
          "w-full select-none",
          !isDismissible && "cursor-default"
        )}
      >
        <span className="font-heading text-sm font-semibold text-foreground">
          {typeof message === "function"
            ? (message as () => React.ReactNode)()
            : message}
        </span>
      </div>
      {isIndeterminate ? (
        <ToastIndeterminateBar />
      ) : (
        <ToastProgressBar
          variant={variant}
          duration={duration}
          toastId={toastId}
        />
      )}
    </>
  )
}

function createToastId(): string {
  return `pgso-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

function dispatchToast(
  type: "success" | "error" | "warning" | "info" | "default" | "loading",
  variant: ToastVariant,
  icon: React.ReactNode | null,
  message: React.ReactNode,
  options?: ToastOptions
) {
  const toastId = (options?.id as string) ?? createToastId()
  const isDismissible =
    options?.dismissible ?? (type !== "loading" && variant !== "loading")
  const duration =
    options?.duration ?? (type === "loading" ? Infinity : DEFAULT_TOAST_DURATION)
  const isIndeterminate = variant === "loading"
  const content = withProgressBar(
    message,
    variant,
    duration,
    toastId,
    isIndeterminate,
    isDismissible
  )
  const sonnerOptions = {
    id: toastId,
    duration,
    dismissible: isDismissible,
    ...(icon ? { icon } : {}),
    ...options,
  }

  return type === "default"
    ? sonnerToast(content, sonnerOptions)
    : type === "loading"
      ? sonnerToast.loading(content, sonnerOptions)
      : sonnerToast[type](content, sonnerOptions)
}

export const toast = {
  success: (message: React.ReactNode, options?: ToastOptions) =>
    dispatchToast(
      "success",
      "success",
      <CheckCircle className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />,
      message,
      options
    ),
  accepted: (message: React.ReactNode, options?: ToastOptions) =>
    dispatchToast(
      "success",
      "accepted",
      <CheckCircle className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />,
      message,
      options
    ),
  error: (message: React.ReactNode, options?: ToastOptions) =>
    dispatchToast(
      "error",
      "error",
      <WarningOctagon className="size-5 shrink-0 text-destructive" />,
      message,
      options
    ),
  warning: (message: React.ReactNode, options?: ToastOptions) =>
    dispatchToast(
      "warning",
      "warning",
      <Warning className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />,
      message,
      options
    ),
  info: (message: React.ReactNode, options?: ToastOptions) =>
    dispatchToast(
      "info",
      "info",
      <Info className="size-5 shrink-0 text-primary" />,
      message,
      options
    ),
  loading: (message: React.ReactNode, options?: ToastOptions) =>
    dispatchToast(
      "loading",
      "loading",
      <CircleNotch className="size-5 shrink-0 animate-spin text-primary" />,
      message,
      {
        dismissible: false,
        duration: Infinity,
        ...options,
      }
    ),
  message: (message: React.ReactNode, options?: ToastOptions) =>
    dispatchToast("default", "default", null, message, options),
  promise: <T,>(
    promise: Promise<T> | (() => Promise<T>),
    data: {
      loading: React.ReactNode
      success: React.ReactNode | ((data: T) => React.ReactNode)
      error: React.ReactNode | ((error: unknown) => React.ReactNode)
      description?: React.ReactNode
    },
    options?: ToastOptions
  ) => {
    const toastId = (options?.id as string) ?? createToastId()
    const duration = options?.duration ?? DEFAULT_TOAST_DURATION
    return sonnerToast.promise(promise, {
      id: toastId,
      loading: withProgressBar(
        data.loading,
        "loading",
        Infinity,
        toastId,
        true,
        false
      ),
      success: (result: T) => {
        const content =
          typeof data.success === "function"
            ? data.success(result)
            : data.success
        return withProgressBar(content, "success", duration, toastId, false, true)
      },
      error: (err: unknown) => {
        const content =
          typeof data.error === "function" ? data.error(err) : data.error
        return withProgressBar(content, "error", duration, toastId, false, true)
      },
      description: data.description,
      dismissible: false,
      ...options,
    })
  },
  dismiss: (toastId?: number | string) => sonnerToast.dismiss(toastId),
}
