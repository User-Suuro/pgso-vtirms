import type { Metadata } from "next";
import { NotFoundView } from "@/components/error/not-found-view";

export const metadata: Metadata = {
  title: "404 - Page Not Found | PGSO-VTIRMS",
  description: "The requested provincial resource could not be found.",
};

export default function NotFound() {
  return (
    <main className="min-h-screen bg-background flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
      <NotFoundView />
    </main>
  );
}
