import { Aurora } from "@/components/landing/Aurora";
import { LandingNav } from "@/components/landing/LandingNav";
import { Hero } from "@/components/landing/Hero";
import { TrustStrip } from "@/components/landing/TrustStrip";
import { TheProblem } from "@/components/landing/TheProblem";
import { HowItWorksLanding } from "@/components/landing/HowItWorksLanding";
import { LiveDemo } from "@/components/landing/LiveDemo";
import { BentoGrid } from "@/components/landing/BentoGrid";
import { ForWho } from "@/components/landing/ForWho";
import { WhatNotCovered } from "@/components/landing/WhatNotCovered";
import { FAQ } from "@/components/landing/FAQ";
import { FinalCTA } from "@/components/landing/FinalCTA";
import { LandingFooter } from "@/components/landing/LandingFooter";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <Aurora />
      <LandingNav />
      <Hero />
      <TrustStrip />
      <TheProblem />
      <HowItWorksLanding />
      <LiveDemo />
      <BentoGrid />
      <ForWho />
      <WhatNotCovered />
      <FAQ />
      <FinalCTA />
      <LandingFooter />
    </div>
  );
}
