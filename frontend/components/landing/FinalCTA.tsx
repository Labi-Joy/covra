"use client";
import Link from "next/link";
import { motion } from "framer-motion";

export function FinalCTA() {
  return (
    <section className="relative overflow-hidden border-t border-line">
      {/* Orange glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] pointer-events-none"
        style={{ background: "radial-gradient(ellipse at top, rgba(243,82,27,0.15) 0%, transparent 65%)" }} />
      {/* Teal glow */}
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] pointer-events-none"
        style={{ background: "radial-gradient(ellipse, rgba(13,113,112,0.12) 0%, transparent 65%)" }} />

      <div className="max-w-6xl mx-auto px-6 py-28 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <h2 className="text-6xl sm:text-8xl font-black tracking-tighter leading-[0.92] mb-10">
            <span className="bg-gradient-to-br from-[#E8F8F8] to-[#2BB3B0] bg-clip-text text-transparent dark:from-[#E8F8F8] dark:to-[#2BB3B0] from-[#083F3F] to-[#0D7170]">
              Start<br />protected.
            </span>
          </h2>

          <div className="flex flex-wrap gap-4 items-center mb-12">
            <Link
              href="/app"
              className="px-8 py-4 rounded-xl bg-orange hover:bg-orange-hi text-[#1A1A1A] font-semibold text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
              style={{ boxShadow: "0 0 32px rgba(243,82,27,0.35)" }}
            >
              Launch app
            </Link>
            <a
              href="https://github.com/Labi-Joy/blend-cover"
              target="_blank" rel="noopener noreferrer"
              className="px-8 py-4 rounded-xl border border-line glass hover:border-teal/30 text-mid hover:text-hi text-sm font-medium transition-all"
              style={{ background: "rgba(255,255,255,0.03)" }}
            >
              GitHub
            </a>
          </div>

          <div className="flex flex-wrap gap-6 text-xs font-mono text-lo uppercase tracking-widest">
            {["Stellar Testnet", "No real funds", "Not audited", "Hackathon build"].map(t => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
