"use client";

const items = [
  "Built on Stellar",
  "Powered by Soroban",
  "Integrates Blend v2",
  "No oracle in payout path",
  "No governance vote",
  "Automatic settlement",
  "Fully verifiable on-chain",
  "Stellar Hacks: Full Orbit",
];

export function TrustStrip() {
  return (
    <div className="border-y border-edge bg-surface-high py-4 overflow-hidden">
      <div className="flex gap-12 animate-marquee whitespace-nowrap">
        {[...items, ...items].map((item, i) => (
          <span key={i} className="text-sm text-ink-muted font-mono flex items-center gap-3">
            <span className="w-1 h-1 rounded-full bg-brand-violet/60 inline-block" />
            {item}
          </span>
        ))}
      </div>
      <style>{`
        @keyframes marquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 28s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-marquee { animation: none; }
        }
      `}</style>
    </div>
  );
}
