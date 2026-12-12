import { BentoShowcase } from "@/components/marketing/bento";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { JoinWall } from "@/components/marketing/join-wall";
import { TrustStrip } from "@/components/marketing/trust-strip";
import { CtaPanel, SiteFooter, WhyChoose, ZeroFriction } from "@/components/marketing/landing";
import { Demo, Pricing } from "@/components/marketing/sections";
import { SiteHeader } from "@/components/marketing/site-header";

export default function Home() {
  return (
    <div className="bg-paper">
      <SiteHeader />
      <main>
        <Hero />
        <TrustStrip />
        <BentoShowcase />
        <HowItWorks />
        <JoinWall />
        <ZeroFriction />
        <WhyChoose />
        <Demo />
        <Pricing />
        <CtaPanel />
      </main>
      <SiteFooter />
    </div>
  );
}
