"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/appContext";
import { claimPayout } from "@/lib/txbuilder";
import { fmt2, fmtRate } from "@/lib/formatters";
import { useNow } from "@/lib/useNow";
import { currentEpoch, valueOf, fetchRecentActivity, ActivityEvent } from "@/lib/chain";

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDuration(sec: number): string {
  if (sec <= 0) return "Expired";
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  if (d > 0) return `${d}d ${h}h left`;
  return `${h}h left`;
}

function fmtFloat(n: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ── Write-down simulator ──────────────────────────────────────────────────────

function WriteDownSimulator({
  coveredAmt,
  isSample,
  pct,
  onPctChange,
}: {
  coveredAmt: bigint;
  isSample: boolean;
  pct: number;
  onPctChange: (n: number) => void;
}) {
  const covered = Number(coveredAmt) / 1e7;

  // Covra covers 90% of the write-down loss
  const loss = covered * pct / 100;
  const pay = pct >= 0.1 ? loss * 0.9 : 0;
  const withoutCovra = covered - loss;
  const withCovra = withoutCovra + pay;

  return (
    <div className="rounded-2xl p-6 lg:p-8 mt-5" style={{ background: "#FBF3E2" }}>
      <div className="flex items-start justify-between gap-4 mb-1">
        <h2 className="text-lg font-bold font-sans" style={{ color: "#111110" }}>
          What if the pool breaks?
        </h2>
        {isSample && (
          <span
            className="text-[10px] font-mono px-2 py-0.5 rounded shrink-0 mt-1"
            style={{ background: "rgba(243,82,27,0.1)", color: "#F3521B" }}
          >
            Sample data
          </span>
        )}
      </div>
      <p className="text-sm font-sans mb-6" style={{ color: "rgba(17,17,16,0.5)" }}>
        Drag to cut {isSample ? "a sample" : "your"} {fmtFloat(covered)} USDC by{" "}
        <strong className="font-sans" style={{ color: "#111110" }}>{pct.toFixed(1)}%</strong>
      </p>

      {/* Slider */}
      <div className="relative mb-7 py-2">
        <div className="relative h-2 rounded-full" style={{ background: "rgba(17,17,16,0.1)", border: "1px solid rgba(17,17,16,0.15)" }}>
          <div
            className="absolute left-0 top-0 h-full rounded-full"
            style={{ width: `${pct}%`, background: "#F3521B" }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={0.1}
          value={pct}
          onChange={(e) => onPctChange(Number(e.target.value))}
          className="absolute inset-0 w-full opacity-0 cursor-pointer h-full"
          style={{ top: 0 }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white shadow-md pointer-events-none"
          style={{
            left: `calc(${pct}% - 10px)`,
            background: "#F3521B",
            boxShadow: "0 1px 4px rgba(0,0,0,0.18)",
          }}
        />
      </div>

      {/* Three outcome cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Without Covra — always red to signal unprotected exposure */}
        <div className="rounded-xl p-5 bg-white border" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
          <p className="text-sm font-sans font-semibold mb-3" style={{ color: "rgba(17,17,16,0.5)" }}>
            Without Covra
          </p>
          <p className="text-2xl font-bold font-mono" style={{ color: "#B42318" }}>
            {fmtFloat(withoutCovra)}
          </p>
        </div>

        {/* With Covra */}
        <div className="rounded-xl p-5 bg-white" style={{ border: "2px solid #0D7170" }}>
          <p className="text-sm font-sans font-semibold mb-3" style={{ color: "#0D7170" }}>
            With Covra, before premium
          </p>
          <p className="text-2xl font-bold font-mono" style={{ color: "#111110" }}>
            {fmtFloat(withCovra)}
          </p>
        </div>

        {/* Covra pays */}
        <div className="rounded-xl p-5" style={{ background: "#F3521B" }}>
          <p className="text-sm font-sans font-semibold mb-3" style={{ color: "rgba(242,224,188,0.8)" }}>
            Covra pays you up to
          </p>
          <p className="text-2xl font-bold font-mono" style={{ color: "#F2E0BC" }}>
            {fmtFloat(pay)}
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AppOverviewPage() {
  const {
    data,
    chainLoading,
    chainError,
    refresh,
    market,
    walletAddress,
    claimable,
    lenderPosition,
    connectError,
    handleConnect,
    sign,
    refreshWallet,
  } = useApp();

  const now = useNow();

  // Simulator pct — drives hero + cards in sync
  const [simPct, setSimPct] = useState(0);
  const isSimulating = simPct >= 0.1;

  // Recent on-chain activity for this market (plus legacy drill deploys), used to
  // fill the Recent activity panel with real events instead of only loss events.
  const [activityItems, setActivityItems] = useState<ActivityEvent[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    setActivityItems(null);
    fetchRecentActivity(market)
      .then((evs) => {
        if (!cancelled) setActivityItems(evs);
      })
      .catch(() => {
        if (!cancelled) setActivityItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [market]);

  // ── Derived chain values ────────────────────────────────────────────────────

  const bRate = data?.bRate ?? 0n;
  const checkpointRate = data?.marketState.checkpointRate ?? 0n;
  const bRateFloat = Number(bRate) / 1e12;
  const cpFloat = Number(checkpointRate) / 1e12;

  const triggerFloat = Math.max(0, cpFloat - 0.0001); // market min_loss: 1e8 of a 1e12 rate
  const isAboveTrigger = bRateFloat >= triggerFloat || bRateFloat === 0;

  // Simulated b_rate always starts from checkpoint baseline
  const displayBRateFloat = isSimulating
    ? cpFloat * (1 - simPct / 100)
    : bRateFloat;
  const displayIsAboveTrigger = !isSimulating && (displayBRateFloat >= triggerFloat || displayBRateFloat === 0)
    || isSimulating && displayBRateFloat >= triggerFloat;

  // Bar drains linearly with slider: 0% drop = full, 100% drop = empty
  const displayBarPct = Math.max(0, Math.min(100, (1 - simPct / 100) * 100));

  // Tone: green when safe, salmon when in loss territory
  const rateTone = displayIsAboveTrigger ? "#6EE7B7" : "#FF9B85";

  // Vault health
  const uvUsdc = data?.uvault.totalAssets ?? 0n;
  const pvRaw =
    data && data.pvault.totalBTokens > 0n && bRate > 0n
      ? (data.pvault.totalBTokens * bRate) / 1_000_000_000_000n
      : 0n;
  const uvFloat = Number(uvUsdc) / 1e7;
  const pvFloat = Number(pvRaw) / 1e7;
  const backstopRatio = pvFloat > 0 ? uvFloat / pvFloat : 0;
  const backstopBarPct = Math.min(100, (backstopRatio / 20) * 100);

  // User position
  const coverLive = !!lenderPosition && lenderPosition.expiryEpoch >= currentEpoch(now);
  const coveredAmt = lenderPosition && coverLive && bRate > 0n ? valueOf(lenderPosition.heldB, bRate) : 0n;
  const timeLeftSec = lenderPosition
    ? Math.max(0, Number(lenderPosition.coverExpiry) - now)
    : 0;

  // Simulator inputs
  const SAMPLE_COVERED = 10_000_000_000n;
  const isSample = !lenderPosition || coveredAmt === 0n;
  const simCovered = isSample ? SAMPLE_COVERED : coveredAmt;

  // Simulated payout (90% coverage rule)
  const simCoveredFloat = Number(simCovered) / 1e7;
  const simLoss = simCoveredFloat * simPct / 100;
  const simPay = isSimulating ? simLoss * 0.9 : 0;

  // Recent loss events

  // ── Claim ───────────────────────────────────────────────────────────────────

  async function handleClaim() {
    if (!walletAddress) return;
    try {
      await claimPayout(market, walletAddress, sign);
      await refreshWallet(walletAddress);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("NothingToClaim"))
        alert("Nothing to claim. Your payout may have already been claimed.");
      else if (msg.includes("cancelled") || msg.includes("rejected"))
        alert("Transaction cancelled in wallet.");
      else
        alert("Claim failed. Please try again.");
    }
  }

  // ── Hero state ──────────────────────────────────────────────────────────────

  type HeroState = "loading" | "no-wallet" | "claimable" | "covered" | "exposed";
  let realState: HeroState = "loading";
  if (!chainLoading) {
    if (!walletAddress) realState = "no-wallet";
    else if (claimable > 0n) realState = "claimable";
    else if (lenderPosition && coveredAmt > 0n) realState = "covered";
    else realState = "exposed";
  }

  // A real payout always wins. Otherwise the slider shows a what-if, worded so it can't pass for a real loss.
  const heroIsLoss = realState === "claimable";
  const heroIsWhatIf = isSimulating && !heroIsLoss;

  const badgeDot = heroIsLoss || heroIsWhatIf
    ? "#F3521B"
    : realState === "covered" ? "#6EE7B7"
    : realState === "exposed" ? "#FF9B85"
    : "rgba(242,224,188,0.3)";

  const badgeText = heroIsLoss
    ? "Payout ready"
    : heroIsWhatIf ? "What if"
    : realState === "covered" ? `Covered · ${fmtDuration(timeLeftSec)}`
    : realState === "exposed" ? "Not covered"
    : realState === "no-wallet" ? "Not connected"
    : "Loading...";

  const heroHeadline = chainLoading
    ? "Fetching chain data..."
    : heroIsLoss
    ? "The pool broke. Your payout is ready."
    : heroIsWhatIf ? `If the pool drops ${simPct.toFixed(1)}%`
    : realState === "no-wallet" ? "Connect to see your cover."
    : realState === "covered" ? "You're covered. Sleep easy."
    : "You're exposed.";

  const heroDetail = chainLoading
    ? "Connecting to Stellar Testnet."
    : heroIsLoss
    ? `${fmtFloat(Number(claimable) / 1e7)} USDC to claim.`
    : heroIsWhatIf ? `Active cover on ${fmtFloat(simCoveredFloat)} USDC would pay up to ${fmtFloat(simPay)} USDC.`
    : realState === "no-wallet" ? "Or try the slider below first."
    : realState === "covered" ? `${fmt2(coveredAmt)} USDC protected. Renew before the window ends.`
    : "Buy cover to be paid when the pool breaks.";

  function HeroCTA() {
    if (chainLoading) return null;
    if (heroIsLoss)
      return (
        <button
          onClick={handleClaim}
          className="self-start mt-7 inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold font-sans transition-all hover:opacity-90"
          style={{ background: "#F3521B", color: "#F2E0BC" }}
        >
          Claim payout
        </button>
      );
    if (realState === "no-wallet" && !heroIsWhatIf)
      return (
        <button
          onClick={handleConnect}
          className="self-start mt-7 inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold font-sans transition-all hover:opacity-90"
          style={{ background: "#F3521B", color: "#F2E0BC" }}
        >
          Connect wallet
        </button>
      );
    if (realState === "covered")
      return (
        <Link
          href="/app/deposit"
          className="self-start mt-7 inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold font-sans transition-all hover:opacity-90"
          style={{ background: "#F3521B", color: "#F2E0BC" }}
        >
          Extend cover
        </Link>
      );
    return (
      <Link
        href="/app/deposit"
        className="self-start mt-7 inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold font-sans transition-all hover:opacity-90"
        style={{ background: "#F3521B", color: "#F2E0BC" }}
      >
        Get covered
      </Link>
    );
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  // Badge text color matches the dot — makes each state clearly readable
  const badgeTextColor = heroIsLoss || heroIsWhatIf
    ? "#FF9B85"
    : realState === "covered" ? "#6EE7B7"
    : realState === "exposed" ? "#FF9B85"
    : "rgba(242,224,188,0.55)";

  return (
    <div className="px-8 lg:px-12 py-10 font-sans">

      {chainError && (
        <div className="mb-4 flex items-center gap-3 text-xs font-mono" style={{ color: "#EF4444" }}>
          Could not reach testnet.{" "}
          <button onClick={refresh} className="underline font-mono">retry</button>
        </div>
      )}

      {/* ── Hero Card ────────────────────────────────────────────────────────── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#083F3F" }}>
        <div className="grid lg:grid-cols-2 lg:gap-8 p-8 items-start">

          {/* Left: status + headline + CTA */}
          <div className="flex flex-col">
            <div className="flex items-center gap-2 mb-5">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: badgeDot }} />
              <span className="text-[11px] font-mono uppercase tracking-widest" style={{ color: badgeTextColor }}>
                {badgeText}
              </span>
            </div>

            {chainLoading ? (
              <div className="space-y-3">
                <div className="h-10 w-72 rounded-xl animate-pulse" style={{ background: "rgba(242,224,188,0.08)" }} />
                <div className="h-4 w-52 rounded-lg animate-pulse" style={{ background: "rgba(242,224,188,0.05)" }} />
              </div>
            ) : (
              <>
                <h1
                  className="text-[40px] font-bold font-sans leading-tight"
                  style={{ color: "#F2E0BC", letterSpacing: "-0.02em" }}
                >
                  {heroHeadline}
                </h1>
                <p className="text-base font-sans mt-4 max-w-sm" style={{ color: "rgba(242,224,188,0.6)" }}>
                  {heroDetail}
                </p>
                <HeroCTA />
              </>
            )}
          </div>

          {/* Right: b_rate — drains with slider */}
          <div className="flex flex-col mt-8 lg:mt-0">
            <div className="flex items-center gap-2 mb-5">
              <p
                className="text-[11px] font-mono uppercase tracking-widest"
                style={{ color: "rgba(242,224,188,0.6)" }}
              >
                {isSimulating ? "Simulated b_rate" : market === "drill" ? "Drill b_rate" : "Live b_rate"}
              </p>
              {isSimulating && (
                <span
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                  style={{ background: "rgba(243,82,27,0.2)", color: "#F3521B" }}
                >
                  −{simPct.toFixed(1)}%
                </span>
              )}
            </div>

            {chainLoading ? (
              <div className="h-16 w-44 rounded-xl animate-pulse" style={{ background: "rgba(242,224,188,0.08)" }} />
            ) : (
              <p
                className="text-[clamp(44px,calc((100vw-128px)/3.7),72px)] font-bold font-mono leading-none transition-all duration-150"
                style={{ color: rateTone }}
              >
                {displayBRateFloat.toFixed(4)}
              </p>
            )}

            {!chainLoading && data && (
              <div className="mt-6 w-full">
                <div
                  className="relative h-2 rounded-full overflow-hidden w-full"
                  style={{ background: "rgba(242,224,188,0.12)" }}
                >
                  <div
                    className="absolute left-0 top-0 h-full rounded-full transition-all duration-150"
                    style={{ width: `${displayBarPct}%`, background: rateTone }}
                  />
                  {/* trigger marker — at triggerFloat/cpFloat along the bar */}
                  {cpFloat > 0 && (
                    <div
                      className="absolute top-0 bottom-0 w-px opacity-60"
                      style={{
                        left: `${(triggerFloat / cpFloat) * 100}%`,
                        background: "#F3521B",
                      }}
                    />
                  )}
                </div>
                <div className="flex items-start justify-between mt-2.5 gap-2">
                  <span className="text-[11px] font-mono" style={{ color: "rgba(242,224,188,0.55)" }}>
                    0.0000
                  </span>
                  <span className="text-[11px] font-mono text-right" style={{ color: "rgba(242,224,188,0.55)" }}>
                    trigger {triggerFloat.toFixed(4)} · checkpoint {cpFloat.toFixed(4)}
                  </span>
                </div>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* ── Write-down Simulator ─────────────────────────────────────────────── */}
      <WriteDownSimulator
        coveredAmt={simCovered}
        isSample={isSample}
        pct={simPct}
        onPctChange={setSimPct}
      />

      {/* ── Vault health + Recent activity ───────────────────────────────────── */}
      <div className="mt-5 grid lg:grid-cols-2 gap-5">

        {/* Vault health */}
        <div className="rounded-2xl bg-white p-6 border" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
          <h3 className="text-base font-bold font-sans mb-5" style={{ color: "#111110" }}>
            Vault health
          </h3>
          <div className="space-y-3 mb-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-sans" style={{ color: "rgba(17,17,16,0.5)" }}>Protected deposits</span>
              <span className="text-sm font-bold font-mono" style={{ color: "#111110" }}>
                {chainLoading ? "—" : pvFloat.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-sans" style={{ color: "rgba(17,17,16,0.5)" }}>Underwriting backstop</span>
              <span className="text-sm font-bold font-mono" style={{ color: "#111110" }}>
                {chainLoading ? "—" : uvFloat.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
          <div className="h-2 rounded-full overflow-hidden mb-3" style={{ background: "rgba(17,17,16,0.06)" }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${backstopBarPct}%`, background: "#0D7170" }}
            />
          </div>
          <p className="text-xs font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>
            {chainLoading
              ? "Loading..."
              : pvFloat > 0
              ? `${backstopRatio.toFixed(0)}× backed. ${backstopRatio >= 1 ? "Every covered deposit can be paid." : "Backstop below threshold. Partial risk."}`
              : "No deposits yet."}
          </p>
        </div>

        {/* Recent activity */}
        <div className="rounded-2xl bg-white p-6 border" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-base font-bold font-sans" style={{ color: "#111110" }}>
              Recent activity
            </h3>
            <Link
              href="/app/activity"
              className="text-xs font-sans font-semibold transition-colors"
              style={{ color: "#0D7170" }}
            >
              View all →
            </Link>
          </div>

          {chainLoading || activityItems === null ? (
            <div className="space-y-4">
              {[80, 60, 70].map((w, i) => (
                <div key={i} className="h-4 rounded-lg animate-pulse" style={{ width: `${w}%`, background: "rgba(17,17,16,0.06)" }} />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {lenderPosition && coveredAmt > 0n && (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "#6EE7B7" }} />
                    <span className="text-sm font-sans truncate" style={{ color: "rgba(17,17,16,0.65)" }}>
                      Cover active · {fmt2(coveredAmt)} USDC
                    </span>
                  </div>
                  <span suppressHydrationWarning className="text-xs font-mono shrink-0" style={{ color: "rgba(17,17,16,0.35)" }}>
                    {fmtDuration(timeLeftSec)}
                  </span>
                </div>
              )}

              {activityItems.slice(0, 4).map((ev) => {
                const ageSec = Math.max(0, now - ev.ts);
                const ageLabel =
                  ageSec < 90
                    ? "just now"
                    : ageSec < 3600
                      ? `${Math.round(ageSec / 60)}m ago`
                      : ageSec < 86400
                        ? `${Math.round(ageSec / 3600)}h ago`
                        : `${Math.round(ageSec / 86400)}d ago`;
                const dotColor =
                  ev.kind === "loss"
                    ? "#FF9B85"
                    : ev.kind === "claim"
                      ? "#6EE7B7"
                      : "#0D7170";
                return (
                  <div key={ev.id} className="flex items-center justify-between gap-3" style={{ opacity: ev.legacy ? 0.65 : 1 }}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: dotColor }} />
                      <span className="text-sm font-sans truncate" style={{ color: "rgba(17,17,16,0.75)" }}>
                        {ev.label}
                        {ev.legacy && (
                          <span className="ml-2 text-[10px] font-mono uppercase tracking-wider" style={{ color: "rgba(17,17,16,0.4)" }}>
                            legacy
                          </span>
                        )}
                      </span>
                    </div>
                    <span suppressHydrationWarning className="text-xs font-mono shrink-0" style={{ color: "rgba(17,17,16,0.35)" }}>
                      {ageLabel}
                    </span>
                  </div>
                );
              })}

              {activityItems.length === 0 && !(lenderPosition && coveredAmt > 0n) && (
                <p className="text-sm font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>
                  No on-chain activity yet on the {market} market.
                </p>
              )}
            </div>
          )}

          {connectError && (
            <p className="mt-4 text-xs font-mono" style={{ color: "#EF4444" }}>{connectError}</p>
          )}
        </div>

      </div>
    </div>
  );
}
