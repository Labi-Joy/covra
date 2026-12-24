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
    <button
      onClick={handleCopy}
      title={copied ? "Copied!" : "Copy address"}
      className="p-1 rounded text-ink-muted hover:text-ink-secondary transition-colors focus-visible:ring-2 focus-visible:ring-brand-violet focus-visible:outline-none"
    >
      {copied ? (
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
          <path d="M2 7l3 3 6-6" stroke="#2DD4BF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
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
    <div className="rounded-xl border border-edge bg-surface-card">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 text-left focus-visible:ring-2 focus-visible:ring-brand-violet focus-visible:outline-none rounded-xl"
      >
        <span className="text-xs font-semibold uppercase tracking-widest text-ink-muted">
          Contract addresses (Testnet)
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          className="text-ink-muted transition-transform"
          style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)" }}
        >
          <path d="M2 5l5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="border-t border-edge px-5 pb-5 pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {Object.entries(contracts).map(([name, addr]) => (
              <div key={name} className="flex items-center gap-2 bg-surface-raised border border-edge-subtle rounded-lg px-3 py-2">
                <span className="text-xs text-ink-secondary font-medium w-24 shrink-0">{name}</span>
                <a
                  href={`https://stellar.expert/explorer/testnet/contract/${addr}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={addr}
                  className="font-mono text-xs text-ink-muted hover:text-brand-cyan transition-colors truncate flex-1 focus-visible:ring-2 focus-visible:ring-brand-violet focus-visible:outline-none rounded"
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
