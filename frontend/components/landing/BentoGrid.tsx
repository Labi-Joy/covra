"use client";

import { useEffect, useRef, useState } from "react";

function OracleVisual() {
  return (
    <svg viewBox="0 0 200 160" className="w-full h-full">
      <circle cx="100" cy="80" r="8" fill="currentColor" opacity="0.9">
        <animate attributeName="r" values="8;10;8" dur="2.5s" repeatCount="indefinite" />
      </circle>
      {[0,1,2,3,4,5].map((i) => {
        const angle = i * 60 * Math.PI / 180;
        const r = 44;
        return (
          <g key={i}>
            <line x1="100" y1="80"
              x2={100 + Math.cos(angle) * r} y2={80 + Math.sin(angle) * r}
              stroke="currentColor" strokeWidth="1" opacity="0.25">
              <animate attributeName="opacity" values="0.25;0.7;0.25" dur="2s" begin={`${i*0.3}s`} repeatCount="indefinite" />
            </line>
            <circle cx={100 + Math.cos(angle) * r} cy={80 + Math.sin(angle) * r}
              r="5" fill="none" stroke="currentColor" strokeWidth="1.5">
              <animate attributeName="r" values="5;7;5" dur="2s" begin={`${i*0.3}s`} repeatCount="indefinite" />
            </circle>
          </g>
        );
      })}
      <circle cx="100" cy="80" r="28" fill="none" stroke="currentColor" strokeWidth="1" opacity="0">
        <animate attributeName="r" values="20;60" dur="2.5s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.5;0" dur="2.5s" repeatCount="indefinite" />
      </circle>
      <text x="100" y="140" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="currentColor" opacity="0.4">b_rate slot</text>
    </svg>
  );
}

function PremiumVisual() {
  return (
    <svg viewBox="0 0 200 160" className="w-full h-full">
      <text x="100" y="75" textAnchor="middle" fontSize="44" style={{ fontFamily: "var(--font-instrument), 'Instrument Sans', system-ui, sans-serif", fontWeight: "700" }} fill="currentColor">3%</text>
      <text x="100" y="98" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="currentColor" opacity="0.5">ANNUAL FLAT RATE</text>
      {[0,1,2].map((i) => (
        <rect key={i} x={68 + i * 22} y="118" width="16" height="6" rx="3" fill="currentColor" opacity="0.3">
          <animate attributeName="opacity" values="0.3;0.9;0.3" dur="1.5s" begin={`${i*0.4}s`} repeatCount="indefinite" />
        </rect>
      ))}
    </svg>
  );
}

function TriggerVisual() {
  return (
    <svg viewBox="0 0 200 160" className="w-full h-full">
      <line x1="30" y1="80" x2="170" y2="80" stroke="currentColor" strokeWidth="1" opacity="0.2" />
      <line x1="30" y1="45" x2="170" y2="45" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" opacity="0.15" />
      <polyline points="30,80 60,80 80,80 95,45 100,110 105,45 115,80 170,80"
        fill="none" stroke="currentColor" strokeWidth="2" opacity="0.8">
        <animate attributeName="stroke-dasharray" values="0,500;500,0" dur="3s" repeatCount="indefinite" />
      </polyline>
      <circle cx="100" cy="80" r="6" fill="currentColor">
        <animate attributeName="cy" values="80;45;80" dur="1.5s" repeatCount="indefinite" />
      </circle>
      <text x="100" y="140" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="currentColor" opacity="0.4">-10bps trigger point</text>
    </svg>
  );
}

function PayoutVisual() {
  return (
    <svg viewBox="0 0 200 160" className="w-full h-full">
      {[0,1,2,3].map((i) => (
        <g key={i}>
          <rect x="30" y={25 + i * 32} width="140" height="22" rx="4" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.3" />
          <rect x="30" y={25 + i * 32} width="140" height="22" rx="4" fill="currentColor" opacity="0.06" />
          <text x="45" y={40 + i * 32} fontSize="8" fontFamily="monospace" fill="currentColor" opacity="0.5">0x{(i * 7 + 3).toString(16).padStart(4,"0")}…</text>
          <text x="160" y={40 + i * 32} textAnchor="end" fontSize="8" fontFamily="monospace" fill="currentColor" opacity="0.8">
            {["+44.97", "+31.20", "+18.56", "+9.24"][i]} USDC
          </text>
          <animate attributeName="opacity" begin={`${i * 0.3}s`} dur="2s" values="0.3;1;0.3" repeatCount="indefinite" />
        </g>
      ))}
    </svg>
  );
}

