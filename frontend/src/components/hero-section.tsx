import { Check } from "lucide-react";

import { AnalyticsPreview } from "@/components/analytics-preview";
import { UrlShortenerForm } from "@/components/url-shortener-form";

export function HeroSection({ isSignedIn = false }: { isSignedIn?: boolean }) {
  return (
    <section id="top">
      {/* The wash covers exactly the hero (padding included) and stops at the band below. */}
      <div className="bg-wash px-4 pb-20 pt-32 sm:px-6 sm:pt-40">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
            Short links.{" "}
            <span className="whitespace-nowrap text-primary">Clear insights.</span>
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
      </div>

      {/* The product preview sits on a flat, tinted band rather than a glow. */}
      <div className="border-y bg-muted/50 py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <AnalyticsPreview />
        </div>
      </div>
    </section>
  );
}
