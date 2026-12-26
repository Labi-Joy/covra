interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  accentColor?: "mint" | "violet" | "coral" | "amber";
}

const accentBorderMap = {
  mint: "border-l-green",
  violet: "border-l-accent",
  coral: "border-l-red",
  amber: "border-l-amber",
};

const accentTextMap = {
  mint: "text-green",
  violet: "text-accent",
  coral: "text-red",
  amber: "text-amber",
};

export function StatCard({ label, value, sub, accent, accentColor = "mint" }: StatCardProps) {
  return (
    <div
      className={`rounded-xl border border-line bg-base-2 p-5 flex flex-col gap-1 ${
        accent ? `border-l-2 ${accentBorderMap[accentColor]}` : ""
      }`}
    >
      <span className="text-xs uppercase tracking-widest text-lo font-medium">
        {label}
      </span>
      <span className={`text-2xl font-mono font-semibold mt-1 ${accent ? accentTextMap[accentColor] : "text-hi"}`}>
        {value}
      </span>
      {sub && (
        <span className="text-xs text-mid mt-1">{sub}</span>
      )}
    </div>
  );
}
