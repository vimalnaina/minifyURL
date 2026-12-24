import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard, Notice } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/password-forms";

export const metadata: Metadata = { title: "Reset password · MinifyURL", robots: { index: false } };

// The token is only checked (and used up) when the form is submitted. Some
// email security scanners open links automatically, and checking on page load
// would let them burn the token before the user ever clicks.
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthCard
      title="Choose a new password"
      footer={
        <Link href="/login" className="font-medium text-foreground hover:underline">
          Back to sign in
        </Link>
      }
    >
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <Notice tone="error">
          This reset link is incomplete. <Link href="/forgot-password" className="underline">Request a new one</Link>.
        </Notice>
      )}
    </AuthCard>
  );
}
