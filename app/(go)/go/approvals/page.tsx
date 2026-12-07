import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { getGoApprovalsDataAction } from "@/actions/go.actions";
import { GoApprovalsView } from "@/components/go/approvals/go-approvals-view";

export const metadata: Metadata = {
  title: "Executive Sign-Off | PGSO-VTIRMS",
  description:
    "Review and sign Digital RIS approvals and Civilian Lending GO Endorsement Memos.",
};

export const instant = false;

export default async function GoApprovalsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; tab?: string }>;
}) {
  await connection();
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role !== "go") redirect("/unauthorized");

  const [data, params] = await Promise.all([
    getGoApprovalsDataAction(),
    searchParams,
  ]);

  const initialCategory =
    params.filter === "civilian" ||
    params.filter === "ris" ||
    params.filter === "paper" ||
    params.filter === "out_of_province"
      ? params.filter
      : "all";

  const initialBucket =
    params.tab === "signed" || params.tab === "returned"
      ? params.tab
      : "pending";

  return (
    <GoApprovalsView
      key={`${initialCategory}-${initialBucket}`}
      data={data}
      initialCategory={initialCategory}
      initialBucket={initialBucket}
    />
  );
}
