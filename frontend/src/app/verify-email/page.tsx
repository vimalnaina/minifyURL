import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthCard, Notice } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { verifyEmail } from "@/lib/api";
import { BackendError } from "@/lib/backend";

export const metadata: Metadata = { title: "Verify email · MinifyURL", robots: { index: false } };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  let message = "This verification link is invalid or has expired.";
  if (token) {
    try {
      const res = await verifyEmail(token);
      redirect(`/login?verified=1${res.email ? `&email=${encodeURIComponent(res.email)}` : ""}`);
    } catch (err) {
      if (!(err instanceof BackendError)) throw err; // includes the redirect above
      if (err.status >= 500) message = "We couldn't verify your email right now. Please try again in a moment.";
    }
  }
  return (
    <AuthCard title="Verify your email">
      <div className="space-y-4">
        <Notice tone="error">{message}</Notice>
        <p className="text-sm text-muted-foreground">
          Try signing in. If your email still isn&apos;t verified, you&apos;ll be offered a new link.
        </p>
        <Button asChild className="w-full">
          <Link href="/login">Go to sign in</Link>
        </Button>
      </div>
    </AuthCard>
  );
}
