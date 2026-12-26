"use client";
const items = ["Stellar", "Soroban", "Blend v2", "No oracle", "No governance", "Testnet", "Automatic settlement", "Fully verifiable"];

export function TrustStrip() {
  return (
    <div className="border-y border-line overflow-hidden">
      <div className="flex gap-10 animate-marquee py-4 whitespace-nowrap">
        {[...items, ...items, ...items].map((item, i) => (
          <span key={i} className="text-xs font-mono text-lo flex items-center gap-3">
            <span className="w-1 h-1 rounded-full bg-orange/50" />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
