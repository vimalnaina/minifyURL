import { AtSign, BarChart3, Bot, Gauge, ShieldCheck, Zap } from "lucide-react";

import { SectionHeading } from "@/components/section-heading";

const FEATURES = [
  { icon: Zap, title: "Instant short links", body: "Paste a URL and get a 7-character link immediately, no account needed." },
  { icon: BarChart3, title: "Click analytics", body: "Clicks and unique visitors per day, with countries, referrers, devices and browsers." },
  { icon: AtSign, title: "Custom aliases", body: "Signed-in users can pick a memorable alias like /launch-day." },
  { icon: Bot, title: "Bot filtering", body: "Link previews from Slack, WhatsApp and X are counted separately from real clicks." },
  { icon: ShieldCheck, title: "Privacy-friendly", body: "IP addresses are never stored. Raw click events expire after 90 days." },
  { icon: Gauge, title: "Fast redirects", body: "Link lookups are cached, and clicks are recorded after the redirect, so visitors never wait." },
];

export function FeaturesSection() {
  return (
    <section id="features" className="scroll-mt-20 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Features"
          title="Everything a short link needs"
          description="A small, focused tool: create a link, share it, and see how it performs."
        />
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="bg-card p-6 sm:p-8">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
