"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const faqs = [
  {
    q: "What triggers a payout?",
    a: "A payout is triggered when Blend's b_rate drops by 10 or more basis points from the last checkpoint. The checkpoint is set by calling poke(). After a drop, anyone calls trigger(), which calls Blend's bad_debt() and reads the b_rate before and after. If the drop exceeds the threshold, a loss event is recorded and payouts become claimable.",
  },
  {
    q: "Who can call trigger()?",
    a: "Anyone. The trigger() function is public and permissionless. Any wallet can call it. The settlement logic runs entirely on-chain using Blend's own state — no oracle or off-chain component is involved.",
  },
  {
    q: "What if underwriters run out of capital?",
    a: "Payouts are capped at the available underwriting capital minus one unit. If the underwriting vault is fully depleted, lenders absorb losses beyond that cap. This is disclosed upfront. The contract will not pay more than it holds.",
  },
  {
    q: "Why can't I buy cover after a loss is coming?",
    a: "Warning signals block new deposits: a high q4w queue, backstop liabilities, or a b_rate already below the checkpoint. This prevents adverse selection — you cannot buy fire insurance while the building is on fire. The same signals block underwriter withdrawals.",
  },
  {
    q: "Is this live on mainnet?",
    a: "No. blend-cover is Testnet only. All contract addresses shown are on the Stellar Testnet. This is a hackathon submission for Stellar Hacks: Full Orbit. Mainnet deployment would require a security audit, economic modelling, and community review.",
  },
  {
    q: "How is the premium set?",
    a: "The premium is a flat 3% annual rate (300 basis points), charged upfront for a 7-day cover window. This is hardcoded in the current version. A production version would use dynamic pricing based on pool health, utilisation, and backstop depth.",
  },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section id="faq" className="py-28 border-t border-line">
      <div className="max-w-6xl mx-auto px-6">
        <h2 className="text-6xl font-black tracking-tighter leading-[0.93] text-hi mb-16">
          Common<br />questions.
        </h2>

        <div className="max-w-3xl space-y-2">
          {faqs.map((faq, i) => (
            <div key={i} className="border border-line rounded-2xl overflow-hidden glass" style={{ background: "rgba(13,113,112,0.06)" }}>
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left hover:bg-base-3 transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
                aria-expanded={open === i}
              >
                <span className="text-sm font-semibold text-hi">{faq.q}</span>
                <motion.div
                  animate={{ rotate: open === i ? 45 : 0 }}
                  transition={{ duration: 0.2 }}
                  className="shrink-0 w-5 h-5 rounded-full border border-line flex items-center justify-center"
                >
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <path d="M5 2v6M2 5h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                </motion.div>
              </button>
              <AnimatePresence>
                {open === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="px-6 pb-5 text-sm text-mid leading-relaxed border-t border-line pt-4">
                      {faq.a}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
