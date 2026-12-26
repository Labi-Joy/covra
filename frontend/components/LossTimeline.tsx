import { LossEvent, formatRate } from "@/lib/chain";

interface LossTimelineProps {
  events: LossEvent[];
}

export function LossTimeline({ events }: LossTimelineProps) {
  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-3">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="20" stroke="#1E2D4A" strokeWidth="2" />
          <ellipse cx="24" cy="24" rx="12" ry="5" stroke="#2DD4BF" strokeWidth="1.5" fill="none" strokeDasharray="3 2" opacity="0.7" />
          <circle cx="24" cy="24" r="3" fill="#2DD4BF" opacity="0.8" />
          <circle cx="24" cy="12" r="2" fill="#2DD4BF" opacity="0.4" />
        </svg>
        <p className="text-sm text-green font-medium">No defaults recorded. Pool is healthy.</p>
        <p className="text-xs text-lo">Loss events appear here when b_rate drops 10+ bps from checkpoint</p>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Vertical connecting line */}
      <div className="absolute left-3 top-5 bottom-5 w-px bg-edge" />
      <div className="space-y-6">
        {events.map((ev) => {
          const drop = Number(ev.rateBefore - ev.rateAfter) / Number(ev.rateBefore);
          const dropPct = (drop * 100).toFixed(2);
          const date = new Date(Number(ev.timestamp) * 1000).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });

          return (
            <div key={ev.index} className="relative flex gap-5 pl-10">
              {/* Timeline dot */}
              <div className="absolute left-0.5 top-1 w-5 h-5 rounded-full border-2 border-red bg-base-2 flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-red" />
              </div>
              {/* Content */}
              <div className="flex-1 bg-base-2 border border-line rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-hi">Loss event #{ev.index}</span>
                  <span className="text-xs text-lo font-mono">{date}</span>
                </div>
                <div className="flex items-center gap-3 text-sm font-mono">
                  <span className="text-mid">{formatRate(ev.rateBefore)}</span>
                  <span className="text-lo">-&gt;</span>
                  <span className="text-mid">{formatRate(ev.rateAfter)}</span>
                </div>
                <div>
                  <span className="inline-block text-xs font-mono font-bold text-red bg-red-dim px-2 py-0.5 rounded">
                    -{dropPct}% drop
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
