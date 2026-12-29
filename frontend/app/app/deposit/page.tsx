"use client";

import { useState } from "react";
import Image from "next/image";
import { useApp, ChainData } from "@/lib/appContext";
import { claimPayout, depositToPVault, depositToUVault } from "@/lib/txbuilder";
import { pokeMarket, mintTestUsdc } from "@/lib/simulate";
import { calcPremium } from "@/lib/chain";
import { fmt2, fmtRate } from "@/lib/formatters";
import { LenderPosition } from "@/lib/chain";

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
      <div className="space-y-1.5">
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

export default function DepositPage() {
  const {
    data,
    chainLoading,
    refresh,
    walletAddress,
    usdcBalance,
    claimable,
    lenderPosition,
    handleConnect,
    sign,
    refreshWallet,
  } = useApp();

  const [tab, setTab] = useState<"protect" | "underwrite">("protect");
  const [depositInput, setDepositInput] = useState("");
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositTxHash, setDepositTxHash] = useState<string | null>(null);
  const [depositError, setDepositError] = useState<string | null>(null);
  const [poking, setPoking] = useState(false);
  const [pokeDone, setPokeDone] = useState(false);
  const [pokeError, setPokeError] = useState<string | null>(null);
  const [minting, setMinting] = useState(false);
  const [mintDone, setMintDone] = useState(false);
  const [mintError, setMintError] = useState<string | null>(null);

  // Computed
  const depositAmountRaw = (() => {
    const n = parseFloat(depositInput);
    return !isNaN(n) && n > 0 ? BigInt(Math.floor(n * 10_000_000)) : 0n;
  })();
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
  const barPct = pvFloat > 0 ? Math.min((uvFloat / pvFloat) * 100, 100) : 0;

  async function handleDeposit() {
    if (!walletAddress || depositAmountRaw === 0n) return;
    setDepositLoading(true);
    setDepositError(null);
    setDepositTxHash(null);
    try {
      if (tab === "protect") await depositToPVault(walletAddress, depositAmountRaw, sign);
      else await depositToUVault(walletAddress, depositAmountRaw, sign);
      setDepositTxHash("submitted");
      setDepositInput("");
      await Promise.all([refresh(), refreshWallet(walletAddress)]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("MarketRestricted") || msg.includes("InvalidAction"))
        setDepositError("Deposits are blocked right now -- the market is in a restricted state. Use the 'Poke checkpoint' button above to reset it, then try again.");
      else if (msg.includes("cancelled") || msg.includes("rejected") || msg.includes("user"))
        setDepositError("Transaction was cancelled in your wallet.");
      else if (msg.includes("insufficient") || msg.includes("balance"))
        setDepositError("Not enough USDC. Mint test USDC first using the 'Mint USDC' button.");
      else if (msg.includes("timed out"))
        setDepositError("Transaction timed out. The network may be slow -- try again.");
      else
        setDepositError(msg || "Deposit failed. Please try again.");
    } finally {
      setDepositLoading(false);
    }
  }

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

  async function handleMintUsdc() {
    if (!walletAddress) return;
    setMinting(true);
    setMintError(null);
    setMintDone(false);
    try {
      await mintTestUsdc(walletAddress, sign);
      await refreshWallet(walletAddress);
      setMintDone(true);
    } catch {
      setMintError("mint-failed");
    } finally {
      setMinting(false);
    }
  }

  async function handlePoke() {
    if (!walletAddress) return;
    setPoking(true);
    setPokeError(null);
    setPokeDone(false);
    try {
      await pokeMarket(walletAddress, sign);
      await refresh();
      setPokeDone(true);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("cancelled") || msg.includes("rejected"))
        setPokeError("Cancelled in wallet.");
      else if (msg.includes("timed out"))
        setPokeError("Timed out -- try again.");
      else
        setPokeError("Could not update checkpoint. Try again.");
    } finally {
      setPoking(false);
    }
  }

  return (
    <div className="px-6 lg:px-8 py-6 max-w-5xl font-sans">
      <div className="grid lg:grid-cols-[1fr_340px] gap-8 items-start">

        {/* Left column */}
        <div>

          {/* Token header */}
          <div className="mb-6">
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                style={{ background: "rgba(13,113,112,0.1)", border: "1px solid rgba(13,113,112,0.2)" }}
              >
                <Image src="/usdc.png" alt="USDC" width={18} height={18} className="rounded-full" />
              </div>
              <div>
                <p className="text-base font-bold font-mono" style={{ color: "#111110" }}>USDC</p>
                <p className="text-xs font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Stellar Testnet</p>
              </div>
            </div>

            {/* Tab switcher */}
            <div className="flex gap-2 mt-4">
              {(["protect", "underwrite"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className="px-5 py-2 text-sm font-sans font-medium rounded-full transition-all border"
                  style={
                    tab === t
                      ? { borderColor: "#0D7170", background: "#0D7170", color: "#FAFAF8" }
                      : { borderColor: "rgba(17,17,16,0.15)", color: "rgba(17,17,16,0.5)" }
                  }
                >
                  {t === "protect" ? "Covered deposit" : "Underwrite"}
                </button>
              ))}
            </div>
          </div>

          {/* Amount input card */}
          <div
            className="bg-white border rounded-xl p-6 shadow-sm mb-4"
            style={{ borderColor: "rgba(17,17,16,0.1)" }}
          >
            {/* Top row */}
            <div className="flex items-center justify-between mb-4">
              <label className="text-xs font-mono uppercase tracking-[0.1em]" style={{ color: "rgba(17,17,16,0.35)" }}>
                Amount
              </label>
              {walletAddress && (
                <span
                  className="text-xs font-mono px-2 py-1 rounded-full"
                  style={{ background: "rgba(17,17,16,0.05)", color: "rgba(17,17,16,0.4)" }}
                >
                  Balance: {fmt2(usdcBalance)} USDC
                </span>
              )}
            </div>

            {/* Big input */}
            <div className="flex items-baseline gap-3 mb-4 pb-4 border-b" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
              <input
                type="number"
                min="0"
                value={depositInput}
                onChange={(e) => setDepositInput(e.target.value)}
                placeholder="0.00"
                className="flex-1 text-5xl font-bold font-mono bg-transparent focus:outline-none"
                style={{ color: depositInput ? "#111110" : "rgba(0,0,0,0.1)" }}
              />
              <span className="text-sm font-mono shrink-0" style={{ color: "rgba(17,17,16,0.3)" }}>USDC</span>
            </div>

            {/* Quick amounts */}
            <div className="flex gap-2 flex-wrap mb-4">
              {["100", "500", "1000"].map((amt) => (
                <button
                  key={amt}
                  onClick={() => setDepositInput(amt)}
                  className="px-3 py-1.5 text-xs font-mono rounded-full border transition-all"
                  style={{ borderColor: "rgba(17,17,16,0.12)", color: "rgba(17,17,16,0.45)" }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.borderColor = "rgba(17,17,16,0.3)")}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.borderColor = "rgba(17,17,16,0.12)")}
                >
                  {amt}
                </button>
              ))}
              {walletAddress && usdcBalance > 0n && (
                <button
                  onClick={() => setDepositInput((Number(usdcBalance) / 10_000_000).toString())}
                  className="px-3 py-1.5 text-xs font-mono rounded-full border transition-all"
                  style={{ borderColor: "rgba(17,17,16,0.12)", color: "rgba(17,17,16,0.45)" }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.borderColor = "rgba(17,17,16,0.3)")}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.borderColor = "rgba(17,17,16,0.12)")}
                >
                  Max
                </button>
              )}
            </div>

            {/* APY/cost badge */}
            {tab === "protect" ? (
              <span
                className="inline-flex text-xs font-sans px-2.5 py-1 rounded-full"
                style={{ background: "rgba(243,82,27,0.08)", color: "#F3521B" }}
              >
                Annual cost: 3.00%
              </span>
            ) : (
              <span
                className="inline-flex text-xs font-sans px-2.5 py-1 rounded-full"
                style={{ background: "rgba(13,113,112,0.08)", color: "#0D7170" }}
              >
                {estUvApy !== null ? `Est. APY: ${estUvApy.toFixed(2)}%` : "Earn premium from lenders"}
              </span>
            )}
          </div>

          {/* Summary card */}
          {depositAmountRaw > 0n && (
            <div
              className="bg-white border rounded-xl p-5 shadow-sm mb-4"
              style={{ borderColor: "rgba(17,17,16,0.1)" }}
            >
              {tab === "protect" ? (
                <>
                  <div className="flex justify-between py-2 border-b text-sm" style={{ borderColor: "rgba(17,17,16,0.06)" }}>
                    <span className="font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Cover window</span>
                    <span className="font-mono font-medium" style={{ color: "#111110" }}>7 days</span>
                  </div>
                  <div className="flex justify-between py-2 border-b text-sm" style={{ borderColor: "rgba(17,17,16,0.06)" }}>
                    <span className="font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Premium (3% annual)</span>
                    <span className="font-mono font-medium" style={{ color: "#F3521B" }}>{fmt2(calcPremium(depositAmountRaw))} USDC</span>
                  </div>
                  <div className="flex justify-between py-2 text-sm">
                    <span className="font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Net deposit</span>
                    <span className="font-mono font-semibold" style={{ color: "#111110" }}>{fmt2(depositAmountRaw - calcPremium(depositAmountRaw))} USDC</span>
                  </div>
                  <p className="text-xs font-sans pt-3 mt-1 leading-relaxed border-t" style={{ borderColor: "rgba(17,17,16,0.06)", color: "rgba(17,17,16,0.3)" }}>
                    On default: payout is your pro-rata share of the loss, capped at 90% of the write-down.
                  </p>
                </>
              ) : (
                <>
                  {estUvApy !== null && (
                    <div className="flex justify-between py-2 border-b text-sm" style={{ borderColor: "rgba(17,17,16,0.06)" }}>
                      <span className="font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Est. current APY</span>
                      <span className="font-mono font-medium" style={{ color: "#0D7170" }}>{estUvApy.toFixed(2)}%</span>
                    </div>
                  )}
                  <div className="flex justify-between py-2 border-b text-sm" style={{ borderColor: "rgba(17,17,16,0.06)" }}>
                    <span className="font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Max loss exposure</span>
                    <span className="font-mono font-medium" style={{ color: "#EF4444" }}>up to 90% of lender loss</span>
                  </div>
                  <div className="flex justify-between py-2 text-sm">
                    <span className="font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Premium source</span>
                    <span className="font-mono font-medium" style={{ color: "rgba(17,17,16,0.6)" }}>3% / yr from lenders</span>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Poke banner */}
          {walletAddress && data && rateChangeBps < 0 && (
            <div
              className="mb-4 p-4 border rounded-xl"
              style={{ background: "rgba(245,158,11,0.06)", borderColor: "rgba(245,158,11,0.2)" }}
            >
              <p className="text-sm font-semibold font-sans mb-1" style={{ color: "#d97706" }}>Market is restricted</p>
              <p className="text-xs font-sans mb-3" style={{ color: "rgba(217,119,6,0.7)" }}>
                The b_rate is below the last checkpoint. New deposits are blocked until the checkpoint is updated.
              </p>
              <button
                onClick={handlePoke}
                disabled={poking || pokeDone}
                className="px-4 py-1.5 text-xs font-sans font-medium border rounded-lg transition-all disabled:opacity-50"
                style={{ borderColor: "rgba(245,158,11,0.4)", color: "#d97706" }}
              >
                {poking ? "Poking..." : pokeDone ? "Checkpoint updated -- try depositing now" : "Poke checkpoint"}
              </button>
              {pokeError && <p className="mt-2 text-xs font-mono" style={{ color: "#EF4444" }}>{pokeError}</p>}
            </div>
          )}

          {/* CTA button */}
          <button
            onClick={!walletAddress ? handleConnect : depositAmountRaw > 0n && !depositLoading ? handleDeposit : undefined}
            disabled={!!walletAddress && (depositAmountRaw === 0n || depositLoading)}
            className="w-full flex items-center justify-center gap-2 h-12 rounded-xl text-sm font-semibold font-sans transition-all disabled:opacity-40 hover:opacity-90"
            style={{ background: "#F3521B", color: "#1A1A1A" }}
          >
            {!walletAddress
              ? "Connect wallet to continue"
              : depositLoading
              ? "Submitting..."
              : depositAmountRaw === 0n
              ? "Enter an amount"
              : tab === "protect"
              ? "Deposit and get covered"
              : "Deposit to underwrite"}
          </button>

          {depositError && (
            <p className="mt-3 text-sm font-mono" style={{ color: "#EF4444" }}>{depositError}</p>
          )}
          {depositTxHash && (
            <p className="mt-3 text-sm font-mono" style={{ color: "#0D7170" }}>Transaction submitted successfully.</p>
          )}

          {/* Pool state card */}
          <div className="mt-6">
            <div
              className="bg-white border rounded-xl p-5 shadow-sm"
              style={{ borderColor: "rgba(17,17,16,0.1)" }}
            >
              <p className="text-xs font-mono uppercase tracking-[0.1em] mb-4" style={{ color: "rgba(17,17,16,0.35)" }}>
                Pool State
              </p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Covered deposits", value: chainLoading ? "—" : `${fmt2(pvUsdc)} USDC`, accent: false },
                  { label: "Underwriting capital", value: chainLoading ? "—" : `${fmt2(uvUsdc)} USDC`, accent: true },
                  { label: "Coverage ratio", value: chainLoading ? "—" : coverageMult >= 1 ? `${coverageMult.toFixed(2)}x` : `${barPct.toFixed(0)}%`, accent: true },
                  { label: "Loss events", value: chainLoading ? "—" : String(data?.marketState.lossCount ?? 0), accent: false },
                ].map((s) => (
                  <div key={s.label} className="px-4 py-3 border rounded-lg" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
                    <p className="text-xs font-mono mb-1.5" style={{ color: "rgba(17,17,16,0.35)" }}>{s.label}</p>
                    <p className="text-sm font-bold font-mono" style={s.accent ? { color: "#0D7170" } : { color: "#111110" }}>
                      {s.value}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <div className="h-1 rounded-full overflow-hidden mb-1.5" style={{ background: "rgba(0,0,0,0.06)" }}>
                  <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${barPct}%`, background: "#0D7170" }} />
                </div>
                <p className="text-xs font-mono" style={{ color: "rgba(17,17,16,0.3)" }}>
                  {!chainLoading && coverageMult >= 1
                    ? `Pool is ${coverageMult.toFixed(1)}x overcollateralized`
                    : !chainLoading && pvFloat > 0
                    ? `${barPct.toFixed(0)}% of lender deposits are backed`
                    : "Loading pool state..."}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-4">

          {/* What you get / How it works */}
          <div
            className="bg-white border rounded-xl p-5 shadow-sm"
            style={{ borderColor: "rgba(17,17,16,0.1)" }}
          >
            <p className="text-xs font-mono uppercase tracking-[0.1em] mb-4" style={{ color: "rgba(17,17,16,0.4)" }}>
              {tab === "protect" ? "What you get" : "How it works"}
            </p>
            <ul className="space-y-2.5">
              {(tab === "protect"
                ? [
                    { text: "7-day rolling cover window", accent: "#0D7170" },
                    { text: "On-chain payout -- no claim form, no committee", accent: "#0D7170" },
                    { text: "Pro-rata on any b_rate write-down of 10+ bps", accent: "#0D7170" },
                    { text: "Exit any time outside an active loss event", accent: "#0D7170" },
                  ]
                : [
                    { text: "Earn 3% annual premium from covered lenders", accent: "#F3521B" },
                    { text: "Capital absorbs up to 90% of lender loss on default", accent: "#F3521B" },
                    { text: "Withdraw when pool signals are clear", accent: "#F3521B" },
                    { text: "APY rises as more lenders deposit for cover", accent: "#F3521B" },
                  ]
              ).map((f) => (
                <li key={f.text} className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: f.accent }} />
                  <span className="text-sm font-sans leading-relaxed" style={{ color: "rgba(17,17,16,0.55)" }}>{f.text}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Setup checklist */}
          <div
            className="bg-white border rounded-xl p-5 shadow-sm"
            style={{ borderColor: "rgba(17,17,16,0.1)" }}
          >
            <p className="text-xs font-mono uppercase tracking-[0.1em] mb-5" style={{ color: "rgba(17,17,16,0.4)" }}>Setup</p>
            <div className="space-y-5">
              {/* Step 1: Connect wallet */}
              <div className="flex gap-3 items-start pb-5 border-b" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                  style={walletAddress ? { background: "#0D7170" } : { border: "1px solid rgba(17,17,16,0.2)" }}
                >
                  {walletAddress && (
                    <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
                      <path d="M2 5l2.5 2.5L8 2.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <div className="flex-1">
                  <p className={`text-sm font-sans font-medium mb-0.5 ${walletAddress ? "line-through" : ""}`} style={walletAddress ? { color: "rgba(17,17,16,0.3)" } : { color: "#111110" }}>
                    Connect a wallet
                  </p>
                  <p className="text-xs font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Varial, xBull, Lobstr, Rabet, and more.</p>
                </div>
              </div>

              {/* Step 2: Testnet XLM */}
              <div className="flex gap-3 items-start pb-5 border-b" style={{ borderColor: "rgba(17,17,16,0.08)" }}>
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                  style={{ border: "1px solid rgba(17,17,16,0.2)" }}
                />
                <div className="flex-1">
                  <p className="text-sm font-sans font-medium mb-0.5" style={{ color: "#111110" }}>Get testnet XLM</p>
                  <p className="text-xs font-sans mb-1.5" style={{ color: "rgba(17,17,16,0.4)" }}>Required for gas fees.</p>
                  <a
                    href={walletAddress ? `https://friendbot.stellar.org/?addr=${walletAddress}` : "https://friendbot.stellar.org"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-mono hover:underline"
                    style={{ color: "#0D7170" }}
                  >
                    {walletAddress ? "Fund this wallet" : "Open Friendbot"} &rarr;
                  </a>
                </div>
              </div>

              {/* Step 3: Get USDC */}
              <div className="flex gap-3 items-start">
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                  style={(usdcBalance > 0n || mintDone) ? { background: "#0D7170" } : { border: "1px solid rgba(17,17,16,0.2)" }}
                >
                  {(usdcBalance > 0n || mintDone) && (
                    <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
                      <path d="M2 5l2.5 2.5L8 2.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <div className="flex-1">
                  <p
                    className={`text-sm font-sans font-medium mb-0.5 ${(usdcBalance > 0n || mintDone) ? "line-through" : ""}`}
                    style={(usdcBalance > 0n || mintDone) ? { color: "rgba(17,17,16,0.3)" } : { color: "#111110" }}
                  >
                    Get test USDC
                  </p>
                  <p className="text-xs font-sans mb-1.5" style={{ color: "rgba(17,17,16,0.4)" }}>Mint 1,000 test USDC to your wallet.</p>
                  {!(usdcBalance > 0n || mintDone) && (
                    <button
                      onClick={handleMintUsdc}
                      disabled={minting || !walletAddress}
                      className="text-xs font-mono disabled:opacity-40 hover:underline"
                      style={{ color: "#0D7170" }}
                    >
                      {minting ? "Minting..." : "Mint USDC"} &rarr;
                    </button>
                  )}
                  {mintError && (
                    <div className="mt-1.5 text-xs font-mono space-y-0.5">
                      <p style={{ color: "#EF4444" }}>Mint is admin-gated -- only the deployer can call this.</p>
                      <p style={{ color: "rgba(239,68,68,0.5)" }}>Contact the team for a manual USDC transfer.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Wallet balance */}
          {walletAddress && (
            <div
              className="bg-white border rounded-xl p-4 shadow-sm"
              style={{ borderColor: "rgba(17,17,16,0.1)" }}
            >
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Wallet</span>
                  <span className="font-mono" style={{ color: "rgba(17,17,16,0.5)" }}>
                    {walletAddress.slice(0, 6)}...{walletAddress.slice(-6)}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="font-sans" style={{ color: "rgba(17,17,16,0.4)" }}>Balance</span>
                  <span className="font-mono font-medium" style={{ color: "#111110" }}>{fmt2(usdcBalance)} USDC</span>
                </div>
              </div>
            </div>
          )}

          {/* Active cover card */}
          {walletAddress && lenderPosition !== null && claimable === 0n && (
            <ActiveCoverCard lenderPosition={lenderPosition} data={data} />
          )}

          {/* Payout card */}
          {walletAddress && claimable > 0n && (
            <div
              className="bg-white border-2 rounded-xl p-5 shadow-sm"
              style={{ borderColor: "rgba(13,113,112,0.3)" }}
            >
              <p className="text-xs font-mono mb-1.5" style={{ color: "rgba(17,17,16,0.5)" }}>Your payout is ready</p>
              <p className="text-3xl font-bold font-mono mb-4" style={{ color: "#0D7170" }}>{fmt2(claimable)} USDC</p>
              <button
                onClick={handleClaim}
                className="w-full h-11 rounded-xl text-sm font-semibold font-sans transition-all hover:opacity-90"
                style={{ background: "#F3521B", color: "#1A1A1A" }}
              >
                Claim payout &rarr;
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
