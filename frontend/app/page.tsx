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
import { CONTRACTS } from "@/lib/contracts";
import { StatCard } from "@/components/StatCard";
import { LossEventRow } from "@/components/LossEventRow";
import { DepositPanel } from "@/components/DepositPanel";
import { ClaimPanel } from "@/components/ClaimPanel";

interface ChainData {
  bRate: bigint;
  marketState: MarketState;
  lossEvents: LossEvent[];
  uvault: VaultState;
  pvault: VaultState & { totalBTokens: bigint };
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

  const rateDropPct =
    data && data.marketState.checkpointRate > 0n
      ? Math.max(
          0,
          (1 - Number(data.bRate) / Number(data.marketState.checkpointRate)) * 100
        ).toFixed(2)
      : "0.00";

  const isHealthy = data ? data.bRate >= data.marketState.checkpointRate : true;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg tracking-tight">blend-cover</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 font-medium">
              testnet
            </span>
          </div>
          <button
            onClick={handleConnect}
            className="text-sm font-medium px-4 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            {walletAddress
              ? `${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}`
              : "Connect Freighter"}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-8 space-y-8">
        {/* Hero */}
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">
            Default protection for Blend lenders
          </h1>
          <p className="text-zinc-500 dark:text-zinc-400 max-w-xl">
            If a Blend pool suffers a write-off, lenders with active cover
            receive a payout automatically. No oracle. No vote. No committee.
            The trigger is Blend&apos;s own b_rate drop.
          </p>
        </div>

        {/* Pool health banner */}
        {data && (
          <div
            className={`rounded-xl px-5 py-3 flex items-center justify-between ${
              isHealthy
                ? "bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-200 dark:border-emerald-800"
                : "bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800"
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  isHealthy ? "bg-emerald-500" : "bg-red-500"
                }`}
              />
              <span className="text-sm font-medium">
                Pool status:{" "}
                <span
                  className={
                    isHealthy
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-red-700 dark:text-red-400"
                  }
                >
                  {isHealthy ? "Healthy" : "Loss detected"}
                </span>
              </span>
            </div>
            <span className="text-sm tabular-nums text-zinc-500 dark:text-zinc-400">
              b_rate drop from checkpoint:{" "}
              <span
                className={
                  parseFloat(rateDropPct) > 0
                    ? "text-red-500 font-semibold"
                    : "font-semibold"
                }
              >
                -{rateDropPct}%
              </span>
            </span>
          </div>
        )}

        {/* Stats grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-24 rounded-xl bg-zinc-100 dark:bg-zinc-800 animate-pulse"
              />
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
            />
            <StatCard
              label="Protected TVL"
              value={formatUsdc(data.pvault.totalBTokens * data.bRate / BigInt("1000000000000")) + " USDC"}
              sub="Lender deposits"
              accent={data.pvault.totalBTokens > 0n}
            />
          </div>
        ) : null}

        <div className="grid md:grid-cols-2 gap-8">
          {/* Left col: loss events + wallet */}
          <div className="space-y-6">
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 p-5">
              <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-3">
                Loss events
                {data && (
                  <span className="ml-2 text-xs font-normal text-zinc-400">
                    ({data.lossEvents.length} total)
                  </span>
                )}
              </h2>
              {!data || data.lossEvents.length === 0 ? (
                <p className="text-sm text-zinc-400 dark:text-zinc-500 py-2">
                  No loss events recorded.
                </p>
              ) : (
                data.lossEvents.map((ev) => (
                  <LossEventRow key={ev.index} event={ev} />
                ))
              )}
            </div>

            {walletAddress && (
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 p-5 space-y-2">
                <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                  Your wallet
                </h2>
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-500">USDC balance</span>
                  <span className="tabular-nums font-medium">
                    {formatUsdc(usdcBalance)} USDC
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-500">Address</span>
                  <span className="font-mono text-xs text-zinc-400">
                    {walletAddress.slice(0, 8)}...{walletAddress.slice(-8)}
                  </span>
                </div>
              </div>
            )}

            {walletAddress && (
              <ClaimPanel
                claimable={claimable}
                onClaim={handleClaim}
                disabled={!walletAddress}
              />
            )}
          </div>

          {/* Right col: deposit UI */}
          <div className="space-y-4">
            <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700 p-1 bg-zinc-100 dark:bg-zinc-800/50">
              {(["protect", "underwrite"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${
                    tab === t
                      ? "bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-sm"
                      : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
                  }`}
                >
                  {t === "protect" ? "Protect deposit" : "Earn premiums"}
                </button>
              ))}
            </div>

            {!walletAddress && (
              <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 p-5 text-center">
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-3">
                  Connect Freighter to deposit
                </p>
                <button
                  onClick={handleConnect}
                  className="px-4 py-2 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-sm font-medium hover:opacity-90 transition-opacity"
                >
                  Connect wallet
                </button>
              </div>
            )}

            {tab === "protect" ? (
              <DepositPanel
                mode="protect"
                onDeposit={handlePVDeposit}
                disabled={!walletAddress}
              />
            ) : (
              <DepositPanel
                mode="underwrite"
                onDeposit={handleUVDeposit}
                disabled={!walletAddress}
              />
            )}

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/50 p-5">
              <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-3">
                {tab === "protect" ? "How protection works" : "How underwriting works"}
              </h3>
              {tab === "protect" ? (
                <ol className="text-sm text-zinc-500 dark:text-zinc-400 space-y-2 list-decimal list-inside">
                  <li>Deposit USDC. A 3% annual premium covers you for 7 days.</li>
                  <li>Your USDC supplies to the Blend pool and earns lending yield.</li>
                  <li>If b_rate drops, anyone calls trigger(). No oracle needed.</li>
                  <li>Your claimable payout appears here. Withdraw any time.</li>
                </ol>
              ) : (
                <ol className="text-sm text-zinc-500 dark:text-zinc-400 space-y-2 list-decimal list-inside">
                  <li>Deposit USDC as underwriting capital.</li>
                  <li>Premiums from protected lenders flow in continuously.</li>
                  <li>On default, your capital absorbs up to 90% of lender loss.</li>
                  <li>Withdraw freely when the pool is healthy.</li>
                </ol>
              )}
            </div>
          </div>
        </div>

        {/* Contract addresses */}
        <div className="border-t border-zinc-200 dark:border-zinc-800 pt-6">
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3">
            Contract addresses (Testnet)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {Object.entries(CONTRACTS).map(([name, addr]) => (
              <div key={name} className="flex items-center gap-2 text-xs">
                <span className="text-zinc-400 w-28 shrink-0">{name}</span>
                <a
                  href={`https://stellar.expert/explorer/testnet/contract/${addr}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-zinc-500 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors truncate"
                >
                  {addr}
                </a>
              </div>
            ))}
          </div>
        </div>
      </main>

      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-4 text-center text-xs text-zinc-400">
        blend-cover &bull; Stellar Hacks: Full Orbit &bull; Testnet only
      </footer>
    </div>
  );
}
