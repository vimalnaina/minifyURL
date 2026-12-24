import { Check } from "lucide-react";

import { AnalyticsPreview } from "@/components/analytics-preview";
import { UrlShortenerForm } from "@/components/url-shortener-form";

export function HeroSection({ isSignedIn = false }: { isSignedIn?: boolean }) {
  return (
    <section id="top" className="relative overflow-hidden pt-32 pb-20 sm:pt-40">
      {/* backdrop: faint grid and a soft brand-colored glow */}
      <div className="bg-grid pointer-events-none absolute inset-0 -z-10 opacity-60" />
      <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Free link shortener with built-in analytics
          </span>

          <h1 className="mt-6 text-4xl font-semibold tracking-tight sm:text-6xl">
            Short links.{" "}
            <span className="whitespace-nowrap bg-gradient-to-r from-primary to-violet-500 bg-clip-text text-transparent">Clear insights.</span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground sm:text-lg">
            Paste a long URL and get a clean short link in a second. Sign in to see who clicks, from where and on which device.
          </p>

          <div className="mt-10 text-left">
            <UrlShortenerForm isSignedIn={isSignedIn} />
          </div>

          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {["No sign-up required", "Free forever", "Privacy-friendly analytics"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-primary" /> {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto mt-20 max-w-4xl">
          <AnalyticsPreview />
        </div>
      </div>
    </section>
  );
}
