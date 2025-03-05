import { Navbar } from "@/components/navbar";
import { HeroSection } from "@/components/hero-section";
// import { FeaturesSection } from "@/components/features-section";
import { HowItWorks } from "@/components/how-it-works";
// import { PricingSection } from "@/components/pricing-section";
import { FaqSection } from "@/components/faq-section";
// import { CtaSection } from "@/components/cta-section";
import { Footer } from "@/components/footer";
import { FloatingUrlShortener } from "@/components/floating-url-shortener";

export default function Home() {
  return (
    <main className="min-h-screen">
      <Navbar />
      <HeroSection />
      {/* <FeaturesSection /> */}
      <HowItWorks />
      {/* <PricingSection /> */}
      <FaqSection />
      {/* <CtaSection /> */}
      <Footer />
      <FloatingUrlShortener />
    </main>
  );
}