"use client";
import Link from "next/link";
import { motion } from "framer-motion";

function AppScreen({ variant }: { variant: "healthy" | "loss" }) {
  const isLoss = variant === "loss";
  return (
    <div className="p-5 h-full flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-orange flex items-center justify-center">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M5 1L1 2.5v3c0 2 1.5 3.7 4 4.5 2.5-.8 4-2.5 4-4.5v-3L5 1z" fill="#1A1A1A" fillOpacity="0.9"/>
            </svg>
          </div>
          <span className="text-[10px] font-semibold text-hi">blend-cover</span>
        </div>
        <div className="text-[8px] font-mono px-2 py-0.5 rounded-full bg-orange-dim text-orange border border-orange/20">Testnet</div>
      </div>

      <div className="flex flex-col items-center gap-1">
        <svg width="110" height="110" viewBox="0 0 110 110" fill="none">
          <circle cx="55" cy="55" r="42" stroke="currentColor" strokeWidth="5" fill="none" className="text-base-3 opacity-30"/>
          <circle cx="55" cy="55" r="42" stroke={isLoss ? "#EF4444" : "#10B981"} strokeWidth="5" fill="none"
            strokeDasharray="263.9" strokeDashoffset={isLoss ? "132" : "0"} strokeLinecap="round"
            style={{ transform: "rotate(-90deg)", transformOrigin: "55px 55px", transition: "stroke-dashoffset 1.5s ease" }}/>
          <text x="55" y="50" textAnchor="middle" fill={isLoss ? "#EF4444" : "var(--t-hi)"} fontSize="16" fontFamily="var(--font-geist-mono), monospace" fontWeight="700">
            {isLoss ? "0.5000" : "1.0000"}
          </text>
          <text x="55" y="63" textAnchor="middle" fill="var(--t-lo)" fontSize="7" fontFamily="var(--font-geist-mono), monospace">b_rate</text>
        </svg>
        <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-mono border ${
          isLoss ? "bg-red-dim text-red border-red/20" : "bg-green-dim text-green border-green/20"
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${isLoss ? "bg-red" : "bg-green animate-pulse"}`}/>
          {isLoss ? "Loss recorded" : "Active"}
        </div>
      </div>

      <div className={`rounded-xl border p-3 ${isLoss ? "bg-orange-dim border-orange/20" : "bg-teal-dim border-teal/20"}`}>
        <div className={`text-[8px] font-mono uppercase tracking-wider mb-2 ${isLoss ? "text-orange" : "text-teal-text"}`}>
          {isLoss ? "Payout claimable" : "Cover active"}
        </div>
        <div className={`text-lg font-bold font-mono ${isLoss ? "text-orange" : "text-hi"}`}>
          {isLoss ? "+44.97 USDC" : "1,000.00 USDC"}
        </div>
        <div className="text-[8px] text-mid mt-0.5">{isLoss ? "Pro-rata share of loss event #0" : "Protected for 6d 14h"}</div>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-auto">
        {(isLoss
          ? [["Rate before", "1.0000"], ["Rate after", "0.5000"]]
          : [["UV TVL", "9,550 USDC"], ["Premium", "3% annual"]]
        ).map(([l, v]) => (
          <div key={l} className="bg-base-3 glass border border-line rounded-lg p-2">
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
    <div
      className="relative w-[220px] h-[440px] rounded-[42px] overflow-hidden glass"
      style={{
        background: "rgba(13,113,112,0.08)",
        border: "1px solid rgba(255,255,255,0.1)",
        boxShadow: "0 32px 64px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.05), inset 0 1px 0 rgba(255,255,255,0.08)"
      }}
    >
      <div className="absolute -right-[2px] top-24 w-[2px] h-10 bg-white/10 rounded-l" />
      <div className="absolute -left-[2px] top-20 w-[2px] h-6 bg-white/10 rounded-r" />
      <div className="absolute -left-[2px] top-28 w-[2px] h-10 bg-white/10 rounded-r" />
      <div className="absolute inset-[1px] rounded-[41px] overflow-hidden bg-base-1">
        <div className="flex justify-center pt-3.5 pb-1">
          <div className="w-20 h-5 rounded-full bg-black/60 flex items-center justify-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-base-3 opacity-60" />
            <div className="w-3 h-3 rounded-full bg-base-3 opacity-40" />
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

      {/* Deep teal atmosphere */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[600px] rounded-full opacity-20"
          style={{ background: "radial-gradient(ellipse, #0D7170 0%, transparent 65%)" }} />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px]"
          style={{ background: "radial-gradient(ellipse at bottom, rgba(13,113,112,0.15) 0%, transparent 70%)" }} />
        <div className="absolute top-20 right-0 w-[400px] h-[400px] opacity-30"
          style={{ background: "radial-gradient(ellipse, rgba(243,82,27,0.08) 0%, transparent 65%)" }} />
      </div>

      <div className="max-w-6xl mx-auto px-6 w-full relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-20 items-center py-20">

          <div className="max-w-2xl">
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 text-xs font-mono text-teal-text border border-teal/20 rounded-full px-3 py-1.5 mb-10 glass"
              style={{ background: "rgba(13,113,112,0.08)" }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
              Live on Stellar Testnet
            </motion.div>

            {/* Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.07, ease: [0.22, 1, 0.36, 1] }}
              className="text-[72px] sm:text-[88px] font-black leading-[0.93] tracking-[-0.04em] mb-8"
            >
              <span className="bg-gradient-to-br from-[#E8F8F8] to-[#2BB3B0] bg-clip-text text-transparent dark:from-[#E8F8F8] dark:to-[#2BB3B0] from-[#083F3F] to-[#0D7170]">
                If the pool<br />breaks,
              </span>
              <br />
              <span className="text-orange" style={{ textShadow: "0 0 40px rgba(243,82,27,0.3)" }}>
                you&apos;re paid.
              </span>
            </motion.h1>

            {/* Body */}
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18 }}
              className="text-base text-mid leading-relaxed mb-10 max-w-md"
            >
              Blend&apos;s b_rate is the trigger. When it drops 10+ basis points,
              covered lenders are paid automatically. No oracle. No vote. No committee.
            </motion.p>

            {/* CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.26 }}
              className="flex flex-wrap gap-3 mb-14"
            >
              <Link
                href="/app"
                className="px-6 py-3.5 rounded-xl bg-orange hover:bg-orange-hi text-[#1A1A1A] font-semibold text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
                style={{ boxShadow: "0 0 24px rgba(243,82,27,0.3)" }}
              >
                Launch app
              </Link>
              <a
                href="#how"
                className="px-6 py-3.5 rounded-xl border border-line glass hover:border-teal/30 text-mid hover:text-hi text-sm font-medium transition-all"
                style={{ background: "rgba(255,255,255,0.03)" }}
              >
                How it works
              </a>
            </motion.div>

            {/* Stat strip */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="grid grid-cols-4 gap-px rounded-2xl overflow-hidden"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              {[
                { n: "3%", label: "Annual premium" },
                { n: "10bps", label: "Trigger" },
                { n: "7d", label: "Cover window" },
                { n: "∞", label: "Who triggers" },
              ].map(({ n, label }) => (
                <div key={label} className="px-4 py-3 text-center" style={{ background: "rgba(13,113,112,0.05)" }}>
                  <div className="text-sm font-black font-mono text-orange leading-none mb-0.5">{n}</div>
                  <div className="text-[10px] text-lo">{label}</div>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Phones */}
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="hidden lg:flex items-end gap-4"
          >
            <div className="mb-10 opacity-70 scale-90 origin-bottom-right">
              <Phone variant="loss" />
            </div>
            <Phone variant="healthy" />
          </motion.div>

        </div>
      </div>
    </section>
  );
}
