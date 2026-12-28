import { LandingNav } from "@/components/landing/LandingNav";
import { Hero } from "@/components/landing/Hero";
import { TrustStrip } from "@/components/landing/TrustStrip";
import { TheProblem } from "@/components/landing/TheProblem";
import { BentoGrid } from "@/components/landing/BentoGrid";
import { HowItWorksLanding } from "@/components/landing/HowItWorksLanding";
import { VideoSection } from "@/components/landing/VideoSection";
import { ForWho } from "@/components/landing/ForWho";
import { WhatNotCovered } from "@/components/landing/WhatNotCovered";
import { FAQ } from "@/components/landing/FAQ";
import { FinalCTA } from "@/components/landing/FinalCTA";
import { LandingFooter } from "@/components/landing/LandingFooter";

export default function LandingPage() {
  return (
    <main className="relative min-h-screen overflow-x-hidden noise-overlay">
      <LandingNav />
      <Hero />
      <TrustStrip />
      <TheProblem />
      <BentoGrid />
      <HowItWorksLanding />
      <VideoSection />
      <ForWho />
      <WhatNotCovered />
      <FAQ />
      <FinalCTA />
      <LandingFooter />
    </main>
  );
}
