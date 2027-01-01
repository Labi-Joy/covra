"use client";

import { useState } from "react";
import Link from "next/link";

const roles = {
  lenders: {
    tab: "For Lenders",
    headline: "Earn yield without carrying the default risk.",
    points: [
      { t: "One-click protection", b: "Deposit USDC to the protected vault. Pay the quoted premium upfront, 1% to 3% a year. Cover starts after a 12-hour wait, so nobody can buy in once a loss is visible." },
      { t: "Pro-rata payout on loss", b: "If Blend writes lenders down, you can claim 90% of your covered loss, as long as the underwriting vault can pay it. No forms, no committee." },
      { t: "Cover for up to 8 weeks", b: "Choose how many weeks to cover and extend before it ends. You can withdraw your deposit at any time." },
    ],
    cta: "Start protected",
    stats: [["1-3%", "Annual premium"], ["8 weeks", "Maximum cover"]],
    flow: [
      { step: "Deposit USDC and pay the quoted premium upfront", label: "Deposit" },
      { step: "Cover starts after the wait and a healthy b_rate check", label: "Start" },
      { step: "b_rate drops 1 bp or more, any wallet calls trigger()", label: "Trigger" },
      { step: "The loss is processed, then you claim your payout", label: "Claim" },
    ],
  },
  underwriters: {
    tab: "For Underwriters",
    headline: "Earn premiums by backing lender protection.",
    points: [
      { t: "Passive premium income", b: "Deposit USDC into the underwriting vault. Premiums from covered lenders stream to your share over the life of their cover." },
      { t: "Known risk exposure", b: "On a default event, your capital absorbs up to 90% of lender losses. The risk is defined in the contract before you deposit." },
      { t: "A clear way out", b: "Request a withdrawal, wait 7 days, then withdraw within 2 days. Exits pause while the pool shows warning signals." },
    ],
    cta: "Start underwriting",
    stats: [["1-3%", "Premium lenders pay"], ["90%", "Max loss absorbed"]],
    flow: [
      { step: "Deposit USDC into the underwriting vault", label: "Deposit" },
      { step: "Earn the premiums covered lenders pay, streamed over time", label: "Earn" },
      { step: "On default: absorb up to 90% of verified lender losses", label: "Absorb" },
      { step: "Request a withdrawal, then collect it after 7 days", label: "Exit" },
    ],
  },
};

export function ForWho() {
  const [active, setActive] = useState<"lenders" | "underwriters">("lenders");
  const r = roles[active];

  return (
    <section className="py-24 lg:py-32 border-t border-foreground/10">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">

        <div className="mb-12">
          <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "var(--muted-fg)" }}>
            <span className="w-8 h-px bg-foreground/30" />
            Who it&apos;s for
          </span>
          <h2 className="text-4xl lg:text-6xl font-bold tracking-tight mb-8">
            One protocol.
            <br />
            <span style={{ color: "#0D7170" }}>Two roles.</span>
          </h2>

          {/* Tabs */}
          <div className="flex gap-2">
            {(["lenders", "underwriters"] as const).map((k) => (
              <button key={k} onClick={() => setActive(k)}
                className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all border ${
                  active === k
                    ? "bg-teal text-background border-teal"
                    : "border-foreground/20 hover:border-foreground/40 text-foreground/60 hover:text-foreground"
                }`}>
                {roles[k].tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-start">

          {/* Left — features + stats + CTA */}
          <div>
            <h3 className="text-2xl lg:text-3xl font-bold mb-10 leading-snug">{r.headline}</h3>

            <ul className="space-y-7 mb-12">
              {r.points.map((p) => (
                <li key={p.t} className="flex gap-5">
                  <div className="w-px self-stretch shrink-0" style={{ background: "rgba(13,113,112,0.4)" }} />
                  <div>
                    <div className="text-sm font-semibold mb-1">{p.t}</div>
                    <div className="text-sm leading-relaxed" style={{ color: "var(--muted-fg)" }}>{p.b}</div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Stats as large numbers */}
            <div className="flex gap-10 mb-12">
              {r.stats.map(([val, label]) => (
                <div key={label}>
                  <div className="text-4xl font-bold tracking-tight" style={{ color: "#F3521B" }}>{val}</div>
                  <div className="text-xs font-mono uppercase tracking-wider mt-1" style={{ color: "var(--lo)" }}>{label}</div>
                </div>
              ))}
            </div>

            <Link href="/app"
              className="inline-flex items-center gap-2 px-8 h-14 bg-teal hover:bg-teal-hi text-background text-base font-medium rounded-full transition-all group">
              {r.cta}
              <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" viewBox="0 0 16 16" fill="none">
                <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>

          {/* Right — flow steps */}
          <div className="border border-foreground/10 p-8 lg:p-10">
            <div className="text-xs font-mono uppercase tracking-wider mb-10" style={{ color: "var(--lo)" }}>
              {active === "lenders" ? "Lender flow" : "Underwriter flow"}
            </div>

            <div className="relative">
              {/* Vertical connector */}
              <div className="absolute left-3 top-4 bottom-4 w-px" style={{ background: "rgba(13,113,112,0.2)" }} />

              <div className="space-y-8">
                {r.flow.map((item, i) => (
                  <div key={i} className="flex gap-5 items-start relative">
                    {/* Numbered circle */}
                    <div
                      className="shrink-0 w-7 h-7 rounded-full border flex items-center justify-center text-[10px] font-mono font-bold z-10"
                      style={{
                        background: "var(--background)",
                        borderColor: "#0D7170",
                        color: "#0D7170",
                      }}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </div>
                    <div className="pt-0.5">
                      <div className="text-xs font-mono uppercase tracking-wider mb-1" style={{ color: "#0D7170" }}>{item.label}</div>
                      <div className="text-sm leading-relaxed" style={{ color: "var(--muted-fg)" }}>{item.step}</div>
                    </div>
                  </div>
                ))}
              </div>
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