const features = [
  {
    n: "01",
    title: "Zero oracles",
    desc: "The trigger is the pool's own b_rate storage slot — read directly on-chain. No external data feed, no price manipulation surface, no trusted third party.",
    visual: "oracle",
  },
  {
    n: "02",
    title: "3% annual premium",
    desc: "Flat rate charged upfront for a 7-day cover window. No dynamic pricing, no auction. You know exactly what you pay before you deposit.",
    visual: "premium",
  },
  {
    n: "03",
    title: "10 bps threshold",
    desc: "A drop of 10 or more basis points from the last poke() checkpoint automatically qualifies as a loss event. The rule is in the contract, not a committee.",
    visual: "trigger",
  },
  {
    n: "04",
    title: "Automatic pro-rata payout",
    desc: "When trigger() is called, every covered lender's share is calculated and claimable instantly. No forms, no approval, no waiting period.",
    visual: "payout",
  },
];

function Visual({ type }: { type: string }) {
  switch (type) {
    case "oracle":   return <OracleVisual />;
    case "premium":  return <PremiumVisual />;
    case "trigger":  return <TriggerVisual />;
    case "payout":   return <PayoutVisual />;
    default:         return <OracleVisual />;
  }
}

function FeatureRow({ f, i }: { f: typeof features[0]; i: number }) {
  const [vis, setVis] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVis(true); }, { threshold: 0.15 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={ref}
      className={`group transition-all duration-700`}
      style={{ transitionDelay: `${i * 80}ms`, opacity: vis ? 1 : 0, transform: vis ? "none" : "translateY(32px)" }}>
      <div className="flex flex-col lg:flex-row gap-8 lg:gap-16 py-12 lg:py-20 border-b border-foreground/10">
        <div className="shrink-0 w-8">
          <span className="font-mono text-xs text-foreground/35">{f.n}</span>
        </div>
        <div className="flex-1 grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <h3 className="text-3xl lg:text-4xl font-bold mb-5 group-hover:translate-x-2 transition-transform duration-500">
              {f.title}
            </h3>
            <p className="text-lg leading-relaxed" style={{ color: "var(--muted-fg)" }}>
              {f.desc}
            </p>
          </div>
          <div className="flex justify-center lg:justify-end">
            <div className="w-52 h-44" style={{ color: "#0D7170" }}>
              <Visual type={f.visual} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function BentoGrid() {
  const [vis, setVis] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVis(true); }, { threshold: 0.1 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  return (
    <section id="why" ref={ref} className="relative py-24 lg:py-32">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
        <div className="mb-16 lg:mb-24">
          <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "var(--muted-fg)" }}>
            <span className="w-8 h-px bg-foreground/30" />
            Why Covra
          </span>
          <h2 className={`text-4xl lg:text-6xl font-bold tracking-tight transition-all duration-700 ${vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
            Everything automatic.
            <br />
            <span style={{ color: "#0D7170" }}>Nothing to trust.</span>
          </h2>
          <p className={`mt-6 text-lg max-w-2xl leading-relaxed transition-all duration-700 delay-100 ${vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
            style={{ color: "var(--muted-fg)" }}>
            When a lending pool is written off, the b_rate drops permanently. Every lender takes the loss instantly — no warning, no recourse, no committee to appeal to. Covra makes the coverage automatic because the trigger already lives on-chain: the pool&apos;s own exchange rate.
          </p>
        </div>
        <div>
          {features.map((f, i) => <FeatureRow key={f.n} f={f} i={i} />)}
        </div>
      </div>
    </section>
  );
}
