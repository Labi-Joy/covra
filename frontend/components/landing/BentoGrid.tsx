"use client";
import { motion } from "framer-motion";

const tiles = [
  {
    n: "01",
    label: "Zero oracles",
    body: "The trigger is Blend's own b_rate storage slot. No external data feed, no manipulation surface.",
    stat: null,
  },
  {
    n: "02",
    label: "3% annual premium",
    body: "Flat rate charged upfront for a 7-day cover window. Simple pricing, no dynamic adjustment.",
    stat: "3%",
  },
  {
    n: "03",
    label: "10 bps threshold",
    body: "A drop of 10 or more basis points from the last checkpoint triggers a loss event.",
    stat: "10bps",
  },
  {
    n: "04",
    label: "7-day cover window",
    body: "Cover is active for seven days. Re-deposit to extend. No lock-in, no waiting period.",
    stat: "7d",
  },
  {
    n: "05",
    label: "Anyone triggers",
    body: "trigger() is public. Any wallet can call it. Settlement logic runs entirely on-chain.",
    stat: null,
  },
  {
    n: "06",
    label: "Fully verifiable",
    body: "Five open-source contracts on Stellar Testnet. Every event is auditable on-chain.",
    stat: null,
  },
];

export function BentoGrid() {
  return (
    <section className="py-24 border-t border-line">
      <div className="max-w-6xl mx-auto px-6">

        <div className="flex items-end justify-between mb-16">
          <div>
            <p className="text-xs font-mono text-teal-text uppercase tracking-widest mb-3">Why blend-cover</p>
            <h2 className="text-5xl font-black tracking-tighter text-hi leading-[0.95]">
              Automatic.<br />Verifiable.<br />Open.
            </h2>
          </div>
          <a href="#contracts" className="hidden sm:block text-sm font-mono text-teal-text hover:text-teal-hi transition-colors">
            View contracts →
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px"
          style={{ background: "rgba(255,255,255,0.06)" }}>
          {tiles.map((tile, i) => (
            <motion.div
              key={tile.n}
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.05 }}
              className="relative p-8 group"
              style={{ background: "var(--t-base)" }}
            >
              {/* number */}
              <div className="text-xs font-mono text-lo tracking-widest mb-6">{tile.n}</div>

              {/* stat callout */}
              {tile.stat && (
                <div className="text-4xl font-black font-mono text-orange leading-none mb-4">
                  {tile.stat}
                </div>
              )}

              {/* label */}
              <div className="text-base font-semibold text-hi mb-2">{tile.label}</div>

              {/* body */}
              <div className="text-sm text-mid leading-relaxed">{tile.body}</div>

              {/* hover teal edge */}
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
                style={{ boxShadow: "inset 0 0 0 1px rgba(13,113,112,0.4)" }}
              />
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}
