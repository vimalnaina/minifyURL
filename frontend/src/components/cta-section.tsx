import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";

export function CtaSection({ isSignedIn = false }: { isSignedIn?: boolean }) {
  return (
    <section className="pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">See who clicks your links</h2>
          <p className="mx-auto mt-4 max-w-xl text-primary-foreground/80">
            Create a free account to get analytics for every link you make.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" variant="secondary" className="rounded-xl">
              <Link href={isSignedIn ? "/dashboard" : "/signup"}>
                {isSignedIn ? "Open dashboard" : "Create free account"} <ArrowRight />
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
