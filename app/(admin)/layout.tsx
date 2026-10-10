import { TopHeader } from "@/components/layout/top-header";
import { Navbar } from "@/components/layout/navbar";
import { DEFAULT_ADMIN_NAV_LINKS } from "@/types/dashboard.types";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background flex flex-col font-sans">
      <TopHeader />
      <Navbar links={DEFAULT_ADMIN_NAV_LINKS} />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 max-w-7xl w-full mx-auto">
        {children}
      </main>
    </div>
  );
}


