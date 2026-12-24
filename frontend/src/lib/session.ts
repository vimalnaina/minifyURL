import "server-only";

import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { BackendError } from "@/lib/backend";

/** For server components and actions: the signed-in user, or redirect to /login. */
export async function requireUser(callbackUrl = "/dashboard") {
  const session = await auth();
  if (!session?.user?.id) redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  return session.user;
}

/** Defense in depth: check the role here too, not only in middleware. The backend checks it again from the database. */
export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}

/**
 * Wrap backend calls in server components.
 *  - Session no longer valid (user banned or deleted): clear the cookie via /auth/suspended.
 *    Redirecting straight to /login would loop, because the cookie still looks signed in.
 *  - 403 (e.g. an admin was demoted after the cookie was issued): go to `onForbidden`.
 */
export async function guard<T>(promise: Promise<T>, onForbidden = "/dashboard"): Promise<T> {
  try {
    return await promise;
  } catch (err) {
    if (err instanceof BackendError) {
      if (err.endsSession) redirect("/auth/suspended");
      if (err.status === 403) redirect(onForbidden);
    }
    throw err;
  }
}
