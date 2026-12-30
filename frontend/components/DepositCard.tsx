"use client";

import { useState } from "react";
import { formatUsdc } from "@/lib/chain";
const calcPremium = (amount: bigint) => amount * 300n * 604800n / (10000n * 31536000n);

interface DepositCardProps {
  mode: "protect" | "underwrite";
  onDeposit: (amount: bigint) => Promise<void>;
  disabled?: boolean;
}

const NOT_COVERED = [
  "Illiquidity or frozen assets",
  "Market depegs (price risk)",
  "Oracle failure not causing a write-off",
  "Losses outside the 7-day cover window",
  "Gradual drift below the 10 bps threshold",
];

export function DepositCard({ mode, onDeposit, disabled }: DepositCardProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exclusionsOpen, setExclusionsOpen] = useState(false);

  const isProtect = mode === "protect";
  const amountRaw = input ? BigInt(Math.floor(parseFloat(input) * 10_000_000)) : 0n;
  const premium = amountRaw > 0n ? calcPremium(amountRaw) : 0n;
  const net = amountRaw - premium;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!amountRaw || amountRaw <= 0n) return;
    setLoading(true);
    setError(null);
    setTxHash(null);
    try {
      await onDeposit(amountRaw);
      setTxHash("submitted");
      setInput("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Transaction failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <h3 className="text-lg font-semibold text-foreground mb-5">
        {isProtect ? "Deposit for cover" : "Underwrite"}
      </h3>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="relative">
          <input
            type="number"
            min="0"
            step="0.0000001"
            placeholder="0.00"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={disabled || loading}
            className="w-full rounded-xl border border-border bg-background px-5 py-4 pr-20 text-xl font-mono text-foreground placeholder:text-foreground/30 focus:outline-none focus:border-teal/50 focus:ring-1 focus:ring-teal/30 disabled:opacity-50 transition-colors"
          />
          <span className="absolute right-5 top-1/2 -translate-y-1/2 text-sm font-mono text-foreground/40">
            USDC
          </span>
        </div>

        {isProtect && amountRaw > 0n && (
          <div className="rounded-xl border border-border bg-background p-4 space-y-2 text-sm font-mono">
            <div className="flex justify-between text-muted-foreground">
              <span>7-day premium (3% annual)</span>
              <span className="text-amber">{formatUsdc(premium)} USDC</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Net to pool</span>
              <span className="text-foreground">{formatUsdc(net)} USDC</span>
            </div>
            <div className="border-t border-border pt-2 flex justify-between text-muted-foreground">
              <span>Cover window</span>
              <span className="text-teal">7 days</span>
            </div>
          </div>
        )}

        {!isProtect && amountRaw > 0n && (
          <div className="rounded-xl border border-border bg-background p-4 space-y-2 text-sm font-mono">
            <div className="flex justify-between text-muted-foreground">
              <span>Est. annual premium earned</span>
              <span className="text-teal">~3% of pool premium share</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Capital at risk on default</span>
              <span className="text-red">Up to 90% of lender loss</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Withdrawal restriction</span>
              <span className="text-amber">Only when pool is healthy</span>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={disabled || loading || !amountRaw}
          className="w-full rounded-full bg-foreground hover:bg-foreground/90 disabled:opacity-40 text-background font-medium py-3.5 text-sm transition-all flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Submitting...
            </>
          ) : isProtect ? "Deposit and cover" : "Deposit"}
        </button>
      </form>

      {txHash && (
        <div className="mt-4 flex items-center gap-2 text-sm text-teal font-mono">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M2 7l3.5 3.5L12 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Transaction submitted.
        </div>
      )}
      {error && <p className="mt-4 text-sm text-red break-all font-mono">{error}</p>}

      {isProtect && (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => setExclusionsOpen((v) => !v)}
            className="flex items-center gap-1.5 text-xs text-foreground/40 hover:text-foreground/60 transition-colors"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
              style={{ transform: exclusionsOpen ? "rotate(90deg)" : "none", transition: "transform 0.2s" }}>
              <path d="M4 2l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            What is NOT covered
          </button>
          {exclusionsOpen && (
            <ul className="mt-3 space-y-1.5 pl-4 border-l border-border">
              {NOT_COVERED.map((item) => (
                <li key={item} className="text-xs text-foreground/40 flex gap-2">
                  <span className="text-red shrink-0">×</span>
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
