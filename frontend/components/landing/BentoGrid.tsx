"use client";
import { motion } from "framer-motion";

const glowVariants = {
  rest: { boxShadow: "0 0 0 0px transparent" },
  hover: { boxShadow: "0 0 0 1px rgba(13,148,136,0.35), 0 8px 32px rgba(13,148,136,0.1)" },
};

export function BentoGrid() {
  return (
    <section className="py-24 border-t border-line">
      <div className="max-w-6xl mx-auto px-6">

        <p className="text-xs font-mono text-teal-text uppercase tracking-widest mb-16">
          Why blend-cover
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

          {/* Hero cell: 0 Oracles — teal fill, 2/3 */}
          <motion.div
            className="md:col-span-2 bg-accent rounded-2xl p-8 relative overflow-hidden cursor-default"
            variants={glowVariants}
            initial="rest"
            whileHover="hover"
            transition={{ duration: 0.2 }}
          >
            <div className="absolute -bottom-6 -right-4 text-[140px] font-black text-white/[0.07] leading-none select-none pointer-events-none">
              0
            </div>
            <div className="relative">
              <div className="text-xs font-mono text-white/60 uppercase tracking-widest mb-6">Zero.</div>
              <h3 className="text-3xl font-bold text-white mb-3 leading-tight">
                Oracles in<br />the payout path.
              </h3>
              <p className="text-sm text-white/60 max-w-xs leading-relaxed">
                The trigger is Blend&apos;s own b_rate storage slot. No external data feed. No manipulation surface.
              </p>
            </div>
          </motion.div>

          {/* Anyone triggers — 1/3 */}
          <motion.div
            className="glass border border-white/8 rounded-2xl p-8 flex flex-col justify-between min-h-[220px]"
            style={{ background: "rgba(13,113,112,0.06)" }}
            variants={glowVariants}
            initial="rest"
            whileHover="hover"
            transition={{ duration: 0.2 }}
          >
            <div className="text-xs font-mono text-lo uppercase tracking-wider">Who can trigger</div>
            <div>
              <div className="text-5xl font-black text-hi leading-none mb-3">Any<br />one.</div>
              <p className="text-xs text-mid leading-relaxed">Permissionless. No keys required.</p>
            </div>
          </motion.div>

          {/* 3% — orange fill */}
          <motion.div
            className="bg-orange rounded-2xl p-7 flex flex-col justify-between min-h-[180px] cursor-default"
            variants={{ rest: { boxShadow: "0 0 0 0px transparent" }, hover: { boxShadow: "0 0 0 1px rgba(249,115,22,0.5), 0 8px 32px rgba(249,115,22,0.15)" } }}
            initial="rest"
            whileHover="hover"
            transition={{ duration: 0.2 }}
          >
            <div className="text-xs font-mono text-white/70 uppercase tracking-wider">Annual premium</div>
            <div className="text-6xl font-black text-white leading-none">3%</div>
          </motion.div>

          {/* 10 bps — plain card */}
          <motion.div
            className="glass border border-white/8 rounded-2xl p-7 flex flex-col justify-between min-h-[180px]"
            style={{ background: "rgba(13,113,112,0.06)" }}
            variants={glowVariants}
            initial="rest"
            whileHover="hover"
            transition={{ duration: 0.2 }}
          >
            <div className="text-xs font-mono text-lo uppercase tracking-wider">Trigger threshold</div>
            <div>
              <div className="text-5xl font-black text-hi leading-none">10</div>
              <div className="text-2xl font-mono font-bold text-orange leading-none">bps</div>
            </div>
          </motion.div>

          {/* 7-day cover */}
          <motion.div
            className="glass border border-white/8 rounded-2xl p-7 flex flex-col justify-between min-h-[180px]"
            style={{ background: "rgba(13,113,112,0.06)" }}
            variants={glowVariants}
            initial="rest"
            whileHover="hover"
            transition={{ duration: 0.2 }}
          >
            <div className="text-xs font-mono text-lo uppercase tracking-wider">Cover window</div>
            <div>
              <div className="text-5xl font-black text-hi leading-none">7</div>
              <div className="text-xl font-mono text-mid leading-none">days</div>
            </div>
          </motion.div>

          {/* Full-width: Verifiable on-chain */}
          <motion.div
            className="md:col-span-3 glass border border-white/8 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            style={{ background: "rgba(13,113,112,0.06)" }}
            variants={glowVariants}
            initial="rest"
            whileHover="hover"
            transition={{ duration: 0.2 }}
          >
            <div>
              <div className="text-xs font-mono text-lo uppercase tracking-wider mb-1">On-chain verification</div>
              <div className="text-lg font-bold text-hi">5 contracts. Stellar Testnet. Fully open.</div>
              <div className="text-sm text-mid mt-0.5">Every payout, every loss event, every deposit — auditable by anyone.</div>
            </div>
            <a
              href="#contracts"
              className="shrink-0 text-sm font-mono text-teal-text hover:text-teal-hi transition-colors whitespace-nowrap"
            >
              View contracts →
            </a>
          </motion.div>

        </div>
      </div>
    </section>
  );
}
