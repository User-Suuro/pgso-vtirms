"use server";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { checkDatabaseConnection } from "@/lib/db-health";
import { and, eq, isNull, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import { revalidatePath } from "next/cache";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  type ForgotPasswordFormData,
  type LoginFormData,
  type ResetPasswordFormData,
} from "@/schemas/login.schema";
import {
  avatarFileMetaSchema,
  changeOwnPasswordSchema,
  updateOwnContactSchema,
  type ChangeOwnPasswordInput,
  type UpdateOwnContactInput,
} from "@/schemas/profile.schema";
import { createSession, deleteSession, getSession, type AuthSessionUser } from "@/lib/auth";
import { isSmtpConfigured, sendPasswordResetEmail } from "@/lib/email";
import { saveFile } from "@/lib/file-storage";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { logUserActivity } from "@/lib/user-activity";

export interface LoginResult {
  success: boolean;
  error?: string;
  fieldError?: { field: "username" | "password"; message: string };
  user?: AuthSessionUser;
}

export async function loginAction(
  data: LoginFormData,
  options?: { rememberMe?: boolean }
): Promise<LoginResult> {
  const parseResult = loginSchema.safeParse(data);
  if (!parseResult.success) {
    const issue = parseResult.error.issues[0];
    return {
      success: false,
      error: issue.message,
      fieldError: {
        field: (issue.path[0] as "username" | "password") || "username",
        message: issue.message,
      },
    };
  }

  const { username, password } = parseResult.data;
  const identifier = username.trim().toLowerCase();

  try {
    const user = await db.query.users.findFirst({
      where: (users, { or, eq, sql }) =>
        or(
          sql`LOWER(${users.email}) = ${identifier}`,
          sql`LOWER(${users.employeeId}) = ${identifier}`,
          identifier === "admin" ? eq(users.role, "admin") : undefined
        ),
    });

    if (!user) {
      return {
        success: false,
        error: "Account not found. Please check your username or Employee ID.",
        fieldError: {
          field: "username",
          message: "No account found matching this username or Employee ID.",
        },
      };
    }

    if (!user.isActive) {
      return {
        success: false,
        error: "This provincial account is inactive. Please contact the PGSO administrator.",
      };
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return {
        success: false,
        error: "Incorrect password. Please try again.",
        fieldError: {
          field: "password",
          message: "Incorrect password. Check your capital letters and try again.",
        },
      };
    }

    const sessionUser: AuthSessionUser = {
      id: user.id,
      employeeId: user.employeeId,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      capitolOffice: user.capitolOffice,
      isDriver: user.isDriver,
      isOfficeHead: user.isOfficeHead,
    };

    // Update lastActiveAt timestamp in database
    await db
      .update(schema.users)
      .set({ lastActiveAt: new Date() })
      .where(eq(schema.users.id, user.id));

    await logUserActivity({
      userId: user.id,
      module: "security",
      action: "SESSION_AUTHENTICATED",
      performedBy: user.fullName,
      targetEntity: "Provincial Capitol Management Console",
      details: "Signed in with verified credentials.",
      severity: "success",
    });

    await createSession(sessionUser, {
      rememberMe: Boolean(options?.rememberMe),
      rememberedIdentifier: username.trim(),
    });

    return {
      success: true,
      user: sessionUser,
    };
  } catch (error) {
    console.error("Login action database error:", error);
    return {
      success: false,
      error: "Database connection error. Please ensure the provincial server is reachable.",
    };
  }
}

import { setupAdminSchema, type SetupAdminFormData } from "@/schemas/setup-admin.schema";

export async function hasSuperAdminAction(): Promise<boolean> {
  await connection();
  try {
    const admin = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.role, "admin"),
    });
    return !!admin;
  } catch (error) {
    console.error("Error checking super admin existence:", error);
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }
    return false;
  }
}

export interface SetupAdminResult {
  success: boolean;
  error?: string;
  fieldError?: {
    field: keyof SetupAdminFormData;
    message: string;
  };
  user?: AuthSessionUser;
}

