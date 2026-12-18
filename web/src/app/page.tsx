import { Hanken_Grotesk } from "next/font/google";
import { BentoShowcase } from "@/components/marketing/bento";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { TrustStrip } from "@/components/marketing/trust-strip";
import {
  CtaPanel,
  SiteFooter,
  WhyChoose,
  ZeroFriction,
} from "@/components/marketing/landing";
import { Demo, Pricing } from "@/components/marketing/sections";
import { SiteHeader } from "@/components/marketing/site-header";

const font = Hanken_Grotesk({ subsets: ["latin"] });

export default function Home() {
  return (
    <div className={`pay-home bg-paper ${font.className}`}>
      <SiteHeader />
      <main className="scroll-mt-16">
        <Hero />
        <BentoShowcase />
        <TrustStrip />
        <HowItWorks />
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
