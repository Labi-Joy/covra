"use client";

import { useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/appContext";
import { claimPayout } from "@/lib/txbuilder";
import { fmt2, fmtRate } from "@/lib/formatters";
import { calcPremium } from "@/lib/chain";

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
  premiumPaid,
  isSample,
  pct,
  onPctChange,
}: {
  coveredAmt: bigint;
  premiumPaid: bigint;
  isSample: boolean;
  pct: number;
  onPctChange: (n: number) => void;
}) {
  const covered = Number(coveredAmt) / 1e7;
  const premium = Number(premiumPaid) / 1e7;
  const loss = covered * pct / 100;
  const withoutCovra = covered - loss;
  const covraPays = loss;
  const withCovra = covered - premium;

  return (
    <div className="rounded-2xl p-6 lg:p-8 mt-5" style={{ background: "#FEF9EE" }}>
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
        Drag to simulate a write-down on your {fmtFloat(covered)} USDC:{" "}
        <strong className="font-sans" style={{ color: "#111110" }}>{pct.toFixed(1)}%</strong>
      </p>

      {/* Slider */}
      <div className="relative mb-7 py-2">
        <div className="relative h-2 rounded-full" style={{ background: "rgba(17,17,16,0.1)" }}>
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
        {/* Without Covra */}
        <div className="rounded-xl p-5 bg-white border" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
          <p className="text-sm font-sans font-semibold mb-3" style={{ color: "rgba(17,17,16,0.5)" }}>
            Without Covra
          </p>
          <p className="text-2xl font-bold font-mono" style={{ color: pct > 0 ? "#EF4444" : "#111110" }}>
            {fmtFloat(withoutCovra)}
          </p>
        </div>

        {/* With Covra */}
        <div className="rounded-xl p-5 bg-white" style={{ border: "2px solid #0D7170" }}>
          <p className="text-sm font-sans font-semibold mb-3" style={{ color: "#0D7170" }}>
            With Covra, after premium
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
            {fmtFloat(covraPays)}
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
    walletAddress,
    claimable,
    lenderPosition,
    connectError,
    handleConnect,
    sign,
    refreshWallet,
  } = useApp();

  // Simulator pct lifted to page level so hero + cards stay in sync
  const [simPct, setSimPct] = useState(0);

  // ── Derived chain values ────────────────────────────────────────────────────

  const bRate = data?.bRate ?? 0n;
  const checkpointRate = data?.marketState.checkpointRate ?? 0n;
  const bRateFloat = Number(bRate) / 1e12;
  const cpFloat = Number(checkpointRate) / 1e12;

  const BAR_MIN = 0.4;
  const triggerFloat = cpFloat * 0.999;
  const isAboveTrigger = bRateFloat >= triggerFloat || bRateFloat === 0;

  // Simulated b_rate — slider drives this; at 0% it equals the live rate
  const simulatedBRateFloat = bRateFloat * (1 - simPct / 100);
  const displayBRateFloat = simPct > 0 ? simulatedBRateFloat : bRateFloat;
  const displayIsAboveTrigger = displayBRateFloat >= triggerFloat || displayBRateFloat === 0;

  // Bar fill based on the displayed (possibly simulated) rate
  const displayBarPct = cpFloat > BAR_MIN
    ? Math.max(0, Math.min(100, ((displayBRateFloat - BAR_MIN) / (cpFloat - BAR_MIN)) * 100))
    : 50;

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
  const coveredAmt =
    data && lenderPosition && data.pvault.totalShares > 0n
      ? (lenderPosition.shares * data.pvault.totalBTokens / data.pvault.totalShares * bRate) /
        1_000_000_000_000n
      : 0n;
  const timeLeftSec = lenderPosition
    ? Math.max(0, Number(lenderPosition.coverExpiry) - Date.now() / 1000)
    : 0;
  const isExpiringSoon = timeLeftSec > 0 && timeLeftSec < 2 * 86400;
  const renewalCost = coveredAmt > 0n ? calcPremium(coveredAmt) : 0n;

  // Simulator inputs
  const SAMPLE_COVERED = 10_000_000_000n; // 1,000.00 USDC in 7-decimal
  const SAMPLE_PREMIUM = calcPremium(SAMPLE_COVERED); // ≈0.58 USDC (3% annual, 7-day cover)
  const isSample = !lenderPosition || coveredAmt === 0n;
  const simCovered = isSample ? SAMPLE_COVERED : coveredAmt;
  const simPremium = isSample ? SAMPLE_PREMIUM : lenderPosition!.premiumPaid;

  // Simulated payout from slider (uses same covered basis as simulator cards)
  const simCoveredFloat = Number(simCovered) / 1e7;
  const simPayoutFloat = simCoveredFloat * simPct / 100;
  const simPayoutBig = BigInt(Math.round(simPayoutFloat * 1e7));

  // For claimable state: show simulated amount when slider is active, else real on-chain claimable
  const displayClaimable = simPct > 0 ? simPayoutBig : claimable;

  // Recent loss events
  const recentEvents = data?.lossEvents.slice().reverse().slice(0, 3) ?? [];

  // ── Claim ───────────────────────────────────────────────────────────────────

  async function handleClaim() {
    if (!walletAddress) return;
    try {
      await claimPayout(walletAddress, sign);
      await refreshWallet(walletAddress);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("NothingToClaim"))
        alert("Nothing to claim — your payout may have already been claimed.");
      else if (msg.includes("cancelled") || msg.includes("rejected"))
        alert("Transaction cancelled in wallet.");
      else
        alert("Claim failed. Please try again.");
    }
  }

  // ── Hero state ──────────────────────────────────────────────────────────────

  type HeroState = "loading" | "no-wallet" | "claimable" | "covered" | "exposed";
  let state: HeroState = "loading";
  if (!chainLoading) {
    if (!walletAddress) state = "no-wallet";
    else if (claimable > 0n) state = "claimable";
    else if (lenderPosition && coveredAmt > 0n) state = "covered";
    else state = "exposed";
  }

  const badgeDot: Record<HeroState, string> = {
    loading: "rgba(242,224,188,0.3)",
    "no-wallet": "rgba(242,224,188,0.3)",
    claimable: "#F3521B",
    covered: isExpiringSoon ? "#F3521B" : "#10B981",
    exposed: "#EF4444",
  };
  const badgeText: Record<HeroState, string> = {
    loading: "Loading...",
    "no-wallet": "Not connected",
    claimable: "Loss event",
    covered: `Covered · ${fmtDuration(timeLeftSec)}`,
    exposed: "Not covered",
  };
  const headline: Record<HeroState, string> = {
    loading: "Fetching chain data...",
    "no-wallet": "Connect to see your position.",
    claimable: `${fmt2(displayClaimable)} USDC to claim.`,
    covered: "You're covered. Sleep easy.",
    exposed: "You're exposed.",
  };
  const subline: Record<HeroState, string> = {
    loading: "Connecting to Stellar Testnet.",
    "no-wallet": "Get default protection for your Blend deposits, or underwrite the pool.",
    claimable: "The pool broke. Your payout is ready.",
    covered: `${fmt2(coveredAmt)} USDC protected. Renew before the window ends.`,
    exposed: "Your Blend deposit has no default protection. Get covered to sleep easy.",
  };

  function HeroCTA() {
    if (state === "loading") return null;
    if (state === "no-wallet")
      return (
        <button
          onClick={handleConnect}
          className="mt-7 inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold font-sans transition-all hover:opacity-90"
          style={{ background: "#F3521B", color: "#F2E0BC" }}
        >
          Connect wallet
        </button>
      );
    if (state === "claimable")
      return (
        <button
          onClick={handleClaim}
          className="mt-7 inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold font-sans transition-all hover:opacity-90"
          style={{ background: "#F3521B", color: "#F2E0BC" }}
        >
          Claim payout
        </button>
      );
    if (state === "covered")
      return (
        <Link
          href="/app/deposit"
          className="mt-7 inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold font-sans transition-all hover:opacity-90"
          style={{ background: "#F3521B", color: "#F2E0BC" }}
        >
          Renew cover · {fmt2(renewalCost)} USDC
        </Link>
      );
    return (
      <Link
        href="/app/deposit"
        className="mt-7 inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold font-sans transition-all hover:opacity-90"
        style={{ background: "#F3521B", color: "#F2E0BC" }}
      >
        Get covered
      </Link>
    );
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="px-6 lg:px-8 py-7 font-sans">

      {chainError && (
        <div className="mb-4 flex items-center gap-3 text-xs font-mono" style={{ color: "#EF4444" }}>
          Could not reach testnet —{" "}
          <button onClick={refresh} className="underline font-mono">retry</button>
        </div>
      )}

      {/* ── Hero Card ────────────────────────────────────────────────────────── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#083F3F" }}>
        <div className="grid lg:grid-cols-[1fr_360px]">

          {/* Left: status + headline + CTA */}
          <div
            className="p-8 lg:p-10 border-b lg:border-b-0 lg:border-r"
            style={{ borderColor: "rgba(242,224,188,0.08)" }}
          >
            <div className="flex items-center gap-2 mb-5">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: badgeDot[state] }} />
              <span className="text-[11px] font-mono uppercase tracking-widest" style={{ color: "rgba(242,224,188,0.5)" }}>
                {badgeText[state]}
              </span>
            </div>

            {state === "loading" ? (
              <div className="space-y-3">
                <div className="h-10 w-72 rounded-xl animate-pulse" style={{ background: "rgba(242,224,188,0.08)" }} />
                <div className="h-4 w-52 rounded-lg animate-pulse" style={{ background: "rgba(242,224,188,0.05)" }} />
              </div>
            ) : (
              <>
                {/* Subline first for claimable state to match concept order */}
                {state === "claimable" && (
                  <p className="text-sm font-sans mb-2" style={{ color: "rgba(242,224,188,0.5)" }}>
                    {subline[state]}
                  </p>
                )}
                <h1
                  className="text-3xl lg:text-[40px] font-bold font-sans leading-tight"
                  style={{ color: "#F2E0BC", letterSpacing: "-0.02em" }}
                >
                  {headline[state]}
                </h1>
                {state !== "claimable" && (
                  <p className="text-sm font-sans mt-3 max-w-sm" style={{ color: "rgba(242,224,188,0.5)" }}>
                    {subline[state]}
                  </p>
                )}
                <HeroCTA />
              </>
            )}
          </div>

          {/* Right: b_rate — updates live with simulator slider */}
          <div className="p-8 lg:p-10 flex flex-col justify-center">
            <div className="flex items-center gap-2 mb-3">
              <p
                className="text-[10px] font-mono uppercase tracking-widest"
                style={{ color: "rgba(242,224,188,0.35)" }}
              >
                {simPct > 0 ? "Simulated b_rate" : "Live b_rate"}
              </p>
              {simPct > 0 && (
                <span
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                  style={{ background: "rgba(243,82,27,0.2)", color: "#F3521B" }}
                >
                  −{simPct.toFixed(1)}%
                </span>
              )}
            </div>

            {chainLoading ? (
              <div className="h-14 w-44 rounded-xl animate-pulse" style={{ background: "rgba(242,224,188,0.08)" }} />
            ) : (
              <p
                className="text-[64px] font-bold font-mono leading-none transition-all duration-150"
                style={{ color: displayIsAboveTrigger ? "#10B981" : "#EF4444" }}
              >
                {displayBRateFloat.toFixed(4)}
              </p>
            )}

            {!chainLoading && data && (
              <div className="mt-6">
                <div
                  className="relative h-2 rounded-full overflow-hidden"
                  style={{ background: "rgba(242,224,188,0.1)" }}
                >
                  <div
                    className="absolute left-0 top-0 h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${displayBarPct}%`,
                      background: displayIsAboveTrigger ? "#10B981" : "#EF4444",
                    }}
                  />
                  {/* Trigger marker — fixed position, shows threshold */}
                  {cpFloat > BAR_MIN && (
                    <div
                      className="absolute top-0 bottom-0 w-px opacity-60"
                      style={{
                        left: `${((triggerFloat - BAR_MIN) / (cpFloat - BAR_MIN)) * 100}%`,
                        background: "#F3521B",
                      }}
                    />
                  )}
                </div>
                <div className="flex items-start justify-between mt-2 gap-2">
                  <span className="text-[10px] font-mono" style={{ color: "rgba(242,224,188,0.3)" }}>
                    {BAR_MIN.toFixed(4)}
                  </span>
                  <span className="text-[10px] font-mono text-right" style={{ color: "rgba(242,224,188,0.3)" }}>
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
        premiumPaid={simPremium}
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
              <span className="text-sm font-sans" style={{ color: "rgba(17,17,16,0.5)" }}>
                Protected deposits
              </span>
              <span className="text-sm font-bold font-mono" style={{ color: "#111110" }}>
                {chainLoading
                  ? "—"
                  : pvFloat.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-sans" style={{ color: "rgba(17,17,16,0.5)" }}>
                Underwriting backstop
              </span>
              <span className="text-sm font-bold font-mono" style={{ color: "#111110" }}>
                {chainLoading
                  ? "—"
                  : uvFloat.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
          <div
            className="h-2 rounded-full overflow-hidden mb-3"
            style={{ background: "rgba(17,17,16,0.06)" }}
          >
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${backstopBarPct}%`, background: "#0D7170" }}
            />
          </div>
          <p className="text-xs font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>
            {chainLoading
              ? "Loading..."
              : pvFloat > 0
              ? `${backstopRatio.toFixed(0)}× backed. ${
                  backstopRatio >= 1
                    ? "Every covered deposit can be paid."
                    : "Backstop below threshold — partial risk."
                }`
              : "No deposits yet."}
          </p>
        </div>

        {/* Recent activity */}
        <div className="rounded-2xl bg-white p-6 border" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
          <h3 className="text-base font-bold font-sans mb-5" style={{ color: "#111110" }}>
            Recent activity
          </h3>

          {chainLoading ? (
            <div className="space-y-4">
              {[80, 60, 70].map((w, i) => (
                <div
                  key={i}
                  className="h-4 rounded-lg animate-pulse"
                  style={{ width: `${w}%`, background: "rgba(17,17,16,0.06)" }}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {lenderPosition && coveredAmt > 0n && (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "#10B981" }} />
                    <span className="text-sm font-sans truncate" style={{ color: "rgba(17,17,16,0.65)" }}>
                      Cover active · {fmt2(coveredAmt)} USDC
                    </span>
                  </div>
                  <span className="text-xs font-mono shrink-0" style={{ color: "rgba(17,17,16,0.35)" }}>
                    {fmtDuration(timeLeftSec)}
                  </span>
                </div>
              )}

              {recentEvents.map((ev) => {
                const ageH = Math.round((Date.now() / 1000 - Number(ev.timestamp)) / 3600);
                const ageLabel = ageH < 24 ? `${ageH}h ago` : `${Math.round(ageH / 24)}d ago`;
                const drop = (
                  ((Number(ev.rateAfter) - Number(ev.rateBefore)) / Number(ev.rateBefore)) *
                  100
                ).toFixed(1);
                return (
                  <div key={ev.index} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "#EF4444" }} />
                      <span className="text-sm font-sans truncate" style={{ color: "rgba(17,17,16,0.65)" }}>
                        Loss event · b_rate {drop}%
                      </span>
                    </div>
                    <span className="text-xs font-mono shrink-0" style={{ color: "rgba(17,17,16,0.35)" }}>
                      {ageLabel}
                    </span>
                  </div>
                );
              })}

              {recentEvents.length === 0 && !(lenderPosition && coveredAmt > 0n) && (
                <p className="text-sm font-sans" style={{ color: "rgba(17,17,16,0.3)" }}>
                  No activity yet.
                </p>
              )}

              {recentEvents.length === 0 && (
                <p className="text-xs font-sans mt-1" style={{ color: "rgba(17,17,16,0.3)" }}>
                  No loss events recorded on this pool.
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
