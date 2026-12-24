import { auth } from "@/auth";
import { CtaSection } from "@/components/cta-section";
import { FaqSection } from "@/components/faq-section";
import { FeaturesSection } from "@/components/features-section";
import { FloatingUrlShortener } from "@/components/floating-url-shortener";
import { Footer } from "@/components/footer";
import { HeroSection } from "@/components/hero-section";
import { HowItWorks } from "@/components/how-it-works";
import { Navbar } from "@/components/navbar";

export default async function Home() {
  const session = await auth();
  const user = session?.user ?? null;

  return (
    <main className="min-h-screen">
      <Navbar user={user} />
      <HeroSection isSignedIn={!!user} />
      <FeaturesSection />
      <HowItWorks />
      <FaqSection />
      <CtaSection isSignedIn={!!user} />
      <Footer />
      <FloatingUrlShortener />
    </main>
  );
}
