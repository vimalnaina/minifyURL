import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { auth, googleEnabled } from "@/auth";
import { AuthCard, Divider } from "@/components/auth/auth-card";
import { GoogleButton } from "@/components/auth/google-button";
import { SignupForm } from "@/components/auth/signup-form";
import { safeCallbackPath } from "@/lib/short-url";

export const metadata: Metadata = { title: "Create account · MinifyURL" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const callbackUrl = safeCallbackPath((await searchParams).callbackUrl);
  if ((await auth())?.user) redirect(callbackUrl);

  return (
    <AuthCard
      title="Create your account"
      subtitle="Free. Track clicks, countries and devices for every link."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-foreground hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {googleEnabled && (
        <>
          <GoogleButton callbackUrl={callbackUrl} />
          <Divider />
        </>
      )}
      <SignupForm />
    </AuthCard>
  );
}