export async function setupInitialAdminAction(
  data: SetupAdminFormData
): Promise<SetupAdminResult> {
  const parseResult = setupAdminSchema.safeParse(data);
  if (!parseResult.success) {
    const issue = parseResult.error.issues[0];
    return {
      success: false,
      error: issue.message,
      fieldError: {
        field: (issue.path[0] as keyof SetupAdminFormData) || "fullName",
        message: issue.message,
      },
    };
  }

  const { fullName, employeeId, email, contactNumber, capitolOffice, password } =
    parseResult.data;

  try {
    // Ensure no admin already exists
    const existingAdmin = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.role, "admin"),
    });

    if (existingAdmin) {
      return {
        success: false,
        error: "A Super Administrator is already registered in the system. Please sign in.",
      };
    }

    // Check if duplicate employee ID or email
    const duplicateUser = await db.query.users.findFirst({
      where: (users, { or, eq }) =>
        or(
          eq(users.employeeId, employeeId.trim()),
          eq(users.email, email.trim().toLowerCase())
        ),
    });

    if (duplicateUser) {
      return {
        success: false,
        error: "An account with this Employee ID or Email already exists.",
      };
    }

    // Find or create default office
    const office = await db.query.offices.findFirst({
      where: (offices, { eq }) => eq(offices.officeName, capitolOffice.trim()),
    });

    let officeId = office ? office.id : null;
    if (!officeId) {
      const [insertOffice] = await db.insert(schema.offices).values({
        officeName: capitolOffice.trim(),
        shortCode: "PGSO",
        contactPerson: fullName.trim(),
        contactNumber: contactNumber.trim(),
        description: "Provincial General Services Office - Administrator",
      });
      officeId = (insertOffice as unknown as { insertId: number }).insertId || null;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const [insertResult] = await db.insert(schema.users).values({
      employeeId: employeeId.trim(),
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      contactNumber: contactNumber.trim(),
      officeId,
      capitolOffice: capitolOffice.trim(),
      position: "Provincial IT / System Administrator",
      role: "admin",
      isActive: true,
    });

    const sessionUser: AuthSessionUser = {
      id: (insertResult as unknown as { insertId: number }).insertId || 1,
      employeeId: employeeId.trim(),
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      role: "admin",
      capitolOffice: capitolOffice.trim(),
      isDriver: false,
      isOfficeHead: false,
    };

    await createSession(sessionUser);

    return {
      success: true,
      user: sessionUser,
    };
  } catch (error) {
    console.error("Error setting up super admin:", error);
    return {
      success: false,
      error: "Failed to initialize super admin account. Please check database connection.",
    };
  }
}

export async function logoutAction(): Promise<{ success: boolean }> {
  await deleteSession();
  return { success: true };
}

export async function getCurrentUserAction(): Promise<AuthSessionUser | null> {
  return getSession();
}

export async function updateOwnContactAction(input: UpdateOwnContactInput) {
  const session = await getSession();
  if (!session) {
    return { success: false as const, error: "Unauthorized session." };
  }

  const parsed = updateOwnContactSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Enter a valid contact number.",
    };
  }

  try {
    await db
      .update(schema.users)
      .set({
        contactNumber: parsed.data.contactNumber,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, session.id));

    await logUserActivity({
      userId: session.id,
      module: "users",
      action: "PROFILE_CONTACT_UPDATED",
      performedBy: session.fullName,
      targetEntity: `${session.fullName} (${session.employeeId})`,
      details: `Updated contact number to ${parsed.data.contactNumber}.`,
      severity: "info",
    });

    revalidatePath("/", "layout");
    revalidatePath("/dashboard");
    revalidatePath("/users");
    revalidatePath("/drivers");
    revalidatePath(`/drivers/${session.employeeId}`);
    revalidatePath("/ro/fleet");
    revalidatePath("/driver");
    revalidatePath("/driver/profile");
    revalidatePath(`/users/${session.employeeId}`);
    revalidatePath(`/users/${session.id}`);

    return {
      success: true as const,
      message: "Contact number updated.",
    };
  } catch (error) {
    console.error("Failed to update own contact number:", error);
    return {
      success: false as const,
      error: "Failed to save contact number. Please try again.",
    };
  }
}

