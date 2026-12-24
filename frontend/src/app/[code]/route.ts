import { unstable_cache } from "next/cache";
import { after, NextResponse, userAgent, type NextRequest } from "next/server";

import { resolveLink, trackClick } from "@/lib/api";
import { BackendError } from "@/lib/backend";
import { clientIp } from "@/lib/request";
import { CODE_RE } from "@/lib/short-url";

/**
 * GET /<code>: the hot path of the system.
 *
 * Old flow: a page component fetched the backend and then redirected. Every
 * click cost a Vercel render plus a Lambda call plus a database read. There
 * was no caching, no analytics, and it crashed with a 500 when the backend
 * returned an error.
 *
 * New flow:
 *   1. Reject malformed codes before any network call.
 *   2. Resolve code -> URL through Vercel's Data Cache (tagged `link:<code>`,
 *      5 min TTL). Popular links skip AWS entirely. Editing, disabling or
 *      deleting a link calls revalidateTag(), so changes apply at once.
 *   3. Respond with a 302. A 301 would be cached by browsers for good, so
 *      later clicks would never reach us and could not be counted.
 *   4. after(): record the click once the response has been sent, so
 *      analytics add zero latency for the visitor.
 */

const RESOLVE_TTL_SECONDS = 300;

type Resolved = { status: "ok"; longUrl: string } | { status: "missing" } | { status: "disabled" };

function cachedResolve(code: string): Promise<Resolved> {
  return unstable_cache(
    async (): Promise<Resolved> => {
      try {
        const link = await resolveLink(code);
        return { status: "ok", longUrl: link.long_url };
      } catch (err) {
        if (err instanceof BackendError && err.status === 404) return { status: "missing" };
        if (err instanceof BackendError && err.status === 410) return { status: "disabled" };
        throw err; // 5xx and timeouts are not cached
      }
    },
    ["resolve", code],
    { revalidate: RESOLVE_TTL_SECONDS, tags: [`link:${code}`] }
  )();
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!CODE_RE.test(code)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  let resolved: Resolved;
  try {
    resolved = await cachedResolve(code);
  } catch (err) {
    console.error("resolve failed", code, err);
    return NextResponse.redirect(new URL("/unavailable?reason=error", request.url));
  }

  if (resolved.status !== "ok") {
    return NextResponse.redirect(new URL(`/unavailable?reason=${resolved.status}`, request.url));
  }

  const h = request.headers;
  const ua = userAgent(request);
  const click = {
    code,
    ip: clientIp(h),
    user_agent: h.get("user-agent"),
    referrer: h.get("referer"),
    // Vercel adds geo headers for free; locally they are simply absent.
    country: h.get("x-vercel-ip-country"),
    city: safeDecode(h.get("x-vercel-ip-city")),
    device: ua.device.type ?? "desktop",
    browser: ua.browser.name ?? null,
    os: ua.os.name ?? null,
  };
  after(async () => {
    try {
      await trackClick(click);
    } catch (err) {
      // Losing one click is acceptable; failing the redirect is not.
      console.error("click tracking failed", code, err);
    }
  });

  const res = NextResponse.redirect(resolved.longUrl, 302);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

function safeDecode(v: string | null): string | null {
  if (!v) return null;
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}
