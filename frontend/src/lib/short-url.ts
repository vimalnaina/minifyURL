// Short-link helpers that are safe on both server and client.
// NEXT_PUBLIC_DOMAIN_NAME may be set with or without a scheme ("minify.app" or "https://minify.app").

const RAW_DOMAIN = (process.env.NEXT_PUBLIC_DOMAIN_NAME ?? "").replace(/\/+$/, "");

export const SHORT_HOST = RAW_DOMAIN.replace(/^https?:\/\//, "");

/** Full URL to copy and share, e.g. https://minify.app/aB3xY9k */
export function shortUrl(code: string): string {
  const base = /^https?:\/\//.test(RAW_DOMAIN) ? RAW_DOMAIN : `https://${RAW_DOMAIN}`;
  return `${base}/${code}`;
}

/** Compact label for display, e.g. minify.app/aB3xY9k */
export function shortLabel(code: string): string {
  return `${SHORT_HOST}/${code}`;
}

/** Same rule the backend enforces, checked here to avoid a wasted backend call for junk paths. */
export const CODE_RE = /^[A-Za-z0-9_-]{3,32}$/;

/**
 * Reduce a callback URL to a same-site path. Prevents open redirects.
 * NextAuth middleware passes absolute URLs ("http://host/admin"), so we keep
 * only the path and query string, never the host.
 */
export function safeCallbackPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value) return fallback;
  try {
    const u = new URL(value, "http://placeholder.invalid");
    const path = u.pathname + u.search;
    return path.startsWith("/") && !path.startsWith("//") ? path : fallback;
  } catch {
    return fallback;
  }
}
