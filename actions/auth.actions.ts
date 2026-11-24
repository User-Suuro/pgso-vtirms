"use server";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { checkDatabaseConnection } from "@/lib/db-health";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import { revalidatePath } from "next/cache";
import { loginSchema, type LoginFormData } from "@/schemas/login.schema";
import {
  changeOwnPasswordSchema,
  updateOwnContactSchema,
  type ChangeOwnPasswordInput,
  type UpdateOwnContactInput,
} from "@/schemas/profile.schema";
import { createSession, deleteSession, getSession, type AuthSessionUser } from "@/lib/auth";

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
      .set({ contactNumber: parsed.data.contactNumber })
      .where(eq(schema.users.id, session.id));

    revalidatePath("/", "layout");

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

    revalidatePath("/", "layout");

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


