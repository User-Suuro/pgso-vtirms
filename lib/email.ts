import "server-only";
import nodemailer from "nodemailer";

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export function getSmtpConfig(): SmtpConfig | null {
  const user = process.env.SMTP_USER?.trim() || "";
  const rawPass = process.env.SMTP_PASS?.trim() || "";
  const pass = rawPass.replace(/\s+/g, "");

  if (!user || !pass) {
    return null;
  }

  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || "465");
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === "true"
    : port === 465;
  const from = process.env.SMTP_FROM?.trim() || `PGSO-VTIRMS <${user}>`;

  return { host, port, secure, user, pass, from };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig() !== null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface SendPasswordResetEmailParams {
  toEmail: string;
  fullName: string;
  employeeId: string;
  resetUrl: string;
  expiresMinutes: number;
}

/**
 * Sends a time-limited password reset email via configured SMTP (Gmail by default).
 */
export async function sendPasswordResetEmail({
  toEmail,
  fullName,
  employeeId,
  resetUrl,
  expiresMinutes,
}: SendPasswordResetEmailParams): Promise<void> {
  const config = getSmtpConfig();
  if (!config) {
    throw new Error(
      "Gmail SMTP is not configured on this server (missing SMTP_USER or SMTP_PASS)."
    );
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  const safeName = escapeHtml(fullName);
  const safeEmployeeId = escapeHtml(employeeId);
  const safeUrl = escapeHtml(resetUrl);

  const subject = `PGSO-VTIRMS Password Reset (${employeeId})`;

  const text = [
    `Hello ${fullName},`,
    "",
    `We received a request to reset your PGSO-VTIRMS password for account ${employeeId}.`,
    "",
    `Open this link within ${expiresMinutes} minutes to set a new password:`,
    resetUrl,
    "",
    "If you did not request a password reset, you can safely ignore this email.",
    "",
    "Provincial General Services Office · Camarines Norte",
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #f8fafc; padding: 24px; color: #0f172a;">
      <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background: #1e3a8a; color: #ffffff; padding: 18px 24px;">
          <div style="font-size: 16px; font-weight: 700;">PGSO-VTIRMS Password Reset</div>
          <div style="font-size: 12px; opacity: 0.85; margin-top: 2px;">Provincial Government of Camarines Norte</div>
        </div>
        <div style="padding: 24px; font-size: 14px; line-height: 1.6;">
          <p style="margin: 0 0 12px;">Hello <strong>${safeName}</strong>,</p>
          <p style="margin: 0 0 16px; color: #334155;">
            We received a request to reset the password for your PGSO-VTIRMS account (<strong>${safeEmployeeId}</strong>).
          </p>
          <div style="margin: 24px 0; text-align: center;">
            <a href="${safeUrl}" style="display: inline-block; background-color: #1e3a8a; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 24px; border-radius: 8px;">
              Reset Password
            </a>
          </div>
          <p style="margin: 0 0 12px; font-size: 13px; color: #475569;">
            This link will expire in <strong>${expiresMinutes} minutes</strong> and can only be used once.
          </p>
          <p style="margin: 0 0 12px; font-size: 12px; color: #64748b; word-break: break-all;">
            If the button above does not work, copy and paste this link into your browser:<br />
            <a href="${safeUrl}" style="color: #1e3a8a;">${safeUrl}</a>
          </p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="margin: 0; font-size: 12px; color: #64748b;">
            If you did not request a password reset, you can safely ignore this email—your current password will remain unchanged.
          </p>
        </div>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: config.from,
    to: toEmail,
    subject,
    text,
    html,
  });
}
