"use client";
import { useRef } from "react";
import { motion, useInView } from "framer-motion";

export function TheProblem() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section className="bg-[#09090B] border-t border-zinc-900">
      <div className="max-w-6xl mx-auto px-6 py-24" ref={ref}>

        <p className="text-xs font-mono text-teal-500 uppercase tracking-widest mb-16">
          22 Feb 2026 · Stellar Mainnet
        </p>

        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="text-[clamp(72px,14vw,152px)] font-black leading-none tracking-tighter text-orange-500 mb-8 select-none">
            $10M+
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start"
        >
          <div>
            <p className="text-2xl sm:text-3xl font-bold text-zinc-100 leading-snug mb-4">
              Drained from Blend lenders.<br/>No warning. No recourse.
            </p>
            <p className="text-zinc-500 leading-relaxed mb-8">
              When borrowers can&apos;t repay and the backstop is wiped, Blend permanently
              writes down the b_rate. Every lender takes the hit instantly — on-chain, immutably.
            </p>
            <blockquote className="border-l-2 border-zinc-700 pl-4">
              <p className="text-sm text-zinc-500 italic">&ldquo;Lenders carried this loss on-chain.&rdquo;</p>
            </blockquote>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-mono text-zinc-600 uppercase tracking-wider mb-4">
              Mainnet b_rate snapshot · 18 Dec 2026
            </div>
            {[
              { label: "XLM reserve", rate: 0.4756, note: "47.56% of par — lenders lost ~52%" },
              { label: "USDC reserve", rate: 0.9926, note: "99.26% of par — still a real write-down" },
            ].map(({ label, rate, note }, i) => (
              <div key={label} className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
                <div className="flex items-baseline justify-between mb-3">
                  <span className="text-sm text-zinc-400">{label}</span>
                  <span className={`text-2xl font-bold font-mono ${rate < 0.95 ? "text-red-400" : "text-amber-400"}`}>
                    {rate.toFixed(4)}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden mb-2">
                  <motion.div
                    className={`h-full rounded-full ${rate < 0.95 ? "bg-red-500" : "bg-amber-400"}`}
                    initial={{ width: 0 }}
                    whileInView={{ width: `${rate * 100}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.2, ease: "easeOut", delay: 0.3 + i * 0.15 }}
                  />
                </div>
                <div className="text-xs text-zinc-600 font-mono">{note}</div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
