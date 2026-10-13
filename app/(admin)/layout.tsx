import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { TopHeader } from "@/components/layout/top-header";
import { Navbar } from "@/components/layout/navbar";
import { DEFAULT_ADMIN_NAV_LINKS } from "@/types/dashboard.types";

export const instant = false;

export default async function AdminLayout({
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
  if (session.role === "irp") {
    redirect("/dashboard");
  }
  if (session.role !== "admin") {
    redirect("/unauthorized");
  }

  const currentUser = {
    name: session.fullName,
    role: "Administrator",
    avatarText: session.fullName.slice(0, 2).toUpperCase(),
  };

  return (
    <div className="min-h-screen bg-background flex flex-col font-sans">
      <TopHeader
        user={currentUser}
        notificationCount={0}
      />
      <Navbar links={DEFAULT_ADMIN_NAV_LINKS} />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 max-w-7xl w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
