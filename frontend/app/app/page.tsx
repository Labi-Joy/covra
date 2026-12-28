"use client";

import { useEffect, useState, useCallback } from "react";
import {
  fetchMarketData,
  fetchUVaultState,
  fetchPVaultState,
  fetchUsdcBalance,
  fetchLenderPosition,
  calcPremium,
  MarketState,
  LossEvent,
  VaultState,
  LenderPosition,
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

interface ChainData {
  bRate: bigint;
  marketState: MarketState;
  lossEvents: LossEvent[];
  uvault: VaultState;
  pvault: VaultState & { totalBTokens: bigint };
}

type SimStep = "poke" | "default" | "trigger" | "process";
type StepStatus = "idle" | "loading" | "success" | "error";

const SIM_STEPS: { key: SimStep; label: string; note?: string; adminOnly?: boolean }[] = [
  { key: "poke",    label: "Poke checkpoint",  note: "Anyone can call — sets b_rate reference point" },
  { key: "default", label: "Simulate default", note: "Admin only on demo pool — drops b_rate by 50%", adminOnly: true },
  { key: "trigger", label: "Trigger market",   note: "Anyone can call — detects the drop, records loss event" },
  { key: "process", label: "Process loss",     note: "Anyone can call — settles payouts from underwriting vault" },
];

const DEMO_TXS = [
  { label: "Underwriter deposits 10,000 USDC", hash: "4ffaa699889e45d9f772d9b555b605a7f3b632982f982fea316212e4e62d9fe6" },
  { label: "Lender deposits 1,000 USDC (pays premium)", hash: "4dc277693b21216bac3bfeed156393b53c9314d9548e538d560b22ccf04f26ea" },
  { label: "Market poked, checkpoint set", hash: "400507469d7cf8c21ff82e251b32e35fb1a22af7ec10538403d85d6d1fa18d5a" },
  { label: "simulate_default drops b_rate by 50%", hash: "c0c6f9a319e0f6f0b2bf373d0c70e12cd41afd22e4fdd11cfa182dd2e9b3cb4b" },
  { label: "trigger() records loss event #0", hash: "f04bb22149bee18e2230f6545786bc118e10562d16689d20e1d69cc18ac037b4" },
  { label: "process_loss_event: UV absorbs ~4,497 USDC", hash: "e5beb49044d405add496d406b0e520d85d8337f1476846bddc9e082a696f5cdf" },
  { label: "Lender claims 44.97 USDC payout", hash: "9604fda511cf50173688aede5ef3373bd434691a51cc3b6e6dfc2aece1cd24ec" },
];

function fmt2(raw: bigint): string {
  return (Number(raw) / 10_000_000).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtRate(raw: bigint): string {
  return (Number(raw) / 1e12).toFixed(4);
}

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); }}
      className="p-1.5 rounded-lg text-foreground/30 hover:text-teal hover:bg-teal/5 transition-all"
    >
      {copied
        ? <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M2 7l3 3 6-6" stroke="#0D7170" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
        : <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><rect x="4" y="4" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.2"/><path d="M9 4V2.5A1.5 1.5 0 007.5 1h-5A1.5 1.5 0 001 2.5v5A1.5 1.5 0 002.5 9H4" stroke="currentColor" strokeWidth="1.2"/></svg>
      }
    </button>
  );
}

