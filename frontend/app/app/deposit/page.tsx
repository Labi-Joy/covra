"use client";

import { useState } from "react";
import { useApp, ChainData } from "@/lib/appContext";
import { claimPayout, depositToPVault, depositToUVault } from "@/lib/txbuilder";
import { pokeMarket, mintTestUsdc } from "@/lib/simulate";
import { calcPremium } from "@/lib/chain";
import { fmt2, fmtRate } from "@/lib/formatters";
import { LenderPosition } from "@/lib/chain";

// ── Helpers ───────────────────────────────────────────────────────────────────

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
    <div className="px-6 lg:px-8 py-6">
      <div className="grid lg:grid-cols-[1fr_380px] gap-10 lg:gap-16 items-start max-w-5xl">

        {/* Left: deposit form */}
        <div>
          {/* Tab switcher */}
          <div className="flex gap-2 mb-8">
            {(["protect", "underwrite"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className="px-5 py-2 text-sm font-medium rounded-full transition-all border"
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

          {/* Amount input */}
          <div className="border border-foreground/10 rounded-lg p-6 mb-5">
            <div className="flex items-center justify-between mb-4">
              <label className="text-xs font-mono uppercase tracking-wider text-foreground/35">Amount</label>
              <span className="text-xs font-mono px-2 py-1 rounded-full" style={{ background: "rgba(13,113,112,0.08)", color: "#0D7170" }}>
                {tab === "protect" ? "3% annual · 7-day cover" : "Earn 3% annual premium"}
              </span>
            </div>
            <div className="relative mb-4 border-b border-foreground/8 pb-4">
              <input
                type="number"
                min="0"
                value={depositInput}
                onChange={(e) => setDepositInput(e.target.value)}
                placeholder="0.00"
                className="w-full text-5xl font-bold bg-transparent pb-1 pr-20 focus:outline-none transition-colors"
                style={{ color: depositInput ? "var(--foreground)" : "rgba(0,0,0,0.1)" }}
              />
              <span className="absolute right-0 bottom-5 text-sm font-mono text-foreground/30">USDC</span>
            </div>
            <div className="flex gap-2 flex-wrap">
              {["100", "500", "1000"].map((amt) => (
                <button
                  key={amt}
                  onClick={() => setDepositInput(amt)}
                  className="px-3 py-1.5 text-xs font-mono rounded-full border border-foreground/12 text-foreground/45 transition-all hover:border-foreground/30"
                >
                  {amt} USDC
                </button>
              ))}
              {walletAddress && usdcBalance > 0n && (
                <button
                  onClick={() => setDepositInput((Number(usdcBalance) / 10_000_000).toString())}
                  className="px-3 py-1.5 text-xs font-mono rounded-full border border-foreground/12 text-foreground/45 transition-all hover:border-foreground/30"
                >
                  Max ({fmt2(usdcBalance)})
                </button>
              )}
            </div>
          </div>

          {/* Summary */}
          {depositAmountRaw > 0n && (
            <div className="border border-foreground/10 rounded-lg p-5 mb-5 space-y-3 text-sm font-mono" style={{ background: "rgba(0,0,0,0.015)" }}>
              {tab === "protect" ? (
                <>
                  <div className="flex justify-between border-b border-foreground/8 pb-3">
                    <span className="text-foreground/40">Cover window</span>
                    <span>7 days</span>
                  </div>
                  <div className="flex justify-between border-b border-foreground/8 pb-3">
                    <span className="text-foreground/40">Premium (3% annual)</span>
                    <span style={{ color: "#F3521B" }}>{fmt2(calcPremium(depositAmountRaw))} USDC</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-foreground/40">Net to pool</span>
                    <span className="font-semibold">{fmt2(depositAmountRaw - calcPremium(depositAmountRaw))} USDC</span>
                  </div>
                  <p className="text-xs text-foreground/30 pt-2 leading-relaxed border-t border-foreground/6">
                    On default: payout is your pro-rata share of the loss, capped at 90% of the write-down.
                  </p>
                </>
              ) : (
                <>
                  {estUvApy !== null && (
                    <div className="flex justify-between border-b border-foreground/8 pb-3">
                      <span className="text-foreground/40">Est. current APY</span>
                      <span style={{ color: "#0D7170" }}>{estUvApy.toFixed(2)}%</span>
                    </div>
                  )}
                  <div className="flex justify-between border-b border-foreground/8 pb-3">
                    <span className="text-foreground/40">Max loss on default</span>
                    <span style={{ color: "#EF4444" }}>up to 90% of lender loss</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-foreground/40">Premium source</span>
                    <span className="text-foreground/60">3% / yr from lenders</span>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Poke banner */}
          {walletAddress && data && rateChangeBps < 0 && (
            <div className="mb-5 p-4 border rounded-lg text-sm font-mono" style={{ background: "rgba(245,158,11,0.06)", borderColor: "rgba(245,158,11,0.2)", color: "#d97706" }}>
              <p className="font-semibold mb-1">Market is restricted</p>
              <p className="text-xs mb-3" style={{ color: "rgba(217,119,6,0.7)" }}>
                The b_rate is below the last checkpoint. New deposits are blocked until the checkpoint is updated.
              </p>
              <button
                onClick={handlePoke}
                disabled={poking || pokeDone}
                className="px-4 py-1.5 text-xs font-medium border rounded transition-all disabled:opacity-50"
                style={{ borderColor: "rgba(245,158,11,0.4)", color: "#d97706" }}
              >
                {poking ? "Poking..." : pokeDone ? "Checkpoint updated -- try depositing now" : "Poke checkpoint"}
              </button>
              {pokeError && <p className="mt-2 text-xs" style={{ color: "#EF4444" }}>{pokeError}</p>}
            </div>
          )}

          {/* CTA */}
          <button
            onClick={!walletAddress ? handleConnect : depositAmountRaw > 0n && !depositLoading ? handleDeposit : undefined}
            disabled={!!walletAddress && (depositAmountRaw === 0n || depositLoading)}
            className="w-full flex items-center justify-center gap-2 h-14 rounded-lg text-base font-medium transition-all disabled:opacity-40 hover:opacity-90"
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

          {depositError && <p className="mt-3 text-sm font-mono" style={{ color: "#EF4444" }}>{depositError}</p>}
          {depositTxHash && <p className="mt-3 text-sm font-mono" style={{ color: "#0D7170" }}>Transaction submitted successfully.</p>}

          {/* Pool state mini-cards */}
          <div className="mt-8 border-t border-foreground/10 pt-6">
            <p className="text-xs font-mono uppercase tracking-wider text-foreground/35 mb-4">Pool state</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Covered deposits", value: chainLoading ? "—" : `${fmt2(pvUsdc)} USDC`, accent: false },
                { label: "Underwriting capital", value: chainLoading ? "—" : `${fmt2(uvUsdc)} USDC`, accent: true },
                { label: "Coverage ratio", value: chainLoading ? "—" : coverageMult >= 1 ? `${coverageMult.toFixed(2)}x` : `${barPct.toFixed(0)}%`, accent: true },
                { label: "Loss events", value: chainLoading ? "—" : String(data?.marketState.lossCount ?? 0), accent: false },
              ].map((s) => (
                <div key={s.label} className="px-4 py-3 border border-foreground/10 rounded-lg">
                  <p className="text-xs font-mono text-foreground/35 mb-1.5">{s.label}</p>
                  <p className="text-sm font-bold font-mono" style={s.accent ? { color: "#0D7170" } : {}}>
                    {s.value}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-3">
              <div className="h-1 rounded-full overflow-hidden mb-1.5" style={{ background: "rgba(0,0,0,0.06)" }}>
                <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${barPct}%`, background: "#0D7170" }} />
              </div>
              <p className="text-xs font-mono text-foreground/30">
                {!chainLoading && coverageMult >= 1
                  ? `Pool is ${coverageMult.toFixed(1)}x overcollateralized`
                  : !chainLoading && pvFloat > 0
                  ? `${barPct.toFixed(0)}% of lender deposits are backed`
                  : "Loading pool state..."}
              </p>
            </div>
          </div>
        </div>

        {/* Right: what you get + setup + position */}
        <div className="space-y-6">

          {/* What you get */}
          <div className="border border-foreground/10 rounded-lg p-5" style={{ background: tab === "protect" ? "rgba(13,113,112,0.03)" : "rgba(243,82,27,0.03)" }}>
            <p className="text-xs font-mono uppercase tracking-wider text-foreground/40 mb-4">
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
                <li key={f.text} className="flex items-start gap-2.5 text-sm">
                  <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: f.accent }} />
                  <span className="text-foreground/55 leading-relaxed">{f.text}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Setup checklist */}
          <div className="border border-foreground/10 rounded-lg p-5">
            <p className="text-xs font-mono uppercase tracking-wider text-foreground/40 mb-5">Setup</p>
            <div className="space-y-5">
              {/* Step 1 */}
              <div className="flex gap-3 items-start pb-5 border-b border-foreground/8">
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
                  <p className={`text-sm font-medium mb-0.5 ${walletAddress ? "text-foreground/30 line-through" : ""}`}>Connect a wallet</p>
                  <p className="text-xs text-foreground/40">Varial, xBull, Lobstr, Rabet, and more.</p>
                </div>
              </div>

              {/* Step 2 */}
              <div className="flex gap-3 items-start pb-5 border-b border-foreground/8">
                <div className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5" style={{ border: "1px solid rgba(17,17,16,0.2)" }} />
                <div className="flex-1">
                  <p className="text-sm font-medium mb-0.5">Get testnet XLM</p>
                  <p className="text-xs text-foreground/40 mb-1.5">Required for gas fees.</p>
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

              {/* Step 3 */}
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
                  <p className={`text-sm font-medium mb-0.5 ${(usdcBalance > 0n || mintDone) ? "text-foreground/30 line-through" : ""}`}>Get test USDC</p>
                  <p className="text-xs text-foreground/40 mb-1.5">Mint 1,000 test USDC to your wallet.</p>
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
            <div className="border border-foreground/10 rounded-lg p-4 space-y-2 text-xs font-mono text-foreground/40">
              <div className="flex justify-between">
                <span>Wallet</span>
                <span>{walletAddress.slice(0, 6)}...{walletAddress.slice(-6)}</span>
              </div>
              <div className="flex justify-between">
                <span>Balance</span>
                <span>{fmt2(usdcBalance)} USDC</span>
              </div>
            </div>
          )}

          {/* Active cover card */}
          {walletAddress && lenderPosition !== null && claimable === 0n && (
            <ActiveCoverCard lenderPosition={lenderPosition} data={data} />
          )}

          {/* Payout card */}
          {walletAddress && claimable > 0n && (
            <div className="border-2 rounded-lg p-5" style={{ borderColor: "rgba(13,113,112,0.3)", background: "rgba(13,113,112,0.04)" }}>
              <p className="text-xs font-mono text-foreground/50 mb-1.5">Your payout is ready</p>
              <p className="text-3xl font-bold font-mono mb-4" style={{ color: "#0D7170" }}>{fmt2(claimable)} USDC</p>
              <button
                onClick={handleClaim}
                className="w-full h-11 rounded-lg text-sm font-medium transition-all hover:opacity-90"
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
