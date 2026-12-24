interface StatusChipProps {
  status: "active" | "restricted" | "loss";
  lossCount: number;
}

export function StatusChip({ status, lossCount }: StatusChipProps) {
  if (status === "active") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-brand-mint/30 text-brand-mint text-sm font-medium">
        <span className="w-2 h-2 rounded-full bg-brand-mint" style={{ animation: "float-pulse 2s ease-in-out infinite" }} />
        Active
      </span>
    );
  }
  if (status === "restricted") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-brand-amber/30 text-brand-amber text-sm font-medium">
        <span className="w-2 h-2 rounded-full bg-brand-amber" />
        Restricted
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-brand-coral/30 text-brand-coral text-sm font-medium">
      <span className="w-2 h-2 rounded-full bg-brand-coral" />
      Loss recorded ({lossCount})
    </span>
  );
}
