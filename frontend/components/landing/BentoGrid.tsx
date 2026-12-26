"use client";

function OracleIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="12" stroke="#0D7170" strokeWidth="1.5" fill="none"/>
      <circle cx="20" cy="20" r="6" stroke="#0D7170" strokeWidth="1.5" fill="rgba(13,113,112,0.15)"/>
      <circle cx="20" cy="20" r="2" fill="#0D7170"/>
      <line x1="20" y1="4" x2="20" y2="8" stroke="#0D7170" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="20" y1="32" x2="20" y2="36" stroke="#0D7170" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="4" y1="20" x2="8" y2="20" stroke="#0D7170" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="32" y1="20" x2="36" y2="20" stroke="#0D7170" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="8.1" y1="8.1" x2="11" y2="11" stroke="rgba(13,113,112,0.4)" strokeWidth="1" strokeLinecap="round"/>
      <line x1="29" y1="29" x2="31.9" y2="31.9" stroke="rgba(13,113,112,0.4)" strokeWidth="1" strokeLinecap="round"/>
    </svg>
  );
}

function PremiumIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
      <rect x="8" y="14" width="24" height="16" rx="3" stroke="#F3521B" strokeWidth="1.5" fill="rgba(243,82,27,0.08)"/>
      <path d="M13 14V11a7 7 0 0114 0v3" stroke="#F3521B" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
      <circle cx="20" cy="22" r="3" fill="#F3521B" fillOpacity="0.3" stroke="#F3521B" strokeWidth="1.5"/>
      <line x1="20" y1="25" x2="20" y2="27" stroke="#F3521B" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
}

function TriggerIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
      <path d="M20 6v14l8 4" stroke="#F3521B" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="20" cy="22" r="14" stroke="rgba(243,82,27,0.3)" strokeWidth="1" fill="none"/>
      <circle cx="20" cy="22" r="10" stroke="rgba(243,82,27,0.15)" strokeWidth="1" fill="none"/>
      <circle cx="20" cy="6" r="2" fill="#F3521B"/>
    </svg>
  );
}

function WindowIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
      <rect x="6" y="10" width="28" height="20" rx="3" stroke="#0D7170" strokeWidth="1.5" fill="rgba(13,113,112,0.08)"/>
      <line x1="6" y1="16" x2="34" y2="16" stroke="#0D7170" strokeWidth="1.5"/>
      <circle cx="11" cy="13" r="1.5" fill="#0D7170" fillOpacity="0.5"/>
      <circle cx="16" cy="13" r="1.5" fill="#0D7170" fillOpacity="0.5"/>
      <line x1="13" y1="22" x2="27" y2="22" stroke="rgba(13,113,112,0.5)" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="13" y1="26" x2="21" y2="26" stroke="rgba(13,113,112,0.3)" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
}

function ChainIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
      <path d="M16 24l-4 4a4 4 0 005.6 5.6l4-4" stroke="#0D7170" strokeWidth="1.5" strokeLinecap="round"/>
      <path d="M24 16l4-4a4 4 0 00-5.6-5.6l-4 4" stroke="#0D7170" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="15" y1="25" x2="25" y2="15" stroke="#F3521B" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
}

function AuditIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
      <path d="M20 4L8 9v10c0 8 5.6 14.7 12 17 6.4-2.3 12-9 12-17V9L20 4z" stroke="#0D7170" strokeWidth="1.5" fill="rgba(13,113,112,0.08)" strokeLinejoin="round"/>
      <path d="M15 20l3 3 7-7" stroke="#10B981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

const features = [
  {
    n: "0 · 1",
    label: "Zero oracles",
    body: "The trigger is Blend's own b_rate storage slot. No external data feed, no manipulation surface.",
    Icon: OracleIcon,
    accent: "teal",
  },
  {
    n: "0 · 2",
    label: "3% annual premium",
    body: "Flat rate charged upfront for a 7-day cover window. Simple pricing, no dynamic adjustment.",
    stat: "3%",
    Icon: PremiumIcon,
    accent: "orange",
  },
  {
    n: "0 · 3",
    label: "10 bps threshold",
    body: "A drop of 10 or more basis points from the last checkpoint triggers a loss event.",
    stat: "10bps",
    Icon: TriggerIcon,
    accent: "orange",
  },
  {
    n: "0 · 4",
    label: "7-day cover window",
    body: "Cover is active for seven days. Re-deposit to extend. No lock-in, no waiting period.",
    stat: "7d",
    Icon: WindowIcon,
    accent: "teal",
  },
  {
    n: "0 · 5",
    label: "Anyone can trigger",
    body: "trigger() is public. Any wallet can call it. Settlement logic runs entirely on-chain.",
    Icon: ChainIcon,
    accent: "teal",
  },
  {
    n: "0 · 6",
    label: "Fully verifiable",
    body: "Five open-source contracts on Stellar Testnet. Every event is auditable on-chain.",
    Icon: AuditIcon,
    accent: "teal",
  },
];

export function BentoGrid() {
  return (
    <section id="why" className="py-28 border-t border-line">
      <div className="max-w-7xl mx-auto px-8">

        <div className="mb-20">
          <p className="text-xs font-mono text-teal-text uppercase tracking-[0.2em] mb-5">Why blend-cover</p>
          <h2 className="text-[56px] sm:text-[72px] font-black tracking-[-0.04em] text-hi leading-[0.9]">
            Automatic.<br />Verifiable.<br />Open.
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-line rounded-2xl overflow-hidden border border-line">
          {features.map((f) => (
            <div
              key={f.n}
              className="relative bg-base-1 p-8 group overflow-hidden"
            >
              {/* number */}
              <div className="text-[11px] font-mono text-lo tracking-[0.15em] mb-8">{f.n}</div>

              {/* icon container */}
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-6 ${
                f.accent === "orange"
                  ? "bg-orange-dim border border-orange/20"
                  : "bg-teal-dim border border-teal/20"
              }`}>
                <f.Icon />
              </div>

              {/* stat */}
              {f.stat && (
                <div className="text-[42px] font-black font-mono text-orange leading-none mb-3">
                  {f.stat}
                </div>
              )}

              {/* label + body */}
              <div className="text-base font-semibold text-hi mb-2">{f.label}</div>
              <div className="text-sm text-mid leading-relaxed">{f.body}</div>

              {/* hover border */}
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
                style={{
                  boxShadow: f.accent === "orange"
                    ? "inset 0 0 0 1px rgba(243,82,27,0.3)"
                    : "inset 0 0 0 1px rgba(13,113,112,0.4)",
                }}
              />
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