export async function changeOwnPasswordAction(input: ChangeOwnPasswordInput): Promise<{
  success: boolean;
  message?: string;
  error?: string;
  fieldError?: {
    field: keyof ChangeOwnPasswordInput;
    message: string;
  };
}> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Unauthorized session. Please sign in again." };
  }

  const parsed = changeOwnPasswordSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const field = (firstIssue?.path[0] as keyof ChangeOwnPasswordInput) || "newPassword";
    return {
      success: false,
      error: firstIssue?.message || "Check your password fields and try again.",
      fieldError: {
        field,
        message: firstIssue?.message || "Invalid password input.",
      },
    };
  }

  try {
    const user = await db.query.users.findFirst({
      where: (users, { eq: eqOp }) => eqOp(users.id, session.id),
    });

    if (!user) {
      return { success: false, error: "Account record could not be found." };
    }

    const matchesCurrent = await bcrypt.compare(
      parsed.data.currentPassword,
      user.passwordHash
    );
    if (!matchesCurrent) {
      return {
        success: false,
        error: "Your current password is incorrect.",
        fieldError: {
          field: "currentPassword",
          message: "Incorrect current password. Check capital letters and try again.",
        },
      };
    }

    const nextHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await db
      .update(schema.users)
      .set({
        passwordHash: nextHash,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, session.id));

    await logUserActivity({
      userId: session.id,
      module: "security",
      action: "PASSWORD_CHANGED",
      performedBy: user.fullName,
      targetEntity: `${user.fullName} (${user.employeeId})`,
      details: "User changed their account password from Profile & Account Security settings.",
      severity: "success",
    });

    revalidatePath("/", "layout");
    revalidatePath(`/users/${user.employeeId}`);
    revalidatePath(`/users/${user.id}`);

    return {
      success: true,
      message: "Your account password has been updated.",
    };
  } catch (error) {
    console.error("Failed to update own password:", error);
    return {
      success: false,
      error: "Unable to update your password right now. Please try again.",
    };
  }
}

export async function uploadOwnAvatarAction(formData: FormData): Promise<{
  success: boolean;
  avatarUrl?: string | null;
  message?: string;
  error?: string;
}> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Unauthorized session. Please sign in again." };
  }

  const uploaded = formData.get("file");
  if (!(uploaded instanceof File)) {
    return { success: false, error: "Select an image file to upload." };
  }

  const metaCheck = avatarFileMetaSchema.safeParse({
    size: uploaded.size,
    mimeType: uploaded.type,
    fileName: uploaded.name,
  });

  if (!metaCheck.success) {
    return {
      success: false,
      error:
        metaCheck.error.issues[0]?.message ||
        "Please upload a JPG, PNG, or WEBP image up to 2 MB.",
    };
  }

  try {
    const buffer = Buffer.from(await uploaded.arrayBuffer());
    const stored = await saveFile({
      buffer,
      originalFilename: metaCheck.data.fileName,
      mimeType: metaCheck.data.mimeType,
      type: "images",
    });

    await db
      .update(schema.users)
      .set({
        avatarImageId: stored.id,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, session.id));

    await logUserActivity({
      userId: session.id,
      module: "users",
      action: "PROFILE_PICTURE_UPDATED",
      performedBy: session.fullName,
      targetEntity: `${session.fullName} (${session.employeeId})`,
      details: `Updated profile picture (${metaCheck.data.fileName}).`,
      severity: "info",
    });

    revalidatePath("/", "layout");
    revalidatePath("/dashboard");
    revalidatePath("/users");
    revalidatePath("/drivers");
    revalidatePath(`/drivers/${session.employeeId}`);
    revalidatePath("/ro/fleet");
    revalidatePath("/driver");
    revalidatePath("/driver/profile");
    revalidatePath(`/users/${session.employeeId}`);
    revalidatePath(`/users/${session.id}`);

    return {
      success: true,
      avatarUrl: getEncryptedFileUrl(stored.id, { scope: "user_avatar" }),
      message: "Profile picture updated.",
    };
  } catch (error) {
    console.error("Failed to upload profile picture:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to upload profile picture right now.",
    };
  }
}

