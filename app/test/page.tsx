import type { Metadata } from "next"
import { TestHeader } from "@/components/test/test-header"
import { ModalSection } from "@/components/test/modal-section"
import { ConfirmationModalSection } from "@/components/test/confirmation-modal-section"
import { ToastSection } from "@/components/test/toast-section"

export const metadata: Metadata = {
  title: "Component Test Playground | PGSO-VTIRMS",
  description:
    "Test page for general modals, confirmation dialogs, and toast notifications",
}

export default function TestPage() {
  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        <TestHeader />
        <ModalSection />
        <ConfirmationModalSection />
        <ToastSection />
      </div>
    </main>
  )
}
