interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}

export function StatCard({ label, value, sub, accent }: StatCardProps) {
  return (
    <div className={`rounded-xl border p-5 flex flex-col gap-1 ${
      accent
        ? "border-emerald-500/40 bg-emerald-500/5"
        : "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/50"
    }`}>
      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
        {label}
      </span>
      <span className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums">
        {value}
      </span>
      {sub && (
        <span className="text-xs text-zinc-400 dark:text-zinc-500">{sub}</span>
      )}
    </div>
  );
}
