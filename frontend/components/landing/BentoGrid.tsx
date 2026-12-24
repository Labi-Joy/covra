"use client";
import { motion } from "framer-motion";

const tiles = [
  {
    title: "No oracle in the payout path",
    body: "The trigger is Blend's own b_rate storage slot. No external data feed, no price oracle, no manipulation surface.",
    span: "lg:col-span-2",
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
        <circle cx="16" cy="16" r="12" stroke="#8B5CF6" strokeWidth="1.5" strokeDasharray="3 4"/>
        <path d="M16 10v6l4 2" stroke="#8B5CF6" strokeWidth="1.5" strokeLinecap="round"/>
        <path d="M22 8l1.5-1.5M10 8L8.5 6.5M24 16h2M6 16H4" stroke="#22D3EE" strokeWidth="1" strokeLinecap="round" opacity="0.6"/>
      </svg>
    ),
    color: "from-brand-violet/5",
  },
  {
    title: "No vote or committee",
    body: "Any wallet can call trigger(). The settlement is automatic and permissionless.",
    span: "lg:col-span-1",
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
        <rect x="6" y="8" width="20" height="16" rx="3" stroke="#2DD4BF" strokeWidth="1.5"/>
        <path d="M10 16l3 3 9-6" stroke="#2DD4BF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    color: "from-brand-mint/5",
  },
  {
    title: "Automatic pro-rata payout",
    body: "Every covered lender receives their exact share of the loss, calculated on-chain from their b_token balance.",
    span: "lg:col-span-1",
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
        <circle cx="16" cy="16" r="10" stroke="#2DD4BF" strokeWidth="1.5"/>
        <path d="M16 10v3M16 19v3M10 16h3M19 16h3" stroke="#2DD4BF" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
    color: "from-brand-mint/5",
  },
  {
    title: "Always fully collateralised",
    body: "The underwriting vault holds USDC equal to or greater than the maximum payout. No fractional reserve.",
    span: "lg:col-span-1",
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
        <path d="M16 4L6 8v8c0 6 4.5 11 10 13 5.5-2 10-7 10-13V8L16 4z" stroke="#8B5CF6" strokeWidth="1.5" strokeLinejoin="round"/>
        <path d="M12 16l2.5 2.5L20 12" stroke="#2DD4BF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    color: "from-brand-violet/5",
  },
  {
    title: "Entry blocked when risk is rising",
    body: "High q4w queue, backstop liabilities, or a b_rate already below checkpoint - all block new lender deposits. No cover is sold into a burning building.",
    span: "lg:col-span-1",
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
        <path d="M16 6l-10 18h20L16 6z" stroke="#F59E0B" strokeWidth="1.5" strokeLinejoin="round"/>
        <path d="M16 13v5M16 20v2" stroke="#F59E0B" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
    color: "from-brand-amber/5",
  },
  {
    title: "Verifiable on-chain",
    body: "All 5 contracts are deployed and verified on Stellar Testnet. Every payout, every loss event, every deposit - auditable by anyone.",
    span: "lg:col-span-2",
    icon: (
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
        <rect x="4" y="6" width="24" height="20" rx="3" stroke="#22D3EE" strokeWidth="1.5"/>
        <path d="M9 12h14M9 16h8M9 20h10" stroke="#22D3EE" strokeWidth="1.5" strokeLinecap="round" opacity="0.6"/>
        <circle cx="23" cy="20" r="4" fill="#0F1628" stroke="#2DD4BF" strokeWidth="1.5"/>
        <path d="M21.5 20l1 1 2-2" stroke="#2DD4BF" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    color: "from-brand-cyan/5",
  },
];

export function BentoGrid() {
  return (
    <section className="py-24 max-w-6xl mx-auto px-4">
      <div className="text-xs font-mono text-brand-violet uppercase tracking-widest mb-3">Why blend-cover</div>
      <h2 className="text-4xl font-bold tracking-tight text-ink mb-12 max-w-xl leading-tight">
        Insurance built on proof, not promises.
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {tiles.map((tile, i) => (
          <motion.div
            key={tile.title}
            className={`${tile.span} group relative rounded-2xl border border-edge bg-surface-card overflow-hidden p-6 hover:border-brand-violet/30 transition-all duration-300`}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.5, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: -2 }}
          >
            {/* gradient bg on hover */}
            <div className={`absolute inset-0 bg-gradient-to-br ${tile.color} to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
            {/* glow */}
            <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-brand-violet/5 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

            <div className="relative">
              <div className="mb-4 w-10 h-10 rounded-xl bg-surface-raised border border-edge flex items-center justify-center">
                {tile.icon}
              </div>
              <h3 className="text-base font-semibold text-ink mb-2">{tile.title}</h3>
              <p className="text-sm text-ink-secondary leading-relaxed">{tile.body}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
