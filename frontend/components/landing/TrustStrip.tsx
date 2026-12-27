"use client";
const items = ["Stellar", "Soroban", "Blend v2", "No oracle", "No governance", "Testnet", "Automatic settlement", "Fully verifiable"];

export function TrustStrip() {
  return (
    <div className="border-y border-foreground/10 overflow-hidden">
      <div className="flex gap-10 marquee py-4 whitespace-nowrap">
        {[...items, ...items, ...items].map((item, i) => (
          <span key={i} className="text-xs font-mono flex items-center gap-3" style={{ color: "var(--lo)" }}>
            <span className="w-1 h-1 rounded-full" style={{ background: "rgba(243,82,27,0.5)" }} />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
