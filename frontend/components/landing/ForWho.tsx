"use client";

import { useState } from "react";
import Link from "next/link";

const roles = {
  lenders: {
    tab: "For Lenders",
    headline: "Earn yield without carrying the default risk.",
    points: [
      { t: "One-click protection", b: "Deposit USDC to the protected vault. Pay a 3% annual premium upfront. Cover activates the moment your transaction confirms." },
      { t: "Pro-rata payout on loss", b: "If b_rate drops 10+ bps, your proportional share of the loss is claimable instantly — no forms, no wait, no committee." },
      { t: "7-day rolling windows", b: "Cover expires after 7 days. Re-deposit to extend. No lock-in period, no waiting to exit when you're not covered." },
    ],
    cta: "Start protected →",
    stats: [["Annual premium", "3%"], ["Cover window", "7 days"]],
    flow: ["Deposit USDC + pay premium", "b_rate checkpoint recorded", "b_rate drops 10+ bps → trigger() called", "Claim pro-rata payout instantly"],
  },
  underwriters: {
    tab: "For Underwriters",
    headline: "Earn premiums by backing lender protection.",
    points: [
      { t: "Passive premium income", b: "Deposit USDC into the underwriting vault. 3% annual premiums from covered lenders flow to your share continuously." },
      { t: "Known risk exposure", b: "On a default event, your capital absorbs up to 90% of lender losses. The risk is defined in the contract before you deposit." },
      { t: "Exit when pool is healthy", b: "No lock-up during normal market conditions. Withdrawals are paused only when warning signals appear." },
    ],
    cta: "Start underwriting →",
    stats: [["Premium earned", "3% annual"], ["Loss absorbed", "up to 90%"]],
    flow: ["Deposit USDC into underwriting vault", "Earn 3% annual premium continuously", "On default: absorb up to 90% of losses", "Withdraw when pool signals are clear"],
  },
};

export function ForWho() {
  const [active, setActive] = useState<"lenders" | "underwriters">("lenders");
  const r = roles[active];

  return (
    <section className="py-24 lg:py-32 border-t border-foreground/10">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
        <div className="mb-16">
          <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "var(--muted-fg)" }}>
            <span className="w-8 h-px bg-foreground/30" />
            Who it&apos;s for
          </span>
          <h2 className="text-4xl lg:text-6xl font-display tracking-tight mb-6">
            One protocol.
            <br />
            <span style={{ color: "var(--muted-fg)" }}>Two roles.</span>
          </h2>
        </div>

        <div className="flex gap-2 mb-14">
          {(["lenders", "underwriters"] as const).map((k) => (
            <button key={k} onClick={() => setActive(k)}
              className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all border ${
                active === k
                  ? "bg-foreground text-background border-foreground"
                  : "border-foreground/20 hover:border-foreground/40 text-foreground/60 hover:text-foreground"
              }`}>
              {roles[k].tab}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-2 gap-16 lg:gap-24 items-start">
          <div>
            <h3 className="text-2xl lg:text-3xl font-display mb-10 leading-snug">{r.headline}</h3>
            <ul className="space-y-8 mb-10">
              {r.points.map((p) => (
                <li key={p.t} className="flex gap-5">
                  <div className="w-px self-stretch" style={{ background: "var(--border)" }} />
                  <div>
                    <div className="text-sm font-medium mb-1">{p.t}</div>
                    <div className="text-sm leading-relaxed" style={{ color: "var(--muted-fg)" }}>{p.b}</div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-4 mb-10">
              {r.stats.map(([l, v]) => (
                <div key={l} className="border border-foreground/10 p-5">
                  <div className="text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--lo)" }}>{l}</div>
                  <div className="text-xl font-display">{v}</div>
                </div>
              ))}
            </div>
            <Link href="/app"
              className="inline-flex items-center px-7 py-3.5 bg-foreground hover:bg-foreground/90 text-background text-sm font-medium rounded-full transition-all">
              {r.cta}
            </Link>
          </div>

          <div className="border border-foreground/10 p-8">
            <div className="text-xs font-mono uppercase tracking-wider mb-8" style={{ color: "var(--lo)" }}>
              {active === "lenders" ? "Lender flow" : "Underwriter flow"}
            </div>
            <div className="space-y-6">
              {r.flow.map((step, i) => (
                <div key={i} className="flex gap-5 items-start">
                  <span className="text-xs font-mono shrink-0 mt-0.5" style={{ color: "#0D7170" }}>0{i + 1}</span>
                  <span className="text-sm leading-relaxed" style={{ color: "var(--muted-fg)" }}>{step}</span>
                </div>
              ))}
            </div>
            <div className="mt-10 pt-8 border-t border-foreground/10 text-xs font-mono" style={{ color: "var(--lo)" }}>
              Testnet only · no real funds at risk
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
