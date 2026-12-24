import "server-only";

import { SignJWT } from "jose";

/**
 * Server-to-server client for the FastAPI backend on AWS.
 *
 * The browser never calls the backend. Server components, server actions and
 * route handlers call it from Vercel, each request signed with a JWT that
 * lives for 2 minutes. The secret is shared only by Vercel and the Lambda.
 * Why this design:
 *   - no CORS, and the backend URL is never exposed to the browser
 *   - the backend can trust the client IP we pass (it is inside a signed token)
 *   - NextAuth's session cookie never leaves this app
 */

export type Caller =
  | { typ: "service" }
  | { typ: "anon"; ip?: string | null }
  | { typ: "user"; userId: string; ip?: string | null };

export const SERVICE: Caller = { typ: "service" };

export class BackendError extends Error {
  constructor(
    public status: number,
    message: string,
    /** From the X-Error-Code header, e.g. "account_suspended". */
    public code: string | null = null
  ) {
    super(message);
    this.name = "BackendError";
  }

  /** The user's session is no longer valid (unknown user or banned): sign them out. */
  get endsSession(): boolean {
    return this.status === 401 || this.code === "account_suspended";
  }
}

let cachedKey: Uint8Array | null = null;

function config() {
  const url = process.env.BACKEND_API_URL;
  const secret = process.env.BACKEND_JWT_SECRET;
  if (!url || !secret) {
    throw new Error("BACKEND_API_URL and BACKEND_JWT_SECRET must be set");
  }
  cachedKey ??= new TextEncoder().encode(secret);
  return { baseUrl: url.replace(/\/+$/, ""), key: cachedKey };
}

async function mintToken(caller: Caller, key: Uint8Array): Promise<string> {
  const claims: Record<string, string> = { typ: caller.typ };
  if ("ip" in caller && caller.ip) claims.ip = caller.ip;
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(caller.typ === "user" ? caller.userId : caller.typ)
    .setIssuer("minifyurl-web")
    .setAudience("minifyurl-api")
    .setIssuedAt()
    .setExpirationTime("2m")
    .sign(key);
}

function errorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "detail" in data) {
    const detail = (data as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
    // FastAPI validation errors: [{ loc, msg, type }, ...]
    if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);
  }
  return fallback;
}

export async function backend<T>(
  path: string,
  caller: Caller,
  init: { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown; timeoutMs?: number } = {}
): Promise<T> {
  const { baseUrl, key } = config();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${await mintToken(caller, key)}`,
  };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`${baseUrl}${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    signal: AbortSignal.timeout(init.timeoutMs ?? 8000),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new BackendError(
      res.status,
      errorMessage(data, res.statusText || "Request failed"),
      res.headers.get("x-error-code")
    );
  }
  if (res.status === 202 || res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
