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
    <div className="rounded-2xl border border-amber/30 bg-amber-dim p-6">
      <p className="text-xs uppercase tracking-widest text-foreground/40 font-mono mb-3">Payout available</p>
      {done ? (
        <p className="text-sm text-green font-mono">Claimed successfully.</p>
      ) : (
        <>
          <p className="text-3xl font-mono font-semibold text-foreground mb-5 tabular-nums">
            {formatUsdc(claimable)} USDC
          </p>
          <button
            onClick={handleClaim}
            disabled={disabled || loading}
            className="w-full rounded-full bg-amber hover:bg-amber/90 disabled:opacity-50 text-white font-medium py-3 text-sm transition-all"
          >
            {loading ? "Claiming..." : "Claim payout"}
          </button>
          {error && <p className="mt-3 text-xs text-red break-all font-mono">{error}</p>}
        </>
      )}
    </div>
  );
}
