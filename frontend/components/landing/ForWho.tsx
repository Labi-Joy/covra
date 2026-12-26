"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";

const tabs = {
  lenders: {
    label: "For Lenders",
    headline: "Earn yield without carrying the default risk.",
    bullets: [
      { title: "One-click protection", body: "Deposit USDC to the protected vault. Pay a 3% annual premium. Cover is active immediately." },
      { title: "You keep 10% of payout", body: "If a default occurs, 90% of lender losses flow to you. The underwriting vault absorbs the rest." },
      { title: "Renew every 7 days", body: "Cover windows are 7 days. Re-deposit to keep protection active. No lock-in, no waiting period." },
    ],
    cta: "Start earning protected yield",
    stats: [{ l: "Annual premium", v: "3%" }, { l: "Your share on payout", v: "10%" }],
  },
  underwriters: {
    label: "For Underwriters",
    headline: "Earn premiums by backing lender protection.",
    bullets: [
      { title: "Earn passively", body: "Deposit USDC into the underwriting vault. Premiums from protected lenders flow in continuously at 3% annual." },
      { title: "Absorb losses on default", body: "On a default event, your capital absorbs up to 90% of lender losses. This is the risk you are paid to hold." },
      { title: "Withdraw when pool is healthy", body: "No lock-up when the market is active. If warning signals appear, withdrawals are paused." },
    ],
    cta: "Start underwriting",
    stats: [{ l: "Premium earned", v: "3% annual" }, { l: "Loss absorbed", v: "up to 90%" }],
  },
};

export function ForWho() {
  const [active, setActive] = useState<"lenders" | "underwriters">("lenders");
  const tab = tabs[active];

  return (
    <section className="py-28 border-t border-line">
      <div className="max-w-6xl mx-auto px-6">
        <h2 className="text-6xl font-black tracking-tighter leading-[0.93] text-hi mb-4">
          One protocol.<br /><span className="text-accent">Two roles.</span>
        </h2>
        <p className="text-mid max-w-md mb-10 leading-relaxed">Lenders get protection. Underwriters earn premiums. No overlap.</p>

        <div className="flex gap-2 mb-10">
          {(["lenders", "underwriters"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setActive(t)}
              className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none ${
                active === t
                  ? "bg-teal text-white"
                  : "border border-line glass text-mid hover:text-hi"
              }`}
            >
              {tabs[t].label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3 }}
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
              <div className="space-y-6">
                <h3 className="text-2xl font-bold text-hi leading-snug">{tab.headline}</h3>
                <ul className="space-y-5">
                  {tab.bullets.map((b) => (
                    <li key={b.title} className="flex gap-3">
                      <div className="w-5 h-5 rounded-full bg-accent-dim border border-accent/30 flex items-center justify-center shrink-0 mt-0.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-accent" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-hi">{b.title}</div>
                        <div className="text-sm text-mid mt-0.5">{b.body}</div>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="grid grid-cols-2 gap-3">
                  {tab.stats.map(({ l, v }) => (
                    <div key={l} className="glass border border-white/8 rounded-xl p-4" style={{ background: "rgba(13,113,112,0.06)" }}>
                      <div className="text-xs text-lo font-mono uppercase tracking-wider mb-1">{l}</div>
                      <div className="text-xl font-bold font-mono text-hi">{v}</div>
                    </div>
                  ))}
                </div>
                <Link
                  href="/app"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-orange hover:bg-orange-hi text-[#1A1A1A] text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-orange focus-visible:outline-none"
                >
                  {tab.cta}
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </Link>
              </div>

              {/* Info panel */}
              <div className="rounded-2xl border border-white/8 glass p-8 space-y-6" style={{ background: "rgba(13,113,112,0.06)" }}>
                <div className="text-xs font-mono text-lo uppercase tracking-wider">
                  {active === "lenders" ? "Lender flow" : "Underwriter flow"}
                </div>
                {active === "lenders" ? (
                  <div className="space-y-3">
                    {[
                      { step: "01", label: "Deposit USDC + pay 3% premium" },
                      { step: "02", label: "b_rate is watched for 7 days" },
                      { step: "03", label: "If b_rate drops 10+ bps, trigger() is called" },
                      { step: "04", label: "Claim pro-rata payout instantly" },
                    ].map(({ step, label }) => (
                      <div key={step} className="flex items-center gap-3">
                        <span className="text-xs font-mono text-teal-text shrink-0">{step}</span>
                        <span className="text-sm text-mid">{label}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {[
                      { step: "01", label: "Deposit USDC into underwriting vault" },
                      { step: "02", label: "Earn 3% annual premium continuously" },
                      { step: "03", label: "On default, absorb up to 90% of losses" },
                      { step: "04", label: "Withdraw when pool signals are clear" },
                    ].map(({ step, label }) => (
                      <div key={step} className="flex items-center gap-3">
                        <span className="text-xs font-mono text-teal-text shrink-0">{step}</span>
                        <span className="text-sm text-mid">{label}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="border-t border-line pt-6 text-xs text-lo font-mono">
                  Testnet only. No real funds at risk.
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
