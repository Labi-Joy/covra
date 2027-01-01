"use client";

import { useEffect, useRef, useState } from "react";

function OracleVisual() {
  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center gap-5 select-none">
      {/* Crossed-out oracle layer */}
      <div className="flex items-center gap-3" style={{ opacity: 0.3 }}>
        <div className="px-3 py-1.5 rounded text-xs font-mono" style={{ border: "1px dashed rgba(242,224,188,0.4)", color: "#F2E0BC" }}>
          Chainlink
        </div>
        <div className="w-8 h-px" style={{ background: "rgba(242,224,188,0.3)" }} />
        <div className="px-3 py-1.5 rounded text-xs font-mono" style={{ border: "1px dashed rgba(242,224,188,0.4)", color: "#F2E0BC" }}>
          Pyth
        </div>
      </div>
      {/* Big X */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 text-2xl font-bold" style={{ color: "#F3521B", opacity: 0.6 }}>✕</div>

      {/* Direct connection */}
      <div className="flex items-center gap-3 mt-2">
        <div className="px-4 py-3 rounded text-xs font-mono text-center" style={{ background: "rgba(13,113,112,0.25)", border: "1px solid rgba(13,113,112,0.6)", color: "#F2E0BC" }}>
          <div className="text-[10px] mb-1" style={{ color: "rgba(242,224,188,0.4)" }}>Blend pool</div>
          <div className="font-bold">b_rate</div>
        </div>

        <div className="flex flex-col items-center gap-1">
          <div className="text-[10px] font-mono" style={{ color: "rgba(242,224,188,0.3)" }}>direct read</div>
          <div className="flex items-center gap-1">
            <div className="w-10 h-px" style={{ background: "rgba(243,82,27,0.6)" }}>
              <div className="h-full" style={{ background: "#F3521B", animation: "slideRight 1.8s ease-in-out infinite" }} />
            </div>
            <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
              <path d="M1 4h6M4 1l3 3-3 3" stroke="#F3521B" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        <div className="px-4 py-3 rounded text-xs font-mono text-center" style={{ background: "rgba(243,82,27,0.12)", border: "1px solid rgba(243,82,27,0.5)", color: "#F2E0BC" }}>
          <div className="text-[10px] mb-1" style={{ color: "rgba(242,224,188,0.4)" }}>Covra</div>
          <div className="font-bold">trigger()</div>
        </div>
      </div>

      <div className="text-[10px] font-mono mt-1" style={{ color: "rgba(242,224,188,0.25)" }}>
        no external call · no trust
      </div>

      <style jsx>{`
        @keyframes slideRight {
          0% { width: 0; }
          60% { width: 100%; }
          100% { width: 100%; }
        }
      `}</style>
    </div>
  );
}

// Rates from the deployed curve: f0 = 1%, 3% at 80% utilization, where new cover stops.
// Costs are 1,000 USDC x rate x 30 / 365.
function PremiumVisual() {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-4 select-none px-4">
      <div className="text-7xl font-bold tracking-tight" style={{ color: "#0A1E1E" }}>1-3%</div>
      <div className="text-xs font-mono uppercase tracking-widest" style={{ color: "rgba(10,30,30,0.6)" }}>per year</div>
      <div className="w-full mt-2" style={{ borderTop: "1px solid rgba(10,30,30,0.1)", paddingTop: "16px" }}>
        {[
          ["0% used", "1% a year", "0.82 USDC"],
          ["40% used", "2% a year", "1.64 USDC"],
          ["80% used", "3% a year", "2.47 USDC"],
        ].map(([used, rate, cost]) => (
          <div key={used} className="grid grid-cols-3 items-center py-1.5 text-xs font-mono" style={{ color: "rgba(10,30,30,0.65)", borderBottom: "1px solid rgba(10,30,30,0.06)" }}>
            <span className="text-left">{used}</span>
            <span className="text-center">{rate}</span>
            <span className="text-right" style={{ color: "#F3521B", fontWeight: 600 }}>{cost}</span>
          </div>
        ))}
      </div>
      <div className="text-[10px] font-mono text-center" style={{ color: "rgba(10,30,30,0.6)" }}>example: 1,000 USDC covered for 30 days</div>
    </div>
  );
}

