import { building, dev } from "$app/env";
import {
  CONTACT_TO_EMAIL,
  SMTP_FROM,
  SMTP_HOST,
  SMTP_PASS,
  SMTP_PORT,
  SMTP_SECURE,
  SMTP_USER
} from "$app/env/private";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_URL } from "$app/env/public";
import nodemailer, { type Transporter } from "nodemailer";

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

let cachedTransporter: Transporter | null = null;
let shutdownRegistered = false;

function isSmtpConfigured(): boolean {
  return Boolean(SMTP_HOST.trim());
}

function getTransporter(): Transporter {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_SECURE,
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    auth: SMTP_USER
      ? {
          user: SMTP_USER,
          pass: SMTP_PASS
        }
      : undefined
  });

  if (!building && !shutdownRegistered) {
    shutdownRegistered = true;
    process.on("sveltekit:shutdown", () => {
      try {
        cachedTransporter?.close();
        cachedTransporter = null;
      } catch {
        // Ignore errors when closing idle SMTP pool on shutdown
      }
    });
  }

  return cachedTransporter;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  const siteName = escapeHtml(PUBLIC_SITE_NAME);
  const siteUrl = escapeHtml(PUBLIC_SITE_URL);

  return `<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${escapeHtml(title)}</title>
      </head>
      <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid
        #e2e8f0;border-radius:10px;overflow:hidden;">
          <tr>
            <td style="padding:20px 24px;background:#0f172a;color:#ffffff;font-size:18px;font-weight:700;">
              ${siteName}
            </td>
          </tr>
          <tr>
            <td style="padding:24px;font-size:15px;line-height:1.6;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
              Sent by <a href="${siteUrl}" style="color:#475569;">${siteName}</a>
            </td>
          </tr>
        </table>
      </body>
    </html>`;
}

export async function sendEmail(input: SendMailInput): Promise<void> {
  if (!isSmtpConfigured()) {
    if (dev) {
      console.info(
        `\n[Email:DevFallback] To: ${input.to}\nSubject: ${input.subject}\n${input.text}\n`
      );
      return;
    }
    throw new Error("SMTP_HOST is not configured in production environment.");
  }

  const transporter = getTransporter();
  await transporter.sendMail({
    from: SMTP_FROM,
    to: input.to,
    replyTo: input.replyTo,
    subject: input.subject,
    html: input.html,
    text: input.text
  });
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  url: string;
}): Promise<void> {
  const safeName = escapeHtml(params.name);
  const safeUrl = escapeHtml(params.url);
  const subject = `Verify your email — ${PUBLIC_SITE_NAME}`;

  const html = wrapEmailLayout(
    subject,
    `<p>Hi ${safeName},</p>
         <p>Confirm your email address to activate your editorial account on ${escapeHtml(PUBLIC_SITE_NAME)}:</p>
         <p style="margin:24px 0;">
           <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;">
             Verify Email Address
           </a>
         </p>
         <p style="font-size:13px;color:#64748b;">If the button doesn't work, paste this link into your browser:<br />${safeUrl}</p>`
  );

  const text = `Hi ${params.name},\n\nVerify your email address by visiting:\n${params.url}\n`;

  await sendEmail({ to: params.to, subject, html, text });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  url: string;
}): Promise<void> {
  const safeName = escapeHtml(params.name);
  const safeUrl = escapeHtml(params.url);
  const subject = `Reset your password — ${PUBLIC_SITE_NAME}`;

  const html = wrapEmailLayout(
    subject,
    `<p>Hi ${safeName},</p>
         <p>We received a request to reset your password. Click below to choose a new password:</p>
         <p style="margin:24px 0;">
           <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;">
             Reset Password
           </a>
         </p>
         <p style="font-size:13px;color:#64748b;">If you didn't request this, you can safely ignore this email. Link:<br />${safeUrl}</p>`
  );

  const text = `Hi ${params.name},\n\nReset your password by visiting:\n${params.url}\n`;

  await sendEmail({ to: params.to, subject, html, text });
}

export async function sendEditorialInviteEmail(params: {
  to: string;
  name: string;
  role: string;
  tempPassword: string;
  loginUrl: string;
}): Promise<void> {
  const safeName = escapeHtml(params.name);
  const safeRole = escapeHtml(params.role);
  const safePassword = escapeHtml(params.tempPassword);
  const safeUrl = escapeHtml(params.loginUrl);
  const subject = `Your editorial access to ${PUBLIC_SITE_NAME}`;

  const html = wrapEmailLayout(
    subject,
    `<p>Hi ${safeName},</p>
         <p>An administrator invited you as an <strong>${safeRole}</strong> on ${escapeHtml(PUBLIC_SITE_NAME)}.</p>
         <p><strong>Email:</strong> ${escapeHtml(params.to)}<br />
            <strong>Temporary Password:</strong> <code>${safePassword}</code></p>
         <p>After signing in, you will be prompted to set up an Authenticator App (2FA). Then replace this temporary password under <strong>Account</strong> (the user icon at the bottom of the sidebar).</p>
         <p style="margin:24px 0;">
           <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;">
             Sign In to Admin Panel
           </a>
         </p>`
  );

  const text = `Hi ${params.name},\n\nYou have been invited as ${params.role} on ${PUBLIC_SITE_NAME}.\nEmail: ${params.to}\nTemporary Password: ${params.tempPassword}\nAfter signing in and setting up 2FA, change this password under Account.\nSign in:
      ${params.loginUrl}\n`;

  await sendEmail({ to: params.to, subject, html, text });
}

export async function sendContactNotificationEmail(params: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const safeName = escapeHtml(params.name);
  const safeEmail = escapeHtml(params.email);
  const safeSubject = escapeHtml(params.subject);
  const safeMessage = escapeHtml(params.message).replaceAll("\n", "<br />");
  const subject = `[Contact] ${params.subject}`;

  const html = wrapEmailLayout(
    subject,
    `<p><strong>From:</strong> ${safeName} (${safeEmail})</p>
         <p><strong>Subject:</strong> ${safeSubject}</p>
         <hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;" />
         <p>${safeMessage}</p>`
  );

  const text = `From: ${params.name} <${params.email}>\nSubject: ${params.subject}\n\n${params.message}\n`;

  await sendEmail({
    to: CONTACT_TO_EMAIL,
    replyTo: params.email,
    subject,
    html,
    text
  });
}
