"use client";

import { useEffect, useRef, useState } from "react";

const steps = [
  {
    n: "I",
    title: "Deposit + pay premium",
    desc: "Put USDC into the protected vault. Pay 3% annual upfront for a 7-day window. Cover is active the moment your transaction confirms.",
    state: `pool.deposit({
  amount: "1000.00 USDC",
  window: "7 days",
  premium: "0.58 USDC"
})

// Cover active immediately
// b_rate checkpoint: 1.0000`,
  },
  {
    n: "II",
    title: "b_rate is watched",
    desc: "The contract records a b_rate checkpoint at deposit time. Any wallet can compare the current b_rate to that checkpoint at any time.",
    state: `blend.getBRate({
  pool: "USDC-XLM",
  block: "current"
})

// checkpoint: 1.0000
// current:    0.9880
// delta:      -120bps`,
  },
  {
    n: "III",
    title: "Anyone calls trigger()",
    desc: "If b_rate drops 10+ bps, trigger() is public — any wallet calls it. Settlement runs entirely on-chain. No governance vote. No committee.",
    state: `cover.trigger({
  pool: "USDC-XLM",
  caller: "any wallet"
})

// Loss event #1 recorded
// Payout claimable: +44.97 USDC`,
  },
];

export function HowItWorksLanding() {
  const [active, setActive] = useState(0);
  const [vis, setVis] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVis(true); }, { threshold: 0.1 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const t = setInterval(() => setActive((p) => (p + 1) % steps.length), 5000);
    return () => clearInterval(t);
  }, []);

  return (
    <section id="how" ref={ref}
      className="relative py-24 lg:py-32 overflow-hidden"
      style={{ background: "#111110", color: "#FAFAF8" }}>

      {/* diagonal lines */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{
        backgroundImage: `repeating-linear-gradient(-45deg, transparent, transparent 40px, currentColor 40px, currentColor 41px)`
      }} />

      <div className="relative z-10 max-w-[1400px] mx-auto px-6 lg:px-12">
        <div className="mb-16 lg:mb-24">
          <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "rgba(250,250,248,0.4)" }}>
            <span className="w-8 h-px" style={{ background: "rgba(250,250,248,0.2)" }} />
            Process
          </span>
          <h2 className={`text-4xl lg:text-6xl font-display tracking-tight transition-all duration-700 ${vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
            Three steps.
            <br />
            <span style={{ color: "rgba(250,250,248,0.4)" }}>No committee.</span>
          </h2>
        </div>

        <div className="grid lg:grid-cols-2 gap-16 lg:gap-24">
          {/* Steps */}
          <div>
            {steps.map((s, i) => (
              <button key={s.n} type="button" onClick={() => setActive(i)}
                className={`w-full text-left py-8 border-b transition-all duration-500 group ${
                  active === i ? "opacity-100" : "opacity-35 hover:opacity-60"
                }`}
                style={{ borderColor: "rgba(250,250,248,0.1)" }}>
                <div className="flex items-start gap-6">
                  <span className="font-display text-3xl" style={{ color: "rgba(250,250,248,0.25)" }}>{s.n}</span>
                  <div className="flex-1">
                    <h3 className="text-2xl lg:text-3xl font-display mb-3 group-hover:translate-x-2 transition-transform duration-300">
                      {s.title}
                    </h3>
                    <p className="leading-relaxed" style={{ color: "rgba(250,250,248,0.5)" }}>{s.desc}</p>
                    {active === i && (
                      <div className="mt-4 h-px overflow-hidden" style={{ background: "rgba(250,250,248,0.15)" }}>
                        <div className="h-full" style={{
                          background: "#F3521B",
                          animation: "progress-bar 5s linear forwards",
                        }} />
                      </div>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* State display */}
          <div className="lg:sticky lg:top-32 self-start">
            <div className="border overflow-hidden" style={{ borderColor: "rgba(250,250,248,0.1)" }}>
              <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: "rgba(250,250,248,0.1)" }}>
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ background: "rgba(250,250,248,0.15)" }} />
                  <div className="w-3 h-3 rounded-full" style={{ background: "rgba(250,250,248,0.15)" }} />
                  <div className="w-3 h-3 rounded-full" style={{ background: "rgba(250,250,248,0.15)" }} />
                </div>
                <span className="text-xs font-mono" style={{ color: "rgba(250,250,248,0.3)" }}>cover-protocol.ts</span>
              </div>
              <div className="p-8 font-mono text-sm min-h-[280px]">
                <pre style={{ color: "rgba(250,250,248,0.65)" }}>
                  {steps[active].state.split("\n").map((line, li) => (
                    <div key={`${active}-${li}`} className="leading-loose"
                      style={{ opacity: 0, transform: "translateX(-6px)", animation: `lineReveal 0.35s cubic-bezier(0.22,1,0.36,1) ${li * 70}ms forwards` }}>
                      <span className="select-none w-8 inline-block" style={{ color: "rgba(250,250,248,0.2)" }}>{li + 1}</span>
                      {line}
                    </div>
                  ))}
                </pre>
              </div>
              <div className="px-6 py-4 border-t flex items-center gap-3" style={{ borderColor: "rgba(250,250,248,0.1)" }}>
                <span className="w-2 h-2 rounded-full bg-green animate-pulse" />
                <span className="text-xs font-mono" style={{ color: "rgba(250,250,248,0.35)" }}>Testnet · no real funds</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes lineReveal {
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </section>
  );
}
