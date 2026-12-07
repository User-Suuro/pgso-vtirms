"use server";

import { revalidatePath } from "next/cache";
import { and, desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { formatDate } from "@/lib/format-date";
import { getEncryptedFileUrl } from "@/lib/file-security";
import {
  appointOicSchema,
  revokeOicSchema,
  updateSignatureStampSchema,
  type AppointOicInput,
} from "@/schemas/ro-request.schema";
import type {
  RoOicDelegationLogItem,
  RoOicPageData,
} from "@/types/ro.types";
import {
  resolveRoOfficeContext,
  toIsoDateOnly,
} from "./ro.helpers";

export async function getRoOicPageDataAction(): Promise<RoOicPageData> {
  const { session, dbUser, officeId, officeName, officeShort, isPermanentHead, canActAsHead } =
    await resolveRoOfficeContext();

  const officeUsers = await db
    .select()
    .from(schema.users)
    .where(
      and(
        eq(schema.users.isActive, true),
        officeId
          ? or(eq(schema.users.officeId, officeId), eq(schema.users.capitolOffice, officeName))
          : eq(schema.users.capitolOffice, officeName)
      )
    );

  const staffOptions = officeUsers
    .filter((u) => !u.isOfficeHead && !u.isDriver && u.id !== session.id)
    .map((u) => ({
      id: u.id,
      fullName: u.fullName,
      employeeId: u.employeeId,
      position: u.position || "Department Staff",
      isOfficeHead: Boolean(u.isOfficeHead),
    }));

  const delegationsRaw = officeId
    ? await db
        .select()
        .from(schema.officeHeadDelegations)
        .where(eq(schema.officeHeadDelegations.officeId, officeId))
        .orderBy(desc(schema.officeHeadDelegations.createdAt))
    : [];

  const userMap = new Map(officeUsers.map((u) => [u.id, u]));
  const todayStr = toIsoDateOnly(new Date());

  const delegationHistory: RoOicDelegationLogItem[] = delegationsRaw.map((d) => {
    const staff = userMap.get(d.oicUserId);
    const startIso = toIsoDateOnly(d.startDate);
    const endIso = toIsoDateOnly(d.endDate);
    const status =
      d.status !== "revoked" && endIso < todayStr && d.status !== "completed"
        ? "completed"
        : d.status === "scheduled" && startIso <= todayStr && endIso >= todayStr
          ? "active"
          : d.status;

    return {
      id: d.id,
      oicUserId: d.oicUserId,
      oicName: staff?.fullName || `Staff #${d.oicUserId}`,
      oicEmployeeId: staff?.employeeId || "OIC",
      oicPosition: staff?.position || "Officer-in-Charge",
      oicSignatureImageUrl: staff?.signatureImageId
        ? getEncryptedFileUrl(staff.signatureImageId, { scope: "trip_ticket_doc" })
        : null,
      startDateIso: startIso,
      endDateIso: endIso,
      windowLabel: `${formatDate(d.startDate)} – ${formatDate(d.endDate)}`,
      reason: d.reason,
      status,
    };
  });

  const activeDelegation =
    delegationHistory.find(
      (d) => (d.status === "active" || d.status === "scheduled") && d.endDateIso >= todayStr
    ) || null;

  return {
    officeName,
    officeShort,
    userName: dbUser?.fullName || session.fullName,
    userPosition: dbUser?.position || "Provincial Department Head",
    isPermanentHead: isPermanentHead || session.role === "admin",
    isOfficeHead: canActAsHead || session.role === "admin",
    signatureImageId: dbUser?.signatureImageId || null,
    signatureImageUrl: dbUser?.signatureImageId
      ? getEncryptedFileUrl(dbUser.signatureImageId, { scope: "trip_ticket_doc" })
      : null,
    staffOptions,
    activeDelegation,
    delegationHistory,
  };
}

export async function appointRoOicAction(input: AppointOicInput) {
  const { session, officeId, officeName, isPermanentHead } =
    await resolveRoOfficeContext();

  if (!isPermanentHead && session.role !== "admin") {
    return {
      success: false as const,
      error: "Only the permanent Department Head can appoint an Acting OIC.",
    };
  }

  if (!officeId) {
    return {
      success: false as const,
      error: "Your office registry ID could not be resolved.",
    };
  }

  const parsed = appointOicSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid delegation form values.",
    };
  }

  const todayStr = toIsoDateOnly(new Date());
  const existing = await db
    .select()
    .from(schema.officeHeadDelegations)
    .where(eq(schema.officeHeadDelegations.officeId, officeId));

  const live = existing.find(
    (d) =>
      (d.status === "active" || d.status === "scheduled") &&
      toIsoDateOnly(d.endDate) >= todayStr
  );
  if (live) {
    return {
      success: false as const,
      error:
        "An Acting OIC is already active or scheduled. Revoke the existing delegation first.",
    };
  }

  const [designee] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, parsed.data.oicUserId));

  if (!designee || !designee.isActive) {
    return { success: false as const, error: "Selected staff designee is inactive or missing." };
  }

  const sameOffice =
    designee.officeId === officeId ||
    designee.capitolOffice.toLowerCase() === officeName.toLowerCase();
  if (!sameOffice) {
    return {
      success: false as const,
      error: "Acting OIC must belong to your own department.",
    };
  }

  const status =
    parsed.data.startDate <= todayStr && parsed.data.endDate >= todayStr
      ? "active"
      : "scheduled";

  await db.insert(schema.officeHeadDelegations).values({
    officeId,
    delegatedByUserId: session.id,
    oicUserId: designee.id,
    startDate: new Date(parsed.data.startDate),
    endDate: new Date(parsed.data.endDate),
    reason: parsed.data.reason,
    status,
  });

  revalidatePath("/dashboard");
  revalidatePath("/ro/oic");
  revalidatePath("/ro/approvals");

  return {
    success: true as const,
    message: `Acting OIC appointed: ${designee.fullName} (${parsed.data.startDate} to ${parsed.data.endDate}).`,
  };
}