function TriggerVisual({ light }: { light?: boolean }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick(p => (p + 1) % 100), 60);
    return () => clearInterval(t);
  }, []);

  const pts: [number, number][] = [
    [20, 50], [45, 50], [55, 50], [65, 50],
    [75, 68], [80, 85], [85, 90], [100, 90],
    [115, 90], [130, 90], [160, 90],
  ];
  const phase = tick / 100;
  const triggerFired = phase > 0.5;

  const lineBase = light ? "rgba(10,30,30,0.08)" : "rgba(242,224,188,0.06)";
  const checkpoint = light ? "rgba(10,30,30,0.25)" : "rgba(242,224,188,0.2)";
  const checkpointText = light ? "rgba(10,30,30,0.45)" : "rgba(242,224,188,0.4)";
  const rateLine = triggerFired ? "#F3521B" : (light ? "rgba(10,30,30,0.7)" : "rgba(242,224,188,0.7)");
  const axisLabel = light ? "rgba(10,30,30,0.3)" : "rgba(242,224,188,0.3)";
  const footerText = light ? "rgba(10,30,30,0.25)" : "rgba(242,224,188,0.25)";

  return (
    <div className="w-full h-full flex flex-col justify-center px-2 select-none">
      <svg viewBox="0 0 180 130" className="w-full" style={{ maxHeight: "250px" }}>
        {[30, 50, 70, 90].map(y => (
          <line key={y} x1="10" y1={y} x2="170" y2={y} stroke={lineBase} strokeWidth="1" />
        ))}
        <line x1="10" y1="50" x2="170" y2="50" stroke={checkpoint} strokeWidth="1" strokeDasharray="4 3" />
        <text x="12" y="47" fontSize="7" fontFamily="monospace" fill={checkpointText}>checkpoint 1.0000</text>
        <line x1="10" y1="60" x2="170" y2="60" stroke="rgba(243,82,27,0.3)" strokeWidth="1" strokeDasharray="2 3" />
        <text x="12" y="58" fontSize="7" fontFamily="monospace" fill="rgba(243,82,27,0.5)">trigger -1bp</text>
        <polyline
          points={pts.map(([x, y]) => `${x},${y}`).join(" ")}
          fill="none"
          stroke={rateLine}
          strokeWidth="2"
          strokeLinejoin="round"
          style={{ transition: "stroke 0.3s" }}
        />
        <polyline points="65,50 75,68 80,85 85,90 100,90 130,90 160,90 160,50" fill="rgba(243,82,27,0.08)" stroke="none" />
        <circle cx="80" cy="85" r={triggerFired ? "5" : "3"} fill="#F3521B" style={{ transition: "all 0.3s" }}>
          <animate attributeName="r" values="4;6;4" dur="1.2s" repeatCount="indefinite" />
        </circle>
        {triggerFired && <text x="88" y="82" fontSize="7" fontFamily="monospace" fill="#F3521B">trigger()</text>}
        <text x="162" y="53" fontSize="7" fontFamily="monospace" fill={axisLabel}>1.0000</text>
        <text x="162" y="93" fontSize="7" fontFamily="monospace" fill={axisLabel}>0.9880</text>
      </svg>
      <div className="flex justify-between text-[10px] font-mono px-2 mt-1" style={{ color: footerText }}>
        <span>deposit</span>
        <span>loss event</span>
      </div>
    </div>
  );
}

function PayoutVisual() {
  const wallets = [
    { addr: "GAXK…3F7Q", amount: "44.97", delay: 0 },
    { addr: "GBT2…9WRM", amount: "31.20", delay: 300 },
    { addr: "GCF8…1KPZ", amount: "18.56", delay: 600 },
    { addr: "GDNA…5SJE", amount: "9.24", delay: 900 },
  ];
  const [visible, setVisible] = useState(0);
  useEffect(() => {
    if (visible >= wallets.length) return;
    const t = setTimeout(() => setVisible(v => v + 1), wallets[visible]?.delay ?? 300);
    return () => clearTimeout(t);
  }, [visible]);

  return (
    <div className="w-full h-full flex flex-col justify-center gap-2 px-2 select-none">
      <div className="flex justify-between text-[10px] font-mono mb-1 px-1" style={{ color: "rgba(242,224,188,0.25)" }}>
        <span>wallet</span>
        <span>claimable</span>
      </div>
      {wallets.map((w, i) => (
        <div
          key={w.addr}
          className="flex items-center justify-between px-3 py-2.5 rounded transition-all duration-500"
          style={{
            background: i < visible ? "rgba(13,113,112,0.15)" : "rgba(242,224,188,0.03)",
            border: `1px solid ${i < visible ? "rgba(13,113,112,0.4)" : "rgba(242,224,188,0.06)"}`,
            opacity: i < visible ? 1 : 0.3,
            transform: i < visible ? "translateX(0)" : "translateX(-6px)",
          }}
        >
          <div className="flex items-center gap-2">
            <div
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: i < visible ? "#0D7170" : "rgba(242,224,188,0.2)" }}
            />
            <span className="text-xs font-mono" style={{ color: "rgba(242,224,188,0.6)" }}>{w.addr}</span>
          </div>
          <span className="text-xs font-mono font-semibold" style={{ color: i < visible ? "#F2E0BC" : "rgba(242,224,188,0.2)" }}>
            +{w.amount} USDC
          </span>
        </div>
      ))}
      <div className="text-[10px] font-mono text-center mt-1" style={{ color: "rgba(242,224,188,0.2)" }}>
        example amounts · no vote · no paperwork
      </div>
    </div>
  );
}

