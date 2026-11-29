import { redirect } from "next/navigation";
import { getRememberedLoginIdentifier, getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { LoginForm } from "@/components/login/login-form";
import { SetupAdminForm } from "@/components/login/setup-admin-form";
import { hasSuperAdminAction } from "@/actions/auth.actions";

export const instant = false;

export default async function Home({
  searchParams,
}: {
  searchParams?: Promise<{ deactivated?: string }>;
}) {
  const params = searchParams ? await searchParams : {};
  const deactivatedNotice = params?.deactivated === "1";

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();

  if (session) {
    if (
      session.role === "admin" ||
      session.role === "irp" ||
      session.role === "ro" ||
      session.role === "go"
    ) {
      redirect("/dashboard");
    } else if (session.role === "ttp") {
      redirect("/trip-tickets");
    } else if (session.role === "driver") {
      redirect("/driver");
    } else {
      redirect("/unauthorized");
    }
  }

  const [hasSuperAdmin, rememberedUsername] = await Promise.all([
    hasSuperAdminAction(),
    getRememberedLoginIdentifier(),
  ]);

  return (
    <main className="min-h-screen bg-background flex flex-col">
      <div className="h-1.5 w-full bg-primary shrink-0" aria-hidden="true" />
      <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6">
        {hasSuperAdmin ? (
          <LoginForm
            initialRememberedUsername={rememberedUsername}
            deactivatedNotice={deactivatedNotice}
          />
        ) : (
          <SetupAdminForm />
        )}
        <p className="mt-6 text-[11px] text-muted-foreground text-center">
          Provincial Government of Camarines Norte · Fleet Dispatch &amp; Compliance Portal
        </p>
      </div>
    </main>
  );
}
