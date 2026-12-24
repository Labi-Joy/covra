const STEPS = [
  {
    num: "01",
    title: "Deposit USDC",
    body: "Pay a 3% annual premium upfront for a 7-day cover window. Your USDC earns lending yield in Blend.",
  },
  {
    num: "02",
    title: "Pool is watched",
    body: "The market tracks Blend's b_rate. If it drops by 10+ basis points from the checkpoint, a loss event is triggered.",
  },
  {
    num: "03",
    title: "Anyone triggers",
    body: "No oracle. No vote. Anyone calls trigger() after a default. The proof is Blend's own state.",
  },
  {
    num: "04",
    title: "Claim payout",
    body: "Your pro-rata share of the loss is claimable immediately. The underwriting vault absorbs 90% of lender losses.",
  },
];

export function HowItWorks() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {STEPS.map((step, i) => (
        <div key={step.num} className="relative flex flex-col gap-3 bg-surface-card border border-edge rounded-xl p-5">
          {/* Connector line (horizontal on desktop, hidden for last) */}
          {i < STEPS.length - 1 && (
            <div className="hidden lg:block absolute right-0 top-1/2 w-4 h-px bg-edge-subtle translate-x-4 z-10" />
          )}
          <div className="w-9 h-9 rounded-full border border-brand-violet/40 bg-brand-violet/10 flex items-center justify-center">
            <span className="text-xs font-mono font-bold text-brand-violet">{step.num}</span>
          </div>
          <h3 className="text-sm font-semibold text-ink">{step.title}</h3>
          <p className="text-xs text-ink-secondary leading-relaxed">{step.body}</p>
        </div>
      ))}
    </div>
  );
}
