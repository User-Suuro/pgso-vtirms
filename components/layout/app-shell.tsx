import { TopHeader } from "@/components/layout/top-header";
import { Navbar } from "@/components/layout/navbar";
import { getNavLinksForRole, getRoleLabel } from "@/types/dashboard.types";
import type { AuthSessionUser } from "@/lib/auth";

interface AppShellProps {
  session: AuthSessionUser;
  children: React.ReactNode;
}

export function AppShell({ session, children }: AppShellProps) {
  const currentUser = {
    name: session.fullName,
    role: getRoleLabel(session.role),
    avatarText: session.fullName.slice(0, 2).toUpperCase(),
  };

  return (
    <div className="min-h-screen bg-background flex flex-col font-sans">
      <TopHeader
        user={currentUser}
        notificationCount={session.role === "irp" ? 3 : 0}
      />
      <Navbar links={getNavLinksForRole(session.role)} />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 max-w-7xl w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
