import { LossEvent, formatRate } from "@/lib/chain";

interface LossEventRowProps {
  event: LossEvent;
}

export function LossEventRow({ event }: LossEventRowProps) {
  const drop = Number(event.rateBefore - event.rateAfter) / Number(event.rateBefore);
  const dropPct = (drop * 100).toFixed(2);
  const date = new Date(Number(event.timestamp) * 1000).toLocaleString();

  return (
    <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
      <div className="flex flex-col">
        <span className="text-sm font-medium text-foreground">Loss event #{event.index}</span>
        <span className="text-xs text-foreground/40 font-mono">{date}</span>
      </div>
      <div className="flex items-center gap-6 text-sm tabular-nums font-mono">
        <span className="text-muted-foreground">
          {formatRate(event.rateBefore)} → {formatRate(event.rateAfter)}
        </span>
        <span className="font-semibold text-red">-{dropPct}%</span>
      </div>
    </div>
  );
}
