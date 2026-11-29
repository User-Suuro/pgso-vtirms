import { redirect } from "next/navigation";
import { connection } from "next/server";
import { checkDatabaseConnection } from "@/lib/db-health";
import { verifyPasswordResetTokenAction } from "@/actions/auth.actions";
import { ResetPasswordForm } from "@/components/login/reset-password-form";

export const instant = false;

interface ResetPasswordPageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  await connection();
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const resolvedParams = await searchParams;
  const rawToken = Array.isArray(resolvedParams.token)
    ? resolvedParams.token[0] || ""
    : resolvedParams.token || "";

  const verification = await verifyPasswordResetTokenAction(rawToken);

  return (
    <main className="min-h-screen bg-background flex flex-col">
      <div className="h-1 w-full bg-primary shrink-0" aria-hidden="true" />
      <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6">
        <ResetPasswordForm
          token={rawToken}
          isValid={verification.valid}
          fullName={verification.fullName}
          employeeId={verification.employeeId}
          invalidReason={verification.reason}
        />
        <p className="mt-6 text-xs text-muted-foreground text-center">
          Provincial Government of Camarines Norte · Fleet Dispatch &amp; Compliance Portal
        </p>
      </div>
    </main>
  );
}
