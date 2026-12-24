"use client";
import { motion } from "framer-motion";

const items = [
  { title: "Illiquidity or frozen assets", body: "If a pool is paused, restricted, or assets cannot be withdrawn due to utilisation, that is not a default. No payout." },
  { title: "Market depegs", body: "If the price of the underlying asset falls, that is price risk. blend-cover covers credit risk (write-offs), not market risk." },
  { title: "Frozen or clawed-back assets", body: "Regulatory action, asset issuer freeze, or admin intervention that removes assets is not covered." },
  { title: "Oracle failure not causing a write-off", body: "If a price feed glitch causes a liquidation but Blend does not write down b_rate, there is no trigger and no payout." },
  { title: "Losses outside the 7-day cover window", body: "Cover must be active at the time the loss event is triggered. Expired cover gets nothing." },
  { title: "Gradual drift below 10 basis points", body: "The minimum trigger threshold is 10 bps from the last checkpoint. Rounding noise or tiny drift does not trigger." },
];

export function WhatNotCovered() {
  return (
    <section className="py-24">
      {/* light band */}
      <div className="bg-[#0D1220] border-y border-edge">
        <div className="max-w-6xl mx-auto px-4 py-20">
          <div className="max-w-3xl mx-auto">
            <div className="text-xs font-mono text-brand-amber uppercase tracking-widest mb-3">Honest limits</div>
            <h2 className="text-4xl font-bold tracking-tight text-ink mb-3 leading-tight">
              What is <em className="text-brand-amber not-italic">not</em> covered.
            </h2>
            <p className="text-ink-secondary mb-10 max-w-xl">
              blend-cover covers one specific event: a Blend b_rate write-down of 10+ basis points.
              Everything else is out of scope. Read this before depositing.
            </p>

            <ul className="space-y-4">
              {items.map((item, i) => (
                <motion.li
                  key={item.title}
                  className="flex gap-4 p-4 rounded-xl border border-edge bg-surface-card"
                  initial={{ opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.4, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="w-5 h-5 rounded-full border border-brand-amber/50 bg-brand-amber/10 flex items-center justify-center shrink-0 mt-0.5">
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path d="M2 2l6 6M8 2L2 8" stroke="#F59E0B" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-ink">{item.title}</div>
                    <div className="text-sm text-ink-secondary mt-0.5">{item.body}</div>
                  </div>
                </motion.li>
              ))}
            </ul>

            <div className="mt-8 p-4 rounded-xl border border-brand-amber/30 bg-brand-amber/5">
              <p className="text-sm text-brand-amber font-mono">
                Testnet only. Demand and pricing are unproven. This is a hackathon prototype.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
