"use client";

import { useState } from "react";
import { formatUsdc } from "@/lib/chain";

interface ClaimPanelProps {
  claimable: bigint;
  onClaim: () => Promise<void>;
  disabled?: boolean;
}

export function ClaimPanel({ claimable, onClaim, disabled }: ClaimPanelProps) {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (claimable <= 0n && !done) return null;

  async function handleClaim() {
    setLoading(true);
    setError(null);
    try {
      await onClaim();
      setDone(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Claim failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-amber-400/50 bg-amber-50 dark:bg-amber-900/10 p-5">
      <h3 className="text-sm font-semibold text-amber-700 dark:text-amber-400 mb-2">
        Payout available
      </h3>
      {done ? (
        <p className="text-sm text-emerald-600 dark:text-emerald-400">
          Claimed successfully.
        </p>
      ) : (
        <>
          <p className="text-2xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50 mb-4">
            {formatUsdc(claimable)} USDC
          </p>
          <button
            onClick={handleClaim}
            disabled={disabled || loading}
            className="w-full rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-white font-semibold py-3 transition-colors"
          >
            {loading ? "Claiming..." : "Claim payout"}
          </button>
          {error && (
            <p className="mt-2 text-xs text-red-500 break-all">{error}</p>
          )}
        </>
      )}
    </div>
  );
}
