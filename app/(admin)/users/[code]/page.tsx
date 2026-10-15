import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getUserWithLoggedActionsAction } from "@/actions/user.actions";
import { UserDetailsBreadcrumb } from "@/components/admin/users/details/user-details-breadcrumb";
import { UserDetailsHeader } from "@/components/admin/users/details/user-details-header";
import { UserProfileOverview } from "@/components/admin/users/details/user-profile-overview";
import { UserLoggedActionsTable } from "@/components/admin/users/details/user-logged-actions-table";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const decodedCode = decodeURIComponent(code);

  const data = await getUserWithLoggedActionsAction(decodedCode);
  if (!data?.user) {
    return { title: "Personnel Not Found | PGSO-VTIRMS" };
  }

  return {
    title: `${data.user.fullName} (${data.user.employeeId}) Profile | PGSO-VTIRMS`,
    description: `Official PGSO personnel credentials, capitol office assignment, and activity records for ${data.user.fullName}.`,
  };
}

export const instant = false;

export default async function UserDetailsPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "admin") {
    redirect("/unauthorized");
  }

  const { code } = await params;
  const decodedCode = decodeURIComponent(code);

  const data = await getUserWithLoggedActionsAction(decodedCode);
  if (!data?.user) {
    notFound();
  }

  const { user, office, loggedActions } = data;

  return (
    <div className="space-y-4 sm:space-y-5">
      <UserDetailsBreadcrumb userName={`${user.fullName} (${user.employeeId})`} />
      <UserDetailsHeader user={user} />
      <UserProfileOverview user={user} office={office} />
      <UserLoggedActionsTable loggedActions={loggedActions} userName={user.fullName} />
    </div>
  );
}
