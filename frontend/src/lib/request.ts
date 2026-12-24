import "server-only";

/** Client IP as seen by Vercel. Vercel overwrites x-forwarded-for, so clients cannot spoof it there. */
export function clientIp(h: Headers): string | null {
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim() || null;
  return h.get("x-real-ip");
}