function RateSparkline({ checkpointRate, bRate }: { checkpointRate: bigint; bRate: bigint }) {
  const W = 240, H = 72;
  const cp = Number(checkpointRate), br = Number(bRate);
  const isDown = br < cp;
  const minVal = Math.min(br, cp) * 0.998, maxVal = cp * 1.001, range = maxVal - minVal || 1;
  const toY = (v: number) => H - 8 - ((v - minVal) / range) * (H - 16);
  const pts: [number, number][] = isDown
    ? [[0, toY(cp)],[W*.2, toY(cp)],[W*.45, toY(cp)],[W*.6, toY(cp)],[W*.72, toY(cp*.995+br*.005)],[W*.85, toY(cp*.97+br*.03)],[W, toY(br)]]
    : [[0, toY(cp)],[W*.33, toY(cp)],[W*.66, toY(cp)],[W, toY(cp)]];
  const lineD = pts.map(([x,y],i) => `${i===0?"M":"L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const areaD = `${lineD} L${W},${H} L0,${H} Z`;
  const col = isDown ? "#EF4444" : "#2BB3B0";
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="w-full">
      <defs>
        <linearGradient id="sg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={col} stopOpacity=".25"/>
          <stop offset="100%" stopColor={col} stopOpacity="0"/>
        </linearGradient>
      </defs>
      <line x1="0" y1={toY(cp)} x2={W} y2={toY(cp)} stroke="rgba(255,255,255,.15)" strokeWidth={1} strokeDasharray="4 3"/>
      <path d={areaD} fill="url(#sg)"/>
      <path d={lineD} fill="none" stroke={col} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx={pts[pts.length-1][0]} cy={pts[pts.length-1][1]} r={3} fill={col}/>
    </svg>
  );
}

function ActiveCoverCard({
  lenderPosition,
  data,
}: {
  lenderPosition: LenderPosition;
  data: ChainData | null;
}) {
  const expiryTs = Number(lenderPosition.coverExpiry);
  const daysLeft = Math.max(0, Math.ceil((expiryTs - Date.now() / 1000) / 86400));
  const expiryLabel = new Date(expiryTs * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const lenderBTokens = data && data.pvault.totalShares > 0n
    ? lenderPosition.shares * data.pvault.totalBTokens / data.pvault.totalShares
    : 0n;
  const coveredUsdc = data && lenderBTokens > 0n
    ? lenderBTokens * data.bRate / 1_000_000_000_000n
    : 0n;
  return (
    <div className="bg-white rounded-3xl p-6 shadow-sm" style={{ border: "1px solid rgba(13,113,112,0.2)" }}>
      <div className="flex items-center gap-2 mb-3">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: "#2BB3B0" }} />
          <span className="relative inline-flex rounded-full h-2 w-2" style={{ background: "#2BB3B0" }} />
        </span>
        <span className="text-xs font-mono text-foreground/50">Cover active</span>
      </div>
      <h4 className="text-sm font-semibold mb-3">Your deposit is covered</h4>
      <div className="space-y-2 mb-3">
        {coveredUsdc > 0n && (
          <div className="flex justify-between text-xs font-mono">
            <span className="text-foreground/40">Amount covered</span>
            <span className="text-foreground/70">{fmt2(coveredUsdc)} USDC</span>
          </div>
        )}
        <div className="flex justify-between text-xs font-mono">
          <span className="text-foreground/40">Premium paid</span>
          <span className="text-foreground/70">{fmt2(lenderPosition.premiumPaid)} USDC</span>
        </div>
        <div className="flex justify-between text-xs font-mono">
          <span className="text-foreground/40">Cover expires</span>
          <span className={daysLeft <= 1 ? "font-semibold" : "text-foreground/70"} style={daysLeft <= 1 ? { color: "#F3521B" } : {}}>
            {expiryLabel} ({daysLeft}d left)
          </span>
        </div>
      </div>
      <p className="text-xs text-foreground/50 leading-relaxed">
        If the pool&apos;s exchange rate drops 10+ basis points from the last checkpoint, a payout will appear here automatically.
      </p>
    </div>
  );
}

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

    const preSteps: [SimStep, () => Promise<unknown>][] = [
      ["poke", () => pokeMarket(walletAddress, sign)],
      ["default", () => simulateDefault(walletAddress, sign)],
      ["trigger", () => triggerMarket(walletAddress, sign)],
    ];

    for (const [key, fn] of preSteps) {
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

    // Fetch the pvault's next_loss_index after trigger so we pass the right index
    setStep("process", "loading");
    try {
      const pvState = await fetchPVaultState();
      await processLossEvent(walletAddress, pvState.nextLossIndex, sign);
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
        className="rounded-2xl border border-red/30 bg-red/5 text-red text-sm font-medium px-6 py-3 hover:bg-red/10 transition-all"
      >
        Connect a wallet to simulate a loss
      </button>
    );
  }

  const allDone = Object.values(stepStatuses).every((s) => s === "success");
  const anyError = Object.values(stepStatuses).some((s) => s === "error");

  return (
    <div className="space-y-4">
      {/* Admin-only notice */}
      <div className="rounded-xl px-4 py-3 text-xs font-mono leading-relaxed" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)", color: "#b45309" }}>
        <span className="font-semibold">Step 2 is admin-only.</span> The demo pool&apos;s <code>simulate_default</code> can only be called by the deployer wallet. Steps 1, 3, and 4 are public — any wallet can call them. If you&apos;re a judge, the full flow has already been run on testnet — see the transaction hashes in the README.
      </div>

      <button
        onClick={runFlow}
        disabled={running || allDone}
        className="rounded-2xl border text-sm font-medium px-6 py-3 transition-all disabled:opacity-50"
        style={allDone
          ? { background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.3)", color: "#10B981" }
          : { background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.25)", color: "#EF4444" }
        }
      >
        {running ? "Running..." : allDone ? "Sequence complete" : "Run demo sequence"}
      </button>

      <div className="space-y-2">
        {SIM_STEPS.map((step, i) => {
          const st = stepStatuses[step.key];
          const err = stepErrors[step.key];
          return (
            <div key={step.key} className="rounded-xl px-4 py-3 transition-all" style={{
              background: st === "success" ? "rgba(16,185,129,0.06)"
                : st === "error" ? "rgba(239,68,68,0.06)"
                : st === "loading" ? "rgba(13,113,112,0.06)"
                : "rgba(0,0,0,0.03)",
              border: `1px solid ${
                st === "success" ? "rgba(16,185,129,0.2)"
                : st === "error" ? "rgba(239,68,68,0.2)"
                : st === "loading" ? "rgba(13,113,112,0.2)"
                : "rgba(0,0,0,0.08)"
              }`,
            }}>
              <div className="flex items-center gap-3">
                <div className={`w-6 h-6 rounded-full border flex items-center justify-center font-mono text-xs font-bold shrink-0 transition-colors ${
                  st === "success" ? "border-green bg-green-dim text-green"
                  : st === "error" ? "border-red bg-red-dim text-red"
                  : st === "loading" ? "border-teal bg-accent-dim text-teal"
                  : "border-foreground/20 text-foreground/40"
                }`}>
                  {st === "success" ? (
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path d="M2 5l2.5 2.5L8 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  ) : st === "error" ? (
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path d="M2 2l6 6M8 2L2 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  ) : st === "loading" ? (
                    <svg className="animate-spin" width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <circle cx="5" cy="5" r="4" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 6"/>
                    </svg>
                  ) : String(i + 1)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-medium ${
                      st === "success" ? "text-green" : st === "error" ? "text-red" : st === "loading" ? "text-teal" : "text-foreground/60"
                    }`}>{step.label}</span>
                    {step.adminOnly && (
                      <span className="text-xs font-mono px-1.5 py-0.5 rounded" style={{ background: "rgba(245,158,11,0.12)", color: "#b45309" }}>admin only</span>
                    )}
                  </div>
                  <p className="text-xs text-foreground/40 mt-0.5">{step.note}</p>
                </div>
              </div>
              {err && (
                <div className="mt-2 rounded-lg p-3 text-xs font-mono break-all leading-relaxed" style={{ background: "rgba(239,68,68,0.06)", color: "#EF4444" }}>
                  {err}
                  {step.adminOnly && (
                    <span className="block mt-1 text-foreground/40 font-sans not-italic">Expected: this step requires the deployer wallet. Steps 1, 3, 4 are permissionless.</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {anyError && (
        <p className="text-xs text-foreground/40 font-mono">
          Tip: steps 1, 3, 4 are permissionless. Step 2 fails unless you are the contract deployer.
        </p>
      )}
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

  // New state
  const [depositInput, setDepositInput] = useState("");
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositTxHash, setDepositTxHash] = useState<string | null>(null);
  const [depositError, setDepositError] = useState<string | null>(null);
  const [lenderPosition, setLenderPosition] = useState<LenderPosition | null>(null);
  const [showAllContracts, setShowAllContracts] = useState(false);
  const [chainError, setChainError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [marketData, uvault, pvault] = await Promise.all([
        fetchMarketData(), fetchUVaultState(), fetchPVaultState(),
      ]);
      setData({ ...marketData, uvault, pvault });
    } catch (e) {
      console.error("Chain fetch failed:", e);
      setChainError(e instanceof Error ? e.message : "Chain fetch failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshWallet = useCallback(async (address: string) => {
    const [bal, pos] = await Promise.all([
      fetchUsdcBalance(address), fetchLenderPosition(address),
    ]);
    setUsdcBalance(bal);
    setLenderPosition(pos);
    setClaimable(pos?.claimable ?? 0n);
  }, []);

  useEffect(() => {
    refresh();
    getWalletAddress().then((addr) => {
      if (addr) { setWalletAddress(addr); refreshWallet(addr); }
    });
  }, [refresh, refreshWallet]);

  async function handleConnect() {
    setConnectError(null);
    const addr = await connectWallet();
    if (addr) {
      setWalletAddress(addr);
      refreshWallet(addr);
    } else {
      setConnectError("Wallet connection failed or cancelled. Make sure your wallet extension is installed and switched to Testnet.");
    }
  }

  const [connectError, setConnectError] = useState<string | null>(null);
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

  async function handleDeposit() {
    if (!walletAddress || depositAmountRaw === 0n) return;
    setDepositLoading(true);
    setDepositError(null);
    setDepositTxHash(null);
    try {
      if (tab === "protect") {
        await handlePVDeposit(depositAmountRaw);
      } else {
        await handleUVDeposit(depositAmountRaw);
      }
      setDepositTxHash("submitted");
      setDepositInput("");
    } catch (e) {
      setDepositError(e instanceof Error ? e.message : "Deposit failed");
    } finally {
      setDepositLoading(false);
    }
  }

  // Computed values
  const depositAmountRaw = (() => {
    const n = parseFloat(depositInput);
    return !isNaN(n) && n > 0 ? BigInt(Math.floor(n * 10_000_000)) : 0n;
  })();

  const rateFloat   = data ? Number(data.bRate) / 1e12 : 0;
  const cpFloat     = data ? Number(data.marketState.checkpointRate) / 1e12 : 0;
  const rateChangeBps = cpFloat > 0 ? Math.round((rateFloat - cpFloat) / cpFloat * 10_000) : 0;
  const isLoss      = (data?.lossEvents.length ?? 0) > 0;
  const uvUsdc      = data?.uvault.totalAssets ?? 0n;
  const pvUsdc      = data && data.pvault.totalBTokens > 0n && data.bRate > 0n
    ? (data.pvault.totalBTokens * data.bRate) / BigInt("1000000000000")
    : 0n;
  const uvFloat     = Number(uvUsdc) / 10_000_000;
  const pvFloat     = Number(pvUsdc) / 10_000_000;
  const coverageRatio = pvFloat > 0 ? uvFloat / pvFloat * 100 : 0;
  const coverageMult  = pvFloat > 0 ? uvFloat / pvFloat : 0;
  const estUvApy      = uvFloat > 0 && pvFloat > 0 ? (pvFloat * 0.03 / uvFloat) * 100 : null;

  const barPct = pvFloat > 0 ? Math.min(uvFloat / pvFloat * 100, 100) : 0;

  const primaryContractKeys = ["MARKET", "PVAULT", "UVAULT"] as const;
  const secondaryContractKeys = ["DEMO_POOL", "REGISTRY", "USDC"] as const;
  const allContractKeys = [...primaryContractKeys, ...secondaryContractKeys] as const;
  const visibleContractKeys = showAllContracts ? allContractKeys : primaryContractKeys;

  return (
    <div className="min-h-screen" style={{ background: "#F7F5F2" }}>
      <AppNav walletAddress={walletAddress} onConnect={handleConnect} />

      <main className="max-w-[1200px] mx-auto px-6 lg:px-8 pt-28 pb-24 space-y-5">

        {chainError && (
          <div className="rounded-2xl px-5 py-4 flex items-start gap-3" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0 mt-0.5">
              <circle cx="8" cy="8" r="7" stroke="#EF4444" strokeWidth="1.5"/>
              <path d="M8 5v3.5M8 11h.01" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <div>
              <p className="text-sm font-medium" style={{ color: "#EF4444" }}>Could not reach testnet</p>
              <p className="text-xs font-mono mt-0.5 text-foreground/50">{chainError}</p>
            </div>
            <button onClick={refresh} className="ml-auto text-xs font-mono text-foreground/40 hover:text-foreground transition-colors shrink-0">Retry</button>
          </div>
        )}

        {/* ── 1. POOL STATUS ───────────────────────────────── */}
        <section
          className="rounded-3xl p-8 lg:p-12"
          style={{ background: "#083F3F" }}
        >
          <div className="grid lg:grid-cols-[1fr_320px] gap-10 items-center">
            {/* Left */}
            <div>
              <span className="inline-flex items-center gap-2 text-sm font-mono mb-6" style={{ color: "rgba(255,255,255,0.5)" }}>
                <span className="relative flex h-2 w-2">
                  <span
                    className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                    style={{ background: isLoss ? "#EF4444" : "#2BB3B0" }}
                  />
                  <span
                    className="relative inline-flex rounded-full h-2 w-2"
                    style={{ background: isLoss ? "#EF4444" : "#2BB3B0" }}
                  />
                </span>
                {isLoss ? "Loss recorded" : "Pool healthy"}
              </span>

              {loading ? (
                <div className="space-y-3 mb-8">
                  <div className="h-10 w-64 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.08)" }} />
                  <div className="h-5 w-96 rounded-lg animate-pulse" style={{ background: "rgba(255,255,255,0.05)" }} />
                </div>
              ) : (
                <>
                  <h2 className="text-3xl lg:text-4xl font-bold text-white mb-3">
                    {isLoss
                      ? claimable > 0n
                        ? "A payout is ready for you."
                        : "A loss was recorded."
                      : walletAddress && lenderPosition
                      ? "Your deposit is covered."
                      : "Pool is healthy."
                    }
                  </h2>
                  <p className="text-base mb-8" style={{ color: "rgba(255,255,255,0.6)" }}>
                    {isLoss
                      ? claimable > 0n
                        ? `You have ${fmt2(claimable)} USDC to claim. Your share is calculated pro-rata from the recorded loss.`
                        : `${data!.lossEvents.length} loss event${data!.lossEvents.length > 1 ? "s" : ""} on record. Covered depositors can claim their payout below.`
                      : walletAddress && lenderPosition
                      ? "The exchange rate is at or above the last checkpoint. Your funds are earning yield."
                      : "The exchange rate is at or above the last checkpoint. No losses have been recorded."
                    }
                  </p>
                </>
              )}

              <div className="flex flex-wrap gap-3">
                <a
                  href="#deposit"
                  className="inline-flex items-center px-6 py-3 rounded-full text-sm font-medium transition-all hover:opacity-90"
                  style={{ background: "#F3521B", color: "#1A1A1A" }}
                >
                  {isLoss ? "Check my payout →" : "Get covered →"}
                </a>
                <a
                  href="#activity"
                  className="inline-flex items-center px-6 py-3 rounded-full text-sm font-medium transition-all hover:opacity-80"
                  style={{ border: "1px solid rgba(255,255,255,0.2)", color: "rgba(255,255,255,0.75)" }}
                >
                  {isLoss ? "What happened?" : "See activity"}
                </a>
              </div>
            </div>

            {/* Right */}
            <div>
              <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.08)" }}>
                <p className="text-xs font-mono mb-2" style={{ color: "rgba(255,255,255,0.4)" }}>
                  Pool exchange rate
                </p>
                <div className="text-4xl font-bold font-mono text-white mb-1">
                  {loading ? "—" : fmtRate(data?.bRate ?? 0n)}
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <span
                    className="text-xs font-mono px-2 py-0.5 rounded-full"
                    style={{
                      background: rateChangeBps < 0 ? "rgba(239,68,68,0.15)" : "rgba(43,179,176,0.15)",
                      color: rateChangeBps < 0 ? "#EF4444" : "#2BB3B0",
                    }}
                  >
                    {rateChangeBps > 0 ? "+" : ""}{rateChangeBps} bps
                  </span>
                  <span className="text-xs font-mono" style={{ color: "rgba(255,255,255,0.3)" }}>
                    checkpoint: {fmtRate(data?.marketState.checkpointRate ?? 0n)}
                  </span>
                </div>
                {!loading && data && (
                  <RateSparkline
                    checkpointRate={data.marketState.checkpointRate}
                    bRate={data.bRate}
                  />
                )}
              </div>
              <p className="text-xs font-mono mt-3" style={{ color: "rgba(255,255,255,0.3)" }}>
                b_rate is the pool&apos;s internal exchange rate — 1.0000 means your deposit is fully intact.
              </p>
            </div>
          </div>
        </section>

        {/* ── 2. GET COVERED ───────────────────────────────── */}
        <section id="deposit" className="grid lg:grid-cols-[1fr_340px] gap-5">
          {/* Left — deposit form */}
          <div className="bg-white rounded-3xl p-8 shadow-sm">
            <h3 className="text-xl font-bold mb-6">Get covered</h3>

            {/* Tab switcher */}
            <div className="flex gap-1 p-1 rounded-full w-fit mb-6" style={{ background: "rgba(0,0,0,0.05)" }}>
              {(["protect", "underwrite"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-5 py-2 text-sm font-medium rounded-full transition-all ${
                    tab === t
                      ? "bg-white shadow-sm text-foreground"
                      : "text-foreground/50 hover:text-foreground"
                  }`}
                >
                  {t === "protect" ? "Covered deposit" : "Underwrite"}
                </button>
              ))}
            </div>

            {/* Amount input */}
            <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "rgba(0,0,0,0.4)" }}>
              Amount
            </label>
            <div className="relative">
              <input
                type="number"
                min="0"
                value={depositInput}
                onChange={(e) => setDepositInput(e.target.value)}
                placeholder="0.00"
                className="text-3xl font-bold bg-foreground/[0.03] border border-foreground/10 rounded-2xl px-5 py-4 pr-24 focus:outline-none focus:border-teal/40 focus:ring-1 focus:ring-teal/20 w-full"
              />
              <span className="absolute right-5 top-1/2 -translate-y-1/2 text-sm font-mono text-foreground/40">
                USDC
              </span>
            </div>

            {/* Quick amounts */}
            <div className="flex gap-2 mt-3 flex-wrap">
              {["100", "500", "1000"].map((amt) => (
                <button
                  key={amt}
                  onClick={() => setDepositInput(amt)}
                  className="px-4 py-1.5 text-xs font-mono rounded-full border border-foreground/15 text-foreground/50 hover:border-teal/40 hover:text-teal transition-all"
                >
                  {amt}
                </button>
              ))}
              {walletAddress && usdcBalance > 0n && (
                <button
                  onClick={() => setDepositInput((Number(usdcBalance) / 10_000_000).toString())}
                  className="px-4 py-1.5 text-xs font-mono rounded-full border border-foreground/15 text-foreground/50 hover:border-teal/40 hover:text-teal transition-all"
                >
                  Max
                </button>
              )}
            </div>

            {/* Summary box */}
            {depositAmountRaw > 0n && (
              <div className="bg-foreground/[0.03] rounded-2xl p-4 mt-4 space-y-2 text-sm font-mono">
                {tab === "protect" ? (
                  <>
                    <div className="flex justify-between">
                      <span className="text-foreground/50">7-day cover window</span>
                      <span className="text-teal">7 days</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-foreground/50">Premium (3% annual)</span>
                      <span className="text-amber-600">{fmt2(calcPremium(depositAmountRaw))} USDC</span>
                    </div>
                    <div className="border-t border-foreground/10 pt-2 flex justify-between">
                      <span className="text-foreground/50">Net to pool</span>
                      <span className="font-semibold">{fmt2(depositAmountRaw - calcPremium(depositAmountRaw))} USDC</span>
                    </div>
                    <div className="border-t border-foreground/10 pt-2 text-xs text-foreground/40 leading-relaxed">
                      On default: payout is your pro-rata share of the loss, capped at 90% of the recorded write-down.
                    </div>
                  </>
                ) : (
                  <>
                    {estUvApy !== null && (
                      <div className="flex justify-between">
                        <span className="text-foreground/50">Est. current APY</span>
                        <span className="text-teal">{estUvApy.toFixed(2)}%</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-foreground/50">Max loss on default</span>
                      <span className="text-red">up to 90% of lender loss</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-foreground/50">Premium source</span>
                      <span className="text-foreground/60">3% / yr from covered lenders</span>
                    </div>
                    <div className="border-t border-foreground/10 pt-2 text-xs text-foreground/40 leading-relaxed">
                      APY = (covered deposits × 3%) ÷ underwriting capital. Changes as pool balances shift.
                    </div>
                  </>
                )}
              </div>
            )}

            {/* CTA */}
            <button
              onClick={!walletAddress ? handleConnect : depositAmountRaw > 0n && !depositLoading ? handleDeposit : undefined}
              disabled={!!walletAddress && (depositAmountRaw === 0n || depositLoading)}
              className="mt-6 w-full rounded-2xl py-4 text-sm font-medium transition-all disabled:opacity-50"
              style={{ background: "#F3521B", color: "#1A1A1A" }}
            >
              {!walletAddress
                ? "Connect wallet to continue"
                : depositLoading
                ? "Submitting..."
                : depositAmountRaw === 0n
                ? "Enter an amount"
                : tab === "protect"
                ? "Deposit and cover"
                : "Deposit"
              }
            </button>

            {connectError && (
              <p className="mt-3 text-xs font-mono text-center break-words" style={{ color: "#EF4444" }}>
                {connectError}
              </p>
            )}
            {depositError && (
              <p className="mt-3 text-xs font-mono text-red text-center break-all">{depositError}</p>
            )}
            {depositTxHash && (
              <p className="mt-3 text-xs font-mono text-teal text-center">Transaction submitted successfully.</p>
            )}
          </div>

          {/* Right — setup + cover cards */}
          <div className="flex flex-col gap-5">
            {/* Setup card */}
            <div className="bg-white rounded-3xl p-6 shadow-sm">
              <h4 className="text-sm font-semibold uppercase tracking-wider mb-4" style={{ color: "rgba(0,0,0,0.6)" }}>
                Setup
              </h4>
              <div className="space-y-4">
                {/* Step 1: Install Freighter */}
                <div className="flex gap-3 items-start">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      !!walletAddress ? "bg-teal" : "border-2 border-foreground/15"
                    }`}
                    style={walletAddress ? { background: "#0D7170" } : {}}
                  >
                    {walletAddress && (
                      <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                        <path d="M2 5l2.5 2.5L8 2.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className={`text-sm font-medium ${walletAddress ? "text-foreground/40 line-through" : "text-foreground"}`}>
                      Connect a wallet
                    </p>
                    <p className="text-xs text-foreground/40 mt-0.5">Freighter, xBull, Lobstr, Rabet, and more.</p>
                  </div>
                </div>

                {/* Step 2: Get testnet XLM */}
                <div className="flex gap-3 items-start">
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                    style={{ border: "2px solid rgba(0,0,0,0.15)" }}
                  />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">
                      Get testnet XLM
                    </p>
                    <p className="text-xs text-foreground/40 mt-0.5">Required for gas. Fund your wallet via Friendbot.</p>
                    <a
                      href={walletAddress ? `https://friendbot.stellar.org/?addr=${walletAddress}` : "https://friendbot.stellar.org"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium mt-1 inline-block"
                      style={{ color: "#0D7170" }}
                    >
                      {walletAddress ? "Fund this wallet →" : "Open Friendbot →"}
                    </a>
                  </div>
                </div>

                {/* Step 3: Get test USDC */}
                <div className="flex gap-3 items-start">
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                    style={(usdcBalance > 0n || mintDone) ? { background: "#0D7170" } : { border: "2px solid rgba(0,0,0,0.15)" }}
                  >
                    {(usdcBalance > 0n || mintDone) && (
                      <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                        <path d="M2 5l2.5 2.5L8 2.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className={`text-sm font-medium ${(usdcBalance > 0n || mintDone) ? "text-foreground/40 line-through" : "text-foreground"}`}>
                      Get test USDC
                    </p>
                    <p className="text-xs text-foreground/40 mt-0.5">Mint 1,000 test USDC to your wallet.</p>
                    {!(usdcBalance > 0n || mintDone) && (
                      <button
                        onClick={handleMintUsdc}
                        disabled={minting || !walletAddress}
                        className="text-xs font-medium mt-1 disabled:opacity-50 transition-colors"
                        style={{ color: "#0D7170" }}
                      >
                        {minting ? "Minting..." : "Mint USDC →"}
                      </button>
                    )}
                    {mintError && (
                      <div className="mt-1 space-y-0.5">
                        <p className="text-xs font-mono" style={{ color: "#EF4444" }}>
                          Mint is admin-gated — only the contract deployer can call this.
                        </p>
                        <p className="text-xs font-mono opacity-60" style={{ color: "#EF4444" }}>
                          Contact the team for a manual USDC transfer.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Wallet summary */}
              {walletAddress && (
                <div className="mt-4 pt-4 space-y-1" style={{ borderTop: "1px solid rgba(0,0,0,0.08)" }}>
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-foreground/40">Wallet</span>
                    <span className="text-foreground/60">{walletAddress.slice(0,6)}...{walletAddress.slice(-6)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-foreground/40">Balance</span>
                    <span className="text-foreground/60">{fmt2(usdcBalance)} USDC</span>
                  </div>
                </div>
              )}
            </div>

            {/* Active cover card — connected, has position, nothing to claim yet */}
            {walletAddress && lenderPosition !== null && claimable === 0n && (
              <ActiveCoverCard lenderPosition={lenderPosition} data={data} />
            )}

            {/* Payout card — claimable amount ready */}
            {walletAddress && claimable > 0n && (
              <div className="bg-white rounded-3xl p-6 shadow-sm border-2" style={{ borderColor: "rgba(13,113,112,0.2)" }}>
                <h4 className="text-sm font-semibold mb-1">Your payout is ready</h4>
                <p className="text-xs text-foreground/50 mb-4">A loss event was processed. You can claim your share now.</p>
                <div className="text-3xl font-mono font-bold mb-4" style={{ color: "#0D7170" }}>
                  {fmt2(claimable)} USDC
                </div>
                <button
                  onClick={handleClaim}
                  className="w-full rounded-2xl py-3 text-sm font-medium transition-all hover:opacity-90"
                  style={{ background: "#F3521B", color: "#1A1A1A" }}
                >
                  Claim payout
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ── 3. POOL AT A GLANCE ──────────────────────────── */}
        <section className="bg-white rounded-3xl p-8 shadow-sm">
          <h3 className="text-xl font-bold mb-8">Pool at a glance</h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
            {/* Underwriting capital */}
            <div
              className="rounded-2xl p-6"
              style={{ background: "rgba(13,113,112,0.05)", border: "1px solid rgba(13,113,112,0.15)" }}
            >
              <p className="text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "rgba(13,113,112,0.7)" }}>
                Underwriting capital
              </p>
              {loading ? (
                <div className="space-y-2 mt-1">
                  <div className="h-8 w-32 rounded-lg animate-pulse" style={{ background: "rgba(13,113,112,0.1)" }} />
                  <div className="h-4 w-40 rounded animate-pulse" style={{ background: "rgba(13,113,112,0.07)" }} />
                </div>
              ) : (
                <>
                  <div className="text-3xl font-bold font-mono">
                    {fmt2(uvUsdc)}
                    <span className="text-base font-normal text-foreground/40 ml-1">USDC</span>
                  </div>
                  <p className="text-sm text-foreground/50 mt-1">Capital at risk to cover losses</p>
                </>
              )}
            </div>

            {/* Protected deposits */}
            <div
              className="rounded-2xl p-6"
              style={{ background: "rgba(0,0,0,0.03)", border: "1px solid rgba(0,0,0,0.1)" }}
            >
              <p className="text-xs font-mono uppercase tracking-wider mb-2 text-foreground/40">
                Protected deposits
              </p>
              {loading ? (
                <div className="space-y-2 mt-1">
                  <div className="h-8 w-32 rounded-lg animate-pulse" style={{ background: "rgba(0,0,0,0.07)" }} />
                  <div className="h-4 w-40 rounded animate-pulse" style={{ background: "rgba(0,0,0,0.05)" }} />
                </div>
              ) : (
                <>
                  <div className="text-3xl font-bold font-mono">
                    {fmt2(pvUsdc)}
                    <span className="text-base font-normal text-foreground/40 ml-1">USDC</span>
                  </div>
                  <p className="text-sm text-foreground/50 mt-1">Total value currently covered</p>
                </>
              )}
            </div>

            {/* Est. underwriter APY */}
            <div
              className="rounded-2xl p-6"
              style={{ background: "rgba(243,82,27,0.04)", border: "1px solid rgba(243,82,27,0.15)" }}
            >
              <p className="text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "rgba(243,82,27,0.7)" }}>
                Underwriter APY
              </p>
              {loading ? (
                <div className="space-y-2 mt-1">
                  <div className="h-8 w-24 rounded-lg animate-pulse" style={{ background: "rgba(243,82,27,0.08)" }} />
                  <div className="h-4 w-40 rounded animate-pulse" style={{ background: "rgba(243,82,27,0.05)" }} />
                </div>
              ) : (
                <>
                  <div className="text-3xl font-bold font-mono" style={{ color: "#F3521B" }}>
                    {estUvApy !== null ? `${estUvApy.toFixed(2)}%` : "—"}
                  </div>
                  <p className="text-sm text-foreground/50 mt-1">From lender premiums (est.)</p>
                </>
              )}
            </div>
          </div>

          {/* Comparison bar */}
          <div className="mb-4">
            <div className="h-3 rounded-full overflow-hidden flex" style={{ background: "var(--border, #e5e7eb)" }}>
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${barPct}%`,
                  background: coverageRatio >= 100 ? "#0D7170" : "#EF4444",
                }}
              />
            </div>
            <div className="flex items-center justify-between text-xs font-mono text-foreground/40 mt-1">
              <span>0% covered</span>
              <span>100% covered</span>
            </div>
          </div>

          <div className="mt-3 flex items-start gap-2">
            <p className="text-sm font-medium" style={
              coverageRatio >= 100 ? { color: "#0D7170" }
              : coverageRatio > 0 ? { color: "#d97706" }
              : { color: "rgba(0,0,0,0.3)" }
            }>
              {coverageRatio >= 100
                ? coverageMult >= 2
                  ? `${coverageMult.toFixed(0)}x overcollateralized — pool is fully backed`
                  : `${coverageRatio.toFixed(0)}% covered — pool is well-collateralised`
                : coverageRatio > 0
                ? `${coverageRatio.toFixed(0)}% covered — underwriting capital is below protected value`
                : loading ? "" : "No data yet"
              }
            </p>
            {!loading && coverageMult >= 2 && pvFloat > 0 && (
              <span className="text-xs text-foreground/40 mt-0.5">
                ({fmt2(uvUsdc)} backing {fmt2(pvUsdc)} USDC of deposits)
              </span>
            )}
          </div>
        </section>

        {/* ── 4. ACTIVITY AND PROOF ────────────────────────── */}
        <section id="activity" className="grid lg:grid-cols-2 gap-5">
          {/* Loss history */}
          <div className="bg-white rounded-3xl p-8 shadow-sm">
            <h3 className="text-xl font-bold mb-6">Loss history</h3>

            {(data?.lossEvents.length ?? 0) === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-full mb-4" style={{ background: "rgba(43,179,176,0.1)" }}>
                  <span className="w-3 h-3 rounded-full" style={{ background: "#2BB3B0" }} />
                </span>
                <p className="text-sm font-medium text-foreground mb-2">No defaults recorded</p>
                <p className="text-xs text-foreground/40 max-w-xs leading-relaxed">
                  Loss events appear here when the exchange rate drops 10+ basis points from the last checkpoint.
                </p>
              </div>
            ) : (
              <div>
                {data!.lossEvents.map((ev) => (
                  <div
                    key={ev.index}
                    className="rounded-2xl p-5 mb-3"
                    style={{ border: "1px solid rgba(0,0,0,0.1)" }}
                  >
                    <div className="flex justify-between items-center mb-3">
                      <span className="text-sm font-semibold">Loss event #{ev.index}</span>
                      <span className="text-xs text-foreground/40 font-mono">
                        {new Date(Number(ev.timestamp) * 1000).toLocaleDateString("en-US", {
                          year: "numeric", month: "short", day: "numeric",
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-sm mb-3">
                      <span className="text-foreground/60">{fmtRate(ev.rateBefore)}</span>
                      <span className="text-foreground/30">→</span>
                      <span className="text-red">{fmtRate(ev.rateAfter)}</span>
                      <span
                        className="ml-auto text-xs px-2 py-0.5 rounded-full font-mono"
                        style={{ background: "rgba(239,68,68,0.1)", color: "#EF4444" }}
                      >
                        -{((Number(ev.rateBefore - ev.rateAfter) / Number(ev.rateBefore)) * 100).toFixed(2)}%
                      </span>
                    </div>
                    <a
                      href={`https://stellar.expert/explorer/testnet/contract/${CONTRACTS.MARKET}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono transition-colors hover:underline"
                      style={{ color: "#0D7170" }}
                    >
                      View on Stellar Expert →
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Contract addresses */}
          <div className="bg-white rounded-3xl p-8 shadow-sm">
            <h3 className="text-xl font-bold mb-2">Contract addresses</h3>
            <p className="text-sm text-foreground/50 mb-6">
              All logic lives on-chain. Verify anything on Stellar Expert.
            </p>

            {visibleContractKeys.map((key) => {
              const addr = CONTRACTS[key];
              return (
                <div
                  key={key}
                  className="rounded-2xl p-4 mb-2 flex items-center gap-3"
                  style={{ background: "rgba(0,0,0,0.03)", border: "1px solid rgba(0,0,0,0.1)" }}
                >
                  <span className="text-xs font-semibold text-foreground/60 w-20 shrink-0 lowercase">{key}</span>
                  <a
                    href={`https://stellar.expert/explorer/testnet/contract/${addr}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs text-foreground/40 flex-1 truncate hover:text-teal transition-colors"
                  >
                    {addr}
                  </a>
                  <CopyBtn text={addr} />
                </div>
              );
            })}

            <button
              onClick={() => setShowAllContracts((v) => !v)}
              className="text-xs font-mono text-foreground/40 hover:text-teal transition-colors mt-2"
            >
              {showAllContracts ? "Show fewer ↑" : "Show all 6 contracts ↓"}
            </button>
          </div>
        </section>

        {/* ── 5. DEMO ──────────────────────────────────────── */}
        <section id="demo" className="bg-white rounded-3xl p-8 shadow-sm">
          <div className="grid lg:grid-cols-[1fr_auto] gap-8 items-start mb-8">
            <div>
              <p className="text-xs font-mono uppercase tracking-wider mb-2 text-foreground/40">Testnet</p>
              <h3 className="text-2xl font-bold mb-3">Try the demo</h3>
              <p className="text-base text-foreground/60 mb-6">
                Deposit, then simulate a pool write-off, then claim your payout. All on testnet — no real funds.
              </p>
              <p className="text-xs font-mono text-foreground/30">
                simulate_default is admin-only on the demo pool. The trigger and process steps are public — any wallet can call them.
              </p>
            </div>
            <div className="lg:min-w-[320px]">
              <SimulateDefaultButton
                walletAddress={walletAddress}
                onConnect={handleConnect}
                onDone={refresh}
                sign={sign}
              />
            </div>
          </div>

          {/* On-chain proof */}
          <div className="border-t border-foreground/8 pt-7">
            <p className="text-xs font-mono uppercase tracking-wider mb-4 text-foreground/40">On-chain proof</p>
            <p className="text-sm text-foreground/50 mb-4">
              The full 7-step flow was run on Testnet. Every transaction is verifiable on Stellar Expert.
            </p>
            <div className="space-y-2">
              {DEMO_TXS.map((tx, i) => (
                <div
                  key={tx.hash}
                  className="rounded-xl px-4 py-3 flex items-center gap-3"
                  style={{ background: "rgba(0,0,0,0.025)", border: "1px solid rgba(0,0,0,0.07)" }}
                >
                  <span className="text-xs font-mono text-foreground/30 w-4 shrink-0">{i + 1}</span>
                  <span className="text-xs text-foreground/60 flex-1">{tx.label}</span>
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${tx.hash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-mono shrink-0 transition-colors hover:underline"
                    style={{ color: "#0D7170" }}
                  >
                    {tx.hash.slice(0, 8)}…{tx.hash.slice(-6)} →
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

      </main>

      <footer className="border-t border-foreground/10 py-6 text-center">
        <span className="text-xs font-mono text-foreground/30">
          Stellar Hacks: Full Orbit &nbsp;&bull;&nbsp; Testnet only &nbsp;&bull;&nbsp; No real funds at risk
        </span>
      </footer>
    </div>
  );
}
