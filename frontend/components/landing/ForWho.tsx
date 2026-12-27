"use client";
import { useState } from "react";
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
    flow: [
      "Deposit USDC + pay 3% premium",
      "b_rate is watched for 7 days",
      "If b_rate drops 10+ bps, trigger() is called",
      "Claim pro-rata payout instantly",
    ],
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
    flow: [
      "Deposit USDC into underwriting vault",
      "Earn 3% annual premium continuously",
      "On default, absorb up to 90% of losses",
      "Withdraw when pool signals are clear",
    ],
  },
};

export function ForWho() {
  const [active, setActive] = useState<"lenders" | "underwriters">("lenders");
  const tab = tabs[active];

  return (
    <section className="py-28 border-t border-line">
      <div className="max-w-7xl mx-auto px-8">

        <div className="mb-16">
          <p className="text-xs font-mono text-teal-text uppercase tracking-[0.2em] mb-5">Who it&apos;s for</p>
          <h2 className="text-[56px] sm:text-[72px] font-black tracking-[-0.04em] text-hi leading-[0.9] mb-4">
            One protocol.<br /><span className="text-teal">Two roles.</span>
          </h2>
          <p className="text-mid max-w-md leading-relaxed">Lenders get protection. Underwriters earn premiums. No overlap.</p>
        </div>

        {/* Tab toggle */}
        <div className="flex gap-2 mb-12">
          {(["lenders", "underwriters"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setActive(t)}
              className={`px-6 py-3 rounded-xl text-sm font-semibold transition-all focus-visible:outline-none ${
                active === t
                  ? "bg-teal text-white"
                  : "border border-line text-mid hover:text-hi"
              }`}
            >
              {tabs[t].label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
          {/* Left */}
          <div className="space-y-8">
            <h3 className="text-2xl font-bold text-hi leading-snug">{tab.headline}</h3>

            <ul className="space-y-6">
              {tab.bullets.map((b) => (
                <li key={b.title} className="flex gap-4">
                  <div className="w-5 h-5 rounded-full bg-teal-dim border border-teal/30 flex items-center justify-center shrink-0 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-teal" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-hi">{b.title}</div>
                    <div className="text-sm text-mid mt-0.5 leading-relaxed">{b.body}</div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-2 gap-3">
              {tab.stats.map(({ l, v }) => (
                <div key={l} className="bg-base-2 border border-line rounded-xl p-4">
                  <div className="text-[11px] text-lo font-mono uppercase tracking-wider mb-1">{l}</div>
                  <div className="text-xl font-bold font-mono text-hi">{v}</div>
                </div>
              ))}
            </div>

            <Link
              href="/app"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-orange hover:bg-orange-hi text-[#1A1A1A] text-sm font-semibold transition-colors"
            >
              {tab.cta}
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </Link>
          </div>

          {/* Right — flow panel */}
          <div className="bg-base-2 border border-line rounded-2xl p-8 space-y-6">
            <div className="text-xs font-mono text-lo uppercase tracking-wider">
              {active === "lenders" ? "Lender flow" : "Underwriter flow"}
            </div>
            <div className="space-y-4">
              {tab.flow.map((step, i) => (
                <div key={i} className="flex items-start gap-4">
                  <span className="text-xs font-mono text-teal-text shrink-0 mt-0.5">0{i + 1}</span>
                  <span className="text-sm text-mid leading-relaxed">{step}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-line pt-6 text-xs text-lo font-mono">
              Testnet only. No real funds at risk.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
