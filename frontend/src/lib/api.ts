import "server-only";

import { backend, SERVICE, type Caller } from "@/lib/backend";
import type { Link, LinkStats, Overview, Page, Role, User, UserStatus } from "@/lib/types";

const enc = encodeURIComponent;

function qs(params: Record<string, string | number | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== "") sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : "";
}

const asUser = (userId: string): Caller => ({ typ: "user", userId });

// ------------------------------------------------------------- service calls
export const resolveLink = (code: string) =>
  backend<{ code: string; long_url: string }>(`/v1/resolve/${enc(code)}`, SERVICE, { timeoutMs: 4000 });

export interface ClickPayload {
  code: string;
  ip?: string | null;
  user_agent?: string | null;
  referrer?: string | null;
  country?: string | null;
  city?: string | null;
  device?: string | null;
  browser?: string | null;
  os?: string | null;
}

export const trackClick = (click: ClickPayload) =>
  backend<void>("/v1/clicks", SERVICE, { method: "POST", body: click });

export const syncUser = (body: {
  provider: string;
  provider_account_id: string;
  email?: string | null;
  email_verified?: boolean;
  name?: string | null;
  image?: string | null;
}) => backend<User>("/v1/auth/sync", SERVICE, { method: "POST", body });

// Email/password. The backend returns one-time tokens; we email them (see lib/mail.ts).
export interface MailToken {
  token: string | null;
  email: string | null;
  name: string | null;
}

export const registerWithPassword = (body: { email: string; password: string; name?: string }) =>
  backend<MailToken>("/v1/auth/register", SERVICE, { method: "POST", body });

export const verifyEmail = (token: string) =>
  backend<MailToken>("/v1/auth/verify-email", SERVICE, { method: "POST", body: { token } });

export const resendVerification = (email: string) =>
  backend<MailToken>("/v1/auth/resend-verification", SERVICE, { method: "POST", body: { email } });

export const loginWithPassword = (body: { email: string; password: string; ip?: string | null }) =>
  backend<User>("/v1/auth/login", SERVICE, { method: "POST", body });

export const requestPasswordReset = (email: string) =>
  backend<MailToken>("/v1/auth/password-reset/request", SERVICE, { method: "POST", body: { email } });

export const confirmPasswordReset = (token: string, password: string) =>
  backend<MailToken>("/v1/auth/password-reset/confirm", SERVICE, { method: "POST", body: { token, password } });

// ------------------------------------------------------------- user calls
export const getMe = (userId: string) => backend<User>("/v1/me", asUser(userId), { timeoutMs: 3000 });

export const createLink = (
  caller: Caller,
  body: { long_url: string; custom_alias?: string; title?: string }
) => backend<Link>("/v1/links", caller, { method: "POST", body });

export const listMyLinks = (userId: string, cursor?: string | null) =>
  backend<Page<Link>>(`/v1/links${qs({ cursor, limit: 20 })}`, asUser(userId));

export const getLinkStats = (userId: string, code: string, days: number) =>
  backend<LinkStats>(`/v1/links/${enc(code)}/stats${qs({ days })}`, asUser(userId));

export const updateLink = (userId: string, code: string, body: { disabled?: boolean; title?: string }) =>
  backend<Link>(`/v1/links/${enc(code)}`, asUser(userId), { method: "PATCH", body });

export const deleteLink = (userId: string, code: string) =>
  backend<void>(`/v1/links/${enc(code)}`, asUser(userId), { method: "DELETE" });

// ------------------------------------------------------------- admin calls
export const adminOverview = (userId: string, days: number) =>
  backend<Overview>(`/v1/admin/overview${qs({ days })}`, asUser(userId));

export const adminListUsers = (userId: string, cursor?: string | null) =>
  backend<Page<User>>(`/v1/admin/users${qs({ cursor, limit: 25 })}`, asUser(userId));

export const adminUpdateUser = (userId: string, targetId: string, body: { role?: Role; status?: UserStatus }) =>
  backend<User>(`/v1/admin/users/${enc(targetId)}`, asUser(userId), { method: "PATCH", body });

export const adminListLinks = (userId: string, cursor?: string | null, code?: string | null) =>
  backend<Page<Link>>(`/v1/admin/links${qs({ cursor, code, limit: 25 })}`, asUser(userId));
