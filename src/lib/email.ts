import { Resend } from "resend";

const DEFAULT_FROM = "Elev8 Fitness <onboarding@resend.dev>";

function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  return new Resend(apiKey);
}

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail({ to, subject, html, text }: SendEmailInput) {
  const resend = getResendClient();
  const from = process.env.EMAIL_FROM || DEFAULT_FROM;

  if (!resend) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        `[email] RESEND_API_KEY is not set. Skipping email "${subject}" to ${to}.`
      );
      return;
    }
    throw new Error("RESEND_API_KEY is not configured.");
  }

  const { error } = await resend.emails.send({
    from,
    to,
    subject,
    html,
    text,
  });

  if (error) {
    console.error("[email] Failed to send email via Resend:", error);
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        `[email][dev-fallback] Could not deliver "${subject}" to ${to} via Resend (likely onboarding@resend.dev sandbox limit). Email text:\n${text}`
      );
      return;
    }
    throw new Error("Failed to send email.");
  }
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  url: string;
}) {
  const { to, name, url } = params;
  const safeName = escapeHtml(name || "there");
  const safeUrl = escapeHtml(url);

  await sendEmail({
    to,
    subject: "Reset your Elev8 Fitness password",
    text: `Hi ${name || "there"},\n\nReset your password using the link below:\n${url}\n\nIf you didn't request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #111;">
        <h2>Reset your password</h2>
        <p>Hi ${safeName},</p>
        <p>Click the button below to choose a new password for your account:</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background:#111;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;display:inline-block;">
            Reset Password
          </a>
        </p>
        <p style="color:#555;font-size:13px;">If you didn't request this, you can safely ignore this email.</p>
      </div>
    `,
  });
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  url: string;
}) {
  const { to, name, url } = params;
  const safeName = escapeHtml(name || "there");
  const safeUrl = escapeHtml(url);

  await sendEmail({
    to,
    subject: "Verify your Elev8 Fitness email",
    text: `Hi ${name || "there"},\n\nPlease verify your email address using the link below:\n${url}\n\nIf you didn't create an account, you can safely ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #111;">
        <h2>Verify your email address</h2>
        <p>Hi ${safeName},</p>
        <p>Click the button below to verify your email address:</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background:#111;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;display:inline-block;">
            Verify Email
          </a>
        </p>
        <p style="color:#555;font-size:13px;">If you didn't create an account, you can safely ignore this email.</p>
      </div>
    `,
  });
}

export async function sendTwoFactorOtpEmail(params: {
  to: string;
  name: string;
  otp: string;
}) {
  const { to, name, otp } = params;
  const safeName = escapeHtml(name || "there");
  const safeOtp = escapeHtml(otp);

  await sendEmail({
    to,
    subject: "Your Elev8 Fitness verification code",
    text: `Hi ${name || "there"},\n\nYour two-factor verification code is: ${otp}\n\nThis code expires shortly. If you didn't try to sign in, change your password right away.`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #111;">
        <h2>Two-factor verification code</h2>
        <p>Hi ${safeName},</p>
        <p>Use this code to finish signing in:</p>
        <p style="font-size:28px;font-weight:bold;letter-spacing:4px;margin:20px 0;">${safeOtp}</p>
        <p style="color:#555;font-size:13px;">If you didn't try to sign in, please change your password right away.</p>
      </div>
    `,
  });
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
