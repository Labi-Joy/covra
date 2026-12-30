"use client";

import { useState } from "react";
import { formatUsdc } from "@/lib/chain";
const calcPremium = (amount: bigint) => amount * 300n * 604800n / (10000n * 31536000n);
import { SCALAR_7 } from "@/lib/contracts";

interface DepositPanelProps {
  mode: "protect" | "underwrite";
  onDeposit: (amountRaw: bigint) => Promise<void>;
  disabled?: boolean;
}

export function DepositPanel({ mode, onDeposit, disabled }: DepositPanelProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isProtect = mode === "protect";
  const amountRaw = input
    ? BigInt(Math.floor(parseFloat(input) * 10_000_000))
    : 0n;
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
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 p-5">
      <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-4">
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
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-900 px-4 py-3 pr-16 text-lg font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-zinc-400">
            USDC
          </span>
        </div>

        {isProtect && amountRaw > 0n && (
          <div className="text-xs text-zinc-500 dark:text-zinc-400 space-y-1 px-1">
            <div className="flex justify-between">
              <span>7-day premium (3% annual)</span>
              <span className="tabular-nums">{formatUsdc(premium)} USDC</span>
            </div>
            <div className="flex justify-between font-medium text-zinc-700 dark:text-zinc-300">
              <span>Supplied to pool</span>
              <span className="tabular-nums">{formatUsdc(net)} USDC</span>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={disabled || loading || !amountRaw}
          className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-300 dark:disabled:bg-zinc-700 text-white font-semibold py-3 transition-colors"
        >
          {loading ? "Submitting..." : isProtect ? "Deposit & cover" : "Deposit"}
        </button>
      </form>

      {txHash && (
        <p className="mt-3 text-xs text-emerald-600 dark:text-emerald-400">
          Transaction submitted.
        </p>
      )}
      {error && (
        <p className="mt-3 text-xs text-red-500 break-all">{error}</p>
      )}

      {isProtect && (
        <p className="mt-4 text-xs text-zinc-400 dark:text-zinc-500">
          Cover is active for 7 days. If a default is detected during that
          window, your pro-rata share of the loss is claimable immediately.
        </p>
      )}
    </div>
  );
}
