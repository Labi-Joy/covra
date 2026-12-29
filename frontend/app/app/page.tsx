"use client";

import { useRef, useEffect } from "react";
import Link from "next/link";
import { useApp } from "@/lib/appContext";
import { claimPayout } from "@/lib/txbuilder";
import { fmt2, fmtRate } from "@/lib/formatters";
import { LenderPosition } from "@/lib/chain";
import { ChainData } from "@/lib/appContext";

// ── Sparkline ─────────────────────────────────────────────────────────────────

function RateSparkline({ checkpointRate, bRate }: { checkpointRate: bigint; bRate: bigint }) {
  const W = 280, H = 48;
  const cp = Number(checkpointRate), br = Number(bRate);
  const isDown = br < cp;
  const minVal = Math.min(br, cp) * 0.998, maxVal = cp * 1.001, range = maxVal - minVal || 1;
  const toY = (v: number) => H - 6 - ((v - minVal) / range) * (H - 12);
  const pts: [number, number][] = isDown
    ? [[0, toY(cp)], [W * 0.2, toY(cp)], [W * 0.45, toY(cp)], [W * 0.6, toY(cp)], [W * 0.72, toY(cp * 0.995 + br * 0.005)], [W * 0.85, toY(cp * 0.97 + br * 0.03)], [W, toY(br)]]
    : [[0, toY(cp)], [W * 0.33, toY(cp)], [W * 0.66, toY(cp)], [W, toY(cp)]];
  const lineD = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const areaD = `${lineD} L${W},${H} L0,${H} Z`;
  const col = isDown ? "#EF4444" : "#0D7170";
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="w-full">
      <defs>
        <linearGradient id="sg-dash" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={col} stopOpacity=".18" />
          <stop offset="100%" stopColor={col} stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" y1={toY(cp)} x2={W} y2={toY(cp)} stroke="rgba(0,0,0,0.08)" strokeWidth={1} strokeDasharray="4 3" />
      <path d={areaD} fill="url(#sg-dash)" />
      <path d={lineD} fill="none" stroke={col} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={2.5} fill={col} />
    </svg>
  );
}

// ── Active cover card ─────────────────────────────────────────────────────────