export async function revokeRoOicAction(input: { delegationId: number }) {
  const { session, officeId, isPermanentHead } = await resolveRoOfficeContext();
  if (!isPermanentHead && session.role !== "admin") {
    return {
      success: false as const,
      error: "Only the permanent Department Head can revoke Acting OIC authority.",
    };
  }

  const parsed = revokeOicSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: "Invalid delegation ID." };
  }

  const [delegation] = await db
    .select()
    .from(schema.officeHeadDelegations)
    .where(eq(schema.officeHeadDelegations.id, parsed.data.delegationId));

  if (!delegation || (officeId && delegation.officeId !== officeId)) {
    return { success: false as const, error: "Delegation record not found for your office." };
  }

  await db
    .update(schema.officeHeadDelegations)
    .set({ status: "revoked", revokedAt: new Date() })
    .where(eq(schema.officeHeadDelegations.id, delegation.id));

  revalidatePath("/dashboard");
  revalidatePath("/ro/oic");
  revalidatePath("/ro/approvals");

  return {
    success: true as const,
    message: "Acting OIC delegation revoked.",
  };
}

export async function updateSignatureStampAction(input: { fileId: number | null }) {
  const session = await getSession();
  if (!session) {
    return { success: false as const, error: "Unauthorized session." };
  }

  const parsed = updateSignatureStampSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: "Invalid signature stamp file." };
  }

  if (parsed.data.fileId) {
    const [fileRow] = await db
      .select()
      .from(schema.files)
      .where(eq(schema.files.id, parsed.data.fileId));
    if (!fileRow) {
      return { success: false as const, error: "Uploaded signature file not found." };
    }
    const mime = (fileRow.mimeType || "").toLowerCase();
    const extOk = /\.(png|jpe?g|webp)$/i.test(fileRow.originalFilename || "");
    const mimeOk =
      mime === "image/png" ||
      mime === "image/jpeg" ||
      mime === "image/jpg" ||
      mime === "image/webp";
    if (!mimeOk || !extOk) {
      return {
        success: false as const,
        error: "Signature stamp must be a PNG, JPG, or WEBP image (PDF files are not supported).",
      };
    }
  }

  await db
    .update(schema.users)
    .set({ signatureImageId: parsed.data.fileId })
    .where(eq(schema.users.id, session.id));

  revalidatePath("/dashboard");
  revalidatePath("/ro/oic");
  revalidatePath("/go/approvals");

  return {
    success: true as const,
    message: parsed.data.fileId
      ? "Digital signature stamp saved."
      : "Reverted to text signature stamp.",
  };
}
