import { LossEvent, formatRate } from "@/lib/chain";

interface LossEventRowProps {
  event: LossEvent;
}

export function LossEventRow({ event }: LossEventRowProps) {
  const drop =
    Number(event.rateBefore - event.rateAfter) / Number(event.rateBefore);
  const dropPct = (drop * 100).toFixed(2);
  const date = new Date(Number(event.timestamp) * 1000).toLocaleString();

  return (
    <div className="flex items-center justify-between py-3 border-b border-zinc-100 dark:border-zinc-700/50 last:border-0">
      <div className="flex flex-col">
        <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
          Loss event #{event.index}
        </span>
        <span className="text-xs text-zinc-400 dark:text-zinc-500">{date}</span>
      </div>
      <div className="flex items-center gap-6 text-sm tabular-nums">
        <span className="text-zinc-500 dark:text-zinc-400">
          {formatRate(event.rateBefore)} → {formatRate(event.rateAfter)}
        </span>
        <span className="font-semibold text-red-500">-{dropPct}%</span>
      </div>
    </div>
  );
}
