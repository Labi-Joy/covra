"use client";

import { useEffect, useRef, useState } from "react";

function Counter({ end, suffix = "", prefix = "" }: { end: number; suffix?: string; prefix?: string }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !done.current) {
        done.current = true;
        const start = performance.now();
        const dur = 1800;
        const tick = (now: number) => {
          const p = Math.min((now - start) / dur, 1);
          const ease = 1 - Math.pow(1 - p, 3);
          setN(Math.floor(ease * end));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    }, { threshold: 0.5 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [end]);
  return (
    <div ref={ref} className="text-5xl lg:text-7xl font-bold tracking-tight">
      {prefix}{n.toLocaleString()}{suffix}
    </div>
  );
}

const stats = [
  { prefix: "$", end: 10, suffix: "M+", label: "Lost to pool write-offs" },
  { prefix: "", end: 47, suffix: "%", label: "XLM reserve write-down" },
  { prefix: "", end: 10, suffix: "bps", label: "Trigger threshold" },
  { prefix: "", end: 3, suffix: "%", label: "Annual cover premium" },
];

export function TheProblem() {
  const [vis, setVis] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVis(true); }, { threshold: 0.1 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  return (
    <section ref={ref} className="relative py-24 lg:py-32 border-y border-foreground/10">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8 mb-16 lg:mb-24">
          <div>
            <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "var(--muted-fg)" }}>
              <span className="w-8 h-px bg-foreground/30" />
              22 Feb 2026 · Stellar Mainnet
            </span>
            <h2 className={`text-4xl lg:text-6xl font-bold tracking-tight transition-all duration-700 ${vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
              The loss already
              <br />
              <span style={{ color: "#F3521B" }}>happened.</span>
            </h2>
          </div>
          <div className="flex flex-col gap-6 max-w-sm">
            <p className="leading-relaxed" style={{ color: "var(--muted-fg)" }}>
              When borrowers couldn&apos;t repay and the backstop was wiped, the pool permanently
              wrote down the b_rate. Lenders took the hit instantly, on-chain, immutably.
            </p>
            <div className="border-l-2 pl-5" style={{ borderColor: "#F3521B" }}>
              <p className="text-sm font-mono" style={{ color: "var(--lo)" }}>
                &ldquo;Lenders carried this loss on-chain.&rdquo;
              </p>
              <p className="text-xs font-mono mt-2" style={{ color: "var(--lo)", opacity: 0.6 }}>
                Stellar Mainnet · Feb 2026 · verifiable on-chain
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-foreground/10">
          {stats.map((s, i) => (
            <div key={s.label}
              className="bg-background p-8 lg:p-12 transition-all duration-700"
              style={{ transitionDelay: `${i * 80}ms`, opacity: vis ? 1 : 0, transform: vis ? "none" : "translateY(24px)" }}>
              <Counter end={s.end} suffix={s.suffix} prefix={s.prefix} />
              <div className="mt-3 text-base" style={{ color: "var(--muted-fg)" }}>{s.label}</div>
            </div>
          ))}
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            { label: "XLM reserve", rate: 0.4756, note: "47.56% of par — lenders lost ~52%" },
            { label: "USDC reserve", rate: 0.9926, note: "99.26% of par — still a real write-down" },
          ].map(({ label, rate, note }, i) => (
            <div key={label} className="border border-foreground/10 p-6 rounded-none">
              <div className="flex items-baseline justify-between mb-4">
                <span className="text-sm font-mono" style={{ color: "var(--muted-fg)" }}>{label}</span>
                <span className="text-2xl font-bold" style={{ color: rate < 0.95 ? "#EF4444" : "#F59E0B" }}>{rate.toFixed(4)}</span>
              </div>
              <div className="h-1 w-full rounded-full overflow-hidden" style={{ background: "var(--border)" }}>
                <div className="h-full rounded-full transition-all duration-1000"
                  style={{ width: vis ? `${rate * 100}%` : "0%", background: rate < 0.95 ? "#EF4444" : "#F59E0B",
                    transitionDelay: `${i * 200 + 400}ms` }} />
              </div>
              <div className="text-xs font-mono mt-3" style={{ color: "var(--lo)" }}>{note}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
