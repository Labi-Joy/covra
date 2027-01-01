"use client";

import { useState } from "react";

const faqs = [
  { q: "What triggers a payout?", a: "A drop of 1 basis point or more in the pool's b_rate from the last poke() checkpoint. The contract reads b_rate directly from the pool's on-chain storage; no oracle, no external data." },
  { q: "Who can call trigger()?", a: "Anyone. trigger() is a public function. Any wallet (yours, a bot, a keeper) can call it. The first valid call records the loss. Anyone can then call process_losses() to move the payout." },
  { q: "What if underwriters run out of capital?", a: "Payouts are capped at the underwriting vault balance. Covered lenders receive a pro-rata share of whatever capital is available, not a fixed amount." },
  { q: "Why can't I buy cover after a loss is coming?", a: "b_rate is public. If a drop is imminent, the pool would be gamed immediately. Cover starts 12 hours after you buy it, and never pays for a loss that happened before it started." },
  { q: "Is this live on mainnet?", a: "No. Covra is a Stellar testnet prototype built for the Stellar Hacks: Full Orbit hackathon. No real funds are at risk." },
  { q: "How is the premium set?", a: "By a formula in the contract. It starts at 1% a year and rises to 3% as 80% of the underwriting capital is used. New cover stops at 80%. You see the exact cost before you sign." },
];

const left = faqs.slice(0, 3);
const right = faqs.slice(3);

function FaqItem({ faq, i, offset = 0 }: { faq: typeof faqs[0]; i: number; offset?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-foreground/10">
      <button
        type="button"
        className="w-full flex items-center justify-between gap-6 py-5 text-left"
        onClick={() => setOpen(!open)}
      >
        <span className="text-base font-medium leading-snug transition-colors duration-200" style={{ color: open ? "#0D7170" : "var(--foreground)" }}>
          {faq.q}
        </span>
        <span
          className="shrink-0 w-5 h-5 rounded-full border flex items-center justify-center text-xs transition-all duration-300"
          style={{
            borderColor: open ? "#0D7170" : "var(--border)",
            color: open ? "#0D7170" : "var(--muted-fg)",
            transform: open ? "rotate(45deg)" : "none",
          }}
        >
          +
        </span>
      </button>
      <div
        className="overflow-hidden transition-all duration-300"
        style={{ maxHeight: open ? "12rem" : 0 }}
      >
        <p className="pb-5 text-sm leading-relaxed" style={{ color: "var(--muted-fg)" }}>
          {faq.a}
        </p>
      </div>
    </div>
  );
}

export function FAQ() {
  return (
    <section id="faq" className="py-24 lg:py-32 border-t border-foreground/10">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">

        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-16">
          <div>
            <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "var(--muted-fg)" }}>
              <span className="w-8 h-px bg-foreground/30" />
              FAQ
            </span>
            <h2 className="text-4xl lg:text-6xl font-bold tracking-tight leading-[0.95]">
              Common
              <br />
              questions.
            </h2>
          </div>
          <p className="text-base max-w-sm leading-relaxed lg:text-right" style={{ color: "var(--muted-fg)" }}>
            Everything you need to know about how Covra works, what it covers, and what it does not.
          </p>
        </div>

        {/* Two-column accordion grid */}
        <div className="grid lg:grid-cols-2 gap-x-16 lg:gap-x-24">
          <div>
            {left.map((faq, i) => <FaqItem key={i} faq={faq} i={i} />)}
          </div>
          <div>
            {right.map((faq, i) => <FaqItem key={i + 3} faq={faq} i={i} offset={3} />)}
          </div>
        </div>

      </div>
    </section>
  );
}
