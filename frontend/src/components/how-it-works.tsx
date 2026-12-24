import { SectionHeading } from "@/components/section-heading";

const STEPS = [
  { title: "Paste your URL", body: "Drop any long link into the box at the top of the page." },
  { title: "Share the short link", body: "Copy it with one click and post it anywhere." },
  { title: "Watch the clicks", body: "Sign in to see where your visitors come from, in real time." },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 border-y bg-muted/30 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading eyebrow="How it works" title="Three steps, a few seconds" />
        <ol className="relative mt-14 grid gap-10 md:grid-cols-3">
          {/* connecting line behind the step numbers (desktop only) */}
          <div className="absolute left-[16.7%] right-[16.7%] top-5 hidden h-px bg-border md:block" aria-hidden="true" />
          {STEPS.map((step, i) => (
            <li key={step.title} className="relative text-center">
              <span className="relative mx-auto flex h-10 w-10 items-center justify-center rounded-full border bg-background text-sm font-semibold text-primary shadow-sm">
                {i + 1}
              </span>
              <h3 className="mt-5 font-semibold">{step.title}</h3>
              <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
