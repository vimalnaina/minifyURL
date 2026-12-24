"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { headers } from "next/headers";

import { auth, signIn, signOut } from "@/auth";
import { adminUpdateUser, createLink, deleteLink, updateLink } from "@/lib/api";
import { BackendError, type Caller } from "@/lib/backend";
import { clientIp } from "@/lib/request";
import { safeCallbackPath } from "@/lib/short-url";
import type { ActionResult, Link, Role, User, UserStatus } from "@/lib/types";

// Server actions are public HTTP endpoints. Every one of them checks the
// session itself, and the backend authorizes each call again.

function failure(err: unknown): { ok: false; error: string } {
  if (err instanceof BackendError) {
    if (err.status >= 400 && err.status < 500) return { ok: false, error: err.message };
    console.error("backend error", err.status, err.message);
  } else {
    console.error(err);
  }
  return { ok: false, error: "Something went wrong. Please try again." };
}

async function requireUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function createShortLinkAction(input: {
  longUrl: string;
  customAlias?: string;
  title?: string;
}): Promise<ActionResult<Link>> {
  const session = await auth();
  const ip = clientIp(await headers());
  const caller: Caller = session?.user?.id ? { typ: "user", userId: session.user.id, ip } : { typ: "anon", ip };

  try {
    const link = await createLink(caller, {
      long_url: String(input.longUrl ?? "").trim(),
      custom_alias: input.customAlias?.trim() || undefined,
      title: input.title?.trim() || undefined,
    });
    // A visit before this code existed may have cached "missing" for it.
    revalidateTag(`link:${link.code}`);
    if (session) revalidatePath("/dashboard");
    return { ok: true, data: link };
  } catch (err) {
    return failure(err);
  }
}

export async function setLinkDisabledAction(code: string, disabled: boolean): Promise<ActionResult<Link>> {
  const userId = await requireUserId();
  if (!userId) return { ok: false, error: "Please sign in again." };
  try {
    const link = await updateLink(userId, code, { disabled });
    revalidateTag(`link:${code}`); // the redirect cache picks up the change at once
    revalidatePath("/dashboard");
    revalidatePath("/admin/links");
    return { ok: true, data: link };
  } catch (err) {
    return failure(err);
  }
}

export async function deleteLinkAction(code: string): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return { ok: false, error: "Please sign in again." };
  try {
    await deleteLink(userId, code);
    revalidateTag(`link:${code}`);
    revalidatePath("/dashboard");
    revalidatePath("/admin/links");
    return { ok: true, data: undefined };
  } catch (err) {
    return failure(err);
  }
}

export async function adminUpdateUserAction(
  targetId: string,
  patch: { role?: Role; status?: UserStatus }
): Promise<ActionResult<User>> {
  const userId = await requireUserId();
  if (!userId) return { ok: false, error: "Please sign in again." };
  try {
    const user = await adminUpdateUser(userId, targetId, patch);
    revalidatePath("/admin/users");
    return { ok: true, data: user };
  } catch (err) {
    return failure(err);
  }
}

export async function signInAction(provider: string, callbackUrl: string) {
  await signIn(provider, { redirectTo: safeCallbackPath(callbackUrl) });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
