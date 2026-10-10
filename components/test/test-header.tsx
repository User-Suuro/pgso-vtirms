import { Badge } from "@/components/ui/badge"

function TestHeader() {
  return (
    <div className="flex flex-col gap-2 border-b pb-6">
      <div className="flex items-center gap-3">
        <Badge variant="secondary" className="font-mono text-xs">
          UI Sandbox
        </Badge>
        <span className="text-xs text-muted-foreground font-mono">
          Route: /test
        </span>
      </div>
      <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        Component Testing Playground
      </h1>
      <p className="text-sm text-muted-foreground sm:text-base">
        Interactive verification for the general Modal, Confirmation Modal, and
        theme-aligned Toast notification system.
      </p>
    </div>
  )
}

export { TestHeader }
