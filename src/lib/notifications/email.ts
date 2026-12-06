import nodemailer from "nodemailer";

export interface EmailSendResult {
  sent: boolean;
  status: "sent" | "failed" | "skipped";
  error?: string;
}

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

function createTransporter() {
  const port = Number(process.env.SMTP_PORT || "587");
  const secure = process.env.SMTP_SECURE === "true" || port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

function wrapEmailTemplate(title: string, badge: string, badgeColor: string, bodyHtml: string): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#F6F5FB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1B1630;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background:#FFFFFF;border-radius:20px;overflow:hidden;box-shadow:0 6px 24px rgba(46,18,120,0.08);">
          <tr>
            <td style="background:linear-gradient(135deg,#6332EB 0%,#421BA8 100%);padding:24px 28px;color:#FFFFFF;">
              <div style="font-size:20px;font-weight:700;letter-spacing:-0.3px;">Sitevo</div>
              <div style="font-size:12px;opacity:0.85;margin-top:2px;">Domain &amp; Uptime Monitoring</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <span style="display:inline-block;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:600;background:${badgeColor}18;color:${badgeColor};margin-bottom:14px;">${badge}</span>
              <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.3;color:#1B1630;">${title}</h1>
              ${bodyHtml}
              <div style="margin-top:24px;padding-top:20px;border-top:1px solid #EAE8F2;">
                <a href="${appUrl}" style="display:inline-block;padding:11px 22px;background:#6332EB;color:#FFFFFF;text-decoration:none;border-radius:12px;font-size:14px;font-weight:600;">Open Sitevo</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background:#F8F7FC;font-size:12px;color:#7D7993;">
              You received this automated notification from Sitevo. You can manage alert preferences inside Profile &rarr; Notifications.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  title: string;
  badge: string;
  badgeColor: string;
  bodyHtml: string;
  text: string;
}): Promise<EmailSendResult> {
  if (!isSmtpConfigured()) {
    return {
      sent: false,
      status: "failed",
      error: "SMTP email credentials are not configured in environment variables.",
    };
  }

  try {
    const transporter = createTransporter();
    const from = process.env.SMTP_FROM || `Sitevo Alerts <${process.env.SMTP_USER}>`;
    const html = wrapEmailTemplate(
      params.title,
      params.badge,
      params.badgeColor,
      params.bodyHtml
    );

    await transporter.sendMail({
      from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html,
    });

    return { sent: true, status: "sent" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown SMTP error";
    console.error("[Sitevo Email] Failed to send email:", message);
    return { sent: false, status: "failed", error: message };
  }
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  otp: string;
  resetUrl: string;
}): Promise<EmailSendResult> {
  return sendEmail({
    to: params.to,
    subject: "Sitevo Password Reset Code",
    title: "Reset Your Password",
    badge: "Security",
    badgeColor: "#6332EB",
    bodyHtml: `
      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#4B4660;">Hi ${params.name}, use the verification code below to reset your Sitevo password. This code expires in 15 minutes.</p>
      <div style="background:#F4F1FF;border:1px solid #D8CBFF;border-radius:14px;padding:16px;text-align:center;margin:16px 0;">
        <div style="font-size:12px;color:#6E6A85;text-transform:uppercase;letter-spacing:1px;">One-Time Verification Code</div>
        <div style="font-size:30px;font-weight:800;letter-spacing:6px;color:#5122D0;margin-top:4px;">${params.otp}</div>
      </div>
      <p style="margin:0;font-size:14px;color:#6E6A85;">Or click directly: <a href="${params.resetUrl}" style="color:#6332EB;font-weight:600;">Reset Password Link</a></p>
    `,
    text: `Hi ${params.name}, your Sitevo password reset code is: ${params.otp} (valid for 15 minutes). Or open: ${params.resetUrl}`,
  });
}
