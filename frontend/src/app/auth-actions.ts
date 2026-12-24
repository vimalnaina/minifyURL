"use server";

import { CredentialsSignin, AuthError } from "next-auth";
import { redirect } from "next/navigation";

import { signIn } from "@/auth";
import {
  confirmPasswordReset,
  registerWithPassword,
  requestPasswordReset,
  resendVerification,
} from "@/lib/api";
import { BackendError } from "@/lib/backend";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/lib/mail";
import { safeCallbackPath } from "@/lib/short-url";

export interface FormState {
  error?: string;
  /** Set after a sign-up or resend: show "check your inbox for <email>". */
  sentTo?: string;
  /** Sign-in failed because the email isn't verified yet: offer to resend the link. */
  unverifiedEmail?: string;
  /** Echoed back so a failed submit keeps what the user typed (React resets forms after an action). */
  values?: { email?: string; name?: string };
}

const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

function passwordProblem(password: string, confirm: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 128) return "Password must be at most 128 characters.";
  if (password !== confirm) return "Passwords don't match.";
  return null;
}

function backendMessage(err: unknown, fallback: string): string {
  if (err instanceof BackendError && err.status >= 400 && err.status < 500) return err.message;
  console.error(err);
  return fallback;
}

export async function credentialsSignInAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").trim();
  const fail = (s: FormState): FormState => ({ ...s, values: { email } });
  try {
    await signIn("credentials", {
      email,
      password: str(fd, "password"),
      redirectTo: safeCallbackPath(str(fd, "callbackUrl")),
    });
    return {};
  } catch (err) {
    if (err instanceof CredentialsSignin) {
      switch (err.code) {
        case "email_unverified":
          return fail({ error: "Please verify your email first.", unverifiedEmail: email });
        case "suspended":
          return fail({ error: "This account has been suspended." });
        case "rate_limited":
          return fail({ error: "Too many attempts. Please wait a few minutes and try again." });
        default:
          return fail({ error: "Invalid email or password." });
      }
    }
    if (err instanceof AuthError) return fail({ error: "Sign-in failed. Please try again." });
    throw err; // the successful sign-in redirect (NEXT_REDIRECT) must propagate
  }
}

export async function signUpAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const password = str(fd, "password");
  const values = { email: str(fd, "email").trim(), name: str(fd, "name").trim() };
  const problem = passwordProblem(password, str(fd, "confirm"));
  if (problem) return { error: problem, values };
  try {
    const res = await registerWithPassword({ email: values.email, password, name: values.name || undefined });
    if (res.token && res.email) await sendVerificationEmail(res.email, res.name, res.token);
    return { sentTo: res.email ?? values.email };
  } catch (err) {
    return { error: backendMessage(err, "Couldn't create your account. Please try again."), values };
  }
}

export async function resendVerificationAction(email: string): Promise<FormState> {
  try {
    const res = await resendVerification(email);
    if (res.token && res.email) await sendVerificationEmail(res.email, res.name, res.token);
  } catch (err) {
    console.error(err);
  }
  // Same answer whether or not the address exists: no account enumeration.
  return { sentTo: email };
}

export async function forgotPasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").trim();
  if (!email) return { error: "Enter your email address." };
  try {
    const res = await requestPasswordReset(email);
    if (res.token && res.email) await sendPasswordResetEmail(res.email, res.name, res.token);
  } catch (err) {
    console.error(err);
  }
  return { sentTo: email }; // always the same message, whether or not the account exists
}

export async function resetPasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const password = str(fd, "password");
  const problem = passwordProblem(password, str(fd, "confirm"));
  if (problem) return { error: problem };
  try {
    await confirmPasswordReset(str(fd, "token"), password);
  } catch (err) {
    return { error: backendMessage(err, "Couldn't reset your password. Please try again.") };
  }
  redirect("/login?reset=1");
}
