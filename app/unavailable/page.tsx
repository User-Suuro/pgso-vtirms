import type { Metadata } from "next";
import { connection } from "next/server";
import { UnavailableView } from "@/components/error/unavailable-view";

export const metadata: Metadata = {
  title: "Service Unavailable | PGSO-VTIRMS",
  description: "The provincial portal is temporarily unavailable. Please try again shortly.",
};

export const instant = false;

export default async function UnavailablePage() {
  await connection();

  return (
    <main className="min-h-screen bg-background flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
      <UnavailableView />
    </main>
  );
}
