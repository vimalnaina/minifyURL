import "server-only";

/**
 * Transactional email through MailCraft (https://mailcraft.tech).
 *
 * Env (Vercel → Settings → Environment Variables):
 *   MAILCRAFT_API_KEY   required
 *   MAIL_FROM           sender, default notifications@vimalnaina.com
 *   APP_URL             base URL for links in emails, e.g. https://minify-url.vimalnaina.com
 *   MAIL_LOG_ONLY=1     local production builds only: log links instead of sending
 *
 * Links are built from APP_URL and NEVER from the request's Host header.
 * Otherwise an attacker could request a reset for your email with a forged
 * Host, and the link in your inbox would send your token to their site
 * ("password reset poisoning").
 */

const API_URL = "https://api.mailcraft.tech/api/send-email";

export function appUrl(path: string): string {
  const base = (process.env.APP_URL || process.env.NEXT_PUBLIC_DOMAIN_NAME || "http://localhost:3000").replace(/\/+$/, "");
  const withScheme = /^https?:\/\//.test(base) ? base : `https://${base}`;
  return `${withScheme}${path}`;
}

async function send(to: string, subject: string, html: string): Promise<void> {
  const apiKey = process.env.MAILCRAFT_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV !== "production" || process.env.MAIL_LOG_ONLY === "1") {
      // Local development (or a local `next start` with MAIL_LOG_ONLY=1): print the link instead of sending.
      console.info(`\n[mail] to=${to} subject="${subject}"\n${html.match(/href="([^"]+)"/)?.[1] ?? ""}\n`);
      return;
    }
    throw new Error("MAILCRAFT_API_KEY is not set");
  }
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": apiKey },
    body: JSON.stringify({ from: process.env.MAIL_FROM || "notifications@vimalnaina.com", to, subject, html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`MailCraft responded ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Minimal, email-client-safe layout: tables and inline styles only. */
function layout({ heading, body, cta, url, footnote }: { heading: string; body: string; cta: string; url: string; footnote: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;padding:32px">
<tr><td style="font-size:18px;font-weight:600;padding-bottom:24px"><span style="display:inline-block;width:28px;height:28px;border-radius:8px;background:#4f46e5;color:#fff;text-align:center;line-height:28px;font-size:14px;vertical-align:middle">&gt;&lt;</span>&nbsp; minify<span style="color:#71717a">url</span></td></tr>
<tr><td style="font-size:20px;font-weight:600;padding-bottom:12px">${heading}</td></tr>
<tr><td style="font-size:15px;line-height:24px;color:#3f3f46;padding-bottom:24px">${body}</td></tr>
<tr><td style="padding-bottom:24px"><a href="${url}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px">${cta}</a></td></tr>
<tr><td style="font-size:13px;line-height:20px;color:#71717a">${footnote}<br><br>If the button doesn't work, paste this link into your browser:<br><a href="${url}" style="color:#4f46e5;word-break:break-all">${url}</a></td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendVerificationEmail(to: string, name: string | null, token: string) {
  const url = appUrl(`/verify-email?token=${encodeURIComponent(token)}`);
  await send(
    to,
    "Verify your email for MinifyURL",
    layout({
      heading: `Welcome${name ? `, ${escapeHtml(name)}` : ""}!`,
      body: "Confirm your email address to finish creating your MinifyURL account.",
      cta: "Verify email",
      url,
      footnote: "This link expires in 24 hours. If you didn't sign up, you can ignore this email.",
    })
  );
}

export async function sendPasswordResetEmail(to: string, name: string | null, token: string) {
  const url = appUrl(`/reset-password?token=${encodeURIComponent(token)}`);
  await send(
    to,
    "Reset your MinifyURL password",
    layout({
      heading: "Reset your password",
      body: `${name ? `Hi ${escapeHtml(name)}, s` : "S"}omeone (hopefully you) asked to reset the password for this account.`,
      cta: "Choose a new password",
      url,
      footnote: "This link expires in 1 hour and can be used once. If you didn't ask for this, ignore this email: your password stays the same.",
    })
  );
}
