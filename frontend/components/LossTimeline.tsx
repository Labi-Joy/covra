import { LossEvent, formatRate } from "@/lib/chain";

interface LossTimelineProps {
  events: LossEvent[];
}

export function LossTimeline({ events }: LossTimelineProps) {
  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4 rounded-2xl border border-border bg-card">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="var(--border)" strokeWidth="2" />
          <ellipse cx="24" cy="24" rx="12" ry="5" stroke="#0D7170" strokeWidth="1.5" fill="none" strokeDasharray="3 2" opacity="0.7" />
          <circle cx="24" cy="24" r="3" fill="#0D7170" opacity="0.8" />
          <circle cx="24" cy="12" r="2" fill="#0D7170" opacity="0.4" />
        </svg>
        <p className="text-sm text-teal font-mono">No defaults recorded. Pool is healthy.</p>
        <p className="text-xs text-foreground/40 font-mono">Loss events appear here when b_rate drops 10+ bps from checkpoint</p>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="absolute left-3 top-5 bottom-5 w-px bg-border" />
      <div className="space-y-5">
        {events.map((ev) => {
          const drop = Number(ev.rateBefore - ev.rateAfter) / Number(ev.rateBefore);
          const dropPct = (drop * 100).toFixed(2);
          const date = new Date(Number(ev.timestamp) * 1000).toLocaleDateString("en-US", {
            year: "numeric", month: "short", day: "numeric",
            hour: "2-digit", minute: "2-digit",
          });

          return (
            <div key={ev.index} className="relative flex gap-5 pl-10">
              <div className="absolute left-0.5 top-2 w-5 h-5 rounded-full border-2 border-red bg-background flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-red" />
              </div>
              <div className="flex-1 bg-card border border-border rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-foreground">Loss event #{ev.index}</span>
                  <span className="text-xs text-foreground/40 font-mono">{date}</span>
                </div>
                <div className="flex items-center gap-3 text-sm font-mono text-muted-foreground">
                  <span>{formatRate(ev.rateBefore)}</span>
                  <span className="text-foreground/30">→</span>
                  <span>{formatRate(ev.rateAfter)}</span>
                </div>
                <span className="inline-block text-xs font-mono font-bold text-red bg-red-dim px-2.5 py-1 rounded-full">
                  -{dropPct}% drop
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
