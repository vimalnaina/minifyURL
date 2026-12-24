import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Link unavailable · MinifyURL", robots: { index: false } };

const MESSAGES: Record<string, { title: string; body: string }> = {
  missing: { title: "This link doesn't exist", body: "Check the address for typos, or ask the sender for a new link." },
  disabled: { title: "This link has been disabled", body: "Its owner or a moderator turned it off." },
  error: { title: "Something went wrong", body: "We couldn't look up this link right now. Please try again in a moment." },
};

export default async function UnavailablePage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason = "missing" } = await searchParams;
  const msg = MESSAGES[reason] ?? MESSAGES.missing!;
  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center space-y-4">
        <Logo className="mb-6" />
        <h1 className="text-3xl font-semibold tracking-tight">{msg.title}</h1>
        <p className="text-muted-foreground">{msg.body}</p>
        <Button asChild>
          <Link href="/">Shorten your own link</Link>
        </Button>
      </div>
    </main>
  );
}
