import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const FAQS = [
  {
    q: "How long do short links last?",
    a: "They never expire. You can disable or delete your own links from the dashboard at any time.",
  },
  {
    q: "What analytics do I get?",
    a: "Total and unique clicks per day, top countries and cities, referrers, devices, browsers and operating systems, plus a feed of recent clicks. Link-preview bots are counted separately so they don't inflate your numbers.",
  },
  {
    q: "Do you store visitors' IP addresses?",
    a: "No. An IP address is only used to compute a daily, salted hash for counting unique visitors, and for rate limiting. The raw address is never stored, and raw click events are deleted after 90 days.",
  },
  {
    q: "Is there a limit?",
    a: "Signed-out visitors can create 10 links per day. Signed-in users can create up to 200 per day and choose custom aliases.",
  },
  {
    q: "Do I need an account?",
    a: "No account is needed to shorten a link. Creating a free account (Google or email and password) adds analytics, custom aliases and a dashboard to manage your links.",
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-20 py-24">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div>
          <p className="text-sm font-medium text-primary">FAQ</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Questions & answers</h2>
          <p className="mt-4 text-muted-foreground">Everything you might want to know before sharing your first link.</p>
        </div>
        <Accordion type="single" collapsible className="w-full">
          {FAQS.map((f, i) => (
            <AccordionItem key={f.q} value={`item-${i}`}>
              <AccordionTrigger className="text-base hover:no-underline">{f.q}</AccordionTrigger>
              <AccordionContent className="leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
