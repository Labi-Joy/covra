"use client";
import { motion } from "framer-motion";
import { StatusDot } from "@/components/StatusDot";

interface PhoneMockupProps {
  screen?: "cover" | "payout" | "underwrite";
  className?: string;
}

function CoverScreen() {
  return (
    <div className="p-3 space-y-3 h-full overflow-hidden">
      {/* mini header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 rounded-sm bg-gradient-to-br from-brand-violet to-brand-cyan" />
          <span className="text-[9px] font-bold text-ink">covra</span>
        </div>
        <div className="text-[7px] px-1.5 py-0.5 rounded-full border border-edge text-ink-muted">Testnet</div>
      </div>
      {/* gauge mini */}
      <div className="flex justify-center py-1">
        <div className="relative w-20 h-20">
          <svg viewBox="0 0 80 80" className="w-full h-full">
            <circle cx="40" cy="40" r="30" stroke="#1E2D4A" strokeWidth="4" fill="none"/>
            <circle cx="40" cy="40" r="30" stroke="#2DD4BF" strokeWidth="4" fill="none"
              strokeDasharray="188.5" strokeDashoffset="0" strokeLinecap="round"
              style={{ transform: "rotate(-90deg)", transformOrigin: "40px 40px" }}/>
            <text x="40" y="38" textAnchor="middle" fill="#E8EDF5" fontSize="10" fontFamily="monospace" fontWeight="700">1.0000</text>
            <text x="40" y="49" textAnchor="middle" fill="#6B82A8" fontSize="6" fontFamily="monospace">b_rate</text>
          </svg>
          <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-brand-mint animate-pulse" />
        </div>
      </div>
      {/* cover card */}
      <div className="bg-brand-mint/10 border border-brand-mint/30 rounded-lg p-2 space-y-1">
        <div className="text-[8px] text-brand-mint font-semibold uppercase tracking-wider">Cover active</div>
        <div className="flex justify-between">
          <span className="text-[8px] text-ink-secondary">Protected</span>
          <span className="text-[8px] font-mono font-bold text-ink">1,000.00 USDC</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[8px] text-ink-secondary">Expires in</span>
          <span className="text-[8px] font-mono text-ink">6d 14h</span>
        </div>
      </div>
      {/* stats */}
      <div className="grid grid-cols-2 gap-1.5">
        {[
          { l: "UV TVL", v: "9,550 USDC" },
          { l: "Loss events", v: "0" },
        ].map(({ l, v }) => (
          <div key={l} className="bg-surface-raised border border-edge rounded p-1.5">
            <div className="text-[6px] text-ink-muted">{l}</div>
            <div className="text-[8px] font-mono font-bold text-ink">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PayoutScreen() {
  return (
    <div className="p-3 space-y-3 h-full overflow-hidden">
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-bold text-ink">Loss detected</span>
        <div className="w-2 h-2 rounded-full bg-brand-coral animate-pulse" />
      </div>
      {/* gauge at 50% */}
      <div className="flex justify-center py-1">
        <div className="relative w-20 h-20">
          <svg viewBox="0 0 80 80" className="w-full h-full">
            <circle cx="40" cy="40" r="30" stroke="#1E2D4A" strokeWidth="4" fill="none"/>
            <circle cx="40" cy="40" r="30" stroke="#F87171" strokeWidth="4" fill="none"
              strokeDasharray="188.5" strokeDashoffset="94.25" strokeLinecap="round"
              style={{ transform: "rotate(-90deg)", transformOrigin: "40px 40px" }}/>
            <text x="40" y="38" textAnchor="middle" fill="#F87171" fontSize="10" fontFamily="monospace" fontWeight="700">0.5000</text>
            <text x="40" y="49" textAnchor="middle" fill="#6B82A8" fontSize="6" fontFamily="monospace">b_rate</text>
          </svg>
        </div>
      </div>
      {/* payout card */}
      <div className="bg-brand-coral/10 border border-brand-coral/30 rounded-lg p-2 space-y-1">
        <div className="text-[8px] text-brand-coral font-semibold uppercase tracking-wider">Payout claimable</div>
        <div className="text-base font-mono font-bold text-brand-mint">+44.97 USDC</div>
        <div className="text-[7px] text-ink-muted">Pro-rata share of loss event #0</div>
      </div>
      <div className="w-full py-2 rounded-lg bg-gradient-to-r from-violet-600 to-brand-violet text-white text-[9px] font-bold text-center">
        Claim payout
      </div>
    </div>
  );
}

function UnderwriteScreen() {
  return (
    <div className="p-3 space-y-3 h-full overflow-hidden">
      <div className="text-[9px] font-bold text-ink">Earn premiums</div>
      <div className="bg-brand-violet/10 border border-brand-violet/30 rounded-lg p-2 space-y-1">
        <div className="text-[8px] text-brand-violet font-semibold">Underwriting position</div>
        <div className="text-base font-mono font-bold text-ink">9,550.26 USDC</div>
        <div className="text-[7px] text-ink-muted">Earning premiums passively</div>
      </div>
      <div className="space-y-1">
        {[
          { l: "Annual yield", v: "3.00%", c: "text-brand-mint" },
          { l: "7d earnings", v: "+5.75 USDC", c: "text-brand-mint" },
          { l: "Loss exposure", v: "90% of events", c: "text-brand-coral" },
        ].map(({ l, v, c }) => (
          <div key={l} className="flex justify-between items-center py-1 border-b border-edge-subtle">
            <span className="text-[8px] text-ink-secondary">{l}</span>
            <span className={`text-[8px] font-mono font-bold ${c}`}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PhoneMockup({ screen = "cover", className = "" }: PhoneMockupProps) {
  return (
    <motion.div
      className={`relative ${className}`}
      style={{ transformStyle: "preserve-3d" }}
      whileHover={{ rotateY: -4, rotateX: 2 }}
      transition={{ type: "spring", stiffness: 200, damping: 20 }}
    >
      {/* glow behind phone */}
      <div className="absolute inset-0 rounded-[44px] blur-2xl opacity-20 bg-gradient-to-br from-brand-violet to-brand-cyan scale-90 translate-y-4" />

      {/* phone frame */}
      <div className="relative w-[220px] h-[440px] rounded-[44px] border border-white/10 bg-surface-card shadow-2xl overflow-hidden"
        style={{ background: "linear-gradient(145deg, #131D30 0%, #0F1628 100%)" }}>
        {/* side buttons */}
        <div className="absolute -right-[3px] top-20 w-[3px] h-8 rounded-l bg-edge" />
        <div className="absolute -left-[3px] top-16 w-[3px] h-6 rounded-r bg-edge" />
        <div className="absolute -left-[3px] top-24 w-[3px] h-10 rounded-r bg-edge" />

        {/* screen bezel */}
        <div className="absolute inset-[3px] rounded-[41px] overflow-hidden bg-surface">
          {/* notch */}
          <div className="relative z-10 flex justify-center pt-3 pb-1">
            <div className="w-20 h-5 rounded-full bg-black flex items-center justify-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-surface-raised" />
              <div className="w-2.5 h-2.5 rounded-full bg-surface-raised" />
            </div>
          </div>

          {/* app content */}
          <div className="absolute inset-0 top-10">
            {screen === "cover" && <CoverScreen />}
            {screen === "payout" && <PayoutScreen />}
            {screen === "underwrite" && <UnderwriteScreen />}
          </div>
        </div>
      </div>

      {/* floating chips */}
      {screen === "cover" && (
        <>
          <motion.div
            className="absolute -top-3 -right-12 bg-surface-card/90 backdrop-blur border border-brand-mint/40 rounded-xl px-3 py-2 text-xs font-mono whitespace-nowrap"
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="text-brand-mint"><StatusDot />Cover active</span>
          </motion.div>
          <motion.div
            className="absolute -bottom-2 -left-14 bg-surface-card/90 backdrop-blur border border-brand-violet/40 rounded-xl px-3 py-2 text-xs font-mono whitespace-nowrap"
            animate={{ y: [0, 4, 0] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
          >
            <span className="text-brand-violet">No oracle needed</span>
          </motion.div>
        </>
      )}
      {screen === "payout" && (
        <motion.div
          className="absolute -top-3 -right-14 bg-surface-card/90 backdrop-blur border border-brand-coral/40 rounded-xl px-3 py-2 text-xs font-mono whitespace-nowrap"
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        >
          <span className="text-brand-coral">Default detected</span>
        </motion.div>
      )}
    </motion.div>
  );
}
