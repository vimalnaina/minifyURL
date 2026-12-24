"use client";

import { useActionState } from "react";

import { forgotPasswordAction, resetPasswordAction, type FormState } from "@/app/auth-actions";
import { Field, PasswordInput, SubmitButton } from "@/components/auth/fields";
import { Notice } from "@/components/auth/auth-card";
import { CheckInbox } from "@/components/auth/signup-form";
import { Input } from "@/components/ui/input";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, {} as FormState);
  if (state.sentTo) return <CheckInbox email={state.sentTo} />;
  return (
    <form action={action} className="space-y-4">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label="Email">
        <Input name="email" type="email" autoComplete="email" required className="h-10" />
      </Field>
      <SubmitButton pendingText="Sending…">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, {} as FormState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label="New password">
        <PasswordInput name="password" autoComplete="new-password" required minLength={8} maxLength={128} placeholder="At least 8 characters" />
      </Field>
      <Field label="Confirm new password">
        <PasswordInput name="confirm" autoComplete="new-password" required minLength={8} maxLength={128} />
      </Field>
      <SubmitButton pendingText="Saving…">Set new password</SubmitButton>
    </form>
  );
}
