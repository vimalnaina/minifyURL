"use client";

import { useActionState, useState, useTransition } from "react";
import { MailCheck } from "lucide-react";

import { resendVerificationAction, signUpAction, type FormState } from "@/app/auth-actions";
import { Field, PasswordInput, SubmitButton } from "@/components/auth/fields";
import { Notice } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CheckInbox({ email, onResend }: { email: string; onResend?: () => Promise<void> }) {
  const [pending, start] = useTransition();
  const [again, setAgain] = useState(false);
  return (
    <div className="space-y-4 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <MailCheck className="h-6 w-6" />
      </div>
      <p className="text-sm text-muted-foreground">
        We sent a link to <strong className="text-foreground">{email}</strong>. Open it to continue. It may take a minute,
        and check your spam folder too.
      </p>
      {onResend && (
        <Button
          variant="outline"
          size="sm"
          disabled={pending || again}
          onClick={() => start(async () => { await onResend(); setAgain(true); })}
        >
          {again ? "Sent again" : pending ? "Sending…" : "Resend email"}
        </Button>
      )}
    </div>
  );
}

export function SignupForm() {
  const [state, action] = useActionState(signUpAction, {} as FormState);

  if (state.sentTo) {
    const email = state.sentTo;
    return <CheckInbox email={email} onResend={async () => { await resendVerificationAction(email); }} />;
  }

  return (
    <form action={action} className="space-y-4">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label="Name">
        <Input name="name" defaultValue={state.values?.name} autoComplete="name" maxLength={120} className="h-10" placeholder="Optional" />
      </Field>
      <Field label="Email">
        <Input name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} className="h-10" />
      </Field>
      <Field label="Password">
        <PasswordInput name="password" autoComplete="new-password" required minLength={8} maxLength={128} placeholder="At least 8 characters" />
      </Field>
      <Field label="Confirm password">
        <PasswordInput name="confirm" autoComplete="new-password" required minLength={8} maxLength={128} />
      </Field>
      <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
    </form>
  );
}
