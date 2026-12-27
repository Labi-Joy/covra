"use client";
import { motion } from "framer-motion";

const items = [
  { title: "Illiquidity or frozen assets", body: "If a pool is paused, restricted, or assets cannot be withdrawn due to utilisation, that is not a default. No payout." },
  { title: "Market depegs", body: "If the price of the underlying asset falls, that is price risk. Covra covers credit risk (write-offs), not market risk." },
  { title: "Frozen or clawed-back assets", body: "Regulatory action, asset issuer freeze, or admin intervention that removes assets is not covered." },
  { title: "Oracle failure not causing a write-off", body: "If a price feed glitch causes a liquidation but the pool does not write down b_rate, there is no trigger and no payout." },
  { title: "Losses outside the 7-day cover window", body: "Cover must be active at the time the loss event is triggered. Expired cover gets nothing." },
  { title: "Gradual drift below 10 basis points", body: "The minimum trigger threshold is 10 bps from the last checkpoint. Rounding noise or tiny drift does not trigger." },
];

export function WhatNotCovered() {
  return (
    <section className="py-24 lg:py-32 border-t border-foreground/10">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
        <div className="max-w-3xl mx-auto">
          <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "var(--lo)" }}>
            <span className="w-8 h-px bg-foreground/30" />
            Honest limits
          </span>
          <h2 className="text-4xl lg:text-6xl font-bold tracking-tight leading-[1.08] mb-4">
            What is <em className="not-italic" style={{ color: "#F59E0B" }}>not</em> covered.
          </h2>
          <p className="text-lg max-w-xl mb-12 leading-relaxed" style={{ color: "var(--muted-fg)" }}>
            Covra covers one specific event: a pool b_rate write-down of 10+ basis points.
            Everything else is out of scope. Read this before depositing.
          </p>

          <ul className="space-y-3">
            {items.map((item, i) => (
              <motion.li
                key={item.title}
                className="flex gap-4 p-5 rounded-2xl border border-foreground/10 hover:border-teal/30 transition-colors duration-200"
                style={{ background: "rgba(13,113,112,0.04)" }}
                initial={{ opacity: 0, x: -16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="w-5 h-5 rounded-full border border-amber/40 flex items-center justify-center shrink-0 mt-0.5"
                  style={{ background: "rgba(245,158,11,0.10)" }}>
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <path d="M2 2l6 6M8 2L2 8" stroke="#F59E0B" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground">{item.title}</div>
                  <div className="text-sm mt-0.5 leading-relaxed" style={{ color: "var(--muted-fg)" }}>{item.body}</div>
                </div>
              </motion.li>
            ))}
          </ul>

          <div className="mt-8 p-5 rounded-2xl border border-amber/20" style={{ background: "rgba(245,158,11,0.07)" }}>
            <p className="text-sm font-mono" style={{ color: "#F59E0B" }}>
              Testnet only. Demand and pricing are unproven. This is a hackathon prototype.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
