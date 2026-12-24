import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { auth, googleEnabled } from "@/auth";
import { AuthCard, Divider, Notice } from "@/components/auth/auth-card";
import { GoogleButton } from "@/components/auth/google-button";
import { LoginForm } from "@/components/auth/login-form";
import { safeCallbackPath } from "@/lib/short-url";

export const metadata: Metadata = { title: "Sign in · MinifyURL" };

const ERRORS: Record<string, string> = {
  AccessDenied: "Your account has been suspended or access was denied.",
  OAuthAccountNotLinked: "This email is already used with another sign-in method.",
  Configuration: "Sign-in is temporarily unavailable. Please try again later.",
};

type Search = { callbackUrl?: string; error?: string; verified?: string; reset?: string; email?: string };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const callbackUrl = safeCallbackPath(params.callbackUrl);
  if ((await auth())?.user) redirect(callbackUrl);

  // A failed credentials attempt shows its error inside the form; these come from redirects.
  const error = params.error && params.error !== "CredentialsSignin" ? ERRORS[params.error] ?? "Sign-in failed. Please try again." : null;

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to track your links."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href={`/signup${params.callbackUrl ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : ""}`} className="font-medium text-foreground hover:underline">
            Sign up
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        {params.verified && <Notice tone="success">Email verified. You can sign in now.</Notice>}
        {params.reset && <Notice tone="success">Password updated. Sign in with your new password.</Notice>}
      </div>
      {googleEnabled && (
        <>
          <div className="mt-4">
            <GoogleButton callbackUrl={callbackUrl} />
          </div>
          <Divider />
        </>
      )}
      <LoginForm callbackUrl={callbackUrl} defaultEmail={params.email ?? ""} />
    </AuthCard>
  );
}
