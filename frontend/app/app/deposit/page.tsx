"use client";

import { useState } from "react";
import { useApp, ChainData } from "@/lib/appContext";
import { claimPayout, depositToPVault, depositToUVault } from "@/lib/txbuilder";
import { pokeMarket, mintTestUsdc } from "@/lib/simulate";
import { calcPremium } from "@/lib/chain";
import { fmt2 } from "@/lib/formatters";
import { LenderPosition } from "@/lib/chain";

// ── Shared button styles ──────────────────────────────────────────────────────

const ACT: React.CSSProperties = {
  minHeight: 44,
  border: "1px solid #083F3F",
  borderRadius: 12,
  background: "#fff",
  color: "#083F3F",
  fontFamily: "inherit",
  fontWeight: 700,
  fontSize: 14,
  cursor: "pointer",
  padding: "0 14px",
};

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
    <div style={{ border: "1px solid #D9E2E0", borderRadius: 20, padding: 20, background: "#fff" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#0D7170", display: "inline-block" }} />
        <span style={{ fontSize: 12, fontFamily: "var(--font-jetbrains)", color: "#0D7170" }}>Cover active</span>
      </div>
      <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: "#0B2323" }}>Your deposit is covered</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
        {coveredUsdc > 0n && (
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #D9E2E0" }}>
            <span style={{ fontSize: 13, color: "#4A5F5F" }}>Amount covered</span>
            <span style={{ fontSize: 13, fontFamily: "var(--font-jetbrains)", color: "#0B2323" }}>{fmt2(coveredUsdc)} USDC</span>
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #D9E2E0" }}>
          <span style={{ fontSize: 13, color: "#4A5F5F" }}>Premium paid</span>
          <span style={{ fontSize: 13, fontFamily: "var(--font-jetbrains)", color: "#0B2323" }}>{fmt2(lenderPosition.premiumPaid)} USDC</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0" }}>
          <span style={{ fontSize: 13, color: "#4A5F5F" }}>Cover expires</span>
          <span
            style={{ fontSize: 13, fontFamily: "var(--font-jetbrains)", color: daysLeft <= 1 ? "#F3521B" : "#0B2323" }}
            suppressHydrationWarning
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
    xlmBalance,
    walletDataLoading,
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

  // ── Computed ────────────────────────────────────────────────────────────────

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
  const lossCount = data?.marketState.lossCount ?? 0;

  const premium = depositAmountRaw > 0n ? calcPremium(depositAmountRaw) : 0n;
  const premiumFloat = Number(premium) / 1e7;

  // ── Guide logic ─────────────────────────────────────────────────────────────

  const step1Done = !!walletAddress;
  const step2Done = xlmBalance > 0;
  const step3Done = usdcBalance > 0n || mintDone;
  const allSetupDone = step1Done && step2Done && step3Done;
  const showGuide = !allSetupDone && !(walletAddress && walletDataLoading);
  const nextStep = !step1Done ? 1 : !step2Done ? 2 : !step3Done ? 3 : 4;

  const friendbotUrl = walletAddress
    ? `https://friendbot.stellar.org/?addr=${walletAddress}`
    : "https://friendbot.stellar.org";

  const balanceLabel = walletAddress
    ? `Amount in USDC · balance ${(Number(usdcBalance) / 1e7).toFixed(2)}`
    : "Amount in USDC";

  // ── Handlers ────────────────────────────────────────────────────────────────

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
        setDepositError("Deposits are blocked — the market is restricted. Use 'Poke checkpoint' to reset it, then try again.");
      else if (msg.includes("cancelled") || msg.includes("rejected") || msg.includes("user"))
        setDepositError("Transaction cancelled in your wallet.");
      else if (msg.includes("insufficient") || msg.includes("balance"))
        setDepositError("Not enough USDC. Mint test USDC first.");
      else if (msg.includes("timed out"))
        setDepositError("Transaction timed out — try again.");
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
      if (msg.includes("NothingToClaim")) alert("Nothing to claim.");
      else if (msg.includes("cancelled") || msg.includes("rejected")) alert("Transaction cancelled.");
      else alert("Claim failed. Please try again.");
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
      if (msg.includes("cancelled") || msg.includes("rejected")) setPokeError("Cancelled in wallet.");
      else if (msg.includes("timed out")) setPokeError("Timed out — try again.");
      else setPokeError("Could not update checkpoint. Try again.");
    } finally {
      setPoking(false);
    }
  }

  const ctaDisabled = !!walletAddress && (depositAmountRaw === 0n || depositLoading);
  const ctaLabel = !walletAddress
    ? "Connect wallet"
    : depositLoading
    ? "Submitting…"
    : depositAmountRaw === 0n
    ? tab === "protect" ? "Deposit and get covered" : "Deposit to underwrite"
    : tab === "protect"
    ? "Deposit and get covered"
    : "Deposit to underwrite";

  // ── Step card helper ─────────────────────────────────────────────────────────

  function stepLabel(num: number, done: boolean, label: string) {
    return done ? `✓ ${label}` : `${num}. ${label}`;
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div style={{ padding: "0 24px 24px", color: "#0B2323", overflowX: "hidden" }}>
      <div style={{ maxWidth: 1160, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* ── Guide ──────────────────────────────────────────────────────── */}
        {showGuide && (
          <section style={{ background: "#FBF3E2", borderRadius: 20, padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#0B2323" }}>Don't know where to start?</h2>
              <span style={{ fontSize: 14, color: "#4A5F5F" }}>Almost there. Finish the next step.</span>
            </div>
            <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", gap: 10 }}>

              {/* Step 1 */}
              <li style={{ flex: "1 1 180px", background: "#fff", borderRadius: 14, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
                <b style={{ fontWeight: 700 }}>{stepLabel(1, step1Done, "Connect wallet")}</b>
                <span style={{ fontSize: 13, color: "#4A5F5F", flex: 1 }}>So Covra knows which account is yours.</span>
                {nextStep === 1 && (
                  <button onClick={handleConnect} style={ACT}>Connect wallet</button>
                )}
              </li>

              {/* Step 2 */}
              <li style={{ flex: "1 1 180px", background: "#fff", borderRadius: 14, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
                <b style={{ fontWeight: 700 }}>{stepLabel(2, step2Done, "Get testnet XLM")}</b>
                <span style={{ fontSize: 13, color: "#4A5F5F", flex: 1 }}>Free. It pays the network fees.</span>
                {nextStep === 2 && (
                  <a href={friendbotUrl} target="_blank" rel="noopener noreferrer" style={{ ...ACT, display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
                    Fund this wallet →
                  </a>
                )}
              </li>

              {/* Step 3 */}
              <li style={{ flex: "1 1 180px", background: "#fff", borderRadius: 14, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
                <b style={{ fontWeight: 700 }}>{stepLabel(3, step3Done, "Get test USDC")}</b>
                <span style={{ fontSize: 13, color: "#4A5F5F", flex: 1 }}>Free practice money to deposit.</span>
                {nextStep === 3 && (
                  <div>
                    <button onClick={handleMintUsdc} disabled={minting || !walletAddress} style={{ ...ACT, opacity: minting || !walletAddress ? 0.4 : 1 }}>
                      {minting ? "Minting…" : "Mint USDC"}
                    </button>
                    {mintError && (
                      <p style={{ margin: "8px 0 0", fontSize: 12, color: "#B42318" }}>
                        Mint is admin-gated — contact the team for a USDC transfer.
                      </p>
                    )}
                  </div>
                )}
              </li>

              {/* Step 4 */}
              <li style={{ flex: "1 1 180px", background: "#fff", borderRadius: 14, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
                <b style={{ fontWeight: 700 }}>4. Deposit</b>
                <span style={{ fontSize: 13, color: "#4A5F5F", flex: 1 }}>Pick cover or underwriting below.</span>
              </li>

            </ol>
          </section>
        )}

        {/* ── Form + Before you sign ─────────────────────────────────────── */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>

          {/* Form card */}
          <div style={{
            boxSizing: "border-box",
            minWidth: 0,
            flex: "1 1 min(420px, 100%)",
            border: "1px solid #D9E2E0",
            borderRadius: 24,
            padding: 24,
            display: "flex",
            flexDirection: "column",
            gap: 16,
            background: "#fff",
          }}>

            {/* Role toggle */}
            <div role="group" aria-label="Role" style={{ display: "flex", gap: 8 }}>
              {(["protect", "underwrite"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  aria-pressed={tab === t}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    border: "1px solid #083F3F",
                    borderRadius: 999,
                    background: tab === t ? "#083F3F" : "#fff",
                    color: tab === t ? "#F6E7C8" : "#083F3F",
                    fontFamily: "inherit",
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: "pointer",
                  }}
                >
                  {t === "protect" ? "Get covered" : "Earn as underwriter"}
                </button>
              ))}
            </div>

            {/* Title */}
            <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, color: "#0B2323", lineHeight: 1.2 }}>
              {tab === "protect" ? "Protect your deposit" : "Earn as underwriter"}
            </h1>

            {/* Amount label */}
            <label htmlFor="dep-amt" style={{ fontSize: 14, color: "#4A5F5F" }}>
              {balanceLabel}
            </label>

            {/* Input row */}
            <div style={{ display: "flex", gap: 10 }}>
              <input
                id="dep-amt"
                type="text"
                inputMode="decimal"
                value={depositInput}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "" || /^\d*\.?\d*$/.test(v)) setDepositInput(v);
                }}
                placeholder="0"
                style={{
                  flex: 1,
                  minWidth: 0,
                  minHeight: 64,
                  border: "2px solid #083F3F",
                  borderRadius: 14,
                  padding: "0 16px",
                  fontFamily: "var(--font-jetbrains), monospace",
                  fontWeight: 700,
                  fontSize: 30,
                  color: "#0B2323",
                  background: "#fff",
                  outline: "none",
                }}
              />
              <button
                onClick={() => walletAddress && usdcBalance > 0n && setDepositInput((Number(usdcBalance) / 1e7).toFixed(2))}
                style={ACT}
              >
                Max
              </button>
            </div>

            {/* Quick amounts */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {["100", "250", "500"].map((amt) => {
                const amtRaw = BigInt(parseFloat(amt) * 10_000_000);
                const tooHigh = walletAddress && usdcBalance > 0n && amtRaw > usdcBalance;
                return (
                  <button
                    key={amt}
                    onClick={() => !tooHigh && setDepositInput(amt)}
                    disabled={!!tooHigh}
                    style={{
                      ...ACT,
                      opacity: tooHigh ? 0.35 : 1,
                      cursor: tooHigh ? "not-allowed" : "pointer",
                    }}
                  >
                    {amt}
                  </button>
                );
              })}
            </div>

            {/* Error */}
            <span role="status" style={{ fontSize: 14, minHeight: 20, color: "#B42318" }}>
              {depositError ?? ""}
            </span>

            {/* Poke banner */}
            {walletAddress && data && rateChangeBps < 0 && (
              <div style={{ padding: 14, border: "1px solid rgba(245,158,11,0.4)", borderRadius: 14, background: "rgba(245,158,11,0.06)" }}>
                <p style={{ margin: "0 0 6px", fontSize: 14, fontWeight: 600, color: "#d97706" }}>Market is restricted</p>
                <p style={{ margin: "0 0 10px", fontSize: 13, color: "rgba(217,119,6,0.8)" }}>
                  Deposits are blocked until the checkpoint is updated.
                </p>
                <button
                  onClick={handlePoke}
                  disabled={poking || pokeDone}
                  style={{ ...ACT, opacity: poking || pokeDone ? 0.5 : 1, fontSize: 13 }}
                >
                  {poking ? "Poking…" : pokeDone ? "Checkpoint updated" : "Poke checkpoint"}
                </button>
                {pokeError && <p style={{ margin: "8px 0 0", fontSize: 12, color: "#B42318" }}>{pokeError}</p>}
              </div>
            )}

            {/* CTA */}
            <button
              onClick={!walletAddress ? handleConnect : depositAmountRaw > 0n && !depositLoading ? handleDeposit : undefined}
              disabled={ctaDisabled}
              style={{
                minHeight: 56,
                border: 0,
                borderRadius: 999,
                background: ctaDisabled ? "#D9E2E0" : "#083F3F",
                color: ctaDisabled ? "#0B2323" : "#F6E7C8",
                fontFamily: "inherit",
                fontWeight: 700,
                fontSize: 17,
                cursor: ctaDisabled ? "default" : "pointer",
              }}
            >
              {ctaLabel}
            </button>

            {/* Success */}
            {depositTxHash && (
              <span role="status" style={{ fontSize: 14, color: "#0D7170" }}>Transaction submitted successfully.</span>
            )}
          </div>

          {/* Before you sign / How it works */}
          <div style={{
            boxSizing: "border-box",
            minWidth: 0,
            flex: "1 1 min(320px, 100%)",
            background: "#FBF3E2",
            borderRadius: 24,
            padding: 24,
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#0B2323" }}>
              {tab === "protect" ? "Before you sign" : "Before you deposit"}
            </h2>

            {tab === "protect" ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                  <span style={{ fontSize: 15, color: "#0B2323" }}>7-day premium</span>
                  <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#0B2323" }}>
                    {premiumFloat.toFixed(4)} USDC
                  </b>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                  <span style={{ fontSize: 15, color: "#0B2323" }}>You pay today</span>
                  <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#0B2323" }}>
                    {premiumFloat.toFixed(2)} USDC
                  </b>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                  <span style={{ fontSize: 15, color: "#0B2323" }}>Cover lasts</span>
                  <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#0B2323" }}>7 days</b>
                </div>
                <span style={{ fontSize: 14, lineHeight: 1.6, color: "#4A5F5F" }}>
                  Payout is up to 90% of your share of a write-down. The premium is paid upfront.
                </span>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.7, color: "#4A5F5F" }}>
                  <li>Pro-rata on any b_rate write-down of 10+ bps</li>
                  <li>Exit any time outside an active loss event</li>
                </ul>
              </>
            ) : (
              <>
                {estUvApy !== null && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                    <span style={{ fontSize: 15, color: "#0B2323" }}>Est. APY</span>
                    <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#0B2323" }}>
                      {estUvApy.toFixed(2)}%
                    </b>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                  <span style={{ fontSize: 15, color: "#0B2323" }}>Max loss exposure</span>
                  <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#B42318" }}>
                    up to 90%
                  </b>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                  <span style={{ fontSize: 15, color: "#0B2323" }}>Premium source</span>
                  <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#0B2323" }}>3% / yr</b>
                </div>
                <span style={{ fontSize: 14, lineHeight: 1.6, color: "#4A5F5F" }}>
                  Your capital absorbs up to 90% of lender losses. You earn premiums in return.
                </span>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.7, color: "#4A5F5F" }}>
                  <li>Earn 3% annual premium from covered lenders</li>
                  <li>Withdraw when pool signals are clear</li>
                </ul>
              </>
            )}

            {/* Active cover card */}
            {walletAddress && lenderPosition !== null && claimable === 0n && (
              <ActiveCoverCard lenderPosition={lenderPosition} data={data} />
            )}

            {/* Payout */}
            {walletAddress && claimable > 0n && (
              <div style={{ border: "2px solid rgba(13,113,112,0.3)", borderRadius: 16, padding: 16, background: "#fff" }}>
                <p style={{ margin: "0 0 6px", fontSize: 12, fontFamily: "var(--font-jetbrains)", color: "#4A5F5F" }}>Your payout is ready</p>
                <p style={{ margin: "0 0 14px", fontSize: 28, fontWeight: 700, fontFamily: "var(--font-jetbrains)", color: "#0D7170" }}>
                  {fmt2(claimable)} USDC
                </p>
                <button
                  onClick={handleClaim}
                  style={{ ...ACT, width: "100%", borderRadius: 999, minHeight: 44, background: "#F3521B", border: "none", color: "#fff" }}
                >
                  Claim payout →
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ── Who's backing you ──────────────────────────────────────────── */}
        <div>
          <h2 style={{ margin: "4px 0 12px", fontSize: 18, fontWeight: 700, color: "#0B2323" }}>Who's backing you</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {[
              { label: "Covered deposits", value: chainLoading ? "—" : pvFloat.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
              { label: "Underwriting capital", value: chainLoading ? "—" : uvFloat.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
              { label: "Coverage ratio", value: chainLoading ? "—" : coverageMult >= 1 ? `${coverageMult.toFixed(2)}×` : `${((uvFloat / (pvFloat || 1)) * 100).toFixed(0)}%` },
              { label: "Loss events so far", value: chainLoading ? "—" : String(lossCount) },
            ].map((s) => (
              <div key={s.label} style={{ flex: "1 1 120px", border: "1px solid #D9E2E0", borderRadius: 20, padding: 20 }}>
                <div style={{ fontSize: 13, color: "#4A5F5F", marginBottom: 6 }}>{s.label}</div>
                <b style={{ fontFamily: "var(--font-jetbrains), monospace", fontSize: 22, fontWeight: 700, color: "#0B2323" }}>
                  {s.value}
                </b>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
