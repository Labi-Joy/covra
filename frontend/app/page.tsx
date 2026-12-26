import { LandingNav } from "@/components/landing/LandingNav";
import { Hero } from "@/components/landing/Hero";
import { TrustStrip } from "@/components/landing/TrustStrip";
import { TheProblem } from "@/components/landing/TheProblem";
import { BentoGrid } from "@/components/landing/BentoGrid";
import { HowItWorksLanding } from "@/components/landing/HowItWorksLanding";
import { ForWho } from "@/components/landing/ForWho";
import { FAQ } from "@/components/landing/FAQ";
import { FinalCTA } from "@/components/landing/FinalCTA";
import { LandingFooter } from "@/components/landing/LandingFooter";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-base text-hi">
      <LandingNav />
      <Hero />
      <TrustStrip />
      <TheProblem />
      <BentoGrid />
      <HowItWorksLanding />
      <ForWho />
      <FAQ />
      <FinalCTA />
      <LandingFooter />
    </div>
  );
}
