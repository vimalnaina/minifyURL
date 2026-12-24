import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { signInAction } from "@/app/actions";
import { auth, enabledProviders } from "@/auth";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { safeCallbackPath } from "@/lib/short-url";

export const metadata: Metadata = { title: "Sign in · MinifyURL" };

const ERRORS: Record<string, string> = {
  AccessDenied: "Your account has been suspended or access was denied.",
  OAuthAccountNotLinked: "This email is already used with another sign-in method.",
  Configuration: "Sign-in is temporarily unavailable. Please try again later.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const params = await searchParams;
  const callbackUrl = safeCallbackPath(params.callbackUrl);
  const error = params.error;
  const session = await auth();
  if (session?.user) redirect(callbackUrl);

  return (
    <main className="relative min-h-screen flex items-center justify-center px-4">
      <div className="bg-grid pointer-events-none absolute inset-0 -z-10 opacity-60" />
      <div className="w-full max-w-sm space-y-6 rounded-2xl border bg-card p-8 shadow-xl shadow-primary/5">
        <div className="text-center space-y-2">
          <Logo className="justify-center" />
          <h1 className="text-lg font-semibold">Sign in to track your links</h1>
          <p className="text-sm text-muted-foreground">See clicks, countries, referrers and devices for every link you create.</p>
        </div>

        {error && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {ERRORS[error] ?? "Sign-in failed. Please try again."}
          </p>
        )}

        <div className="space-y-2">
          {enabledProviders.length === 0 && (
            <p className="text-sm text-muted-foreground text-center">
              No sign-in providers are configured. Set AUTH_GITHUB_ID/SECRET or AUTH_GOOGLE_ID/SECRET.
            </p>
          )}
          {enabledProviders.map((p) => (
            <form key={p.id} action={signInAction.bind(null, p.id, callbackUrl)}>
              <Button type="submit" variant="outline" className="w-full h-11">
                Continue with {p.name}
              </Button>
            </form>
          ))}
        </div>
      </div>
    </main>
  );
}
