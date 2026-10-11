import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { LoginForm } from "@/components/login/login-form";
import { SetupAdminForm } from "@/components/login/setup-admin-form";
import { hasSuperAdminAction } from "@/actions/auth.actions";

export const instant = false;

export default async function Home() {
  const session = await getSession();

  if (session) {
    redirect("/dashboard");
  }

  const hasSuperAdmin = await hasSuperAdminAction();

  return (
    <main className="min-h-screen bg-primary flex flex-col items-center justify-center p-4 sm:p-6">
      {hasSuperAdmin ? <LoginForm /> : <SetupAdminForm />}
    </main>
  );
}
