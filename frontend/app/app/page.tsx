"use client";

import { useEffect, useState, useCallback } from "react";
import {
  fetchMarketData,
  fetchUVaultState,
  fetchPVaultState,
  fetchUsdcBalance,
  fetchLenderPosition,
  formatUsdc,
  formatRate,
  MarketState,
  LossEvent,
  VaultState,
} from "@/lib/chain";
import { getWalletAddress, connectWallet, signTx } from "@/lib/wallet";
import {
  depositToUVault,
  depositToPVault,
  claimPayout,
} from "@/lib/txbuilder";
import { pokeMarket, simulateDefault, triggerMarket, processLossEvent, mintTestUsdc } from "@/lib/simulate";
import { CONTRACTS } from "@/lib/contracts";
import { AppNav } from "@/components/app/AppNav";
import { BRateGauge } from "@/components/BRateGauge";
import { StatusChip } from "@/components/StatusChip";
import { StatCard } from "@/components/StatCard";
import { LossTimeline } from "@/components/LossTimeline";
import { DepositCard } from "@/components/DepositCard";
import { HowItWorks } from "@/components/HowItWorks";
import { ContractAddresses } from "@/components/ContractAddresses";
import { ClaimPanel } from "@/components/ClaimPanel";

interface ChainData {
  bRate: bigint;
  marketState: MarketState;
  lossEvents: LossEvent[];
  uvault: VaultState;
  pvault: VaultState & { totalBTokens: bigint };
}

type SimStep = "poke" | "default" | "trigger" | "process";
type StepStatus = "idle" | "loading" | "success" | "error";

const SIM_STEPS: { key: SimStep; label: string }[] = [
  { key: "poke", label: "Poke checkpoint" },
  { key: "default", label: "Simulate default" },
  { key: "trigger", label: "Trigger market" },
  { key: "process", label: "Process loss" },
];

