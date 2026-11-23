import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import {
  getGoApprovalsDataAction,
  getGoRequestReviewAction,
} from "@/actions/go.actions";
import { GoRequestReviewView } from "@/components/go/review/go-request-review-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ identifier: string }>;
}): Promise<Metadata> {
  const { identifier } = await params;
  return {
    title: `Executive Review — ${decodeURIComponent(identifier).trim()} | PGSO-VTIRMS`,
    description:
      "Governor's Office and Provincial Administrator review for Travel Order, RIS, and Civilian Memo verification.",
  };
}

export const instant = false;

export default async function GoApprovalReviewPage({
  params,
}: {
  params: Promise<{ identifier: string }>;
}) {
  await connection();
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role !== "go") redirect("/unauthorized");

  const { identifier } = await params;

  const [reviewData, pageMeta] = await Promise.all([
    getGoRequestReviewAction(identifier),
    getGoApprovalsDataAction(),
  ]);

  if (!reviewData) {
    notFound();
  }

  return (
    <GoRequestReviewView
      data={reviewData}
      userName={pageMeta.userName}
      signerTitleLabel={pageMeta.signerTitleLabel}
      signatureImageUrl={pageMeta.signatureImageUrl}
    />
  );
}
