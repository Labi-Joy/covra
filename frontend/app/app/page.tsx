"use client";

import { useRef, useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/appContext";
import { claimPayout } from "@/lib/txbuilder";
import { fmt2, fmtRate } from "@/lib/formatters";
import { LenderPosition } from "@/lib/chain";
import { ChainData } from "@/lib/appContext";

// ── Helpers ───────────────────────────────────────────────────────────────────

function RateSparkline({ checkpointRate, bRate }: { checkpointRate: bigint; bRate: bigint }) {
  const W = 280, H = 60;
  const cp = Number(checkpointRate), br = Number(bRate);
  const isDown = br < cp;
  const minVal = Math.min(br, cp) * 0.998, maxVal = cp * 1.001, range = maxVal - minVal || 1;
  const toY = (v: number) => H - 8 - ((v - minVal) / range) * (H - 16);
  const pts: [number, number][] = isDown
    ? [[0, toY(cp)], [W * 0.2, toY(cp)], [W * 0.45, toY(cp)], [W * 0.6, toY(cp)], [W * 0.72, toY(cp * 0.995 + br * 0.005)], [W * 0.85, toY(cp * 0.97 + br * 0.03)], [W, toY(br)]]
    : [[0, toY(cp)], [W * 0.33, toY(cp)], [W * 0.66, toY(cp)], [W, toY(cp)]];
  const lineD = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const areaD = `${lineD} L${W},${H} L0,${H} Z`;
  const col = isDown ? "#EF4444" : "#0D7170";
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="w-full">
      <defs>
        <linearGradient id="sg-ov" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={col} stopOpacity=".18" />
          <stop offset="100%" stopColor={col} stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" y1={toY(cp)} x2={W} y2={toY(cp)} stroke="rgba(0,0,0,0.1)" strokeWidth={1} strokeDasharray="4 3" />
      <path d={areaD} fill="url(#sg-ov)" />
      <path d={lineD} fill="none" stroke={col} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={3} fill={col} />
    </svg>
  );
}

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
    <div className="border border-foreground/10 rounded-lg p-5" style={{ background: "rgba(13,113,112,0.03)" }}>
      <div className="flex items-center gap-2 mb-3">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: "#0D7170" }} />
          <span className="relative inline-flex rounded-full h-2 w-2" style={{ background: "#0D7170" }} />
        </span>
        <span className="text-xs font-mono text-foreground/50">Cover active</span>
      </div>
      <p className="text-sm font-semibold mb-3">Your deposit is covered</p>
      <div className="space-y-2 text-xs font-mono">
        {coveredUsdc > 0n && (
          <div className="flex justify-between">
            <span className="text-foreground/40">Amount covered</span>
            <span className="text-foreground/70">{fmt2(coveredUsdc)} USDC</span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-foreground/40">Premium paid</span>
          <span className="text-foreground/70">{fmt2(lenderPosition.premiumPaid)} USDC</span>
        </div>
        <div className="flex justify-between">
          <span className="text-foreground/40">Cover expires</span>
          <span className={daysLeft <= 1 ? "font-semibold" : "text-foreground/70"} style={daysLeft <= 1 ? { color: "#F3521B" } : {}}>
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
  const barPct = pvFloat > 0 ? Math.min((uvFloat / pvFloat) * 100, 100) : 0;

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
    <div className="px-6 lg:px-8 py-6 max-w-5xl">

      {/* Loss alert */}
      {isLoss && !chainLoading && (
        <div className="mb-6 p-4 border rounded-lg flex flex-wrap items-center justify-between gap-4" style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.2)" }}>
          <div className="flex items-start gap-3">
            <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 animate-pulse" style={{ background: "#EF4444" }} />
            <div>
              <p className="text-sm font-medium" style={{ color: "#EF4444" }}>A loss event has been recorded</p>
              <p className="text-xs text-foreground/45 mt-0.5">A pool write-off was detected. Covered lenders are eligible for a proportional payout from underwriting capital.</p>
            </div>
          </div>
          {claimable > 0n && (
            <button
              onClick={handleClaim}
              className="shrink-0 px-5 py-2 text-sm font-medium rounded-full hover:opacity-90 transition-all"
              style={{ background: "#F3521B", color: "#1A1A1A" }}
            >
              Claim {fmt2(claimable)} USDC
            </button>
          )}
        </div>
      )}

      {/* Chain error */}
      {chainError && (
        <div className="mb-4 flex items-center gap-3 text-xs font-mono" style={{ color: "#EF4444" }}>
          Could not reach testnet
          <button onClick={refresh} className="underline opacity-60 hover:opacity-100">Retry</button>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {([
          {
            label: "b_rate",
            value: chainLoading ? "—" : fmtRate(data?.bRate ?? 0n),
            sub: chainLoading ? "" : `ckpt ${fmtRate(data?.marketState.checkpointRate ?? 0n)}`,
            valueColor: rateChangeBps < 0 ? "#EF4444" : undefined,
            badge:
              !chainLoading && data
                ? {
                    label: `${rateChangeBps > 0 ? "+" : ""}${rateChangeBps} bps`,
                    color: rateChangeBps < 0 ? "#EF4444" : "#0D7170",
                    bg: rateChangeBps < 0 ? "rgba(239,68,68,0.1)" : "rgba(13,113,112,0.1)",
                  }
                : null,
          },
          {
            label: "Protected deposits",
            value: chainLoading ? "—" : fmt2(pvUsdc),
            sub: "USDC covered",
            valueColor: undefined,
            badge: null,
          },
          {
            label: "Underwriting capital",
            value: chainLoading ? "—" : fmt2(uvUsdc),
            sub: "USDC backstop",
            valueColor: "#0D7170" as string | undefined,
            badge: null,
          },
          {
            label: "Loss events",
            value: chainLoading ? "—" : String(data?.marketState.lossCount ?? 0),
            sub: "recorded",
            valueColor: (data?.marketState.lossCount ?? 0) > 0 ? "#EF4444" : undefined,
            badge: null,
          },
        ] as { label: string; value: string; sub: string; valueColor: string | undefined; badge: { label: string; color: string; bg: string } | null }[]).map((s) => (
          <div key={s.label} className="border border-foreground/10 rounded-lg p-5" style={{ background: "#FAFAF8" }}>
            <p className="text-xs font-mono text-foreground/35 mb-3">{s.label}</p>
            <p className="text-xl lg:text-2xl font-bold font-mono tracking-tight mb-1" style={s.valueColor ? { color: s.valueColor } : {}}>
              {s.value}
            </p>
            <div className="flex items-center gap-2">
              <p className="text-xs font-mono text-foreground/25">{s.sub}</p>
              {s.badge && (
                <span className="text-xs font-mono px-1.5 py-0.5 rounded-full" style={{ background: s.badge.bg, color: s.badge.color }}>
                  {s.badge.label}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Coverage ratio bar */}
      {!chainLoading && (
        <div className="border border-foreground/10 rounded-lg p-5 mb-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-mono text-foreground/35">Coverage ratio</p>
            <p className="text-xs font-mono font-semibold" style={{ color: "#0D7170" }}>
              {coverageMult >= 1
                ? `${coverageMult.toFixed(2)}x overcollateralized`
                : pvFloat > 0
                ? `${barPct.toFixed(0)}% backed`
                : "No deposits yet"}
            </p>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.06)" }}>
            <div
              className="h-full rounded-full transition-all duration-1000"
              style={{ width: `${barPct}%`, background: "#0D7170" }}
            />
          </div>
        </div>
      )}

      {/* b_rate sparkline */}
      {!chainLoading && data && (
        <div className="border border-foreground/10 rounded-lg px-5 py-4 mb-6 flex items-center gap-4">
          <span className="text-xs font-mono text-foreground/35 shrink-0">b_rate trend</span>
          <div className="flex-1 min-w-0">
            <RateSparkline checkpointRate={data.marketState.checkpointRate} bRate={data.bRate} />
          </div>
          <span className="text-xs font-mono text-foreground/25 shrink-0">
            ckpt {fmtRate(data.marketState.checkpointRate)}
          </span>
        </div>
      )}

      {/* User position + quick actions */}
      <div className="grid lg:grid-cols-[1fr_auto] gap-4 items-start">
        <div>
          {!walletAddress ? (
            <div className="border border-foreground/10 rounded-lg p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium mb-0.5">Connect your wallet to see your position</p>
                <p className="text-xs text-foreground/40">Deposit for cover, underwrite the pool, or claim a payout.</p>
              </div>
              <button
                onClick={handleConnect}
                className="shrink-0 px-5 py-2 text-sm font-medium rounded-full border border-foreground/20 transition-all hover:border-foreground/40"
              >
                Connect wallet
              </button>
            </div>
          ) : lenderPosition !== null && claimable === 0n ? (
            <ActiveCoverCard lenderPosition={lenderPosition} data={data} />
          ) : claimable > 0n ? (
            <div className="border-2 rounded-lg p-5 flex items-center justify-between gap-4" style={{ borderColor: "rgba(13,113,112,0.3)", background: "rgba(13,113,112,0.04)" }}>
              <div>
                <p className="text-xs font-mono text-foreground/50 mb-1">Your payout is ready</p>
                <p className="text-2xl font-bold font-mono" style={{ color: "#0D7170" }}>{fmt2(claimable)} USDC</p>
              </div>
              <button
                onClick={handleClaim}
                className="shrink-0 px-5 py-2 text-sm font-medium rounded-full hover:opacity-90 transition-all"
                style={{ background: "#F3521B", color: "#1A1A1A" }}
              >
                Claim payout
              </button>
            </div>
          ) : (
            <div className="border border-foreground/10 rounded-lg p-5">
              <p className="text-xs font-mono text-foreground/35 mb-1">Your position</p>
              <p className="text-sm text-foreground/45">No active cover. Deposit to get protected.</p>
            </div>
          )}
        </div>

        {/* Quick actions */}
        <div className="flex flex-wrap lg:flex-col gap-2">
          <Link
            href="/app/deposit"
            className="inline-flex items-center justify-center gap-2 px-5 h-10 rounded-full text-sm font-medium transition-all hover:opacity-90"
            style={{ background: "#0D7170", color: "#FAFAF8" }}
          >
            {isLoss ? "Deposit for next epoch" : "Get covered"} &rarr;
          </Link>
          <Link
            href="/app/simulate"
            className="inline-flex items-center justify-center h-10 px-5 rounded-full text-sm border border-foreground/20 transition-all hover:border-foreground/40 text-foreground/70"
          >
            Simulate a default
          </Link>
        </div>
      </div>

      {connectError && (
        <p className="mt-4 text-xs font-mono" style={{ color: "#EF4444" }}>{connectError}</p>
      )}
    </div>
  );
}
