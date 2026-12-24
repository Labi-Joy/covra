"use client";
import Link from "next/link";
import { motion } from "framer-motion";

export function FinalCTA() {
  return (
    <section className="py-24 max-w-6xl mx-auto px-4">
      <motion.div
        className="relative rounded-3xl overflow-hidden p-12 text-center"
        style={{ background: "linear-gradient(135deg, #1a0d3d 0%, #0a1a3d 50%, #0d2a3a 100%)" }}
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* gradient border */}
        <div className="absolute inset-0 rounded-3xl" style={{ background: "linear-gradient(135deg, rgba(139,92,246,0.3), rgba(34,211,238,0.2))", mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)", maskComposite: "exclude", padding: "1px" }} />
        {/* glow blobs */}
        <div className="absolute top-0 left-1/4 w-64 h-64 rounded-full bg-brand-violet/10 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full bg-brand-cyan/10 blur-3xl" />

        <div className="relative z-10 space-y-6">
          <h2 className="text-5xl font-bold tracking-tight text-ink leading-tight">
            Start protected.
            <br />
            <span className="bg-clip-text text-transparent" style={{ backgroundImage: "linear-gradient(135deg, #8B5CF6 0%, #22D3EE 100%)" }}>
              Today.
            </span>
          </h2>
          <p className="text-ink-secondary max-w-md mx-auto">
            blend-cover is live on Stellar Testnet. Connect Freighter, deposit USDC, and
            your cover is active in one transaction.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link
              href="/app"
              className="px-8 py-4 rounded-xl bg-gradient-to-r from-brand-violet to-brand-cyan text-white font-semibold text-sm hover:opacity-90 active:scale-95 transition-all shadow-xl shadow-brand-violet/20 focus-visible:ring-2 focus-visible:ring-brand-violet focus-visible:outline-none"
            >
              Launch app
            </Link>
            <a
              href="https://github.com/Labi-Joy/blend-cover"
              target="_blank"
              rel="noopener noreferrer"
              className="px-8 py-4 rounded-xl border border-white/10 text-ink-secondary hover:text-ink text-sm font-medium transition-all focus-visible:ring-2 focus-visible:ring-brand-violet focus-visible:outline-none"
            >
              View on GitHub
            </a>
          </div>
          <div className="text-xs text-ink-muted font-mono pt-2">
            Stellar Hacks: Full Orbit - Testnet only - No real funds
          </div>
        </div>
      </motion.div>
    </section>
  );
}
