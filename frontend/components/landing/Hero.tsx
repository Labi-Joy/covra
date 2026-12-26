"use client";
import Link from "next/link";
import { motion } from "framer-motion";

function AppScreen({ variant }: { variant: "healthy" | "loss" }) {
  const isLoss = variant === "loss";
  return (
    <div className="p-5 h-full flex flex-col gap-4">
      {/* header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-accent flex items-center justify-center">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M5 1L1 2.5v3c0 2 1.5 3.7 4 4.5 2.5-.8 4-2.5 4-4.5v-3L5 1z" fill="white"/>
            </svg>
          </div>
          <span className="text-[10px] font-semibold text-hi">blend-cover</span>
        </div>
        <div className="text-[8px] font-mono px-2 py-0.5 rounded-full bg-amber-dim text-amber border border-amber/20">Testnet</div>
      </div>

      {/* gauge */}
      <div className="flex flex-col items-center gap-1">
        <svg width="110" height="110" viewBox="0 0 110 110" fill="none">
          <circle cx="55" cy="55" r="42" stroke="currentColor" strokeWidth="5" fill="none" className="text-base-3"/>
          <circle cx="55" cy="55" r="42" stroke={isLoss ? "#EF4444" : "#10B981"} strokeWidth="5" fill="none"
            strokeDasharray="263.9" strokeDashoffset={isLoss ? "132" : "0"} strokeLinecap="round"
            style={{ transform: "rotate(-90deg)", transformOrigin: "55px 55px", transition: "stroke-dashoffset 1.5s ease, stroke 0.5s ease" }}/>
          <text x="55" y="50" textAnchor="middle" fill={isLoss ? "#EF4444" : "var(--t-hi)"} fontSize="16" fontFamily="var(--font-geist-mono), monospace" fontWeight="700">
            {isLoss ? "0.5000" : "1.0000"}
          </text>
          <text x="55" y="63" textAnchor="middle" fill="var(--t-lo)" fontSize="7" fontFamily="var(--font-geist-mono), monospace">
            b_rate
          </text>
        </svg>
        <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-mono border ${
          isLoss ? "bg-red-dim text-red border-red/20" : "bg-green-dim text-green border-green/20"
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${isLoss ? "bg-red" : "bg-green animate-pulse"}`}/>
          {isLoss ? "Loss recorded" : "Active"}
        </div>
      </div>

      {/* cover card */}
      <div className={`rounded-xl border p-3 ${isLoss ? "bg-orange-dim border-orange/20" : "bg-accent-dim border-accent/20"}`}>
        <div className={`text-[8px] font-mono uppercase tracking-wider mb-2 ${isLoss ? "text-orange" : "text-accent"}`}>
          {isLoss ? "Payout claimable" : "Cover active"}
        </div>
        <div className={`text-lg font-bold font-mono ${isLoss ? "text-orange" : "text-hi"}`}>
          {isLoss ? "+44.97 USDC" : "1,000.00 USDC"}
        </div>
        <div className="text-[8px] text-mid mt-0.5">{isLoss ? "Pro-rata share of loss event #0" : "Protected for 6d 14h"}</div>
      </div>

      {/* stats */}
      <div className="grid grid-cols-2 gap-2 mt-auto">
        {(isLoss
          ? [["Rate before", "1.0000"], ["Rate after", "0.5000"]]
          : [["UV TVL", "9,550 USDC"], ["Premium", "3% annual"]]
        ).map(([l, v]) => (
          <div key={l} className="bg-base-3 border border-line rounded-lg p-2">
            <div className="text-[7px] text-lo">{l}</div>
            <div className="text-[9px] font-mono font-semibold text-hi mt-0.5">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Phone({ variant = "healthy" }: { variant?: "healthy" | "loss" }) {
  return (
    <div className="relative w-[230px] h-[460px] rounded-[46px] bg-base-2 border border-line shadow-2xl overflow-hidden"
      style={{ boxShadow: "0 40px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.05)" }}>
      {/* side buttons */}
      <div className="absolute -right-[2px] top-24 w-[2px] h-10 bg-line rounded-l" />
      <div className="absolute -left-[2px] top-20 w-[2px] h-6 bg-line rounded-r" />
      <div className="absolute -left-[2px] top-28 w-[2px] h-10 bg-line rounded-r" />
      {/* screen inset */}
      <div className="absolute inset-[2px] rounded-[44px] overflow-hidden bg-base-1">
        <div className="flex justify-center pt-3.5 pb-1">
          <div className="w-24 h-5 rounded-full bg-black flex items-center justify-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-base-3" />
            <div className="w-3 h-3 rounded-full bg-base-3" />
          </div>
        </div>
        <div className="absolute inset-0 top-11 overflow-hidden">
          <AppScreen variant={variant} />
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section className="relative min-h-screen flex items-center pt-16 overflow-hidden">

      {/* Ambient teal glow — right side, behind phones */}
      <div
        className="absolute right-0 top-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full pointer-events-none hidden lg:block"
        style={{ background: "radial-gradient(circle, rgba(13,148,136,0.13) 0%, transparent 65%)" }}
      />
      {/* Ambient orange glow — left side, behind headline */}
      <div
        className="absolute left-0 top-1/3 w-[400px] h-[400px] rounded-full pointer-events-none opacity-60"
        style={{ background: "radial-gradient(circle, rgba(249,115,22,0.07) 0%, transparent 70%)" }}
      />

      <div className="max-w-6xl mx-auto px-6 w-full relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-16 items-center py-20">

          {/* Text */}
          <div className="max-w-2xl">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 text-xs font-mono text-mid border border-line rounded-full px-3 py-1.5 mb-10"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
              Live on Stellar Testnet
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.07, ease: [0.22, 1, 0.36, 1] }}
              className="text-[72px] sm:text-[88px] font-black leading-[0.93] tracking-[-0.04em] text-hi mb-8"
            >
              If the pool
              <br />
              breaks,
              <br />
              <span className="text-orange">you&apos;re paid.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18 }}
              className="text-base text-mid leading-relaxed mb-10 max-w-md"
            >
              Blend&apos;s b_rate is the trigger. When it drops 10+ basis points,
              covered lenders are paid automatically. No oracle. No vote. No committee.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.26 }}
              className="flex flex-wrap gap-3 mb-14"
            >
              <Link
                href="/app"
                className="px-6 py-3.5 rounded-xl bg-orange hover:bg-orange-hi text-[#1A1A1A] font-semibold text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
              >
                Launch app
              </Link>
              <a
                href="#how"
                className="px-6 py-3.5 rounded-xl border border-line hover:border-lo text-mid hover:text-hi text-sm font-medium transition-colors"
              >
                How it works
              </a>
            </motion.div>

            {/* Stat strip — four key numbers */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="grid grid-cols-4 gap-px bg-line rounded-2xl overflow-hidden border border-line"
            >
              {[
                { n: "3%", label: "Annual premium" },
                { n: "10bps", label: "Trigger" },
                { n: "7d", label: "Cover window" },
                { n: "∞", label: "Who triggers" },
              ].map(({ n, label }) => (
                <div key={label} className="bg-base px-4 py-3 text-center">
                  <div className="text-sm font-black font-mono text-orange leading-none mb-0.5">{n}</div>
                  <div className="text-[10px] text-lo">{label}</div>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Phone pair */}
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="hidden lg:flex items-end gap-4"
          >
            <div className="mb-10 opacity-40 scale-90 origin-bottom-right">
              <Phone variant="loss" />
            </div>
            <Phone variant="healthy" />
          </motion.div>

        </div>
      </div>
    </section>
  );
}
