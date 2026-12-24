"use client";
import { useRef } from "react";
import { motion, useInView } from "framer-motion";

function FadeUp({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 32 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function TheProblem() {
  return (
    <section className="py-24 max-w-6xl mx-auto px-4">
      <FadeUp>
        <div className="text-xs font-mono text-brand-coral uppercase tracking-widest mb-4">The problem</div>
        <h2 className="text-4xl font-bold tracking-tight text-ink mb-6 max-w-2xl leading-tight">
          Blend lenders carry silent default risk. No warning, no recourse.
        </h2>
      </FadeUp>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mt-12 items-start">
        {/* Left: story */}
        <div className="space-y-8">
          <FadeUp delay={0.1}>
            <div className="bg-surface-card border border-brand-coral/20 rounded-2xl p-6 space-y-3">
              <div className="text-xs text-brand-coral font-mono uppercase tracking-widest">22 Feb 2026 - Stellar mainnet</div>
              <div className="text-4xl font-bold font-mono text-brand-coral">
                $10M+
              </div>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Drained from the YieldBlox pool on Blend. Borrowers couldn&apos;t repay.
                The backstop was wiped. Blend permanently wrote down the b_rate.
                Every lender&apos;s balance dropped with no warning and no recourse.
              </p>
              <div className="text-xs text-ink-muted font-mono">
                Source: Stellar community report, 22 Feb 2026
              </div>
            </div>
          </FadeUp>

          <FadeUp delay={0.2}>
            <p className="text-ink-secondary leading-relaxed">
              When Blend writes off bad debt, it permanently lowers the b_rate, the
              exchange rate between b-tokens and the underlying asset. That loss hits
              every lender instantly, silently, with no on-chain event they can act on.
            </p>
          </FadeUp>

          <FadeUp delay={0.3}>
            <p className="text-ink-secondary leading-relaxed">
              blend-cover turns that b_rate drop into a trigger. The first time it
              falls 10+ basis points from the last checkpoint, anyone can call
              trigger() and covered lenders receive their pro-rata payout immediately.
            </p>
          </FadeUp>
        </div>

        {/* Right: data */}
        <div className="space-y-4">
          <FadeUp delay={0.15}>
            <div className="text-xs text-ink-muted font-mono mb-2 uppercase tracking-widest">
              Mainnet b_rate snapshot - 18 Dec 2026
            </div>
          </FadeUp>
          {[
            { reserve: "XLM reserve", rate: "0.4756", label: "47.56% of par - lenders lost ~52% of value", color: "brand-coral" },
            { reserve: "USDC reserve", rate: "0.9926", label: "99.26% of par - minor but real write-down", color: "brand-amber" },
          ].map(({ reserve, rate, label, color }, i) => (
            <FadeUp key={reserve} delay={0.2 + i * 0.1}>
              <div className="bg-surface-card border border-edge rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm text-ink-secondary">{reserve}</span>
                  <span className={`text-2xl font-bold font-mono text-${color}`}>{rate}</span>
                </div>
                <div className="w-full h-1.5 bg-surface-raised rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full bg-${color}`}
                    initial={{ width: 0 }}
                    whileInView={{ width: `${parseFloat(rate) * 100}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.2, ease: "easeOut", delay: 0.3 + i * 0.1 }}
                  />
                </div>
                <div className="mt-2 text-xs text-ink-muted">{label}</div>
              </div>
            </FadeUp>
          ))}
          <FadeUp delay={0.4}>
            <div className="text-center py-4 border border-dashed border-edge rounded-xl">
              <div className="text-xs text-ink-muted font-mono">
                Source: Stellar Horizon, Blend v2 Mainnet - 18 Dec 2026
              </div>
              <div className="text-sm text-ink-secondary mt-1 italic">
                "Lenders carried this loss on-chain."
              </div>
            </div>
          </FadeUp>
        </div>
      </div>
    </section>
  );
}
