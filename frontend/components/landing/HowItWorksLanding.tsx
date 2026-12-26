"use client";
import { motion } from "framer-motion";

const steps = [
  { n: "01", title: "Deposit + pay premium", body: "Put USDC into the protected vault. Pay 3% annual upfront for a 7-day window. Cover is active immediately." },
  { n: "02", title: "b_rate is watched", body: "Blend's b_rate is tracked from the last poke() checkpoint. The contract watches for a drop of 10+ basis points." },
  { n: "03", title: "Anyone calls trigger()", body: "If b_rate drops 10+ bps, trigger() is public — any wallet calls it. Settlement is on-chain, automatic, permissionless." },
  { n: "04", title: "Claim your payout", body: "Covered lenders claim their pro-rata share instantly. No committee, no governance vote, no oracle delay." },
];

export function HowItWorksLanding() {
  return (
    <section id="how" className="py-24 border-t border-line">
      <div className="max-w-6xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-16"
        >
          <h2 className="text-6xl sm:text-7xl font-black tracking-tighter leading-[0.93] text-hi mb-4">
            Four steps.<br /><span className="text-orange">No committee.</span>
          </h2>
          <p className="text-mid max-w-md leading-relaxed">
            Settlement runs entirely on Blend&apos;s own state. No oracle, no vote, no waiting.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {steps.map((step, i) => (
            <motion.div
              key={step.n}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl border border-line glass p-6 space-y-4"
              style={{ background: "rgba(13,113,112,0.06)" }}
            >
              <div className="text-3xl font-black font-mono text-orange leading-none">{step.n}</div>
              <div className="text-sm font-semibold text-hi leading-snug">{step.title}</div>
              <div className="text-sm text-mid leading-relaxed">{step.body}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
