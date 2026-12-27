interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  accentColor?: "mint" | "violet" | "coral" | "amber";
}

const accentBorderMap = {
  mint:   "border-l-teal",
  violet: "border-l-teal",
  coral:  "border-l-red",
  amber:  "border-l-amber",
};

const accentTextMap = {
  mint:   "text-teal",
  violet: "text-teal",
  coral:  "text-red",
  amber:  "text-amber",
};

export function StatCard({ label, value, sub, accent, accentColor = "mint" }: StatCardProps) {
  return (
    <div className={`rounded-2xl border border-border bg-card p-5 flex flex-col gap-1 ${
      accent ? `border-l-2 ${accentBorderMap[accentColor]}` : ""
    }`}>
      <span className="text-[10px] uppercase tracking-widest text-foreground/40 font-mono">
        {label}
      </span>
      <span className={`text-2xl font-mono font-semibold mt-1 ${accent ? accentTextMap[accentColor] : "text-foreground"}`}>
        {value}
      </span>
      {sub && <span className="text-xs text-muted-foreground mt-0.5">{sub}</span>}
    </div>
  );
}