export async function removeOwnAvatarAction(): Promise<{
  success: boolean;
  message?: string;
  error?: string;
}> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Unauthorized session. Please sign in again." };
  }

  try {
    await db
      .update(schema.users)
      .set({
        avatarImageId: null,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, session.id));

    await logUserActivity({
      userId: session.id,
      module: "users",
      action: "PROFILE_PICTURE_REMOVED",
      performedBy: session.fullName,
      targetEntity: `${session.fullName} (${session.employeeId})`,
      details: "Removed profile picture from account settings.",
      severity: "info",
    });

    revalidatePath("/", "layout");
    revalidatePath("/dashboard");
    revalidatePath("/users");
    revalidatePath("/drivers");
    revalidatePath(`/drivers/${session.employeeId}`);
    revalidatePath("/ro/fleet");
    revalidatePath("/driver");
    revalidatePath("/driver/profile");
    revalidatePath(`/users/${session.employeeId}`);
    revalidatePath(`/users/${session.id}`);

    return {
      success: true,
      message: "Profile picture removed.",
    };
  } catch (error) {
    console.error("Failed to remove profile picture:", error);
    return {
      success: false,
      error: "Unable to remove profile picture right now.",
    };
  }
}

const PASSWORD_RESET_EXPIRY_MINUTES = 30;

function hashResetToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function maskEmailAddress(email: string): string {
  const [localPart = "", domain = ""] = email.split("@");
  if (!domain) return email;
  const visible = localPart.slice(0, Math.min(2, localPart.length));
  return `${visible}${"*".repeat(Math.max(2, localPart.length - visible.length))}@${domain}`;
}

async function resolveAppOrigin(): Promise<string> {
  const configuredUrl = process.env.APP_URL?.trim();
  if (configuredUrl) {
    const cleaned = configuredUrl.replace(/\/+$/, "");
    if (/^https?:\/\//i.test(cleaned)) {
      return cleaned;
    }
    const isLocalHost =
      /^localhost(?::\d+)?$/i.test(cleaned) ||
      /^127\.0\.0\.1(?::\d+)?$/.test(cleaned) ||
      /^\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?$/.test(cleaned);
    return `${isLocalHost ? "http" : "https"}://${cleaned}`;
  }
  const headerList = await headers();
  const forwardedHost = headerList.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || headerList.get("host") || "localhost:3000";
  const forwardedProto = headerList.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const originHeader = headerList.get("origin") || "";
  const proto =
    forwardedProto || (originHeader.startsWith("https://") ? "https" : "http");
  return `${proto}://${host}`;
}

export interface RequestPasswordResetResult {
  success: boolean;
  maskedEmail?: string;
  expiresMinutes?: number;
  error?: string;
  fieldError?: {
    field: keyof ForgotPasswordFormData;
    message: string;
  };
}

