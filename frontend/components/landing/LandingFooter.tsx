"use client";
import { useState } from "react";
import { CONTRACTS } from "@/lib/contracts";

export function LandingFooter() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  async function copy(key: string, addr: string) {
    await navigator.clipboard.writeText(addr);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  return (
    <footer id="contracts" className="border-t border-line bg-base-1">
      <div className="max-w-6xl mx-auto px-6 py-12 space-y-10">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-orange flex items-center justify-center">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M7 1L1 3.5v4c0 3.2 2.5 6 6 7 3.5-1 6-3.8 6-7v-4L7 1z" fill="white" fillOpacity="0.9"/>
                <circle cx="7" cy="7" r="2" fill="white" fillOpacity="0.5"/>
              </svg>
            </div>
            <span className="font-semibold text-sm text-hi tracking-tight">blend-cover</span>
            <span className="text-xs px-2 py-0.5 rounded-full border border-orange/30 text-orange font-mono">Testnet</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="https://github.com/Labi-Joy/blend-cover" target="_blank" rel="noopener noreferrer"
              className="text-xs text-lo hover:text-hi transition-colors font-mono">GitHub</a>
            <a href="https://stellar.expert/explorer/testnet" target="_blank" rel="noopener noreferrer"
              className="text-xs text-lo hover:text-hi transition-colors font-mono">Stellar Explorer</a>
            <a href="/app" className="text-xs text-lo hover:text-hi transition-colors font-mono">App</a>
          </div>
        </div>

        <div>
          <button
            onClick={() => setOpen(!open)}
            className="flex items-center gap-2 text-xs font-mono text-mid hover:text-hi transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none rounded"
            aria-expanded={open}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
              style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.2s" }}>
              <path d="M4 2l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Verify on-chain
          </button>

          {open && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {Object.entries(CONTRACTS).map(([name, addr]) => (
                <div key={name} className="flex items-center gap-2 bg-base-2 border border-line rounded-xl px-3 py-2">
                  <span className="text-xs text-lo w-20 shrink-0">{name}</span>
                  <a
                    href={`https://stellar.expert/explorer/testnet/contract/${addr}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs text-mid hover:text-accent transition-colors truncate flex-1"
                    title={addr}
                  >
                    {addr.slice(0, 8)}...{addr.slice(-8)}
                  </a>
                  <button
                    onClick={() => copy(name, addr)}
                    className="text-lo hover:text-hi transition-colors shrink-0 focus-visible:ring-1 focus-visible:ring-accent focus-visible:outline-none rounded"
                    title="Copy address"
                  >
                    {copiedKey === name ? (
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 7l3.5 3.5L12 3" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    ) : (
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><rect x="4" y="1" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.2"/><path d="M1 5v7a1.5 1.5 0 001.5 1.5H8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-line pt-6 text-xs text-lo font-mono text-center">
          Stellar Hacks: Full Orbit &bull; Testnet only &bull; No real funds &bull; Not audited
        </div>
      </div>
    </footer>
  );
}
