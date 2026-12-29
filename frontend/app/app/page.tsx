"use client";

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

// ── Position section ──────────────────────────────────────────────────────────

function PositionSection({
  walletAddress,
  handleConnect,
  claimable,
  lenderPosition,
  data,
  handleClaim,
  estUvApy,
}: {
  walletAddress: string | null;
  handleConnect: () => void;
  claimable: bigint;
  lenderPosition: LenderPosition | null;
  data: ChainData | null;
  handleClaim: () => void;
  estUvApy: number | null;
}) {
  // State 1: not connected
  if (!walletAddress) {
    return (
      <div
        className="border border-foreground/10 rounded-2xl bg-white p-8"
      >
        <div className="grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <h2 className="text-2xl font-semibold font-sans" style={{ color: "#111110" }}>
              Connect your wallet
            </h2>
            <p className="text-sm font-sans mt-2 max-w-xs" style={{ color: "rgba(17,17,16,0.5)" }}>
              See your cover status, deposit as a lender, or underwrite the pool.
            </p>
            <button
              onClick={handleConnect}
              className="mt-6 px-6 py-3 rounded-xl text-sm font-semibold font-sans hover:opacity-90 transition-all"
              style={{ background: "#0D7170", color: "#fff" }}
            >
              Connect wallet &rarr;
            </button>
          </div>
          <div className="hidden lg:grid grid-cols-2 gap-3">
            <div className="border border-foreground/10 rounded-xl p-4">
              <p className="text-sm font-semibold font-sans" style={{ color: "#111110" }}>Get covered</p>
              <p className="text-xs font-sans mt-1" style={{ color: "rgba(17,17,16,0.4)" }}>
                Pay 3% / yr, get paid on default
              </p>
              <p className="text-xs font-mono mt-2" style={{ color: "rgba(17,17,16,0.3)" }}>
                7-day rolling cover
              </p>
            </div>
            <div className="border border-foreground/10 rounded-xl p-4">
              <p className="text-sm font-semibold font-sans" style={{ color: "#111110" }}>Earn premiums</p>
              <p className="text-xs font-sans mt-1" style={{ color: "rgba(17,17,16,0.4)" }}>
                Deposit capital, earn 3% / yr
              </p>
              <p className="text-xs font-mono mt-2" style={{ color: "#0D7170" }}>
                Est. APY: {estUvApy !== null ? `${estUvApy.toFixed(2)}%` : "—"}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // State 3: claimable payout
  if (claimable > 0n) {
    return (
      <div
        className="border-2 rounded-2xl bg-white p-6"
        style={{ borderColor: "#0D7170" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[13px] font-mono" style={{ color: "rgba(17,17,16,0.4)" }}>
              Payout ready
            </p>
            <p className="text-3xl font-bold font-mono mt-1" style={{ color: "#0D7170" }}>
              {fmt2(claimable)} USDC
            </p>
            <p className="text-xs font-sans mt-2" style={{ color: "rgba(17,17,16,0.4)" }}>
              Your covered deposit was affected by a loss event. Claim your payout.
            </p>
          </div>
          <button
            onClick={handleClaim}
            className="shrink-0 px-6 py-3 rounded-xl text-sm font-semibold font-sans hover:opacity-90 transition-all"
            style={{ background: "#F3521B", color: "#1A1A1A" }}
          >
            Claim payout
          </button>
        </div>
      </div>
    );
  }

  // State 2: active cover, no claimable
  if (lenderPosition !== null) {
    const expiryTs = Number(lenderPosition.coverExpiry);
    const daysLeft = Math.max(0, Math.ceil((expiryTs - Date.now() / 1000) / 86400));
    const expiryLabel = new Date(expiryTs * 1000).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const lenderBTokens =
      data && data.pvault.totalShares > 0n
        ? (lenderPosition.shares * data.pvault.totalBTokens) / data.pvault.totalShares
        : 0n;
    const coveredUsdc =
      data && lenderBTokens > 0n ? (lenderBTokens * data.bRate) / 1_000_000_000_000n : 0n;
    const isExpiringSoon = daysLeft <= 2;

    return (
      <div
        className="border rounded-2xl bg-white p-6 relative overflow-hidden"
        style={{ borderColor: "rgba(13,113,112,0.2)" }}
      >
        <div className="absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl" style={{ background: "#0D7170" }} />
        <div className="flex items-center justify-between mb-5">
          <span
            className="text-[13px] font-mono"
            style={{ color: "rgba(17,17,16,0.4)" }}
          >
            Your cover position
          </span>
          <span
            className="text-xs font-sans px-2.5 py-1 rounded-full"
            style={
              isExpiringSoon
                ? { background: "rgba(243,82,27,0.1)", color: "#F3521B" }
                : { background: "rgba(16,185,129,0.1)", color: "#10B981" }
            }
          >
            {isExpiringSoon ? "● Expiring soon" : "● Active"}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
          <div>
            <p className="text-[11px] font-mono uppercase mb-1" style={{ color: "rgba(17,17,16,0.35)" }}>
              Amount covered
            </p>
            <p className="text-lg font-bold font-mono" style={{ color: "#111110" }}>
              {coveredUsdc > 0n ? `${fmt2(coveredUsdc)}` : "—"}
            </p>
            <p className="text-[10px] font-mono" style={{ color: "rgba(17,17,16,0.3)" }}>USDC</p>
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase mb-1" style={{ color: "rgba(17,17,16,0.35)" }}>
              Premium paid
            </p>
            <p className="text-lg font-bold font-mono" style={{ color: "#111110" }}>
              {fmt2(lenderPosition.premiumPaid)}
            </p>
            <p className="text-[10px] font-mono" style={{ color: "rgba(17,17,16,0.3)" }}>USDC</p>
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase mb-1" style={{ color: "rgba(17,17,16,0.35)" }}>
              Expires
            </p>
            <p className="text-lg font-bold font-mono" style={{ color: "#111110" }}>
              {expiryLabel}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase mb-1" style={{ color: "rgba(17,17,16,0.35)" }}>
              Days left
            </p>
            <p
              className="text-lg font-bold font-mono"
              style={{
                color: daysLeft <= 2 ? "#EF4444" : daysLeft > 7 ? "#10B981" : "#111110",
              }}
            >
              {daysLeft}d
            </p>
          </div>
        </div>
        <Link
          href="/app/deposit"
          className="text-sm font-sans hover:underline"
          style={{ color: "#0D7170" }}
        >
          Deposit more to extend &rarr;
        </Link>
      </div>
    );
  }

  // State 4: connected, no position
  return (
    <div
      className="border border-foreground/10 rounded-2xl bg-white p-6 flex flex-wrap items-center justify-between gap-6"
    >
      <div>
        <p className="text-[13px] font-mono" style={{ color: "rgba(17,17,16,0.4)" }}>
          No active position
        </p>
        <p className="text-sm font-sans mt-1" style={{ color: "rgba(17,17,16,0.5)" }}>
          Deposit to get covered or underwrite the pool.
        </p>
      </div>
      <div className="flex gap-2">
        <Link
          href="/app/deposit"
          className="px-5 py-2.5 rounded-xl text-sm font-semibold font-sans hover:opacity-90 transition-all"
          style={{ background: "#0D7170", color: "#fff" }}
        >
          Get covered &rarr;
        </Link>
        <Link
          href="/app/deposit"
          className="px-5 py-2.5 rounded-xl text-sm font-semibold font-sans border transition-all hover:border-foreground/30"
          style={{ borderColor: "rgba(13,113,112,0.4)", color: "#0D7170" }}
        >
          Underwrite &rarr;
        </Link>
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
  const lossCount = data?.marketState.lossCount ?? 0;
  const lastLossEvent = data?.lossEvents[data.lossEvents.length - 1] ?? null;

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
    <div className="px-6 lg:px-8 py-7 max-w-5xl font-sans">

      {/* Chain error */}
      {chainError && (
        <div className="mb-4 flex items-center gap-3 text-xs font-mono" style={{ color: "#EF4444" }}>
          Could not reach testnet
          <button onClick={refresh} className="underline opacity-60 hover:opacity-100 font-mono">
            Retry
          </button>
        </div>
      )}

      {/* Section A: Your Position */}
      <PositionSection
        walletAddress={walletAddress}
        handleConnect={handleConnect}
        claimable={claimable}
        lenderPosition={lenderPosition}
        data={data}
        handleClaim={handleClaim}
        estUvApy={estUvApy}
      />

      {/* Section D: Loss alert (shown between position and stats) */}
      {isLoss && !chainLoading && (
        <div
          className="border rounded-xl p-4 mt-5 flex flex-wrap items-center justify-between gap-4"
          style={{
            background: "rgba(239,68,68,0.04)",
            borderColor: "rgba(239,68,68,0.2)",
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0 animate-pulse"
              style={{ background: "#EF4444" }}
            />
            <div>
              <p className="text-sm font-semibold font-sans" style={{ color: "#EF4444" }}>
                A loss event was recorded
              </p>
              {lastLossEvent && (
                <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(17,17,16,0.4)" }}>
                  {new Date(Number(lastLossEvent.timestamp) * 1000).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              )}
            </div>
          </div>
          {claimable > 0n && (
            <button
              onClick={handleClaim}
              className="shrink-0 px-5 py-2 text-sm font-semibold font-sans rounded-xl hover:opacity-90 transition-all"
              style={{ background: "#F3521B", color: "#1A1A1A" }}
            >
              Claim {fmt2(claimable)} USDC
            </button>
          )}
        </div>
      )}

      {/* Section B: Pool at a Glance */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
        {/* b_rate card */}
        <div className="border rounded-xl p-4 bg-white" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
          <p
            className="text-[11px] font-mono uppercase tracking-[0.08em] mb-1"
            style={{ color: "rgba(17,17,16,0.35)" }}
          >
            b_rate
          </p>
          <p className="text-2xl font-bold font-mono" style={{ color: "#111110" }}>
            {chainLoading ? "—" : fmtRate(data?.bRate ?? 0n)}
          </p>
          <p className="text-[10px] font-mono mt-1" style={{ color: "rgba(17,17,16,0.3)" }}>
            ckpt {chainLoading ? "—" : fmtRate(data?.marketState.checkpointRate ?? 0n)}
          </p>
          {!chainLoading && data && (
            <span
              className="mt-1.5 inline-flex text-[10px] font-mono px-1.5 py-0.5 rounded-full"
              style={{
                background: rateChangeBps >= 0 ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)",
                color: rateChangeBps >= 0 ? "#10B981" : "#EF4444",
              }}
            >
              {rateChangeBps > 0 ? "+" : ""}{rateChangeBps} bps
            </span>
          )}
        </div>

        {/* Coverage ratio card */}
        <div className="border rounded-xl p-4 bg-white" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
          <p
            className="text-[11px] font-mono uppercase tracking-[0.08em] mb-1"
            style={{ color: "rgba(17,17,16,0.35)" }}
          >
            Coverage ratio
          </p>
          <p className="text-2xl font-bold font-mono" style={{ color: "#0D7170" }}>
            {chainLoading
              ? "—"
              : coverageMult >= 1
              ? `${coverageMult.toFixed(2)}x`
              : pvFloat > 0
              ? `${((uvFloat / pvFloat) * 100).toFixed(0)}%`
              : "—"}
          </p>
          <p className="text-[10px] font-mono mt-1" style={{ color: "#10B981" }}>
            {chainLoading
              ? ""
              : coverageMult >= 1
              ? "overcollateralized"
              : pvFloat > 0
              ? "partially backed"
              : "no deposits yet"}
          </p>
        </div>

        {/* Loss events card */}
        <div className="border rounded-xl p-4 bg-white" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
          <p
            className="text-[11px] font-mono uppercase tracking-[0.08em] mb-1"
            style={{ color: "rgba(17,17,16,0.35)" }}
          >
            Loss events
          </p>
          <p
            className="text-2xl font-bold font-mono"
            style={{ color: chainLoading ? "#111110" : lossCount > 0 ? "#EF4444" : "#111110" }}
          >
            {chainLoading ? "—" : String(lossCount)}
          </p>
          <p className="text-[10px] font-mono mt-1" style={{ color: "rgba(17,17,16,0.3)" }}>
            recorded
          </p>
        </div>
      </div>

      {/* Section C: b_rate trend */}
      {!chainLoading && data && (
        <div
          className="border rounded-xl p-5 bg-white mt-3 flex items-center gap-6"
          style={{ borderColor: "rgba(17,17,16,0.08)" }}
        >
          <div className="shrink-0">
            <p
              className="text-[11px] font-mono uppercase tracking-[0.08em] mb-1"
              style={{ color: "rgba(17,17,16,0.35)" }}
            >
              b_rate
            </p>
            <p className="text-xl font-bold font-mono" style={{ color: "#111110" }}>
              {fmtRate(data.bRate)}
            </p>
          </div>
          <div className="flex-1 min-w-0">
            <RateSparkline checkpointRate={data.marketState.checkpointRate} bRate={data.bRate} />
          </div>
          <div className="shrink-0 text-right">
            <p
              className="text-[11px] font-mono"
              style={{ color: "rgba(17,17,16,0.3)" }}
            >
              ckpt {fmtRate(data.marketState.checkpointRate)}
            </p>
          </div>
        </div>
      )}

      {connectError && (
        <p className="mt-4 text-xs font-mono" style={{ color: "#EF4444" }}>
          {connectError}
        </p>
      )}
    </div>
  );
}
