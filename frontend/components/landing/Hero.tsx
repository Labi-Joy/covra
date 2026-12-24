"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { PhoneMockup } from "./PhoneMockup";
import { OrbitRings } from "./OrbitRings";

export function Hero() {
  return (
    <section className="relative min-h-screen flex items-center overflow-hidden pt-24 pb-16">
      <OrbitRings />

      <div className="relative z-10 max-w-6xl mx-auto px-4 w-full grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* Left: text */}
        <div className="space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-brand-violet/30 bg-brand-violet/10 text-xs text-brand-violet font-mono mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-violet animate-pulse" />
              Live on Stellar Testnet
            </div>
            <h1 className="text-5xl sm:text-6xl font-bold tracking-tight leading-[1.05] text-ink">
              If the pool breaks,
              <br />
              you&apos;re paid.{" "}
              <span
                className="bg-clip-text text-transparent"
                style={{ backgroundImage: "linear-gradient(135deg, #8B5CF6 0%, #22D3EE 100%)" }}
              >
                No vote.
              </span>
            </h1>
          </motion.div>

          <motion.p
            className="text-lg text-ink-secondary leading-relaxed max-w-md"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            Blend&apos;s own b_rate is the trigger. When it drops 10+ basis points from the
            checkpoint, covered lenders are paid automatically. No oracle, no committee,
            no wait.
          </motion.p>

          <motion.div
            className="flex flex-wrap gap-3"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <Link
              href="/app"
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-brand-violet to-brand-cyan text-white font-semibold text-sm hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-brand-violet/20 focus-visible:ring-2 focus-visible:ring-brand-violet focus-visible:outline-none"
            >
              Launch app
            </Link>
            <a
              href="#demo"
              className="px-6 py-3 rounded-xl border border-edge bg-surface-card text-ink-secondary text-sm font-medium hover:border-brand-violet/40 hover:text-ink transition-all focus-visible:ring-2 focus-visible:ring-brand-violet focus-visible:outline-none"
            >
              Watch the default demo
            </a>
          </motion.div>

          {/* trust chips */}
          <motion.div
            className="flex flex-wrap gap-3 pt-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.4 }}
          >
            {[
              { label: "No oracle", color: "text-brand-mint" },
              { label: "No governance", color: "text-brand-violet" },
              { label: "Fully on-chain", color: "text-brand-cyan" },
            ].map(({ label, color }) => (
              <div key={label} className="flex items-center gap-1.5 text-xs text-ink-secondary">
                <span className={`font-semibold ${color}`}>+</span>
                {label}
              </div>
            ))}
          </motion.div>
        </div>

        {/* Right: phone */}
        <motion.div
          className="flex justify-center lg:justify-end"
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.9, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <PhoneMockup screen="cover" />
        </motion.div>
      </div>
    </section>
  );
}
