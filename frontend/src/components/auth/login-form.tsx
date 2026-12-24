"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";

import { credentialsSignInAction, resendVerificationAction, type FormState } from "@/app/auth-actions";
import { Field, PasswordInput, SubmitButton } from "@/components/auth/fields";
import { Notice } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm({ callbackUrl, defaultEmail = "" }: { callbackUrl: string; defaultEmail?: string }) {
  const [state, action] = useActionState(credentialsSignInAction, {} as FormState);
  const [resent, setResent] = useState<string | null>(null);
  const [resending, startResend] = useTransition();

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.unverifiedEmail && (
        <div className="rounded-md border p-3 text-sm">
          {resent ? (
            <p>We sent a new verification link to <strong>{resent}</strong>.</p>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Didn&apos;t get the email?</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={resending}
                onClick={() =>
                  startResend(async () => {
                    const r = await resendVerificationAction(state.unverifiedEmail!);
                    setResent(r.sentTo ?? state.unverifiedEmail!);
                  })
                }
              >
                {resending ? "Sending…" : "Resend link"}
              </Button>
            </div>
          )}
        </div>
      )}
      <Field label="Email">
        <Input name="email" type="email" autoComplete="email" required defaultValue={state.values?.email ?? defaultEmail} className="h-10" />
      </Field>
      <Field
        label="Password"
        hint={
          <Link href="/forgot-password" className="text-xs font-normal text-muted-foreground hover:text-foreground">
            Forgot password?
          </Link>
        }
      >
        <PasswordInput name="password" autoComplete="current-password" required />
      </Field>
      <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
    </form>
  );
}
