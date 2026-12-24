"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { PhoneMockup } from "./PhoneMockup";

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
    screen: "cover" as const,
    premium: "3% annual",
    retention: "You keep 10%",
  },
  underwriters: {
    label: "For Underwriters",
    headline: "Earn premiums by backing lender protection.",
    bullets: [
      { title: "Earn passively", body: "Deposit USDC into the underwriting vault. Premiums from protected lenders flow in continuously at 3% annual." },
      { title: "Absorb losses on default", body: "On a default event, your capital absorbs up to 90% of lender losses. This is the risk you are paid to hold." },
      { title: "Withdraw when pool is healthy", body: "No lock-up when the market is active. If warning signals appear (high q4w queue, rising default risk) withdrawals are paused." },
    ],
    cta: "Start underwriting",
    screen: "underwrite" as const,
    premium: "3% annual earned",
    retention: "90% loss absorption",
  },
};

export function ForWho() {
  const [active, setActive] = useState<"lenders" | "underwriters">("lenders");
  const tab = tabs[active];

  return (
    <section className="py-24 max-w-6xl mx-auto px-4">
      <div className="text-xs font-mono text-brand-cyan uppercase tracking-widest mb-3">Who it&apos;s for</div>
      <h2 className="text-4xl font-bold tracking-tight text-ink mb-10 max-w-xl leading-tight">
        One protocol. Two roles.
      </h2>

      {/* Tab switcher */}
      <div className="flex gap-2 mb-10">
        {(["lenders", "underwriters"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setActive(t)}
            className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all focus-visible:ring-2 focus-visible:ring-brand-violet focus-visible:outline-none ${
              active === t
                ? "bg-brand-violet text-white shadow-lg shadow-brand-violet/20"
                : "border border-edge text-ink-secondary hover:text-ink hover:border-brand-violet/40"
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
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center"
        >
          {/* Text */}
          <div className="space-y-6">
            <h3 className="text-2xl font-bold text-ink leading-snug">{tab.headline}</h3>
            <ul className="space-y-5">
              {tab.bullets.map((b) => (
                <li key={b.title} className="flex gap-3">
                  <div className="w-5 h-5 rounded-full bg-brand-violet/20 border border-brand-violet/40 flex items-center justify-center shrink-0 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-brand-violet" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-ink">{b.title}</div>
                    <div className="text-sm text-ink-secondary mt-0.5">{b.body}</div>
                  </div>
                </li>
              ))}
            </ul>
            {/* Key numbers */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { l: "Premium", v: tab.premium },
                { l: active === "lenders" ? "Your share" : "Loss absorbed", v: tab.retention },
              ].map(({ l, v }) => (
                <div key={l} className="bg-surface-card border border-edge rounded-xl p-4">
                  <div className="text-xs text-ink-muted mb-1">{l}</div>
                  <div className="text-base font-mono font-bold text-ink">{v}</div>
                </div>
              ))}
            </div>
            <Link
              href="/app"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-brand-violet to-brand-cyan text-white text-sm font-semibold hover:opacity-90 transition-all focus-visible:ring-2 focus-visible:ring-brand-violet focus-visible:outline-none"
            >
              {tab.cta}
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </Link>
          </div>

          {/* Phone */}
          <div className="hidden lg:flex justify-center">
            <PhoneMockup screen={tab.screen} />
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
