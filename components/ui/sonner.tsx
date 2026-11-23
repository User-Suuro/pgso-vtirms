"use client"

import * as React from "react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { toast } from "@/lib/toast"

function Toaster({
  position = "bottom-right",
  closeButton = false,
  visibleToasts = 4,
  gap = 4,
  duration = 5000,
  ...props
}: ToasterProps) {
  const [isMobile, setIsMobile] = React.useState(false)

  React.useEffect(() => {
    if (typeof window === "undefined") return
    const mq = window.matchMedia("(max-width: 639px)")
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const flash = sessionStorage.getItem("vtirms_flash_toast");
      if (flash) {
        sessionStorage.removeItem("vtirms_flash_toast");
        const data = JSON.parse(flash);
        // Only show if created within the last 15 seconds
        if (data && (!data.timestamp || Date.now() - data.timestamp < 15000)) {
          setTimeout(() => {
            if (data.type === "success" || data.type === "accepted") {
              toast.success(data.message, {
                id: data.id,
                description: data.description,
                duration: data.duration || 5000,
              });
            } else if (data.type === "error") {
              toast.error(data.message, {
                id: data.id,
                description: data.description,
              });
            } else if (data.type === "warning") {
              toast.warning(data.message, {
                id: data.id,
                description: data.description,
              });
            } else {
              toast.info(data.message, {
                id: data.id,
                description: data.description,
              });
            }
          }, 150);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);
  const resolvedPosition = isMobile ? "top-center" : position

  return (
    <Sonner
      className="toaster group"
      position={resolvedPosition}
      mobileOffset={{ top: "16px", left: "16px", right: "16px", bottom: "16px" }}
      closeButton={closeButton}
      visibleToasts={visibleToasts}
      gap={gap}
      duration={duration}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-card group-[.toaster]:text-card-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg group-[.toaster]:rounded-xl group-[.toaster]:p-4 group-[.toaster]:pb-5 group-[.toaster]:gap-3 group-[.toaster]:border font-sans text-sm select-none cursor-pointer data-[dismissible=false]:cursor-default data-[type=loading]:cursor-default data-[disabled=true]:cursor-default",
          description:
            "group-[.toast]:text-muted-foreground group-[.toast]:text-xs leading-normal",
          actionButton:
            "relative z-20 pointer-events-auto group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:rounded-lg group-[.toast]:px-3 group-[.toast]:py-2 group-[.toast]:text-xs group-[.toast]:font-semibold shadow-xs hover:bg-primary/90",
          cancelButton:
            "relative z-20 pointer-events-auto group-[.toast]:bg-secondary group-[.toast]:text-secondary-foreground group-[.toast]:rounded-lg group-[.toast]:px-3 group-[.toast]:py-2 group-[.toast]:text-xs group-[.toast]:font-medium hover:bg-secondary/80",
          success:
            "group-[.toaster]:border-emerald-500/40 group-[.toaster]:text-foreground",
          error:
            "group-[.toaster]:border-destructive/40 group-[.toaster]:text-foreground",
          warning:
            "group-[.toaster]:border-amber-500/40 group-[.toaster]:text-foreground",
          info:
            "group-[.toaster]:border-primary/40 group-[.toaster]:text-foreground",
          loading:
            "group-[.toaster]:border-primary/40 group-[.toaster]:text-foreground",
        },
      }}
      {...props}
    />
  )
}

export { Toaster, toast }
