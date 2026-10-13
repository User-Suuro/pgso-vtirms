import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { TopHeader } from "@/components/layout/top-header";
import { Navbar } from "@/components/layout/navbar";
import { IRP_NAV_LINKS } from "@/types/dashboard.types";

export const instant = false;

export default async function InsuranceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "irp" && session.role !== "admin") {
    redirect("/unauthorized");
  }

  const currentUser = {
    name: session.fullName,
    role: session.role === "admin" ? "Administrator" : "Insurance & Registration",
    avatarText: session.fullName.slice(0, 2).toUpperCase(),
  };

  return (
    <div className="min-h-screen bg-background flex flex-col font-sans">
      <TopHeader
        user={currentUser}
        notificationCount={session.role === "irp" ? 3 : 0}
      />
      <Navbar links={IRP_NAV_LINKS} />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 max-w-7xl w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