function ActiveCoverCard({ lenderPosition, data }: { lenderPosition: LenderPosition; data: ChainData | null }) {
  const expiryTs = Number(lenderPosition.coverExpiry);
  const daysLeft = Math.max(0, Math.ceil((expiryTs - Date.now() / 1000) / 86400));
  const expiryLabel = new Date(expiryTs * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const lenderBTokens =
    data && data.pvault.totalShares > 0n
      ? (lenderPosition.shares * data.pvault.totalBTokens) / data.pvault.totalShares
      : 0n;
  const coveredUsdc = data && lenderBTokens > 0n ? (lenderBTokens * data.bRate) / 1_000_000_000_000n : 0n;

  return (
    <div
      className="border rounded-xl p-5 bg-white shadow-sm"
      style={{ borderColor: "rgba(13,113,112,0.2)" }}
    >
      <div className="flex items-center gap-2 mb-3">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: "#0D7170" }} />
          <span className="relative inline-flex rounded-full h-2 w-2" style={{ background: "#0D7170" }} />
        </span>
        <span className="text-xs font-mono" style={{ color: "#0D7170" }}>Cover active</span>
      </div>
      <p className="text-sm font-semibold font-sans mb-3" style={{ color: "#111110" }}>Your deposit is covered</p>
      <div className="space-y-2">
        {coveredUsdc > 0n && (
          <div className="flex justify-between py-1.5 border-b" style={{ borderColor: "rgba(17,17,16,0.06)" }}>
            <span className="text-xs font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Amount covered</span>
            <span className="text-xs font-mono" style={{ color: "#111110" }}>{fmt2(coveredUsdc)} USDC</span>
          </div>
        )}
        <div className="flex justify-between py-1.5 border-b" style={{ borderColor: "rgba(17,17,16,0.06)" }}>
          <span className="text-xs font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Premium paid</span>
          <span className="text-xs font-mono" style={{ color: "#111110" }}>{fmt2(lenderPosition.premiumPaid)} USDC</span>
        </div>
        <div className="flex justify-between py-1.5">
          <span className="text-xs font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Cover expires</span>
          <span
            className="text-xs font-mono font-medium"
            style={daysLeft <= 1 ? { color: "#F3521B" } : { color: "#111110" }}
          >
            {expiryLabel} ({daysLeft}d left)
          </span>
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
    usdcBalance,
    claimable,
    lenderPosition,
    connectError,
    handleConnect,
    sign,
    refreshWallet,
  } = useApp();

  const isLoss = (data?.lossEvents.length ?? 0) > 0;
  const rateFloat = data ? Number(data.bRate) / 1e12 : 0;
  const cpFloat = data ? Number(data.marketState.checkpointRate) / 1e12 : 0;
  const rateChangeBps = cpFloat > 0 ? Math.round(((rateFloat - cpFloat) / cpFloat) * 10_000) : 0;
  const uvUsdc = data?.uvault.totalAssets ?? 0n;
  const pvUsdc =
    data && data.pvault.totalBTokens > 0n && data.bRate > 0n
      ? (data.pvault.totalBTokens * data.bRate) / BigInt("1000000000000")
      : 0n;
  const uvFloat = Number(uvUsdc) / 10_000_000;
  const pvFloat = Number(pvUsdc) / 10_000_000;
  const coverageMult = pvFloat > 0 ? uvFloat / pvFloat : 0;
  const estUvApy = uvFloat > 0 && pvFloat > 0 ? (pvFloat * 0.03 / uvFloat) * 100 : null;

  async function handleClaim() {
    if (!walletAddress) return;
    try {
      await claimPayout(walletAddress, sign);
      await refreshWallet(walletAddress);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("NothingToClaim"))
        alert("Nothing to claim -- your payout may have already been claimed.");
      else if (msg.includes("cancelled") || msg.includes("rejected"))
        alert("Transaction was cancelled in your wallet.");
      else
        alert("Claim failed. Please try again.");
    }
  }

  return (
    <div className="px-6 lg:px-8 py-6 max-w-6xl font-sans">

      {/* Chain error */}
      {chainError && (
        <div className="mb-4 flex items-center gap-3 text-xs font-mono" style={{ color: "#EF4444" }}>
          Could not reach testnet
          <button onClick={refresh} className="underline opacity-60 hover:opacity-100 font-mono">Retry</button>
        </div>
      )}

      {/* Section 1: Protocol stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {/* Card 1: Total Protected Value */}
        <div className="relative bg-white rounded-xl p-5 shadow-sm border overflow-hidden" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
          <div className="absolute top-0 left-0 right-0 h-0.5 rounded-t-xl" style={{ background: "#0D7170" }} />
          <p className="text-[10px] font-mono uppercase tracking-[0.1em] mb-3" style={{ color: "rgba(17,17,16,0.35)" }}>
            Total Protected
          </p>
          <p className="text-[28px] font-bold font-mono leading-none mb-1" style={{ color: "#111110" }}>
            {chainLoading ? "—" : fmt2(pvUsdc)}
          </p>
          <p className="text-[11px] font-mono" style={{ color: "rgba(17,17,16,0.3)" }}>
            USDC in cover vault
          </p>
        </div>

        {/* Card 2: Underwriting Capital */}
        <div className="relative bg-white rounded-xl p-5 shadow-sm border overflow-hidden" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
          <div className="absolute top-0 left-0 right-0 h-0.5 rounded-t-xl" style={{ background: "#0D7170" }} />
          <p className="text-[10px] font-mono uppercase tracking-[0.1em] mb-3" style={{ color: "rgba(17,17,16,0.35)" }}>
            Underwriting Capital
          </p>
          <p className="text-[28px] font-bold font-mono leading-none mb-1" style={{ color: "#0D7170" }}>
            {chainLoading ? "—" : fmt2(uvUsdc)}
          </p>
          <p className="text-[11px] font-mono" style={{ color: "rgba(17,17,16,0.3)" }}>
            USDC backstop
          </p>
        </div>

        {/* Card 3: Coverage Ratio */}
        <div className="relative bg-white rounded-xl p-5 shadow-sm border overflow-hidden" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
          <div className="absolute top-0 left-0 right-0 h-0.5 rounded-t-xl" style={{ background: "#10B981" }} />
          <p className="text-[10px] font-mono uppercase tracking-[0.1em] mb-3" style={{ color: "rgba(17,17,16,0.35)" }}>
            Coverage Ratio
          </p>
          <p className="text-[28px] font-bold font-mono leading-none mb-1" style={{ color: "#0D7170" }}>
            {chainLoading ? "—" : coverageMult >= 1 ? `${coverageMult.toFixed(2)}x` : pvFloat > 0 ? `${((uvFloat / pvFloat) * 100).toFixed(0)}%` : "—"}
          </p>
          <p className="text-[11px] font-mono" style={{ color: "#10B981" }}>
            {chainLoading ? "" : coverageMult >= 1 ? "overcollateralized" : pvFloat > 0 ? "partially backed" : "no deposits yet"}
          </p>
        </div>
      </div>

      {/* Section 2: Loss alert */}
      {isLoss && !chainLoading && (
        <div
          className="mb-6 p-4 border rounded-xl flex flex-wrap items-center justify-between gap-4"
          style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.2)" }}
        >
          <div className="flex items-start gap-3">
            <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 animate-pulse" style={{ background: "#EF4444" }} />
            <div>
              <p className="text-sm font-semibold font-sans" style={{ color: "#EF4444" }}>A loss event has been recorded</p>
              <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(17,17,16,0.45)" }}>
                A pool write-off was detected. Covered lenders are eligible for a proportional payout from underwriting capital.
              </p>
            </div>
          </div>
          {claimable > 0n && (
            <button
              onClick={handleClaim}
              className="shrink-0 px-5 py-2 text-sm font-semibold font-sans rounded-full hover:opacity-90 transition-all"
              style={{ background: "#F3521B", color: "#1A1A1A" }}
            >
              Claim {fmt2(claimable)} USDC
            </button>
          )}
        </div>
      )}

      {/* Section 3: Market cards (2 columns) */}
      <div className="grid lg:grid-cols-2 gap-5 mb-6">

        {/* Card A: Covered Deposit */}
        <div
          className="bg-white border rounded-xl p-6 shadow-sm transition-all hover:border-foreground/20"
          style={{ borderColor: "rgba(17,17,16,0.1)" }}
        >
          <div className="flex items-start justify-between mb-1">
            <div>
              <h3 className="text-base font-semibold font-sans" style={{ color: "#111110" }}>Covered Deposit</h3>
              <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(17,17,16,0.45)" }}>
                Protect your funds from b_rate write-downs
              </p>
            </div>
            <Link
              href="/app/deposit"
              className="shrink-0 px-4 py-1.5 rounded-full text-xs font-sans transition-all hover:opacity-90"
              style={{ background: "#0D7170", color: "#FAFAF8" }}
            >
              Deposit &rarr;
            </Link>
          </div>

          <div className="border-t my-5" style={{ borderColor: "rgba(17,17,16,0.08)" }} />

          <div className="space-y-0">
            {[
              { label: "Annual premium cost", value: "3.00%", valueColor: "#F3521B" },
              { label: "Protected today", value: chainLoading ? "—" : `${fmt2(pvUsdc)} USDC`, valueColor: "#111110" },
              { label: "Cover window", value: "7 days rolling", valueColor: "#111110" },
              { label: "Payout trigger", value: "b_rate drop 10+ bps", valueColor: "#111110" },
            ].map((row) => (
              <div key={row.label} className="flex justify-between py-2" style={{ borderBottom: "1px solid rgba(17,17,16,0.05)" }}>
                <span className="text-sm font-sans" style={{ color: "rgba(17,17,16,0.45)" }}>{row.label}</span>
                <span className="text-sm font-mono font-medium" style={{ color: row.valueColor }}>{row.value}</span>
              </div>
            ))}
          </div>

          <div className="border-t mt-5 pt-4" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
            <div className="flex items-center gap-2">
              <span className="relative flex h-1.5 w-1.5">
                {!isLoss && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: "#10B981" }} />
                )}
                <span className="relative inline-flex rounded-full h-1.5 w-1.5" style={{ background: isLoss ? "#EF4444" : "#10B981" }} />
              </span>
              <span className="text-xs font-sans" style={{ color: "rgba(17,17,16,0.5)" }}>
                {chainLoading ? "Loading..." : isLoss ? "Loss recorded" : "Pool healthy"}
              </span>
            </div>
          </div>
        </div>

        {/* Card B: Underwriting */}
        <div
          className="bg-white border rounded-xl p-6 shadow-sm transition-all hover:border-foreground/20"
          style={{ borderColor: "rgba(17,17,16,0.1)" }}
        >
          <div className="flex items-start justify-between mb-1">
            <div>
              <h3 className="text-base font-semibold font-sans" style={{ color: "#111110" }}>Underwriting</h3>
              <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(17,17,16,0.45)" }}>
                Provide backstop capital and earn premiums
              </p>
            </div>
            <Link
              href="/app/deposit"
              className="shrink-0 px-4 py-1.5 rounded-full text-xs font-sans transition-all hover:opacity-90"
              style={{ background: "#0D7170", color: "#FAFAF8" }}
            >
              Underwrite &rarr;
            </Link>
          </div>

          <div className="border-t my-5" style={{ borderColor: "rgba(17,17,16,0.08)" }} />

          <div className="space-y-0">
            {[
              {
                label: "Est. APY",
                value: chainLoading ? "—" : estUvApy !== null ? `${estUvApy.toFixed(2)}%` : "—",
                valueColor: "#0D7170",
              },
              { label: "Total locked", value: chainLoading ? "—" : `${fmt2(uvUsdc)} USDC`, valueColor: "#111110" },
              {
                label: "Coverage provided",
                value: chainLoading ? "—" : coverageMult >= 1 ? `${coverageMult.toFixed(2)}x` : pvFloat > 0 ? `${((uvFloat / pvFloat) * 100).toFixed(0)}%` : "—",
                valueColor: "#111110",
              },
              { label: "Risk exposure", value: "Up to 90% of lender loss", valueColor: "#111110" },
            ].map((row) => (
              <div key={row.label} className="flex justify-between py-2" style={{ borderBottom: "1px solid rgba(17,17,16,0.05)" }}>
                <span className="text-sm font-sans" style={{ color: "rgba(17,17,16,0.45)" }}>{row.label}</span>
                <span className="text-sm font-mono font-medium" style={{ color: row.valueColor }}>{row.value}</span>
              </div>
            ))}
          </div>

          <div className="border-t mt-5 pt-4" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
            <div className="flex items-center gap-2">
              <span className="relative flex h-1.5 w-1.5">
                {!isLoss && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: "#10B981" }} />
                )}
                <span className="relative inline-flex rounded-full h-1.5 w-1.5" style={{ background: isLoss ? "#EF4444" : "#10B981" }} />
              </span>
              <span className="text-xs font-sans" style={{ color: "rgba(17,17,16,0.5)" }}>
                {chainLoading ? "Loading..." : isLoss ? "Loss recorded" : "Pool healthy"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: User position */}
      {!walletAddress ? (
        <div
          className="bg-white border rounded-xl p-5 shadow-sm flex items-center justify-between gap-4 mb-6"
          style={{ borderColor: "rgba(17,17,16,0.1)" }}
        >
          <div>
            <p className="text-sm font-semibold font-sans mb-0.5" style={{ color: "#111110" }}>Your position</p>
            <p className="text-xs font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>
              Connect your wallet to view deposits, cover status, and claimable payouts.
            </p>
          </div>
          <button
            onClick={handleConnect}
            className="shrink-0 px-4 py-2 text-xs font-sans rounded-full border transition-all hover:opacity-80"
            style={{ borderColor: "rgba(13,113,112,0.3)", color: "#0D7170", background: "rgba(13,113,112,0.05)" }}
          >
            Connect wallet &rarr;
          </button>
        </div>
      ) : claimable > 0n ? (
        <div
          className="bg-white border-2 rounded-xl p-5 shadow-sm flex items-center justify-between gap-4 mb-6"
          style={{ borderColor: "rgba(13,113,112,0.3)" }}
        >
          <div>
            <p className="text-xs font-mono mb-1" style={{ color: "rgba(17,17,16,0.5)" }}>Your payout is ready</p>
            <p className="text-2xl font-bold font-mono" style={{ color: "#0D7170" }}>{fmt2(claimable)} USDC</p>
          </div>
          <button
            onClick={handleClaim}
            className="shrink-0 px-5 py-2 text-sm font-semibold font-sans rounded-full hover:opacity-90 transition-all"
            style={{ background: "#F3521B", color: "#1A1A1A" }}
          >
            Claim payout
          </button>
        </div>
      ) : lenderPosition !== null ? (
        <div className="mb-6">
          <ActiveCoverCard lenderPosition={lenderPosition} data={data} />
        </div>
      ) : (
        <div
          className="bg-white border rounded-xl p-5 shadow-sm flex items-center justify-between gap-4 mb-6"
          style={{ borderColor: "rgba(17,17,16,0.1)" }}
        >
          <div>
            <p className="text-xs font-mono mb-1" style={{ color: "rgba(17,17,16,0.35)" }}>Your position</p>
            <p className="text-sm font-sans" style={{ color: "rgba(17,17,16,0.5)" }}>No active position.</p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/app/deposit"
              className="shrink-0 px-4 py-2 text-xs font-sans rounded-full transition-all hover:opacity-90"
              style={{ background: "#0D7170", color: "#FAFAF8" }}
            >
              Get covered
            </Link>
            <Link
              href="/app/deposit"
              className="shrink-0 px-4 py-2 text-xs font-sans rounded-full border transition-all hover:border-foreground/40"
              style={{ borderColor: "rgba(17,17,16,0.2)", color: "rgba(17,17,16,0.6)" }}
            >
              Underwrite
            </Link>
          </div>
        </div>
      )}

      {/* Section 5: b_rate strip */}
      {!chainLoading && data && (
        <div
          className="bg-white border rounded-xl px-5 py-3 shadow-sm flex items-center gap-6"
          style={{ borderColor: "rgba(17,17,16,0.08)" }}
        >
          <div className="shrink-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.1em] mb-0.5" style={{ color: "rgba(17,17,16,0.35)" }}>b_rate</p>
            <p className="text-lg font-bold font-mono" style={{ color: "#111110" }}>
              {fmtRate(data.bRate)}
            </p>
          </div>
          <div className="flex-1 min-w-0">
            <RateSparkline checkpointRate={data.marketState.checkpointRate} bRate={data.bRate} />
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[10px] font-mono uppercase tracking-[0.1em] mb-0.5" style={{ color: "rgba(17,17,16,0.35)" }}>ckpt</p>
            <p className="text-sm font-mono" style={{ color: "rgba(17,17,16,0.4)" }}>
              {fmtRate(data.marketState.checkpointRate)}
            </p>
          </div>
        </div>
      )}

      {connectError && (
        <p className="mt-4 text-xs font-mono" style={{ color: "#EF4444" }}>{connectError}</p>
      )}
    </div>
  );
}
