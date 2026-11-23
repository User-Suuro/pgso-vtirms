import "server-only";
import { cookies, headers } from "next/headers";
import crypto from "crypto";

const SESSION_COOKIE_NAME = "vtirms_session";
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

export async function createSession(user: AuthSessionUser): Promise<void> {
  const token = signSession(user);
  const cookieStore = await cookies();
  const useSecureCookie = await isHttpsRequest();

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: useSecureCookie,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

export async function getSession(): Promise<AuthSessionUser | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
  if (!sessionCookie?.value) {
    return null;
  }
  return verifySession(sessionCookie.value);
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