export async function requestPasswordResetAction(
  input: ForgotPasswordFormData
): Promise<RequestPasswordResetResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      success: false,
      error: issue?.message || "Enter your Employee ID or email.",
      fieldError: {
        field: (issue?.path[0] as keyof ForgotPasswordFormData) || "identifier",
        message: issue?.message || "Enter your Employee ID or email.",
      },
    };
  }

  if (!(await isSmtpConfigured())) {
    return {
      success: false,
      error:
        "Gmail SMTP is not configured on the server yet. Configure the sender Gmail in Admin System Settings or ask PGSO System Admin for assistance.",
    };
  }

  const identifier = parsed.data.identifier.trim().toLowerCase();

  try {
    const user = await db.query.users.findFirst({
      where: (users, { or, sql }) =>
        or(
          sql`LOWER(${users.email}) = ${identifier}`,
          sql`LOWER(${users.employeeId}) = ${identifier}`
        ),
    });

    if (!user) {
      return {
        success: false,
        error: "No account found matching that Employee ID or email.",
        fieldError: {
          field: "identifier",
          message: "No account found matching this Employee ID or email.",
        },
      };
    }

    if (!user.isActive) {
      return {
        success: false,
        error:
          "This account is inactive. Please contact PGSO System Admin to reactivate it.",
      };
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashResetToken(rawToken);

    await db
      .update(schema.passwordResetTokens)
      .set({ usedAt: sql`NOW()` })
      .where(
        and(
          eq(schema.passwordResetTokens.userId, user.id),
          isNull(schema.passwordResetTokens.usedAt)
        )
      );

    const [inserted] = await db.insert(schema.passwordResetTokens).values({
      userId: user.id,
      tokenHash,
      expiresAt: sql`DATE_ADD(NOW(), INTERVAL ${PASSWORD_RESET_EXPIRY_MINUTES} MINUTE)`,
      remarks: parsed.data.remarks?.trim() || null,
    });

    const tokenId = (inserted as unknown as { insertId?: number }).insertId;
    const origin = await resolveAppOrigin();
    const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(rawToken)}`;

    try {
      await sendPasswordResetEmail({
        toEmail: user.email,
        fullName: user.fullName,
        employeeId: user.employeeId,
        resetUrl,
        expiresMinutes: PASSWORD_RESET_EXPIRY_MINUTES,
      });
    } catch (mailError) {
      console.error("Gmail SMTP password reset delivery failed:", mailError);
      if (tokenId) {
        await db
          .delete(schema.passwordResetTokens)
          .where(eq(schema.passwordResetTokens.id, tokenId));
      }
      return {
        success: false,
        error:
          "Unable to send the reset email via Gmail SMTP. Check the server Gmail credentials or internet connection and try again.",
      };
    }

    return {
      success: true,
      maskedEmail: maskEmailAddress(user.email),
      expiresMinutes: PASSWORD_RESET_EXPIRY_MINUTES,
    };
  } catch (error) {
    console.error("Password reset request error:", error);
    return {
      success: false,
      error: "Unable to process your password reset request right now.",
    };
  }
}

export interface VerifyResetTokenResult {
  valid: boolean;
  fullName?: string;
  employeeId?: string;
  reason?: string;
}

export async function verifyPasswordResetTokenAction(
  rawToken: string
): Promise<VerifyResetTokenResult> {
  const token = rawToken.trim();
  if (!token) {
    return {
      valid: false,
      reason: "This password reset link is incomplete or missing a token.",
    };
  }

  try {
    const tokenHash = hashResetToken(token);
    const rows = await db
      .select({
        id: schema.passwordResetTokens.id,
        usedAt: schema.passwordResetTokens.usedAt,
        isExpired: sql<number>`(${schema.passwordResetTokens.expiresAt} <= NOW())`,
        fullName: schema.users.fullName,
        employeeId: schema.users.employeeId,
        isActive: schema.users.isActive,
      })
      .from(schema.passwordResetTokens)
      .innerJoin(
        schema.users,
        eq(schema.passwordResetTokens.userId, schema.users.id)
      )
      .where(eq(schema.passwordResetTokens.tokenHash, tokenHash))
      .limit(1);

    const record = rows[0];

    if (!record) {
      return {
        valid: false,
        reason: "This password reset link is invalid. Please request a new one from the Login page.",
      };
    }

    if (record.usedAt) {
      return {
        valid: false,
        reason:
          "This password reset link has already been used. If you already updated your password, return to Sign In—otherwise request a new reset link.",
      };
    }

    if (Number(record.isExpired) === 1) {
      return {
        valid: false,
        reason: "This password reset link has expired. Please request a new link from the Login page.",
      };
    }

    if (!record.isActive) {
      return {
        valid: false,
        reason: "This account is inactive or unavailable. Please contact PGSO System Admin.",
      };
    }

    return {
      valid: true,
      fullName: record.fullName,
      employeeId: record.employeeId,
    };
  } catch (error) {
    console.error("Failed to verify reset token:", error);
    return {
      valid: false,
      reason: "Unable to verify this reset link right now. Please try again later.",
    };
  }
}

export async function resetPasswordWithTokenAction(
  input: ResetPasswordFormData
): Promise<{
  success: boolean;
  message?: string;
  error?: string;
  fieldError?: {
    field: keyof ResetPasswordFormData;
    message: string;
  };
}> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const field = (firstIssue?.path[0] as keyof ResetPasswordFormData) || "newPassword";
    return {
      success: false,
      error: firstIssue?.message || "Check your new password fields and try again.",
      fieldError: {
        field,
        message: firstIssue?.message || "Invalid password input.",
      },
    };
  }

  try {
    const tokenHash = hashResetToken(parsed.data.token.trim());
    const outcome = await db.transaction(async (tx) => {
      const rows = await tx
        .select({
          id: schema.passwordResetTokens.id,
          userId: schema.passwordResetTokens.userId,
          usedAt: schema.passwordResetTokens.usedAt,
          isExpired: sql<number>`(${schema.passwordResetTokens.expiresAt} <= NOW())`,
          isActive: schema.users.isActive,
          fullName: schema.users.fullName,
          employeeId: schema.users.employeeId,
        })
        .from(schema.passwordResetTokens)
        .innerJoin(
          schema.users,
          eq(schema.passwordResetTokens.userId, schema.users.id)
        )
        .where(eq(schema.passwordResetTokens.tokenHash, tokenHash))
        .limit(1);

      const record = rows[0];

      if (!record || record.usedAt) {
        return {
          ok: false as const,
          error: "This password reset link is invalid or has already been used.",
        };
      }

      if (Number(record.isExpired) === 1) {
        return {
          ok: false as const,
          error: "This password reset link has expired. Please request a new one.",
        };
      }

      if (!record.isActive) {
        return {
          ok: false as const,
          error: "This account is inactive. Please contact PGSO System Admin.",
        };
      }

      const nextHash = await bcrypt.hash(parsed.data.newPassword, 10);

      await tx
        .update(schema.users)
        .set({
          passwordHash: nextHash,
          updatedAt: sql`NOW()`,
        })
        .where(eq(schema.users.id, record.userId));

      await tx
        .update(schema.passwordResetTokens)
        .set({ usedAt: sql`NOW()` })
        .where(
          and(
            eq(schema.passwordResetTokens.userId, record.userId),
            isNull(schema.passwordResetTokens.usedAt)
          )
        );

      return {
        ok: true as const,
        userId: record.userId,
        fullName: record.fullName,
        employeeId: record.employeeId,
      };
    });

    if (!outcome.ok) {
      return { success: false, error: outcome.error };
    }

    await logUserActivity({
      userId: outcome.userId,
      module: "security",
      action: "PASSWORD_RESET_COMPLETED",
      performedBy: outcome.fullName,
      targetEntity: `${outcome.fullName} (${outcome.employeeId})`,
      details: "Account password was reset using a verified email reset link.",
      severity: "warning",
    });

    revalidatePath(`/users/${outcome.employeeId}`);
    revalidatePath(`/users/${outcome.userId}`);

    return {
      success: true,
      message: "Your password has been updated. You can now sign in.",
    };
  } catch (error) {
    console.error("Failed to reset password via token:", error);
    return {
      success: false,
      error: "Unable to reset your password right now. Please try again.",
    };
  }
}


