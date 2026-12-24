"use client";

import { DepositCard } from "./DepositCard";

interface UnderwriterCardProps {
  onDeposit: (amount: bigint) => Promise<void>;
  disabled?: boolean;
  walletAddress: string | null;
  onConnect: () => void;
}

const HIGHLIGHTS = [
  { label: "Lenders pay", value: "3% annual", color: "text-brand-mint" },
  { label: "Loss absorption", value: "90% of lender loss", color: "text-brand-coral" },
  { label: "Withdrawal", value: "Free when pool is healthy", color: "text-brand-amber" },
];

export function UnderwriterCard({ onDeposit, disabled, walletAddress, onConnect }: UnderwriterCardProps) {
  return (
    <div className="space-y-4">
      <div className="bg-surface-card border border-edge rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Earn premiums as an underwriter</h2>
          <p className="text-xs text-ink-secondary mt-1">
            Provide capital to back lender protection. Earn a share of the 3% annual premium pool while the market is healthy.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {HIGHLIGHTS.map((h) => (
            <div key={h.label} className="bg-surface-raised border border-edge-subtle rounded-lg p-3">
              <div className="text-xs text-ink-muted mb-1">{h.label}</div>
              <div className={`text-sm font-mono font-semibold ${h.color}`}>{h.value}</div>
            </div>
          ))}
        </div>
      </div>

      {!walletAddress ? (
        <div className="rounded-xl border border-dashed border-edge p-5 text-center space-y-3">
          <p className="text-sm text-ink-secondary">Connect Freighter to underwrite</p>
          <button
            onClick={onConnect}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-violet-500 hover:from-violet-500 hover:to-violet-400 text-white text-sm font-medium transition-all focus-visible:ring-2 focus-visible:ring-brand-violet focus-visible:outline-none"
          >
            Connect wallet
          </button>
        </div>
      ) : (
        <DepositCard mode="underwrite" onDeposit={onDeposit} disabled={disabled} />
      )}
    </div>
  );
}