type Card = { n: string; title: string; desc: string; visual: "oracle" | "premium" | "trigger" | "payout"; span: string; lightBg?: boolean };

const cards: Card[] = [
  {
    n: "01",
    title: "Zero oracles",
    desc: "The trigger reads b_rate directly from the pool's storage slot. No external feed, no price manipulation surface.",
    visual: "oracle",
    span: "lg:col-span-3",
  },
  {
    n: "02",
    title: "A premium you see first",
    desc: "The rate rises as more of the underwriting capital is used. You see the exact cost before you sign.",
    visual: "premium",
    span: "lg:col-span-2",
    lightBg: true,
  },
  {
    n: "03",
    title: "1 bp threshold",
    desc: "A drop of 1 basis point or more from the last checkpoint triggers a loss event. The rule is in the contract.",
    visual: "trigger",
    span: "lg:col-span-2",
    lightBg: true,
  },
  {
    n: "04",
    title: "Automatic pro-rata payout",
    desc: "Once a recorded loss is processed, every covered lender can claim their share. No forms, no committee.",
    visual: "payout",
    span: "lg:col-span-3",
  },
];

function BentoCard({ card, i }: { card: Card; i: number }) {
  const [vis, setVis] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVis(true); }, { threshold: 0.1 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  const bg = card.lightBg ? "#FBF6EC" : "#083F3F";
  const textHi = card.lightBg ? "#0A1E1E" : "#F2E0BC";
  const textLo = card.lightBg ? "rgba(10,30,30,0.45)" : "rgba(242,224,188,0.45)";
  const borderCol = card.lightBg ? "rgba(10,30,30,0.1)" : "rgba(242,224,188,0.07)";

  return (
    <div
      ref={ref}
      className={`${card.span} flex flex-col transition-all duration-700`}
      style={{
        opacity: vis ? 1 : 0,
        transform: vis ? "none" : "translateY(24px)",
        transitionDelay: `${i * 80}ms`,
      }}
    >
      <div
        className="flex flex-col h-full"
        style={{ background: bg, border: `1px solid ${borderCol}` }}
      >
        {/* Text block */}
        <div className="p-7 pb-5">
          <div className="flex items-center gap-3 mb-4">
            <span className="font-mono text-xs" style={{ color: card.lightBg ? "rgba(10,30,30,0.3)" : "rgba(242,224,188,0.3)" }}>{card.n}</span>
            <div className="h-px flex-1" style={{ background: borderCol }} />
          </div>
          <h3 className="text-2xl font-bold mb-2 tracking-tight" style={{ color: textHi }}>{card.title}</h3>
          <p className="text-sm leading-relaxed" style={{ color: textLo }}>{card.desc}</p>
        </div>

        {/* Visual block */}
        <div className="flex-1 min-h-[240px] px-4 pb-6" style={{ color: textHi }}>
          {card.visual === "oracle"   && <OracleVisual />}
          {card.visual === "premium" && <PremiumVisual />}
          {card.visual === "trigger" && <TriggerVisual light={card.lightBg} />}
          {card.visual === "payout"  && <PayoutVisual />}
        </div>
      </div>
    </div>
  );
}

export function BentoGrid() {
  const [vis, setVis] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVis(true); }, { threshold: 0.05 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  return (
    <section id="why" ref={ref} className="relative py-24 lg:py-32">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">

        <div className="mb-16 lg:mb-20">
          <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "var(--muted-fg)" }}>
            <span className="w-8 h-px bg-foreground/30" />
            Why Covra
          </span>
          <h2
            className={`text-4xl lg:text-6xl font-bold tracking-tight transition-all duration-700 ${vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
          >
            Everything automatic.
            <br />
            <span style={{ color: "#0D7170" }}>Nothing to trust.</span>
          </h2>
          <p
            className={`mt-6 text-lg max-w-2xl leading-relaxed transition-all duration-700 delay-100 ${vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
            style={{ color: "var(--muted-fg)" }}
          >
            When a lending pool is written off, b_rate drops permanently. Every lender takes the loss instantly.
            Covra makes coverage automatic because the trigger already lives on-chain.
          </p>
        </div>

        <div className="grid lg:grid-cols-5 gap-3">
          {cards.map((card, i) => (
            <BentoCard key={card.n} card={card} i={i} />
          ))}
        </div>

      </div>
    </section>
  );
}
