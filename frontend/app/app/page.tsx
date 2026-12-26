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
import { pokeMarket, simulateDefault, triggerMarket, processLossEvent } from "@/lib/simulate";
import { CONTRACTS } from "@/lib/contracts";
import { ShieldLogo } from "@/components/ShieldLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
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
    poke: "idle",
    default: "idle",
    trigger: "idle",
    process: "idle",
  });
  const [stepErrors, setStepErrors] = useState<Record<SimStep, string | null>>({
    poke: null,
    default: null,
    trigger: null,
    process: null,
  });
  const [running, setRunning] = useState(false);

  function setStep(key: SimStep, status: StepStatus, err?: string) {
    setStepStatuses((prev) => ({ ...prev, [key]: status }));
    setStepErrors((prev) => ({ ...prev, [key]: err ?? null }));
  }

  async function runFlow() {
    if (!walletAddress) return;
    setRunning(true);
    // Reset
    setStepStatuses({ poke: "idle", default: "idle", trigger: "idle", process: "idle" });
    setStepErrors({ poke: null, default: null, trigger: null, process: null });

    try {
      setStep("poke", "loading");
      await pokeMarket(walletAddress, sign);
      setStep("poke", "success");
    } catch (e) {
      setStep("poke", "error", e instanceof Error ? e.message : "Failed");
      setRunning(false);
      return;
    }

    try {
      setStep("default", "loading");
      await simulateDefault(walletAddress, sign);
      setStep("default", "success");
    } catch (e) {
      setStep("default", "error", e instanceof Error ? e.message : "Failed (admin only)");
      setRunning(false);
      return;
    }

    try {
      setStep("trigger", "loading");
      await triggerMarket(walletAddress, sign);
      setStep("trigger", "success");
    } catch (e) {
      setStep("trigger", "error", e instanceof Error ? e.message : "Failed");
      setRunning(false);
      return;
    }

    try {
      setStep("process", "loading");
      await processLossEvent(walletAddress, 0, sign);
      setStep("process", "success");
    } catch (e) {
      setStep("process", "error", e instanceof Error ? e.message : "Failed");
      setRunning(false);
      return;
    }

    setRunning(false);
    onDone();
  }

  if (!walletAddress) {
    return (
      <button
        onClick={onConnect}
        className="px-4 py-2 rounded-lg border border-line text-mid text-sm hover:text-hi hover:border-accent/50 transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
      >
        Connect wallet to simulate default
      </button>
    );
  }

  const allDone = Object.values(stepStatuses).every((s) => s === "success");

  return (
    <div className="space-y-3">
      <button
        onClick={runFlow}
        disabled={running || allDone}
        className="px-5 py-2.5 rounded-lg bg-red-dim border border-red/40 text-red text-sm font-medium hover:bg-red-dim disabled:opacity-50 transition-colors focus-visible:ring-2 focus-visible:ring-red focus-visible:outline-none"
      >
        {running ? "Running..." : allDone ? "Sequence complete" : "Run simulate default"}
      </button>

      {/* Step indicators */}
      <div className="flex gap-2 flex-wrap">
        {SIM_STEPS.map((step, i) => {
          const st = stepStatuses[step.key];
          return (
            <div key={step.key} className="flex items-center gap-1.5 text-xs">
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center font-mono font-bold transition-colors ${
                  st === "success"
                    ? "border-green bg-green-dim text-green"
                    : st === "error"
                    ? "border-red bg-red-dim text-red"
                    : st === "loading"
                    ? "border-accent bg-accent-dim text-accent"
                    : "border-line text-lo"
                }`}
              >
                {st === "success" ? (
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <path d="M2 5l2.5 2.5L8 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : st === "error" ? (
                  "x"
                ) : st === "loading" ? (
                  <svg className="animate-spin" width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <circle cx="5" cy="5" r="4" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 6" />
                  </svg>
                ) : (
                  String(i + 1)
                )}
              </div>
              <span className={st === "error" ? "text-red" : st === "success" ? "text-green" : "text-lo"}>
                {step.label}
              </span>
              {stepErrors[step.key] && (
                <span className="text-red text-xs truncate max-w-32" title={stepErrors[step.key] ?? ""}>
                  : {stepErrors[step.key]}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-lo">simulate_default requires the admin wallet</p>
    </div>
  );
}

export default function Home() {
  const [data, setData] = useState<ChainData | null>(null);
  const [loading, setLoading] = useState(true);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [usdcBalance, setUsdcBalance] = useState<bigint>(0n);
  const [claimable, setClaimable] = useState<bigint>(0n);
  const [tab, setTab] = useState<"protect" | "underwrite">("protect");

  const refresh = useCallback(async () => {
    try {
      const [marketData, uvault, pvault] = await Promise.all([
        fetchMarketData(),
        fetchUVaultState(),
        fetchPVaultState(),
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
      fetchUsdcBalance(address),
      fetchLenderPosition(address),
    ]);
    setUsdcBalance(bal);
    setClaimable(pos?.claimable ? BigInt(pos.claimable) : 0n);
  }, []);

  useEffect(() => {
    refresh();
    getWalletAddress().then((addr) => {
      if (addr) {
        setWalletAddress(addr);
        refreshWallet(addr);
      }
    });
  }, [refresh, refreshWallet]);

  async function handleConnect() {
    const addr = await connectWallet();
    if (addr) {
      setWalletAddress(addr);
      refreshWallet(addr);
    }
  }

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

  // Derive status
  const status: "active" | "restricted" | "loss" = data
    ? data.lossEvents.length > 0
      ? "loss"
      : data.bRate < data.marketState.checkpointRate
      ? "restricted"
      : "active"
    : "active";

  const lossCount = data?.lossEvents.length ?? 0;

  const protectedTVL =
    data && data.pvault.totalBTokens > 0n && data.bRate > 0n
      ? formatUsdc(
          (data.pvault.totalBTokens * data.bRate) / BigInt("1000000000000")
        )
      : "0.00";

  return (
    <div className="min-h-screen flex flex-col">
      {/* HEADER */}
      <header className="sticky top-0 z-20 backdrop-blur-md border-b border-line bg-base/80">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldLogo size={24} />
            <span className="font-bold text-base tracking-tight text-hi">blend-cover</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-base-3 border border-line text-lo font-mono">
              Testnet
            </span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <button
              onClick={handleConnect}
              className="text-sm font-mono px-4 py-1.5 rounded-lg border border-line hover:border-accent/50 hover:text-hi text-mid transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
            >
              {walletAddress
                ? `${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}`
                : "Connect Freighter"}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4">

        {/* HERO */}
        <section id="hero" className="py-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left: gauge */}
          <div className="flex flex-col items-center gap-4">
            <BRateGauge
              bRate={data?.bRate ?? 0n}
              checkpointRate={data?.marketState.checkpointRate ?? 0n}
              status={status}
              loading={loading}
            />
            <StatusChip status={status} lossCount={lossCount} />
          </div>

          {/* Right: text + stats + sim */}
          <div className="space-y-6">
            <div className="space-y-3">
              <h1 className="text-3xl font-bold tracking-tight text-hi leading-tight">
                If the pool breaks, you&apos;re paid.
                <br />
                <span className="text-accent">No vote.</span>
              </h1>
              <p className="text-mid text-sm leading-relaxed max-w-md">
                Blend&apos;s b_rate is the trigger. When it drops 10+ basis points, covered lenders are paid automatically.
              </p>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-base-2 border border-line rounded-lg p-3 text-center">
                <div className="text-xs text-lo mb-1">b_rate</div>
                <div className="text-sm font-mono font-semibold text-hi">
                  {loading ? "..." : formatRate(data?.bRate ?? 0n)}
                </div>
              </div>
              <div className="bg-base-2 border border-line rounded-lg p-3 text-center">
                <div className="text-xs text-lo mb-1">Checkpoint</div>
                <div className="text-sm font-mono font-semibold text-hi">
                  {loading ? "..." : formatRate(data?.marketState.checkpointRate ?? 0n)}
                </div>
              </div>
              <div className="bg-base-2 border border-line rounded-lg p-3 text-center">
                <div className="text-xs text-lo mb-1">Loss events</div>
                <div className={`text-sm font-mono font-semibold ${lossCount > 0 ? "text-red" : "text-green"}`}>
                  {lossCount}
                </div>
              </div>
            </div>

            <SimulateDefaultButton
              walletAddress={walletAddress}
              onConnect={handleConnect}
              onDone={refresh}
              sign={sign}
            />
          </div>
        </section>

        {/* STATS STRIP */}
        <section id="stats" className="py-6 border-t border-line">
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-24 rounded-xl bg-base-3 animate-pulse border border-line" />
              ))}
            </div>
          ) : data ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard
                label="Current b_rate"
                value={formatRate(data.bRate)}
                sub="Blend exchange rate"
              />
              <StatCard
                label="Checkpoint b_rate"
                value={formatRate(data.marketState.checkpointRate)}
                sub="Last poke or trigger"
              />
              <StatCard
                label="Underwriting TVL"
                value={formatUsdc(data.uvault.totalAssets) + " USDC"}
                sub="Capital at risk"
                accent={data.uvault.totalAssets > 0n}
                accentColor="violet"
              />
              <StatCard
                label="Protected TVL"
                value={protectedTVL + " USDC"}
                sub="Lender deposits"
                accent={data.pvault.totalBTokens > 0n}
                accentColor="mint"
              />
            </div>
          ) : null}
        </section>

        {/* LOSS TIMELINE */}
        <section id="events" className="py-10 border-t border-line">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div>
              <h2 className="text-sm font-semibold text-hi uppercase tracking-widest mb-5">
                Loss events
                {data && (
                  <span className="ml-2 normal-case text-xs font-normal text-lo">
                    ({data.lossEvents.length} total)
                  </span>
                )}
              </h2>
              <LossTimeline events={data?.lossEvents ?? []} />
            </div>

            {/* Wallet + Claim */}
            <div className="space-y-4">
              {walletAddress && (
                <div className="bg-base-2 border border-line rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-hi">Your wallet</h2>
                  <div className="flex justify-between text-sm items-center">
                    <span className="text-mid">Address</span>
                    <span className="font-mono text-xs text-lo">
                      {walletAddress.slice(0, 8)}...{walletAddress.slice(-8)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm items-center">
                    <span className="text-mid">USDC balance</span>
                    <span className="font-mono text-sm font-semibold text-hi">
                      {formatUsdc(usdcBalance)} USDC
                    </span>
                  </div>
                </div>
              )}
              {walletAddress && claimable > 0n && (
                <ClaimPanel
                  claimable={claimable}
                  onClaim={handleClaim}
                  disabled={!walletAddress}
                />
              )}
              {!walletAddress && (
                <div className="bg-base-2 border border-line rounded-xl p-5 text-center space-y-3">
                  <div className="text-lo text-sm">Connect wallet to see your position</div>
                  <button
                    onClick={handleConnect}
                    className="px-4 py-2 rounded-lg border border-line hover:border-accent/50 text-mid hover:text-hi text-sm transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
                  >
                    Connect Freighter
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* DEPOSIT SECTION */}
        <section id="deposit" className="py-10 border-t border-line">
          <h2 className="text-sm font-semibold text-hi uppercase tracking-widest mb-6">
            Get covered
          </h2>

          {/* Tabs */}
          <div className="flex rounded-xl border border-line bg-base-2 p-1 w-fit mb-6">
            {(["protect", "underwrite"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-5 py-2 text-sm font-medium rounded-lg transition-all focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none ${
                  tab === t
                    ? "bg-accent-dim text-accent border border-accent/30"
                    : "text-mid hover:text-hi"
                }`}
              >
                {t === "protect" ? "Protect your deposit" : "Earn as underwriter"}
              </button>
            ))}
          </div>

          {tab === "protect" ? (
            <div className="max-w-lg space-y-4">
              {!walletAddress ? (
                <div className="rounded-xl border border-dashed border-line p-5 text-center space-y-3">
                  <p className="text-sm text-mid">Connect Freighter to protect your deposit</p>
                  <button
                    onClick={handleConnect}
                    className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hi text-white text-sm font-medium transition-all focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
                  >
                    Connect wallet
                  </button>
                </div>
              ) : (
                <DepositCard
                  mode="protect"
                  onDeposit={handlePVDeposit}
                  disabled={!walletAddress}
                />
              )}
            </div>
          ) : (
            <div className="max-w-lg">
              <div className="bg-base-2 border border-line rounded-xl p-5 space-y-4 mb-4">
                <div>
                  <h3 className="text-base font-semibold text-hi">Earn premiums as an underwriter</h3>
                  <p className="text-xs text-mid mt-1">
                    Provide capital to back lender protection. Earn a share of the 3% annual premium pool while the market is healthy.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "Lenders pay", value: "3% annual", color: "text-green" },
                    { label: "Loss absorption", value: "90% of lender loss", color: "text-red" },
                    { label: "Withdrawal", value: "Free when healthy", color: "text-amber" },
                  ].map((h) => (
                    <div key={h.label} className="bg-base-3 border border-line-soft rounded-lg p-2.5">
                      <div className="text-xs text-lo mb-1">{h.label}</div>
                      <div className={`text-xs font-mono font-semibold ${h.color}`}>{h.value}</div>
                    </div>
                  ))}
                </div>
              </div>
              {!walletAddress ? (
                <div className="rounded-xl border border-dashed border-line p-5 text-center space-y-3">
                  <p className="text-sm text-mid">Connect Freighter to underwrite</p>
                  <button
                    onClick={handleConnect}
                    className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hi text-white text-sm font-medium transition-all focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
                  >
                    Connect wallet
                  </button>
                </div>
              ) : (
                <DepositCard
                  mode="underwrite"
                  onDeposit={handleUVDeposit}
                  disabled={!walletAddress}
                />
              )}
            </div>
          )}
        </section>

        {/* HOW IT WORKS */}
        <section id="how" className="py-10 border-t border-line">
          <h2 className="text-sm font-semibold text-hi uppercase tracking-widest mb-6">
            How it works
          </h2>
          <HowItWorks />
        </section>

        {/* VERIFY ON-CHAIN */}
        <section id="contracts" className="py-10 border-t border-line">
          <ContractAddresses contracts={CONTRACTS} />
        </section>

      </main>

      {/* FOOTER */}
      <footer className="border-t border-line py-5 text-center text-xs text-lo">
        Stellar Hacks: Full Orbit &bull; Testnet only &bull; No real funds
      </footer>
    </div>
  );
}
