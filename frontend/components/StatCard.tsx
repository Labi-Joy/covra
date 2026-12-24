interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  accentColor?: "mint" | "violet" | "coral" | "amber";
}

const accentBorderMap = {
  mint: "border-l-brand-mint",
  violet: "border-l-brand-violet",
  coral: "border-l-brand-coral",
  amber: "border-l-brand-amber",
};

const accentTextMap = {
  mint: "text-brand-mint",
  violet: "text-brand-violet",
  coral: "text-brand-coral",
  amber: "text-brand-amber",
};

export function StatCard({ label, value, sub, accent, accentColor = "mint" }: StatCardProps) {
  return (
    <div
      className={`rounded-xl border border-edge bg-surface-card p-5 flex flex-col gap-1 ${
        accent ? `border-l-2 ${accentBorderMap[accentColor]}` : ""
      }`}
    >
      <span className="text-xs uppercase tracking-widest text-ink-muted font-medium">
        {label}
      </span>
      <span className={`text-2xl font-mono font-semibold mt-1 ${accent ? accentTextMap[accentColor] : "text-ink"}`}>
        {value}
      </span>
      {sub && (
        <span className="text-xs text-ink-secondary mt-1">{sub}</span>
      )}
    </div>
  );
}
