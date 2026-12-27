"use client";

import { useState } from "react";

const faqs = [
  { q: "What triggers a payout?", a: "A drop of 10 or more basis points in the pool's b_rate from the last poke() checkpoint. The contract reads b_rate directly from the pool's on-chain storage — no oracle, no external data." },
  { q: "Who can call trigger()?", a: "Anyone. trigger() is a public function. Any wallet — yours, a bot, a keeper — can call it. The first valid call settles the event on-chain." },
  { q: "What if underwriters run out of capital?", a: "Payouts are capped at the underwriting vault balance. Covered lenders receive a pro-rata share of whatever capital is available, not a fixed amount." },
  { q: "Why can't I buy cover after a loss is coming?", a: "b_rate is public. If a drop is imminent, the pool would be gamed immediately. Cover is only valid if purchased before a loss event." },
  { q: "Is this live on mainnet?", a: "No. Covra is a Stellar testnet prototype built for the Stellar Hacks: Full Orbit hackathon. No real funds are at risk." },
  { q: "How is the 3% premium set?", a: "It's hardcoded in the contract for the hackathon. A production version would likely use a dynamic rate based on pool utilization and loss history." },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section id="faq" className="py-24 lg:py-32 border-t border-foreground/10">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
        <div className="grid lg:grid-cols-2 gap-16 lg:gap-24">
          <div>
            <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "var(--muted-fg)" }}>
              <span className="w-8 h-px bg-foreground/30" />
              FAQ
            </span>
            <h2 className="text-4xl lg:text-6xl font-bold tracking-tight">
              Common
              <br />
              questions.
            </h2>
          </div>

          <div>
            {faqs.map((faq, i) => {
              const isOpen = open === i;
              return (
                <div key={i} className="border-b border-foreground/10">
                  <button
                    type="button"
                    className="w-full flex items-center justify-between gap-6 py-4 text-left"
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    <span
                      className="text-xl font-medium leading-snug transition-colors duration-200"
                      style={{ color: isOpen ? "#0D7170" : "#111110" }}
                    >
                      {faq.q}
                    </span>
                    <span
                      className="shrink-0 text-xl leading-none transition-transform duration-300"
                      style={{
                        color: isOpen ? "#0D7170" : "#111110",
                        transform: isOpen ? "rotate(45deg)" : "none",
                        display: "inline-block",
                      }}
                    >
                      +
                    </span>
                  </button>
                  <div
                    className="overflow-hidden transition-all duration-300"
                    style={{ maxHeight: isOpen ? "12rem" : 0 }}
                  >
                    <p className="pb-4 text-sm leading-relaxed" style={{ color: "var(--muted-fg)" }}>
                      {faq.a}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
