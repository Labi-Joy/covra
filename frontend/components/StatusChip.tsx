interface StatusChipProps {
  status: "active" | "restricted" | "loss";
  lossCount: number;
}

export function StatusChip({ status, lossCount }: StatusChipProps) {
  if (status === "active") {
    return (
      <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-teal/30 text-teal text-sm font-mono">
        <span className="w-1.5 h-1.5 rounded-full bg-teal animate-pulse" />
        Active — pool healthy
      </span>
    );
  }
  if (status === "restricted") {
    return (
      <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-amber/30 text-amber text-sm font-mono">
        <span className="w-1.5 h-1.5 rounded-full bg-amber" />
        Restricted
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-red/30 text-red text-sm font-mono">
      <span className="w-1.5 h-1.5 rounded-full bg-red" />
      Loss recorded ({lossCount})
    </span>
  );
}
