import nodemailer, { type SendMailOptions } from "nodemailer";

type NotificationResult = "sent" | "disabled" | "failed";
const DEFAULT_FROM = "shop@example.com";

export function buildNotificationOptions({ to, subject, text, html, replyTo }: { to: string; subject: string; text: string; html?: string; replyTo?: string | null }): SendMailOptions {
  return {
    from: process.env.SMTP_FROM?.trim() || DEFAULT_FROM,
    to,
    subject,
    text,
    ...(html ? { html } : {}),
    ...(replyTo ? { replyTo } : {}),
  };
}

export async function sendAdminNotification({ to, subject, text, html, replyTo }: { to: string; subject: string; text: string; html?: string; replyTo?: string | null }): Promise<NotificationResult> {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD) {
    console.info("Email notification skipped: SMTP is not fully configured.");
    return "disabled";
  }
  try {
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT),
      secure: SMTP_SECURE === "true",
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
    });
    await transporter.sendMail(buildNotificationOptions({ to, subject, text, html, replyTo }));
    return "sent";
  } catch (error) {
    console.error("Email notification failed after the record was stored.", error);
    return "failed";
  }
}
