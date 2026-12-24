import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";

export function CtaSection({ isSignedIn = false }: { isSignedIn?: boolean }) {
  return (
    <section className="pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <h2 className="relative text-3xl font-semibold tracking-tight sm:text-4xl">See who clicks your links</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-primary-foreground/80">
            Sign in to get analytics for every link you create. It&apos;s free.
          </p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" variant="secondary" className="rounded-xl">
              <Link href={isSignedIn ? "/dashboard" : "/login"}>
                {isSignedIn ? "Open dashboard" : "Get started"} <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="rounded-xl text-primary-foreground hover:bg-white/10 hover:text-primary-foreground">
              <a href="#top">Shorten a link</a>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
