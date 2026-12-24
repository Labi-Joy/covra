"use client";
import { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { PhoneMockup } from "./PhoneMockup";

const steps = [
  {
    num: "01",
    title: "Deposit with cover",
    body: "Deposit USDC into the protected vault. Pay a 3% annual premium upfront for a 7-day cover window. Your USDC supplies to Blend and earns lending yield.",
    screen: "cover" as const,
    color: "text-brand-violet",
  },
  {
    num: "02",
    title: "Pool is watched",
    body: "The market contract tracks Blend's b_rate. A checkpoint is set when you poke(). If b_rate drops 10+ basis points from that checkpoint, the trigger condition is met.",
    screen: "cover" as const,
    color: "text-brand-cyan",
  },
  {
    num: "03",
    title: "Anyone triggers",
    body: "No oracle, no vote, no committee. Any wallet can call trigger(). The proof of default is Blend's own state. The loss event is recorded on-chain, immutably.",
    screen: "payout" as const,
    color: "text-brand-amber",
  },
  {
    num: "04",
    title: "Claim your payout",
    body: "Your claimable payout appears immediately. It's your pro-rata share of the loss, funded by the underwriting vault. Withdraw any time, no waiting period.",
    screen: "payout" as const,
    color: "text-brand-mint",
  },
];

export function HowItWorksLanding() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeStep, setActiveStep] = useState(0);

  return (
    <section id="how" className="py-24 max-w-6xl mx-auto px-4">
      <div className="text-xs font-mono text-brand-violet uppercase tracking-widest mb-3">How it works</div>
      <h2 className="text-4xl font-bold tracking-tight text-ink mb-16 max-w-xl leading-tight">
        Four steps. No committee. No wait.
      </h2>

      <div ref={containerRef} className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-start">
        {/* Steps */}
        <div className="space-y-6">
          {steps.map((step, i) => (
            <motion.div
              key={step.num}
              className={`rounded-2xl border p-6 cursor-pointer transition-all duration-300 ${
                activeStep === i
                  ? "border-brand-violet/40 bg-surface-card shadow-lg shadow-brand-violet/5"
                  : "border-edge bg-surface-card/40 hover:border-edge/80"
              }`}
              onClick={() => setActiveStep(i)}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              <div className="flex items-start gap-4">
                <div className={`text-2xl font-bold font-mono ${step.color} shrink-0`}>{step.num}</div>
                <div>
                  <div className={`text-base font-semibold text-ink mb-1 ${activeStep === i ? step.color : ""}`}>
                    {step.title}
                  </div>
                  <p className="text-sm text-ink-secondary leading-relaxed">{step.body}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Phone stays in view */}
        <div className="hidden lg:flex justify-center lg:sticky lg:top-32">
          <motion.div
            key={activeStep}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <PhoneMockup screen={steps[activeStep].screen} />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
