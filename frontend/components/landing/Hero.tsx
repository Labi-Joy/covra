"use client";
import Link from "next/link";

function CoverVisual() {
  return (
    <div className="relative w-full h-full flex items-center justify-center select-none">
      {/* Outer glow atmosphere */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-[520px] h-[520px] rounded-full opacity-20"
          style={{ background: "radial-gradient(circle, #0D7170 0%, transparent 65%)" }} />
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-[300px] h-[300px] rounded-full opacity-10"
          style={{ background: "radial-gradient(circle, #F3521B 0%, transparent 70%)" }} />
      </div>

      {/* Main arc — the coverage ring */}
      <svg width="420" height="420" viewBox="0 0 420 420" fill="none" className="relative z-10">
        {/* Outer track */}
        <circle cx="210" cy="210" r="180" stroke="rgba(13,113,112,0.15)" strokeWidth="1.5" fill="none"/>
        {/* Middle track */}
        <circle cx="210" cy="210" r="155" stroke="rgba(13,113,112,0.08)" strokeWidth="1" fill="none"/>

        {/* Coverage arc — healthy (teal, nearly full) */}
        <circle
          cx="210" cy="210" r="168"
          stroke="#0D7170" strokeWidth="12" fill="none"
          strokeDasharray="1055.6"
          strokeDashoffset="150"
          strokeLinecap="round"
          style={{ transform: "rotate(-90deg)", transformOrigin: "210px 210px" }}
          opacity="0.6"
        />
        {/* Loss arc — orange, partial */}
        <circle
          cx="210" cy="210" r="168"
          stroke="#F3521B" strokeWidth="12" fill="none"
          strokeDasharray="1055.6"
          strokeDashoffset="528"
          strokeLinecap="round"
          style={{ transform: "rotate(-90deg)", transformOrigin: "210px 210px" }}
          opacity="0.9"
        />

        {/* Tick marks */}
        {Array.from({ length: 24 }).map((_, i) => {
          const angle = (i / 24) * 360;
          const rad = (angle * Math.PI) / 180;
          const r1 = 192, r2 = i % 6 === 0 ? 184 : 189;
          return (
            <line
              key={i}
              x1={210 + r1 * Math.cos(rad)}
              y1={210 + r1 * Math.sin(rad)}
              x2={210 + r2 * Math.cos(rad)}
              y2={210 + r2 * Math.sin(rad)}
              stroke="rgba(13,113,112,0.3)"
              strokeWidth={i % 6 === 0 ? 2 : 1}
            />
          );
        })}

        {/* Center — b_rate readout */}
        <circle cx="210" cy="210" r="100" fill="rgba(13,113,112,0.06)" stroke="rgba(13,113,112,0.2)" strokeWidth="1"/>

        <text x="210" y="196" textAnchor="middle" fill="#E8F8F8" fontSize="30" fontFamily="var(--font-geist-mono), monospace" fontWeight="800" letterSpacing="-1">
          0.5000
        </text>
        <text x="210" y="218" textAnchor="middle" fill="rgba(13,113,112,0.7)" fontSize="11" fontFamily="var(--font-geist-mono), monospace" letterSpacing="2">
          B_RATE
        </text>
        <text x="210" y="244" textAnchor="middle" fill="#F3521B" fontSize="11" fontFamily="var(--font-geist-mono), monospace" fontWeight="600">
          -50bps EVENT
        </text>

        {/* Dot at loss point */}
        <circle
          cx={210 + 168 * Math.cos(((-90 + 180) * Math.PI) / 180)}
          cy={210 + 168 * Math.sin(((-90 + 180) * Math.PI) / 180)}
          r="8" fill="#F3521B"
        />
        <circle
          cx={210 + 168 * Math.cos(((-90 + 180) * Math.PI) / 180)}
          cy={210 + 168 * Math.sin(((-90 + 180) * Math.PI) / 180)}
          r="14" fill="#F3521B" opacity="0.2"
        />
      </svg>

      {/* Floating label — payout */}
      <div className="absolute bottom-[14%] right-[8%] flex flex-col items-end gap-1">
        <div className="text-[10px] font-mono text-orange uppercase tracking-widest">Payout triggered</div>
        <div className="text-2xl font-black font-mono text-orange">+44.97 USDC</div>
        <div className="text-[10px] font-mono text-mid">pro-rata share · loss event #0</div>
      </div>

      {/* Floating label — pool */}
      <div className="absolute top-[16%] left-[6%] flex flex-col gap-1">
        <div className="text-[10px] font-mono text-teal-text uppercase tracking-widest">Pool TVL</div>
        <div className="text-xl font-black font-mono text-hi">9,550 USDC</div>
        <div className="text-[10px] font-mono text-mid">underwriter vault</div>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section className="relative min-h-screen flex items-center overflow-hidden">

      <div className="max-w-7xl mx-auto px-8 w-full relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-0 items-center min-h-screen py-24">

          {/* Left — content */}
          <div className="flex flex-col justify-center max-w-xl">

            <div className="inline-flex items-center gap-2 text-xs font-mono text-teal-text mb-12 self-start">
              <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
              Live on Stellar Testnet
            </div>

            <h1 className="text-[76px] sm:text-[96px] font-black leading-[0.88] tracking-[-0.04em] mb-8">
              <span className="text-hi">If the pool<br />breaks,</span>
              <br />
              <span className="text-orange">you&apos;re paid.</span>
            </h1>

            <p className="text-base text-mid leading-relaxed mb-10 max-w-sm">
              Blend&apos;s b_rate is the trigger. When it drops 10+ basis points,
              covered lenders are paid automatically — no oracle, no vote.
            </p>

            <div className="flex items-center gap-4 mb-16">
              <Link href="/app"
                className="px-7 py-4 rounded-xl bg-orange hover:bg-orange-hi text-[#1A1A1A] font-bold text-sm transition-all"
                style={{ boxShadow: "0 0 32px rgba(243,82,27,0.25)" }}
              >
                Launch app
              </Link>
              <a href="#how" className="text-sm font-medium text-mid hover:text-hi transition-colors">
                How it works →
              </a>
            </div>

            {/* Stat strip */}
            <div className="flex items-center gap-8">
              {[
                { n: "3%", label: "Annual premium" },
                { n: "10bps", label: "Trigger threshold" },
                { n: "7d", label: "Cover window" },
              ].map(({ n, label }) => (
                <div key={label}>
                  <div className="text-xl font-black font-mono text-hi leading-none">{n}</div>
                  <div className="text-[11px] text-lo mt-1">{label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right — visual */}
          <div className="hidden lg:block relative h-[700px]">
            <CoverVisual />
          </div>

        </div>
      </div>

      {/* Background atmosphere */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 right-0 -translate-y-1/2 w-[800px] h-[800px]"
          style={{ background: "radial-gradient(ellipse at right, rgba(13,113,112,0.12) 0%, transparent 60%)" }} />
        <div className="absolute bottom-0 left-1/4 w-[600px] h-[300px]"
          style={{ background: "radial-gradient(ellipse at bottom, rgba(243,82,27,0.05) 0%, transparent 70%)" }} />
      </div>
    </section>
  );
}