function SimulateDefaultButton({
  walletAddress,
  onConnect,
  onDone,
  sign,
}: {
  walletAddress: string | null;
  onConnect: () => void;
  onDone: () => void;
  sign: (xdr: string) => Promise<string>;
}) {
  const [stepStatuses, setStepStatuses] = useState<Record<SimStep, StepStatus>>({
    poke: "idle", default: "idle", trigger: "idle", process: "idle",
  });
  const [stepErrors, setStepErrors] = useState<Record<SimStep, string | null>>({
    poke: null, default: null, trigger: null, process: null,
  });
  const [running, setRunning] = useState(false);

  function setStep(key: SimStep, status: StepStatus, err?: string) {
    setStepStatuses((prev) => ({ ...prev, [key]: status }));
    setStepErrors((prev) => ({ ...prev, [key]: err ?? null }));
  }

  async function runFlow() {
    if (!walletAddress) return;
    setRunning(true);
    setStepStatuses({ poke: "idle", default: "idle", trigger: "idle", process: "idle" });
    setStepErrors({ poke: null, default: null, trigger: null, process: null });

    const steps: [SimStep, () => Promise<unknown>][] = [
      ["poke", () => pokeMarket(walletAddress, sign)],
      ["default", () => simulateDefault(walletAddress, sign)],
      ["trigger", () => triggerMarket(walletAddress, sign)],
      ["process", () => processLossEvent(walletAddress, 0, sign)],
    ];

    for (const [key, fn] of steps) {
      setStep(key, "loading");
      try {
        await fn();
        setStep(key, "success");
      } catch (e) {
        setStep(key, "error", e instanceof Error ? e.message : "Failed");
        setRunning(false);
        return;
      }
    }

    setRunning(false);
    onDone();
  }

  if (!walletAddress) {
    return (
      <button onClick={onConnect}
        className="px-6 py-2.5 rounded-full border border-foreground/20 text-foreground/60 text-sm hover:text-foreground hover:border-foreground/40 transition-all">
        Connect wallet to simulate default
      </button>
    );
  }

  const allDone = Object.values(stepStatuses).every((s) => s === "success");

  return (
    <div className="space-y-3">
      <button onClick={runFlow} disabled={running || allDone}
        className="px-6 py-2.5 rounded-full border border-red/40 bg-red-dim text-red text-sm font-medium hover:bg-red/15 disabled:opacity-50 transition-all">
        {running ? "Running..." : allDone ? "Sequence complete" : "Run simulate default"}
      </button>
      <div className="flex gap-3 flex-wrap">
        {SIM_STEPS.map((step, i) => {
          const st = stepStatuses[step.key];
          return (
            <div key={step.key} className="flex items-center gap-1.5 text-xs">
              <div className={`w-5 h-5 rounded-full border flex items-center justify-center font-mono font-bold transition-colors ${
                st === "success" ? "border-green bg-green-dim text-green"
                : st === "error" ? "border-red bg-red-dim text-red"
                : st === "loading" ? "border-teal bg-accent-dim text-teal"
                : "border-foreground/20 text-foreground/40"
              }`}>
                {st === "success" ? (
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <path d="M2 5l2.5 2.5L8 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : st === "error" ? "x"
                : st === "loading" ? (
                  <svg className="animate-spin" width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <circle cx="5" cy="5" r="4" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 6" />
                  </svg>
                ) : String(i + 1)}
              </div>
              <span className={
                st === "error" ? "text-red" : st === "success" ? "text-green" : "text-foreground/40"
              }>{step.label}</span>
              {stepErrors[step.key] && (
                <span className="text-red truncate max-w-32" title={stepErrors[step.key] ?? ""}>
                  : {stepErrors[step.key]}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-foreground/30 font-mono">simulate_default requires the admin wallet</p>
    </div>
  );
}

export default function AppPage() {
  const [data, setData] = useState<ChainData | null>(null);
  const [loading, setLoading] = useState(true);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [usdcBalance, setUsdcBalance] = useState<bigint>(0n);
  const [claimable, setClaimable] = useState<bigint>(0n);
  const [tab, setTab] = useState<"protect" | "underwrite">("protect");

  const refresh = useCallback(async () => {
    try {
      const [marketData, uvault, pvault] = await Promise.all([
        fetchMarketData(), fetchUVaultState(), fetchPVaultState(),
      ]);
      setData({ ...marketData, uvault, pvault });
    } catch (e) {
      console.error("Chain fetch failed:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshWallet = useCallback(async (address: string) => {
    const [bal, pos] = await Promise.all([
      fetchUsdcBalance(address), fetchLenderPosition(address),
    ]);
    setUsdcBalance(bal);
    setClaimable(pos?.claimable ? BigInt(pos.claimable) : 0n);
  }, []);

  useEffect(() => {
    refresh();
    getWalletAddress().then((addr) => {
      if (addr) { setWalletAddress(addr); refreshWallet(addr); }
    });
  }, [refresh, refreshWallet]);

  async function handleConnect() {
    const addr = await connectWallet();
    if (addr) { setWalletAddress(addr); refreshWallet(addr); }
  }

  const [minting, setMinting] = useState(false);
  const [mintError, setMintError] = useState<string | null>(null);
  const [mintDone, setMintDone] = useState(false);

  const sign = useCallback((xdr: string) => signTx(xdr, "TESTNET"), []);

  async function handleUVDeposit(amount: bigint) {
    if (!walletAddress) throw new Error("Connect wallet first");
    await depositToUVault(walletAddress, amount, sign);
    await Promise.all([refresh(), refreshWallet(walletAddress)]);
  }

  async function handlePVDeposit(amount: bigint) {
    if (!walletAddress) throw new Error("Connect wallet first");
    await depositToPVault(walletAddress, amount, sign);
    await Promise.all([refresh(), refreshWallet(walletAddress)]);
  }

  async function handleClaim() {
    if (!walletAddress) throw new Error("Connect wallet first");
    await claimPayout(walletAddress, sign);
    await refreshWallet(walletAddress);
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
    } catch (e) {
      setMintError(e instanceof Error ? e.message : "Mint failed");
    } finally {
      setMinting(false);
    }
  }

  const status: "active" | "restricted" | "loss" = data
    ? data.lossEvents.length > 0 ? "loss"
      : data.bRate < data.marketState.checkpointRate ? "restricted" : "active"
    : "active";

  const lossCount = data?.lossEvents.length ?? 0;

  const protectedTVL =
    data && data.pvault.totalBTokens > 0n && data.bRate > 0n
      ? formatUsdc((data.pvault.totalBTokens * data.bRate) / BigInt("1000000000000"))
      : "0.00";

  return (
    <div className="min-h-screen bg-background noise-overlay">
      <AppNav walletAddress={walletAddress} onConnect={handleConnect} />

      <main className="max-w-[1200px] mx-auto px-6 lg:px-8 pt-28 pb-24">

        {/* ── HERO ─────────────────────────────────────────── */}
        <section id="hero" className="py-16 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div className="flex flex-col items-center gap-6">
            <BRateGauge
              bRate={data?.bRate ?? 0n}
              checkpointRate={data?.marketState.checkpointRate ?? 0n}
              status={status}
              loading={loading}
            />
            <StatusChip status={status} lossCount={lossCount} />
          </div>

          <div className="space-y-8">
            <div>
              <span className="inline-flex items-center gap-2 text-sm font-mono text-foreground/40 mb-5">
                <span className="w-6 h-px bg-foreground/30" />
                Live on Stellar Testnet
              </span>
              <h1 className="text-4xl font-bold leading-tight tracking-tight mt-3">
                If the pool breaks,<br />
                <span style={{ color: "#F3521B" }}>you&apos;re paid.</span>
              </h1>
              <p className="text-base text-muted-foreground mt-4 max-w-md leading-relaxed">
                Blend&apos;s b_rate is the trigger. When it drops 10+ basis points,
                covered lenders are paid automatically — no oracle, no vote, no committee.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "b_rate", value: loading ? "—" : formatRate(data?.bRate ?? 0n) },
                { label: "Checkpoint", value: loading ? "—" : formatRate(data?.marketState.checkpointRate ?? 0n) },
                { label: "Loss events", value: String(lossCount), red: lossCount > 0 },
              ].map((s) => (
                <div key={s.label} className="bg-card border border-border rounded-2xl p-4 text-center">
                  <div className="text-[10px] uppercase tracking-widest text-foreground/40 font-mono mb-1.5">{s.label}</div>
                  <div className={`text-lg font-mono font-semibold ${s.red ? "text-red" : "text-foreground"}`}>{s.value}</div>
                </div>
              ))}
            </div>

            <SimulateDefaultButton
              walletAddress={walletAddress}
              onConnect={handleConnect}
              onDone={refresh}
              sign={sign}
            />
          </div>
        </section>

        {/* ── PROTOCOL STATS ───────────────────────────────── */}
        <section id="stats" className="py-12 border-t border-border">
          <p className="text-xs uppercase tracking-widest text-foreground/40 font-mono mb-6">Protocol overview</p>
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-24 rounded-2xl bg-foreground/5 animate-pulse" />
              ))}
            </div>
          ) : data ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Current b_rate" value={formatRate(data.bRate)} sub="Blend exchange rate" />
              <StatCard label="Checkpoint b_rate" value={formatRate(data.marketState.checkpointRate)} sub="Last poke or trigger" />
              <StatCard label="Underwriting TVL" value={formatUsdc(data.uvault.totalAssets) + " USDC"} sub="Capital at risk" accent accentColor="violet" />
              <StatCard label="Protected TVL" value={protectedTVL + " USDC"} sub="Lender deposits" accent accentColor="mint" />
            </div>
          ) : null}
        </section>

        {/* ── DEPOSIT ──────────────────────────────────────── */}
        <section id="deposit" className="py-12 border-t border-border">
          <p className="text-xs uppercase tracking-widest text-foreground/40 font-mono mb-2">Get covered</p>
          <h2 className="text-2xl font-bold mb-8">
            Choose your role.
          </h2>

          {/* Judge / first-time onboarding banner */}
          {!walletAddress && (
            <div className="mb-8 rounded-2xl border border-teal/30 bg-teal/5 p-6">
              <p className="text-xs uppercase tracking-widest text-teal/70 font-mono mb-4">First time? Setup guide</p>
              <div className="grid sm:grid-cols-3 gap-4">
                {[
                  { n: "01", title: "Install Freighter", body: "Browser wallet for Stellar. Enable testnet mode in Settings → Network → Testnet.", href: "https://freighter.app" },
                  { n: "02", title: "Get testnet XLM", body: "Fund your wallet with the Stellar Friendbot — click to open in a new tab.", href: `https://friendbot.stellar.org` },
                  { n: "03", title: "Get test USDC", body: "Connect your wallet first, then click \"Mint test USDC\" to receive 1,000 USDC.", href: null },
                ].map((step) => (
                  <div key={step.n} className="flex gap-3 items-start">
                    <span className="text-xs font-mono text-teal/50 shrink-0 mt-0.5">{step.n}</span>
                    <div>
                      <p className="text-sm font-medium text-foreground mb-1">{step.title}</p>
                      <p className="text-xs text-foreground/50 leading-relaxed">{step.body}</p>
                      {step.href && (
                        <a href={step.href} target="_blank" rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-teal mt-2 hover:underline">
                          Open →
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Faucet card — shown when wallet connected but no USDC */}
          {walletAddress && usdcBalance === 0n && !mintDone && (
            <div className="mb-8 rounded-2xl border border-amber/30 bg-amber/5 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-foreground mb-0.5">Your wallet has no test USDC</p>
                <p className="text-xs text-foreground/50">Mint 1,000 test USDC to try depositing and covering your position.</p>
                {mintError && <p className="text-xs text-red mt-1 font-mono">{mintError}</p>}
              </div>
              <button onClick={handleMintUsdc} disabled={minting}
                className="shrink-0 px-5 py-2.5 bg-foreground hover:bg-foreground/90 text-background text-sm font-medium rounded-full transition-all disabled:opacity-50">
                {minting ? "Minting..." : "Mint test USDC"}
              </button>
            </div>
          )}
          {mintDone && (
            <div className="mb-8 rounded-2xl border border-teal/30 bg-teal/5 p-4 flex items-center gap-3">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-teal shrink-0">
                <path d="M3 8l3.5 3.5L13 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p className="text-sm text-foreground">1,000 test USDC minted — ready to deposit.</p>
            </div>
          )}

          {/* Tabs */}
          <div className="flex gap-2 mb-8">
            {(["protect", "underwrite"] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-6 py-2 text-sm font-medium rounded-full transition-all ${
                  tab === t
                    ? "bg-foreground text-background"
                    : "border border-foreground/20 text-foreground/60 hover:text-foreground hover:border-foreground/40"
                }`}>
                {t === "protect" ? "Protect deposit" : "Underwrite"}
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-8 items-start">
            {/* Deposit form */}
            <div>
              {!walletAddress ? (
                <div className="rounded-2xl border border-dashed border-foreground/20 p-8 text-center space-y-4">
                  <p className="text-foreground/60">Connect Freighter to {tab === "protect" ? "protect your deposit" : "underwrite"}</p>
                  <button onClick={handleConnect}
                    className="px-6 py-2.5 bg-foreground hover:bg-foreground/90 text-background text-sm font-medium rounded-full transition-all">
                    Connect wallet
                  </button>
                </div>
              ) : (
                <DepositCard
                  mode={tab}
                  onDeposit={tab === "protect" ? handlePVDeposit : handleUVDeposit}
                  disabled={!walletAddress}
                />
              )}
            </div>

            {/* Info panel */}
            <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
              {tab === "protect" ? (
                <>
                  <div>
                    <p className="text-xs uppercase tracking-widest text-foreground/40 font-mono mb-3">What you get</p>
                    <div className="space-y-2">
                      {[
                        "Automatic payout if b_rate drops 10+ bps",
                        "Pro-rata share of underwriting vault",
                        "Lending yield continues during cover window",
                        "7-day rolling cover window",
                      ].map((pt) => (
                        <div key={pt} className="flex items-start gap-2.5 text-sm text-foreground/70">
                          <div className="w-1.5 h-1.5 rounded-full bg-teal mt-1.5 shrink-0" />
                          {pt}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="border-t border-border pt-5">
                    <p className="text-xs uppercase tracking-widest text-foreground/40 font-mono mb-3">Not covered</p>
                    <div className="space-y-2">
                      {[
                        "Illiquidity or frozen assets",
                        "Market depegs (price risk)",
                        "Oracle failure not causing write-off",
                        "Gradual drift below the 10 bps threshold",
                      ].map((pt) => (
                        <div key={pt} className="flex items-start gap-2.5 text-sm text-foreground/50">
                          <div className="w-1.5 h-1.5 rounded-full bg-foreground/30 mt-1.5 shrink-0" />
                          {pt}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-xs uppercase tracking-widest text-foreground/40 font-mono mb-3">Economics</p>
                    <div className="space-y-3">
                      {[
                        { label: "Annual premium earned", value: "3% of lender deposits", accent: true },
                        { label: "Loss absorption (default)", value: "90% of lender loss", danger: true },
                        { label: "Withdrawal", value: "Free when pool is healthy", neutral: true },
                      ].map((h) => (
                        <div key={h.label} className="flex justify-between items-center py-2.5 border-b border-border last:border-0">
                          <span className="text-sm text-foreground/60">{h.label}</span>
                          <span className={`text-sm font-mono font-medium ${
                            h.accent ? "text-teal" : h.danger ? "text-red" : "text-foreground"
                          }`}>{h.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Claim panel */}
          {walletAddress && (
            <div className="mt-8 grid lg:grid-cols-2 gap-8">
              <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
                <p className="text-xs uppercase tracking-widest text-foreground/40 font-mono">Your wallet</p>
                <div className="flex justify-between text-sm">
                  <span className="text-foreground/60">Address</span>
                  <span className="font-mono text-xs text-foreground/50">
                    {walletAddress.slice(0, 10)}…{walletAddress.slice(-8)}
                  </span>
                </div>
                <div className="flex justify-between text-sm items-center">
                  <span className="text-foreground/60">USDC balance</span>
                  <span className="font-mono font-semibold text-foreground">
                    {formatUsdc(usdcBalance)} USDC
                  </span>
                </div>
              </div>
              {claimable > 0n && (
                <ClaimPanel claimable={claimable} onClaim={handleClaim} disabled={!walletAddress} />
              )}
            </div>
          )}
        </section>

        {/* ── HOW IT WORKS ─────────────────────────────────── */}
        <section id="how" className="py-12 border-t border-border">
          <p className="text-xs uppercase tracking-widest text-foreground/40 font-mono mb-2">The protocol</p>
          <h2 className="text-2xl font-bold mb-8">
            Four steps, zero trust.
          </h2>
          <HowItWorks />
        </section>

        {/* ── LOSS EVENTS ──────────────────────────────────── */}
        <section id="events" className="py-12 border-t border-border">
          <p className="text-xs uppercase tracking-widest text-foreground/40 font-mono mb-2">On-chain history</p>
          <h2 className="text-2xl font-bold mb-8">
            Loss events.
            {data && (
              <span className="text-muted-foreground text-2xl ml-3 font-sans font-normal">
                {data.lossEvents.length} recorded
              </span>
            )}
          </h2>
          <LossTimeline events={data?.lossEvents ?? []} />
        </section>

        {/* ── CONTRACTS ────────────────────────────────────── */}
        <section id="contracts" className="py-12 border-t border-border">
          <p className="text-xs uppercase tracking-widest text-foreground/40 font-mono mb-2">Verify everything</p>
          <h2 className="text-2xl font-bold mb-8">
            Contract addresses.
          </h2>
          <ContractAddresses contracts={CONTRACTS} />
        </section>

      </main>

      <footer className="border-t border-border py-6 text-center">
        <span className="text-xs font-mono text-foreground/30">
          Stellar Hacks: Full Orbit &nbsp;&bull;&nbsp; Testnet only &nbsp;&bull;&nbsp; No real funds at risk
        </span>
      </footer>
    </div>
  );
}
