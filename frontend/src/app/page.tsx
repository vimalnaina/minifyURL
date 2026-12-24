import { auth } from "@/auth";
import { Navbar } from "@/components/navbar";
import { HeroSection } from "@/components/hero-section";
import { HowItWorks } from "@/components/how-it-works";
import { FaqSection } from "@/components/faq-section";
import { Footer } from "@/components/footer";
import { FloatingUrlShortener } from "@/components/floating-url-shortener";

export default async function Home() {
  const session = await auth();
  const user = session?.user ?? null;

  return (
    <main className="min-h-screen">
      <Navbar user={user} />
      <HeroSection isSignedIn={!!user} />
      <HowItWorks />
      <FaqSection />
      <Footer />
      <FloatingUrlShortener />
    </main>
  );
}
