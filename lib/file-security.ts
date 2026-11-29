import "server-only";
import crypto from "crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import type { AuthSessionUser } from "@/lib/auth";

const FILE_ENCRYPTION_SECRET =
  process.env.FILE_ENCRYPTION_KEY ||
  process.env.SESSION_SECRET ||
  "pgso-vtirms-secure-file-key-camarines-norte-2026";

// Derive fixed 32-byte key for AES-256-GCM
const ENCRYPTION_KEY = crypto
  .createHash("sha256")
  .update(FILE_ENCRYPTION_SECRET)
  .digest();

export interface EncryptedFilePayload {
  fileId: number;
  scope?: string;
  createdAt: number;
}

export type DecryptTokenResult =
  | { success: true; fileId: number; scope?: string; createdAt: number }
  | { success: false; isFlatId: boolean; rawId?: number; error: string };

/**
 * Encrypts a numeric file ID into a secure, URL-safe authenticated token using AES-256-GCM.
 * Replaces direct flat ID enumeration (e.g. 1, 2, 3) with an opaque cryptographic token.
 */
export function encryptFileToken(
  fileId: number,
  options?: { scope?: string }
): string {
  if (!fileId || typeof fileId !== "number" || isNaN(fileId) || fileId <= 0) {
    throw new Error(`Invalid fileId for encryption: ${fileId}`);
  }

  const payload: EncryptedFilePayload = {
    fileId,
    scope: options?.scope,
    createdAt: Date.now(),
  };

  const iv = crypto.randomBytes(12); // Standard 96-bit IV for GCM
  const cipher = crypto.createCipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);

  const payloadJson = JSON.stringify(payload);
  const encrypted = Buffer.concat([
    cipher.update(payloadJson, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag(); // 16 bytes

  // Format: iv (12) + tag (16) + ciphertext
  const combined = Buffer.concat([iv, authTag, encrypted]);
  return `enc_${combined.toString("base64url")}`;
}

/**
 * Generates an encrypted URL for accessing a file via /api/files/[token].
 */
export function getEncryptedFileUrl(
  fileId: number | null | undefined,
  options?: { scope?: string }
): string | null {
  if (!fileId || typeof fileId !== "number" || fileId <= 0) return null;
  return `/api/files/${encryptFileToken(fileId, options)}`;
}

/**
 * Sanitizes any existing or legacy file URL.
 * If url contains a flat numeric ID like /api/files/75, it automatically encrypts it.
 */
export function sanitizeFileUrl(
  url: string | null | undefined,
  fallbackFileId?: number | null,
  options?: { scope?: string }
): string | null {
  if (fallbackFileId && typeof fallbackFileId === "number" && fallbackFileId > 0) {
    return getEncryptedFileUrl(fallbackFileId, options);
  }
  if (!url) return null;
  const match = url.match(/\/api\/files\/(\d+)/);
  if (match) {
    const rawId = parseInt(match[1], 10);
    return getEncryptedFileUrl(rawId, options);
  }
  return url;
}

/**
 * Decrypts and authenticates a file token.
 * Rejects flat numeric IDs (like "1", "2", "3") explicitly.
 */
export function decryptFileToken(token: string): DecryptTokenResult {
  if (!token || typeof token !== "string") {
    return { success: false, isFlatId: false, error: "Empty or invalid token parameter" };
  }

  const cleanToken = token.trim();

  // Detect direct numeric flat ID
  if (/^\d+$/.test(cleanToken)) {
    const rawId = parseInt(cleanToken, 10);
    return {
      success: false,
      isFlatId: true,
      rawId,
      error: "Direct numeric ID access is disallowed. Encrypted token required.",
    };
  }

  let base64Data = cleanToken;
  if (base64Data.startsWith("enc_")) {
    base64Data = base64Data.substring(4);
  }

  try {
    const combined = Buffer.from(base64Data, "base64url");
    if (combined.length < 28) {
      return { success: false, isFlatId: false, error: "Token format corrupted or too short" };
    }

    const iv = combined.subarray(0, 12);
    const authTag = combined.subarray(12, 28);
    const ciphertext = combined.subarray(28);

    const decipher = crypto.createDecipheriv("aes-256-gcm", ENCRYPTION_KEY, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    const payload = JSON.parse(decrypted.toString("utf8")) as EncryptedFilePayload;
    if (!payload.fileId || typeof payload.fileId !== "number") {
      return { success: false, isFlatId: false, error: "Invalid payload inside decrypted token" };
    }

    return {
      success: true,
      fileId: payload.fileId,
      scope: payload.scope,
      createdAt: payload.createdAt,
    };
  } catch (error) {
    return {
      success: false,
      isFlatId: false,
      error: error instanceof Error ? error.message : "Token decryption or authentication failed",
    };
  }
}

export interface FileAccessCheckResult {
  allowed: boolean;
  status: 200 | 401 | 403 | 404;
  reason: string;
  contextType:
    | "office_logo"
    | "user_avatar"
    | "vehicle_photo"
    | "driver_license"
    | "registration_doc"
    | "insurance_doc"
    | "incident_doc"
    | "requester_doc"
    | "trip_ticket_doc"
    | "unassociated";
}

/**
 * Checks Role-Based Access Control (RBAC) permissions for reading a specific file.
 *
 * Rules:
 * - Admin ("admin"): Can view all files without restriction.
 * - Office logos: Publicly viewable for branding and header displays.
 * - Vehicle fleet photos: Viewable by any authenticated user (admin, irp, ro, ttp, driver).
 * - Registration documents (OR, CR, vouchers, emission): Viewable by admin and irp (Insurance & Registration Personnel).
 * - Insurance documents (GSIS policies, receipts, vouchers): Viewable by admin and irp.
 * - Incident reports & photos: Viewable by admin and irp. Also viewable by ro if they filed the report.
 * - Requester confidential documents (scope = "ro_only" or "requester_private"):
 *   - Admin: Allowed
 *   - Requester (ro): Allowed
 *   - Insurance Officer (irp): DENIED (403 Forbidden)
 * - Unauthenticated users: Allowed only for public office logos; all other files return 401 Unauthorized.
 */
export async function canAccessFile(
  fileId: number,
  sessionUser: AuthSessionUser | null,
  tokenScope?: string
): Promise<FileAccessCheckResult> {
  // 1. Verify existence of the file metadata in the database
  const fileRecord = await db.query.files.findFirst({
    where: (files, { eq }) => eq(files.id, fileId),
  });

  if (!fileRecord) {
    return {
      allowed: false,
      status: 404,
      reason: `File record ID ${fileId} not found in database.`,
      contextType: "unassociated",
    };
  }

  // 2. Check if file is an Office Logo (public capitol branding)
  const officeLogo = await db.query.offices.findFirst({
    where: (offices, { eq }) => eq(offices.logoId, fileId),
  });
  if (officeLogo) {
    return {
      allowed: true,
      status: 200,
      reason: "Office logos are public assets.",
      contextType: "office_logo",
    };
  }

  // All other documents require authentication
  if (!sessionUser) {
    return {
      allowed: false,
      status: 401,
      reason: "Authentication required to access provincial documents and vehicle files.",
      contextType: "unassociated",
    };
  }

  // 3. System Administrator has universal access
  if (sessionUser.role === "admin") {
    return {
      allowed: true,
      status: 200,
      reason: "System Administrator has full access to all provincial files.",
      contextType: "unassociated",
    };
  }

  // 4. Check if file is tagged as Requester-Confidential / RO-Only
  const isRequesterScope =
    tokenScope === "ro_only" ||
    tokenScope === "requester_private" ||
    tokenScope === "requester_doc";

  if (isRequesterScope) {
    if (sessionUser.role === "ro") {
      return {
        allowed: true,
        status: 200,
        reason: "Requesting Officer authorized to view requester document.",
        contextType: "requester_doc",
      };
    }
    // Insurance Officer (irp) and other staff are explicitly barred from requester confidential documents
    return {
      allowed: false,
      status: 403,
      reason: "Access denied: Insurance & Registration Officers are not authorized to view requester-confidential files.",
      contextType: "requester_doc",
    };
  }

  // 5. Check if file is a Vehicle Fleet Photo
  const vehiclePhoto = await db.query.vehicles.findFirst({
    where: (v, { or, eq }) =>
      or(
        eq(v.imageId, fileId),
        eq(v.frontImageId, fileId),
        eq(v.angleImageId, fileId),
        eq(v.sideImageId, fileId),
        eq(v.rearImageId, fileId)
      ),
  });
  if (vehiclePhoto) {
    // All authenticated roles (admin, irp, ro, ttp, driver) can view vehicle exterior photos
    return {
      allowed: true,
      status: 200,
      reason: "Authenticated provincial personnel can view vehicle photos.",
      contextType: "vehicle_photo",
    };
  }

  // 5a. Check if file is a User Profile Picture (Avatar)
  const [avatarOwner] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(
      schema.users.avatarImageId
        ? eq(schema.users.avatarImageId, fileId)
        : sql`avatar_image_id = ${fileId}`
    )
    .limit(1);
  if (avatarOwner) {
    return {
      allowed: true,
      status: 200,
      reason: "Authenticated provincial personnel can view user profile pictures.",
      contextType: "user_avatar",
    };
  }

  // 5. Check if file is a Driver License Photo or Signature Stamp
  const signatureOwner = await db.query.users.findFirst({
    where: (u, { eq }) => eq(u.signatureImageId, fileId),
  });
  if (signatureOwner) {
    if (
      sessionUser.role === "ttp" ||
      sessionUser.role === "ro" ||
      sessionUser.role === "go" ||
      sessionUser.id === signatureOwner.id
    ) {
      return {
        allowed: true,
        status: 200,
        reason: "Authorized provincial officer permitted to render signature stamp.",
        contextType: "trip_ticket_doc",
      };
    }
    return {
      allowed: false,
      status: 403,
      reason: "Access denied: Official signature stamps are restricted to authorized dispatch/approval workflows.",
      contextType: "trip_ticket_doc",
    };
  }

  const driverLicenseUser = await db.query.users.findFirst({
    where: (u, { or, eq }) =>
      or(
        eq(u.licenseFrontImageId, fileId),
        eq(u.licenseBackImageId, fileId)
      ),
  });
  if (driverLicenseUser) {
    if (
      sessionUser.role === "ttp" ||
      sessionUser.role === "go" ||
      sessionUser.id === driverLicenseUser.id
    ) {
      return {
        allowed: true,
        status: 200,
        reason: "Authorized to view driver license credentials.",
        contextType: "driver_license",
      };
    }
    return {
      allowed: false,
      status: 403,
      reason: "Access denied: Driver license credentials are restricted to fleet dispatch administrators.",
      contextType: "driver_license",
    };
  }

  // 5b. Check if file is a Trip Ticket Document (Travel Order, RIS, Trip Ticket, Civilian Memo, Disbursement Voucher, Utilization Report)
  const tripDoc = await db.query.tripTickets.findFirst({
    where: (tt, { or, eq }) =>
      or(
        eq(tt.tripTicketFileId, fileId),
        eq(tt.risFileId, fileId),
        eq(tt.physicalTicketFileId, fileId),
        eq(tt.disbursementVoucherFileId, fileId),
        eq(tt.utilizationReportFileId, fileId)
      ),
  });
  const tripReqDoc = !tripDoc
    ? await db.query.tripRequests.findFirst({
        where: (tr, { or, eq }) =>
          or(
            eq(tr.travelOrderFileId, fileId),
            eq(tr.goEndorsementMemoFileId, fileId),
            eq(tr.borrowedAgreementFileId, fileId),
            eq(tr.borrowedOrcrFileId, fileId),
            eq(tr.borrowedDriverLicenseFileId, fileId),
            eq(tr.disbursementVoucherFileId, fileId)
          ),
      })
    : null;

  const tripLiqDoc =
    !tripDoc && !tripReqDoc
      ? await db.query.tripLiquidations.findFirst({
          where: (tl, { eq }) => eq(tl.odometerPhotoId, fileId),
        })
      : null;

  const driverLogDoc =
    !tripDoc && !tripReqDoc && !tripLiqDoc
      ? await db.query.driverFieldLogs.findFirst({
          where: (dl, { or, eq }) =>
            or(eq(dl.odometerPhotoId, fileId), eq(dl.fuelReceiptFileId, fileId)),
        })
      : null;

  if (tripDoc || tripReqDoc || tripLiqDoc || driverLogDoc) {
    if (
      sessionUser.role === "ttp" ||
      sessionUser.role === "ro" ||
      sessionUser.role === "go" ||
      sessionUser.role === "driver"
    ) {
      return {
        allowed: true,
        status: 200,
        reason: "Authorized provincial officer/chauffeur permitted to view official trip ticket documentation.",
        contextType: "trip_ticket_doc",
      };
    }
    return {
      allowed: false,
      status: 403,
      reason: "Access denied: Trip ticket records are restricted to Trip Ticket Officers and authorized personnel.",
      contextType: "trip_ticket_doc",
    };
  }

  // 6. Check if file is a Vehicle Registration Document (OR, CR, DV, OBR, Quotation, Emission, MVISR)
  const registrationDoc = await db.query.registrations.findFirst({
    where: (r, { or, eq }) =>
      or(
        eq(r.receiptFileId, fileId),
        eq(r.crFileId, fileId),
        eq(r.voucherFileId, fileId),
        eq(r.obrFileId, fileId),
        eq(r.quotationFileId, fileId),
        eq(r.emissionFileId, fileId),
        eq(r.mvisrFileId, fileId)
      ),
  });
  if (registrationDoc) {
    if (sessionUser.role === "irp") {
      return {
        allowed: true,
        status: 200,
        reason: "Insurance & Registration Personnel authorized to view registration records.",
        contextType: "registration_doc",
      };
    }
    return {
      allowed: false,
      status: 403,
      reason: "Access denied: Vehicle registration and official compliance records are restricted to Insurance & Registration Officers.",
      contextType: "registration_doc",
    };
  }

  // 7. Check if file is a GSIS Insurance Document (Policy, OR, DV, OBR, Transmittal, Quotation, Bank Transfer)
  const insuranceDoc = await db.query.insurances.findFirst({
    where: (i, { or, eq }) =>
      or(
        eq(i.policyFileId, fileId),
        eq(i.receiptFileId, fileId),
        eq(i.voucherFileId, fileId),
        eq(i.obrFileId, fileId),
        eq(i.transmittalFileId, fileId),
        eq(i.quotationFileId, fileId),
        eq(i.bankTransferFileId, fileId)
      ),
  });
  if (insuranceDoc) {
    if (sessionUser.role === "irp") {
      return {
        allowed: true,
        status: 200,
        reason: "Insurance & Registration Personnel authorized to view insurance records.",
        contextType: "insurance_doc",
      };
    }
    return {
      allowed: false,
      status: 403,
      reason: "Access denied: GSIS insurance policies and voucher files are restricted to Insurance Officers.",
      contextType: "insurance_doc",
    };
  }

  // 8. Check if file is an Incident Report Document or Photo
  const incidentDoc = await db.query.incidentReports.findFirst({
    where: (inc, { or, eq }) =>
      or(
        eq(inc.reportFileId, fileId),
        eq(inc.damageImageId, fileId),
        eq(inc.damageImage2Id, fileId),
        eq(inc.gsisReceiptFileId, fileId),
        eq(inc.repairReceiptFileId, fileId),
        eq(inc.completionDocFileId, fileId)
      ),
  });
  if (incidentDoc) {
    if (sessionUser.role === "irp") {
      return {
        allowed: true,
        status: 200,
        reason: "Insurance & Registration Personnel authorized to inspect incident reports.",
        contextType: "incident_doc",
      };
    }
    // Requester can view incident report if they filed it
    const isReporter =
      sessionUser.email === incidentDoc.reportedBy ||
      sessionUser.fullName === incidentDoc.reportedBy;
    if (sessionUser.role === "ro" && isReporter) {
      return {
        allowed: true,
        status: 200,
        reason: "Reporting Officer authorized to view own filed incident documentation.",
        contextType: "incident_doc",
      };
    }
    return {
      allowed: false,
      status: 403,
      reason: "Access denied: Incident reports and claims documentation are restricted.",
      contextType: "incident_doc",
    };
  }

  // 9. Unassociated / unlinked files
  if (
    tokenScope === "trip_ticket_doc" &&
    (sessionUser.role === "driver" ||
      sessionUser.role === "ro" ||
      sessionUser.role === "ttp" ||
      sessionUser.role === "go")
  ) {
    return {
      allowed: true,
      status: 200,
      reason: "Authorized workflow user permitted to preview newly uploaded trip documentation.",
      contextType: "trip_ticket_doc",
    };
  }

  if (sessionUser.role === "irp") {
    // Insurance officer can view unassociated image/document unless flagged as requester
    if (tokenScope?.startsWith("ro_") || tokenScope?.startsWith("requester_")) {
      return {
        allowed: false,
        status: 403,
        reason: "Access denied: Insurance officers are not authorized to view requester-scoped files.",
        contextType: "requester_doc",
      };
    }
    return {
      allowed: true,
      status: 200,
      reason: "Insurance officer permitted to access pending unlinked staging file.",
      contextType: "unassociated",
    };
  }

  return {
    allowed: false,
    status: 403,
    reason: "Access denied: You do not have permission to view this file.",
    contextType: "unassociated",
  };
}
