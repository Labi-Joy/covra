interface StatusChipProps {
  status: "active" | "restricted" | "loss";
  lossCount: number;
}

export function StatusChip({ status, lossCount }: StatusChipProps) {
  if (status === "active") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-green/30 text-green text-sm font-medium">
        <span className="w-2 h-2 rounded-full bg-green" style={{ animation: "float-pulse 2s ease-in-out infinite" }} />
        Active
      </span>
    );
  }
  if (status === "restricted") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-amber/30 text-amber text-sm font-medium">
        <span className="w-2 h-2 rounded-full bg-amber" />
        Restricted
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-red/30 text-red text-sm font-medium">
      <span className="w-2 h-2 rounded-full bg-red" />
      Loss recorded ({lossCount})
    </span>
  );
}
