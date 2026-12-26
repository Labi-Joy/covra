"use client";

import { useState } from "react";
import { formatUsdc, calcPremium } from "@/lib/chain";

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
    <div className="rounded-xl border border-line bg-base-2 p-5">
      <h3 className="text-sm font-semibold text-hi mb-4">
        {isProtect ? "Deposit for cover" : "Underwrite"}
      </h3>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="relative">
          <input
            type="number"
            min="0"
            step="0.0000001"
            placeholder="0.00"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={disabled || loading}
            className="w-full rounded-lg border border-line bg-base-3 px-4 py-3 pr-16 text-lg font-mono text-hi placeholder:text-lo focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus:border-accent/50 disabled:opacity-50 transition-colors"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-mono text-mid">
            USDC
          </span>
        </div>

        {isProtect && amountRaw > 0n && (
          <div className="rounded-lg border border-line-soft bg-base-3 p-3 space-y-2 text-xs font-mono">
            <div className="flex justify-between text-mid">
              <span>7-day premium (3% annual)</span>
              <span className="text-amber">{formatUsdc(premium)} USDC</span>
            </div>
            <div className="flex justify-between text-mid">
              <span>Net to Blend pool</span>
              <span className="text-hi">{formatUsdc(net)} USDC</span>
            </div>
            <div className="border-t border-line-soft pt-2 flex justify-between text-mid">
              <span>Cover window</span>
              <span className="text-green">7 days</span>
            </div>
            <div className="flex justify-between text-mid">
              <span>Cover starts</span>
              <span className="text-hi">On deposit confirmation</span>
            </div>
          </div>
        )}

        {!isProtect && amountRaw > 0n && (
          <div className="rounded-lg border border-line-soft bg-base-3 p-3 space-y-2 text-xs font-mono">
            <div className="flex justify-between text-mid">
              <span>Estimated annual premium earned</span>
              <span className="text-green">~3% of pool premium share</span>
            </div>
            <div className="flex justify-between text-mid">
              <span>Capital at risk on default</span>
              <span className="text-red">Up to 90% of lender loss</span>
            </div>
            <div className="flex justify-between text-mid">
              <span>Withdrawal restriction</span>
              <span className="text-amber">Only when pool is healthy</span>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={disabled || loading || !amountRaw}
          className="w-full rounded-lg bg-gradient-to-r bg-accent hover:bg-accent-hi disabled:bg-base-3 disabled:to-surface-raised disabled:text-lo text-white font-semibold py-3 transition-all focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none flex items-center justify-center gap-2"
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
        <div className="mt-3 flex items-center gap-2 text-xs text-green">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M2 7l3.5 3.5L12 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Transaction submitted successfully.
        </div>
      )}
      {error && (
        <p className="mt-3 text-xs text-red break-all">{error}</p>
      )}

      {isProtect && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setExclusionsOpen((v) => !v)}
            className="flex items-center gap-1 text-xs text-lo hover:text-mid transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none rounded"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              style={{ transform: exclusionsOpen ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.2s" }}
            >
              <path d="M4 2l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            What is NOT covered
          </button>
          {exclusionsOpen && (
            <ul className="mt-2 space-y-1 pl-3 border-l border-line-soft">
              {NOT_COVERED.map((item) => (
                <li key={item} className="text-xs text-lo flex gap-2">
                  <span className="text-red shrink-0 mt-0.5">x</span>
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
