"use client";

import { useState } from "react";

interface ContractAddressesProps {
  contracts: Record<string, string>;
}

function truncate(addr: string): string {
  return addr.slice(0, 8) + "..." + addr.slice(-8);
}

function CopyButton({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard not available
    }
  }

  return (
    <button onClick={handleCopy} title={copied ? "Copied!" : "Copy address"}
      className="p-1 rounded text-foreground/30 hover:text-foreground/60 transition-colors">
      {copied ? (
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
          <path d="M2 7l3 3 6-6" stroke="#0D7170" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
          <rect x="4" y="4" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M9 4V2.5A1.5 1.5 0 007.5 1h-5A1.5 1.5 0 001 2.5v5A1.5 1.5 0 002.5 9H4" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      )}
    </button>
  );
}

export function ContractAddresses({ contracts }: ContractAddressesProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <button onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-6 py-5 text-left transition-colors hover:bg-foreground/[0.02]">
        <span className="text-xs font-mono uppercase tracking-widest text-foreground/40">
          Contract addresses (Testnet)
        </span>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none"
          className="text-foreground/40 transition-transform"
          style={{ transform: open ? "rotate(180deg)" : "none" }}>
          <path d="M2 5l5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="border-t border-border px-6 pb-6 pt-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {Object.entries(contracts).map(([name, addr]) => (
              <div key={name} className="flex items-center gap-3 bg-background border border-border rounded-xl px-4 py-3">
                <span className="text-xs text-muted-foreground font-medium w-24 shrink-0">{name}</span>
                <a
                  href={`https://stellar.expert/explorer/testnet/contract/${addr}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={addr}
                  className="font-mono text-xs text-foreground/40 hover:text-teal transition-colors truncate flex-1"
                >
                  {truncate(addr)}
                </a>
                <CopyButton address={addr} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
