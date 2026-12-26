"use client";
import Link from "next/link";
import { motion } from "framer-motion";

export function FinalCTA() {
  return (
    <section className="relative overflow-hidden" style={{ background: "#F97316" }}>
      {/* Background large arrow */}
      <div className="absolute right-0 top-1/2 -translate-y-1/2 text-[220px] font-black text-white/[0.06] leading-none select-none pointer-events-none pr-10 hidden lg:block">
        →
      </div>

      <div className="max-w-6xl mx-auto px-6 py-24 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <h2 className="text-6xl sm:text-8xl font-black text-white tracking-tighter leading-[0.92] mb-10">
            Start<br />protected.
          </h2>

          <div className="flex flex-wrap gap-4 items-center mb-12">
            <Link
              href="/app"
              className="px-8 py-4 rounded-xl bg-[#09090B] hover:bg-zinc-800 text-white font-semibold text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
            >
              Launch app
            </Link>
            <a
              href="https://github.com/Labi-Joy/blend-cover"
              target="_blank"
              rel="noopener noreferrer"
              className="px-8 py-4 rounded-xl border border-white/30 text-white hover:bg-white/10 text-sm font-medium transition-colors"
            >
              GitHub
            </a>
          </div>

          <div className="flex flex-wrap gap-6 text-xs font-mono text-white/50 uppercase tracking-widest">
            {["Stellar Testnet", "No real funds", "Not audited", "Hackathon build"].map(t => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
