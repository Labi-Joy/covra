"use client";
import { motion } from "framer-motion";

const items = [
  { title: "Illiquidity or frozen assets", body: "If a pool is paused or assets cannot be withdrawn due to utilisation, that is not a default. No payout." },
  { title: "Market depegs", body: "If the price of the underlying asset falls, that is price risk. Covra covers credit risk (write-offs), not market risk." },
  { title: "Frozen or clawed-back assets", body: "Regulatory action, asset issuer freeze, or admin intervention that removes assets is not covered." },
  { title: "Oracle failure not causing a write-off", body: "If a price feed glitch causes a liquidation but the pool does not write down b_rate, there is no trigger and no payout." },
  { title: "Losses outside the cover window", body: "Cover must be active when the loss happens. Cover that is still waiting to start, or has expired, gets nothing." },
  { title: "Drift below 1 basis point", body: "The minimum trigger threshold is 1 bp from the last checkpoint. Rounding noise or tiny drift does not trigger." },
];

export function WhatNotCovered() {
  return (
    <section className="py-24 lg:py-32" style={{ background: "#FBF6EC" }}>
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">

        <div className="mb-16">
          <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "rgba(10,30,30,0.4)" }}>
            <span className="w-8 h-px" style={{ background: "rgba(10,30,30,0.2)" }} />
            Honest limits
          </span>
          <h2 className="text-4xl lg:text-6xl font-bold tracking-tight leading-[1.08] mb-4" style={{ color: "#0A1E1E" }}>
            What is{" "}
            <em className="not-italic" style={{ color: "#F3521B" }}>not</em>{" "}
            covered.
          </h2>
          <p className="text-lg max-w-xl leading-relaxed" style={{ color: "rgba(10,30,30,0.55)" }}>
            Covra covers one specific event: a pool b_rate write-down of 1 basis point or more.
            Everything else is out of scope. Read this before depositing.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-x-16 lg:gap-x-24 gap-y-0">
          {items.map((item, i) => (
            <motion.div
              key={item.title}
              className="flex gap-5 py-7"
              style={{ borderBottom: "1px solid rgba(10,30,30,0.08)" }}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.45, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="w-px self-stretch shrink-0" style={{ background: "rgba(243,82,27,0.35)" }} />
              <div>
                <div className="text-sm font-semibold mb-1" style={{ color: "#0A1E1E" }}>{item.title}</div>
                <div className="text-sm leading-relaxed" style={{ color: "rgba(10,30,30,0.55)" }}>{item.body}</div>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="mt-10 flex items-start gap-4 pt-8" style={{ borderTop: "1px solid rgba(10,30,30,0.1)" }}>
          <div className="w-1 self-stretch shrink-0 rounded-full" style={{ background: "#F3521B" }} />
          <p className="text-sm font-mono" style={{ color: "rgba(10,30,30,0.5)" }}>
            <span className="font-semibold" style={{ color: "#0A1E1E" }}>Testnet only.</span>{" "}
            Demand and pricing are unproven. This is a hackathon prototype, do not deposit funds expecting production-grade reliability.
          </p>
        </div>

      </div>
    </section>
  );
}
