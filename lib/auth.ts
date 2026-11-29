import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import crypto from "crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";

const SESSION_COOKIE_NAME = "vtirms_session";
const REMEMBER_USER_COOKIE_NAME = "vtirms_remember_user";
const SESSION_SECRET =
  process.env.SESSION_SECRET || "pgso-vtirms-secure-session-key-camarines-norte-2026";

export interface AuthSessionUser {
  id: number;
  employeeId: string;
  fullName: string;
  email: string;
  role: "admin" | "ro" | "ttp" | "irp" | "driver" | "go";
  capitolOffice: string;
  isDriver?: boolean;
  isOfficeHead?: boolean;
}

function signSession(data: AuthSessionUser): string {
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

function verifySession(token: string): AuthSessionUser | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payload, signature] = parts;
    const expectedSignature = crypto
      .createHmac("sha256", SESSION_SECRET)
      .update(payload)
      .digest("base64url");

    if (
      signature.length === expectedSignature.length &&
      crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))
    ) {
      const json = Buffer.from(payload, "base64url").toString("utf8");
      return JSON.parse(json) as AuthSessionUser;
    }
    return null;
  } catch {
    return null;
  }
}

async function isHttpsRequest(): Promise<boolean> {
  if (process.env.FORCE_SECURE_COOKIES === "true") {
    return true;
  }
  const headerList = await headers();
  const forwardedProto = headerList.get("x-forwarded-proto") || "";
  const origin = headerList.get("origin") || headerList.get("referer") || "";
  return forwardedProto.includes("https") || origin.startsWith("https://");
}

export async function createSession(
  user: AuthSessionUser,
  options?: { rememberMe?: boolean; rememberedIdentifier?: string }
): Promise<void> {
  const token = signSession(user);
  const cookieStore = await cookies();
  const useSecureCookie = await isHttpsRequest();
  const rememberMe = Boolean(options?.rememberMe);

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: useSecureCookie,
    sameSite: "lax",
    path: "/",
    ...(rememberMe ? { maxAge: 60 * 60 * 24 * 30 } : {}),
  });

  if (rememberMe && options?.rememberedIdentifier?.trim()) {
    cookieStore.set(REMEMBER_USER_COOKIE_NAME, options.rememberedIdentifier.trim(), {
      httpOnly: true,
      secure: useSecureCookie,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  } else if (options && !rememberMe) {
    cookieStore.set(REMEMBER_USER_COOKIE_NAME, "", {
      httpOnly: true,
      secure: useSecureCookie,
      sameSite: "lax",
      path: "/",
      expires: new Date(0),
      maxAge: 0,
    });
    cookieStore.delete(REMEMBER_USER_COOKIE_NAME);
  }
}

export async function getRememberedLoginIdentifier(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get(REMEMBER_USER_COOKIE_NAME)?.value?.trim() || "";
}

const fetchActiveSessionUser = cache(
  async (
    userId: number
  ): Promise<{ user: AuthSessionUser | null; reason: "active" | "deactivated" | "missing" | "error" }> => {
    try {
      const [dbUser] = await db
        .select({
          id: schema.users.id,
          employeeId: schema.users.employeeId,
          fullName: schema.users.fullName,
          email: schema.users.email,
          role: schema.users.role,
          capitolOffice: schema.users.capitolOffice,
          isDriver: schema.users.isDriver,
          isOfficeHead: schema.users.isOfficeHead,
          isActive: schema.users.isActive,
        })
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .limit(1);

      if (!dbUser) {
        return { user: null, reason: "missing" };
      }
      if (!dbUser.isActive) {
        return { user: null, reason: "deactivated" };
      }

      return {
        reason: "active",
        user: {
          id: dbUser.id,
          employeeId: dbUser.employeeId,
          fullName: dbUser.fullName,
          email: dbUser.email,
          role: dbUser.role,
          capitolOffice: dbUser.capitolOffice,
          isDriver: dbUser.isDriver,
          isOfficeHead: dbUser.isOfficeHead,
        },
      };
    } catch (error) {
      console.error("Failed to verify active user session:", error);
      return { user: null, reason: "error" };
    }
  }
);

export async function getSessionStatus(): Promise<{
  user: AuthSessionUser | null;
  reason: "active" | "unauthenticated" | "deactivated" | "missing" | "error";
}> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
  if (!sessionCookie?.value) {
    return { user: null, reason: "unauthenticated" };
  }
  const cookieUser = verifySession(sessionCookie.value);
  if (!cookieUser) {
    return { user: null, reason: "unauthenticated" };
  }
  return fetchActiveSessionUser(cookieUser.id);
}

export async function getSession(): Promise<AuthSessionUser | null> {
  const status = await getSessionStatus();
  return status.user;
}

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    expires: new Date(0),
    maxAge: 0,
  });
  cookieStore.delete(SESSION_COOKIE_NAME);
}
