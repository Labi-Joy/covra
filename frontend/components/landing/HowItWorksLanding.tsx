"use client";

const steps = [
  { n: "01", title: "Deposit + pay premium", body: "Put USDC into the protected vault. Pay 3% annual upfront for a 7-day window. Cover is active immediately." },
  { n: "02", title: "b_rate is watched", body: "Blend's b_rate is tracked from the last poke() checkpoint. The contract watches for a drop of 10+ basis points." },
  { n: "03", title: "Anyone calls trigger()", body: "If b_rate drops 10+ bps, trigger() is public — any wallet calls it. Settlement is on-chain, automatic, permissionless." },
  { n: "04", title: "Claim your payout", body: "Covered lenders claim their pro-rata share instantly. No committee, no governance vote, no oracle delay." },
];

export function HowItWorksLanding() {
  return (
    <section id="how" className="py-24 border-t border-line">
      <div className="max-w-6xl mx-auto px-6">
        <div className="mb-16">
          <h2 className="text-6xl sm:text-7xl font-black tracking-tighter leading-[0.93] text-hi mb-4">
            Four steps.<br /><span className="text-orange">No committee.</span>
          </h2>
          <p className="text-mid max-w-md leading-relaxed">
            Settlement runs entirely on Blend&apos;s own state. No oracle, no vote, no waiting.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-line rounded-2xl overflow-hidden divide-x divide-y divide-line">
          {steps.map((step) => (
            <div
              key={step.n}
              className="p-7 space-y-4 bg-base-2"
            >
              <div className="text-3xl font-black font-mono text-orange leading-none">{step.n}</div>
              <div className="text-sm font-semibold text-hi leading-snug">{step.title}</div>
              <div className="text-sm text-mid leading-relaxed">{step.body}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
