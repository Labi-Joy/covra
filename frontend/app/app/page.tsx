"use client";

import { useEffect, useState, useCallback, useRef } from "react";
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
  pvault: VaultState & { totalBTokens: bigint; nextLossIndex: number };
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

// ── Utilities ────────────────────────────────────────────────────────────────

function fmt2(raw: bigint): string {
  return (Number(raw) / 10_000_000).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtRate(raw: bigint): string {
  return (Number(raw) / 1e12).toFixed(4);
}

// ── Shared UI primitives ─────────────────────────────────────────────────────

function ScrollFade({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const [vis, setVis] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVis(true); }, { threshold: 0.08 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={ref} className={className} style={{
      opacity: vis ? 1 : 0,
      transform: vis ? "none" : "translateY(28px)",
      transition: `opacity 0.7s cubic-bezier(0.22,1,0.36,1) ${delay}ms, transform 0.7s cubic-bezier(0.22,1,0.36,1) ${delay}ms`,
    }}>
      {children}
    </div>
  );
}

function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <div className={`inline-flex items-center gap-3 text-sm font-mono mb-6 ${light ? "" : "text-foreground/50"}`}
      style={light ? { color: "rgba(250,250,248,0.4)" } : {}}>
      <span className="w-8 h-px" style={{ background: light ? "rgba(250,250,248,0.25)" : "rgba(0,0,0,0.25)" }} />
      {children}
    </div>
  );
}

function CopyBtn({ text, light = false }: { text: string; light?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); }}
      className="p-1.5 transition-all shrink-0"
      style={{ color: light ? "rgba(250,250,248,0.3)" : "rgba(0,0,0,0.3)" }}
    >
      {copied
        ? <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M2 7l3 3 6-6" stroke={light ? "#2BB3B0" : "#0D7170"} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
        : <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><rect x="4" y="4" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.2"/><path d="M9 4V2.5A1.5 1.5 0 007.5 1h-5A1.5 1.5 0 001 2.5v5A1.5 1.5 0 002.5 9H4" stroke="currentColor" strokeWidth="1.2"/></svg>
      }
    </button>
  );
}

// ── ASCII Sphere (adapted from landing) ──────────────────────────────────────

function AsciiSphere() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const chars = "░▒▓█▀▄▌▐│─┤├┴┬╭╮╰╯·+×";
    let time = 0;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    };
    resize();
    window.addEventListener("resize", resize);
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
      const cx = rect.width / 2, cy = rect.height / 2;
      const radius = Math.min(rect.width, rect.height) * 0.44;
      ctx.font = "11px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const pts: { x: number; y: number; z: number; char: string; teal: boolean }[] = [];
      for (let phi = 0; phi < Math.PI * 2; phi += 0.14) {
        for (let theta = 0; theta < Math.PI; theta += 0.14) {
          const x = Math.sin(theta) * Math.cos(phi + time * 0.5);
          const y = Math.sin(theta) * Math.sin(phi + time * 0.5);
          const z = Math.cos(theta);
          const ry = time * 0.3;
          const nx = x * Math.cos(ry) - z * Math.sin(ry);
          const nz = x * Math.sin(ry) + z * Math.cos(ry);
          const rx = time * 0.2;
          const ny = y * Math.cos(rx) - nz * Math.sin(rx);
          const fz = y * Math.sin(rx) + nz * Math.cos(rx);
          const depth = (fz + 1) / 2;
          pts.push({ x: cx + nx * radius, y: cy + ny * radius, z: fz, char: chars[Math.floor(depth * (chars.length - 1))], teal: phi < Math.PI * 0.65 });
        }
      }
      pts.sort((a, b) => a.z - b.z);
      pts.forEach((pt) => {
        const alpha = 0.1 + (pt.z + 1) * 0.4;
        ctx.fillStyle = pt.teal ? `rgba(13,113,112,${alpha})` : `rgba(243,82,27,${Math.min(alpha * 0.7, 0.55)})`;
        ctx.fillText(pt.char, pt.x, pt.y);
      });
      time += 0.018;
      frameRef.current = requestAnimationFrame(render);
    };
    render();
    return () => { window.removeEventListener("resize", resize); cancelAnimationFrame(frameRef.current); };
  }, []);
  return <canvas ref={canvasRef} className="w-full h-full block" />;
}

// ── Rate sparkline (light bg) ─────────────────────────────────────────────────

function RateSparkline({ checkpointRate, bRate }: { checkpointRate: bigint; bRate: bigint }) {
  const W = 280, H = 80;
  const cp = Number(checkpointRate), br = Number(bRate);
  const isDown = br < cp;
  const minVal = Math.min(br, cp) * 0.998, maxVal = cp * 1.001, range = maxVal - minVal || 1;
  const toY = (v: number) => H - 8 - ((v - minVal) / range) * (H - 16);
  const pts: [number, number][] = isDown
    ? [[0, toY(cp)],[W*.2, toY(cp)],[W*.45, toY(cp)],[W*.6, toY(cp)],[W*.72, toY(cp*.995+br*.005)],[W*.85, toY(cp*.97+br*.03)],[W, toY(br)]]
    : [[0, toY(cp)],[W*.33, toY(cp)],[W*.66, toY(cp)],[W, toY(cp)]];
  const lineD = pts.map(([x,y],i) => `${i===0?"M":"L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const areaD = `${lineD} L${W},${H} L0,${H} Z`;
  const col = isDown ? "#EF4444" : "#0D7170";
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="w-full">
      <defs>
        <linearGradient id="sg2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={col} stopOpacity=".18"/>
          <stop offset="100%" stopColor={col} stopOpacity="0"/>
        </linearGradient>
      </defs>
      <line x1="0" y1={toY(cp)} x2={W} y2={toY(cp)} stroke="rgba(0,0,0,0.1)" strokeWidth={1} strokeDasharray="4 3"/>
      <path d={areaD} fill="url(#sg2)"/>
      <path d={lineD} fill="none" stroke={col} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx={pts[pts.length-1][0]} cy={pts[pts.length-1][1]} r={3} fill={col}/>
    </svg>
  );
}

// ── Active cover card ─────────────────────────────────────────────────────────

function ActiveCoverCard({ lenderPosition, data }: { lenderPosition: LenderPosition; data: ChainData | null }) {
  const expiryTs = Number(lenderPosition.coverExpiry);
  const daysLeft = Math.max(0, Math.ceil((expiryTs - Date.now() / 1000) / 86400));
  const expiryLabel = new Date(expiryTs * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const lenderBTokens = data && data.pvault.totalShares > 0n
    ? lenderPosition.shares * data.pvault.totalBTokens / data.pvault.totalShares
    : 0n;
  const coveredUsdc = data && lenderBTokens > 0n ? lenderBTokens * data.bRate / 1_000_000_000_000n : 0n;

  return (
    <div className="border border-teal/20 p-6" style={{ background: "rgba(13,113,112,0.03)" }}>
      <div className="flex items-center gap-2 mb-4">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: "#0D7170" }} />
          <span className="relative inline-flex rounded-full h-2 w-2" style={{ background: "#0D7170" }} />
        </span>
        <span className="text-xs font-mono text-foreground/50">Cover active</span>
      </div>
      <p className="text-lg font-bold mb-4">Your deposit is covered</p>
      <div className="space-y-3 text-sm font-mono">
        {coveredUsdc > 0n && (
          <div className="flex justify-between border-b border-foreground/8 pb-3">
            <span className="text-foreground/40">Amount covered</span>
            <span className="text-foreground/70">{fmt2(coveredUsdc)} USDC</span>
          </div>
        )}
        <div className="flex justify-between border-b border-foreground/8 pb-3">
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

// ── Demo sequence button ──────────────────────────────────────────────────────

function SimulateDefaultButton({ walletAddress, onConnect, onDone, sign }: {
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
      const step = SIM_STEPS.find(s => s.key === key);
      setStep(key, "loading");
      try { await fn(); setStep(key, "success"); }
      catch (e) {
        setStep(key, "error", e instanceof Error ? e.message : "Failed");
        if (!step?.adminOnly) { setRunning(false); return; }
        // admin-only steps are expected to fail for non-deployer wallets -- continue
      }
    }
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
      <button onClick={onConnect}
        className="inline-flex items-center gap-2 px-8 h-14 rounded-full border text-base font-medium transition-all hover:border-foreground/40"
        style={{ borderColor: "rgba(250,250,248,0.2)", color: "rgba(250,250,248,0.75)" }}>
        Connect wallet to run demo
      </button>
    );
  }

  const allDone = Object.values(stepStatuses).every((s) => s === "success");
  const anyError = Object.values(stepStatuses).some((s) => s === "error");

  return (
    <div className="space-y-4">
      <div className="text-xs font-mono px-4 py-3 leading-relaxed" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.15)", color: "#d97706" }}>
        <span className="font-semibold">Step 2 is admin-only.</span> <code>simulate_default</code> can only be called by the deployer. Steps 1, 3, 4 are permissionless.
      </div>

      <button onClick={runFlow} disabled={running || allDone}
        className="inline-flex items-center gap-2 px-8 h-14 rounded-full text-base font-medium transition-all disabled:opacity-50"
        style={allDone
          ? { background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.3)", color: "#10B981" }
          : { background: "rgba(250,250,248,0.08)", border: "1px solid rgba(250,250,248,0.2)", color: "#FAFAF8" }
        }>
        {running ? "Running…" : allDone ? "✓ Sequence complete" : "Run demo sequence →"}
      </button>

      <div className="space-y-px">
        {SIM_STEPS.map((step, i) => {
          const st = stepStatuses[step.key];
          const err = stepErrors[step.key];
          return (
            <div key={step.key} className="py-4 border-b transition-all" style={{ borderColor: "rgba(250,250,248,0.08)" }}>
              <div className="flex items-center gap-4">
                <span className="font-mono text-sm shrink-0 w-5" style={{ color: "rgba(250,250,248,0.2)" }}>{i + 1}</span>
                <div className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors" style={{
                  borderColor: st === "success" ? "#10B981" : st === "error" ? "#EF4444" : st === "loading" ? "#2BB3B0" : "rgba(250,250,248,0.2)",
                  background: st === "success" ? "rgba(16,185,129,0.1)" : st === "error" ? "rgba(239,68,68,0.1)" : st === "loading" ? "rgba(43,179,176,0.1)" : "transparent",
                }}>
                  {st === "success" ? <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 5l2.5 2.5L8 2.5" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                   : st === "error" ? <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 2l6 6M8 2L2 8" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round"/></svg>
                   : st === "loading" ? <svg className="animate-spin" width="10" height="10" viewBox="0 0 10 10" fill="none"><circle cx="5" cy="5" r="4" stroke="#2BB3B0" strokeWidth="1.5" strokeDasharray="6 6"/></svg>
                   : null}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium" style={{ color: st === "success" ? "#10B981" : st === "error" ? "#EF4444" : st === "loading" ? "#2BB3B0" : "rgba(250,250,248,0.75)" }}>
                      {step.label}
                    </span>
                    {step.adminOnly && (
                      <span className="text-xs font-mono px-1.5 py-0.5" style={{ background: "rgba(217,119,6,0.15)", color: "#d97706" }}>admin</span>
                    )}
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: "rgba(250,250,248,0.3)" }}>{step.note}</p>
                </div>
              </div>
              {err && (
                <div className="mt-3 ml-9 p-3 text-xs font-mono break-all leading-relaxed" style={{ background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.15)" }}>
                  {err}
                  {step.adminOnly && <span className="block mt-1 not-italic font-sans" style={{ color: "rgba(250,250,248,0.3)" }}>Expected — this step requires the deployer wallet.</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {anyError && (
        <p className="text-xs font-mono" style={{ color: "rgba(250,250,248,0.3)" }}>
          Steps 1, 3, 4 are permissionless. Step 2 fails unless you are the deployer.
        </p>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function AppPage() {
  const [data, setData] = useState<ChainData | null>(null);
  const [loading, setLoading] = useState(true);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [usdcBalance, setUsdcBalance] = useState<bigint>(0n);
  const [claimable, setClaimable] = useState<bigint>(0n);
  const [tab, setTab] = useState<"protect" | "underwrite">("protect");
  const [depositInput, setDepositInput] = useState("");
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositTxHash, setDepositTxHash] = useState<string | null>(null);
  const [depositError, setDepositError] = useState<string | null>(null);
  const [lenderPosition, setLenderPosition] = useState<LenderPosition | null>(null);
  const [showAllContracts, setShowAllContracts] = useState(false);
  const [chainError, setChainError] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [minting, setMinting] = useState(false);
  const [mintError, setMintError] = useState<string | null>(null);
  const [poking, setPoking] = useState(false);
  const [pokeError, setPokeError] = useState<string | null>(null);
  const [pokeDone, setPokeDone] = useState(false);
  const [mintDone, setMintDone] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [marketData, uvault, pvault] = await Promise.all([fetchMarketData(), fetchUVaultState(), fetchPVaultState()]);
      setData({ ...marketData, uvault, pvault });
    } catch (e) {
      setChainError(e instanceof Error ? e.message : "Chain fetch failed");
    } finally { setLoading(false); }
  }, []);

  const refreshWallet = useCallback(async (address: string) => {
    const [bal, pos] = await Promise.all([fetchUsdcBalance(address), fetchLenderPosition(address)]);
    setUsdcBalance(bal);
    setLenderPosition(pos);
    setClaimable(pos?.claimable ?? 0n);
  }, []);

  useEffect(() => {
    refresh();
    getWalletAddress().then((addr) => { if (addr) { setWalletAddress(addr); refreshWallet(addr); } });
  }, [refresh, refreshWallet]);

  async function handleConnect() {
    setConnectError(null);
    const addr = await connectWallet();
    if (addr) { setWalletAddress(addr); refreshWallet(addr); }
    else setConnectError("Connection failed or cancelled. Make sure your wallet is on Testnet.");
  }

  const sign = useCallback((xdr: string) => signTx(xdr, "TESTNET"), []);

  async function handleDeposit() {
    if (!walletAddress || depositAmountRaw === 0n) return;
    setDepositLoading(true); setDepositError(null); setDepositTxHash(null);
    try {
      if (tab === "protect") await depositToPVault(walletAddress, depositAmountRaw, sign);
      else await depositToUVault(walletAddress, depositAmountRaw, sign);
      setDepositTxHash("submitted"); setDepositInput("");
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
    }
    finally { setDepositLoading(false); }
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
    setMinting(true); setMintError(null); setMintDone(false);
    try { await mintTestUsdc(walletAddress, sign); await refreshWallet(walletAddress); setMintDone(true); }
    catch { setMintError("mint-failed"); }
    finally { setMinting(false); }
  }

  async function handlePoke() {
    if (!walletAddress) return;
    setPoking(true); setPokeError(null); setPokeDone(false);
    try { await pokeMarket(walletAddress, sign); await refresh(); setPokeDone(true); }
    catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("cancelled") || msg.includes("rejected"))
        setPokeError("Cancelled in wallet.");
      else if (msg.includes("timed out"))
        setPokeError("Timed out -- try again.");
      else
        setPokeError("Could not update checkpoint. Try again.");
    }
    finally { setPoking(false); }
  }

  // Computed
  const depositAmountRaw = (() => { const n = parseFloat(depositInput); return !isNaN(n) && n > 0 ? BigInt(Math.floor(n * 10_000_000)) : 0n; })();
  const rateFloat      = data ? Number(data.bRate) / 1e12 : 0;
  const cpFloat        = data ? Number(data.marketState.checkpointRate) / 1e12 : 0;
  const rateChangeBps  = cpFloat > 0 ? Math.round((rateFloat - cpFloat) / cpFloat * 10_000) : 0;
  const isLoss         = (data?.lossEvents.length ?? 0) > 0;
  const uvUsdc         = data?.uvault.totalAssets ?? 0n;
  const pvUsdc         = data && data.pvault.totalBTokens > 0n && data.bRate > 0n ? (data.pvault.totalBTokens * data.bRate) / BigInt("1000000000000") : 0n;
  const uvFloat        = Number(uvUsdc) / 10_000_000;
  const pvFloat        = Number(pvUsdc) / 10_000_000;
  const coverageMult   = pvFloat > 0 ? uvFloat / pvFloat : 0;
  const estUvApy       = uvFloat > 0 && pvFloat > 0 ? (pvFloat * 0.03 / uvFloat) * 100 : null;
  const barPct         = pvFloat > 0 ? Math.min(uvFloat / pvFloat * 100, 100) : 0;
  const primaryContractKeys   = ["MARKET", "PVAULT", "UVAULT"] as const;
  const secondaryContractKeys = ["DEMO_POOL", "REGISTRY", "USDC"] as const;
  const allContractKeys       = [...primaryContractKeys, ...secondaryContractKeys] as const;
  const visibleContractKeys   = showAllContracts ? allContractKeys : primaryContractKeys;

  return (
    <div className="relative min-h-screen overflow-x-hidden noise-overlay">
      <AppNav
        walletAddress={walletAddress}
        usdcBalance={usdcBalance}
        onConnect={handleConnect}
        onDisconnect={() => { setWalletAddress(null); setUsdcBalance(0n); setLenderPosition(null); setClaimable(0n); }}
      />

      {/* ── DASHBOARD ───────────────────────────────────────── */}
      <section id="hero" className="relative pt-32 pb-12 lg:pt-36 border-b border-foreground/8">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">

          {/* Top bar */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono uppercase tracking-wider text-foreground/35">Dashboard</span>
              <span className="w-px h-3 bg-foreground/15" />
              <span className={`inline-flex items-center gap-1.5 text-xs font-mono px-2.5 py-1 rounded-full border ${isLoss ? "border-red/20 bg-red/5" : "border-green/20 bg-green/5"}`}
                style={{ color: isLoss ? "#EF4444" : "#10B981" }}>
                <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${isLoss ? "bg-red" : "bg-green"}`} />
                {loading ? "Loading…" : isLoss ? "Loss recorded" : "Pool healthy"}
              </span>
            </div>
            {chainError && (
              <div className="text-xs font-mono flex items-center gap-2" style={{ color: "#EF4444" }}>
                Could not reach testnet
                <button onClick={refresh} className="underline opacity-60 hover:opacity-100">Retry</button>
              </div>
            )}
          </div>

          {/* Loss alert banner */}
          {isLoss && !loading && (
            <div className="mb-6 p-4 border border-red/20 flex flex-wrap items-center justify-between gap-4" style={{ background: "rgba(239,68,68,0.04)" }}>
              <div className="flex items-start gap-3">
                <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 animate-pulse bg-red" />
                <div>
                  <p className="text-sm font-medium" style={{ color: "#EF4444" }}>A loss event has been recorded</p>
                  <p className="text-xs text-foreground/45 mt-0.5">A pool write-off was detected. Covered lenders are eligible for a proportional payout from underwriting capital.</p>
                </div>
              </div>
              {claimable > 0n && (
                <button onClick={handleClaim}
                  className="shrink-0 px-5 py-2 text-sm font-medium rounded-full hover:opacity-90 transition-all"
                  style={{ background: "#F3521B", color: "#1A1A1A" }}>
                  Claim {fmt2(claimable)} USDC →
                </button>
              )}
            </div>
          )}

          {/* Stat cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {([
              {
                label: "b_rate",
                value: loading ? "—" : fmtRate(data?.bRate ?? 0n),
                sub: loading ? "" : `ckpt ${fmtRate(data?.marketState.checkpointRate ?? 0n)}`,
                valueColor: rateChangeBps < 0 ? "#EF4444" : undefined,
                badge: (!loading && data) ? { label: `${rateChangeBps > 0 ? "+" : ""}${rateChangeBps} bps`, color: rateChangeBps < 0 ? "#EF4444" : "#0D7170", bg: rateChangeBps < 0 ? "rgba(239,68,68,0.1)" : "rgba(13,113,112,0.1)" } : null,
              },
              {
                label: "Protected deposits",
                value: loading ? "—" : fmt2(pvUsdc),
                sub: "USDC covered",
                valueColor: undefined,
                badge: null,
              },
              {
                label: "Underwriting capital",
                value: loading ? "—" : fmt2(uvUsdc),
                sub: "USDC backstop",
                valueColor: "#0D7170" as string | undefined,
                badge: null,
              },
              {
                label: "Loss events",
                value: loading ? "—" : String(data?.marketState.lossCount ?? 0),
                sub: "recorded",
                valueColor: (data?.marketState.lossCount ?? 0) > 0 ? "#EF4444" : undefined,
                badge: null,
              },
            ] as { label: string; value: string; sub: string; valueColor: string | undefined; badge: { label: string; color: string; bg: string } | null }[]).map((s) => (
              <div key={s.label} className="border border-foreground/8 p-5" style={{ background: "var(--background)" }}>
                <p className="text-xs font-mono text-foreground/35 mb-3">{s.label}</p>
                <p className="text-xl lg:text-2xl font-bold font-mono tracking-tight mb-1" style={s.valueColor ? { color: s.valueColor } : {}}>{s.value}</p>
                <div className="flex items-center gap-2">
                  <p className="text-xs font-mono text-foreground/25">{s.sub}</p>
                  {s.badge && (
                    <span className="text-xs font-mono px-1.5 py-0.5 rounded-full" style={{ background: s.badge.bg, color: s.badge.color }}>{s.badge.label}</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* b_rate sparkline */}
          {!loading && data && (
            <div className="border border-foreground/8 px-5 py-3 mb-6 flex items-center gap-4" style={{ background: "var(--background)" }}>
              <span className="text-xs font-mono text-foreground/35 shrink-0">b_rate trend</span>
              <div className="flex-1 min-w-0" style={{ maxHeight: "50px" }}>
                <RateSparkline checkpointRate={data.marketState.checkpointRate} bRate={data.bRate} />
              </div>
              <span className="text-xs font-mono text-foreground/25 shrink-0">ckpt {fmtRate(data.marketState.checkpointRate)}</span>
            </div>
          )}

          {/* User position / connect prompt */}
          <div className="grid lg:grid-cols-[1fr_auto] gap-4 items-start">
            <div>
              {!walletAddress ? (
                <div className="border border-foreground/10 p-5 flex items-center justify-between gap-4" style={{ background: "rgba(0,0,0,0.015)" }}>
                  <div>
                    <p className="text-sm font-medium mb-0.5">Connect your wallet to see your position</p>
                    <p className="text-xs text-foreground/40">Deposit for cover, underwrite the pool, or claim a payout.</p>
                  </div>
                  <button onClick={handleConnect}
                    className="shrink-0 px-5 py-2 text-sm font-medium rounded-full border border-foreground/20 hover:border-teal/50 hover:text-teal transition-all">
                    Connect wallet
                  </button>
                </div>
              ) : lenderPosition !== null && claimable === 0n ? (
                <ActiveCoverCard lenderPosition={lenderPosition} data={data} />
              ) : claimable > 0n ? (
                <div className="border-2 border-teal/30 p-5 flex items-center justify-between gap-4" style={{ background: "rgba(13,113,112,0.04)" }}>
                  <div>
                    <p className="text-xs font-mono text-foreground/50 mb-1">Your payout is ready</p>
                    <p className="text-2xl font-bold font-mono" style={{ color: "#0D7170" }}>{fmt2(claimable)} USDC</p>
                  </div>
                  <button onClick={handleClaim}
                    className="shrink-0 px-5 py-2 text-sm font-medium rounded-full hover:opacity-90 transition-all"
                    style={{ background: "#F3521B", color: "#1A1A1A" }}>
                    Claim payout →
                  </button>
                </div>
              ) : (
                <div className="border border-foreground/8 p-5" style={{ background: "rgba(0,0,0,0.015)" }}>
                  <p className="text-xs font-mono text-foreground/35 mb-1">Your position</p>
                  <p className="text-sm text-foreground/45">No active cover. Deposit to get protected.</p>
                </div>
              )}
            </div>

            {/* Quick actions */}
            <div className="flex flex-wrap lg:flex-col gap-2">
              <a href="#deposit"
                className="inline-flex items-center justify-center gap-2 px-5 h-10 rounded-full text-sm font-medium transition-all hover:opacity-90"
                style={{ background: "#0D7170", color: "#FAFAF8" }}>
                {isLoss ? "Deposit for next epoch" : "Get covered"} →
              </a>
              <a href="#simulate"
                className="inline-flex items-center justify-center h-10 px-5 rounded-full text-sm border border-foreground/20 transition-all hover:border-foreground/40 text-foreground/70 hover:text-foreground">
                Simulate a default
              </a>
            </div>
          </div>

          {connectError && <p className="mt-4 text-xs font-mono text-red">{connectError}</p>}
        </div>
      </section>

      {/* ── GET COVERED ────────────────────────────────────── */}
      <section id="deposit" className="relative py-24 lg:py-32 border-t border-foreground/10" style={{ background: "rgba(13,113,112,0.02)" }}>
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">

          <ScrollFade>
            <Eyebrow>Deposit</Eyebrow>
            <h2 className="text-4xl lg:text-6xl font-bold tracking-tight mb-16">
              {tab === "protect" ? "Get covered." : "Underwrite."}
            </h2>
          </ScrollFade>

          <div className="grid lg:grid-cols-[1fr_400px] gap-16 lg:gap-24 items-start">

            {/* Left: deposit form */}
            <ScrollFade delay={80}>
              {/* Tab switcher */}
              <div className="flex gap-2 mb-10">
                {(["protect", "underwrite"] as const).map((t) => (
                  <button key={t} onClick={() => setTab(t)}
                    className={`px-6 py-2.5 text-sm font-medium rounded-full transition-all border ${
                      tab === t
                        ? "border-teal bg-teal text-background"
                        : "border-foreground/20 text-foreground/55 hover:text-foreground hover:border-foreground/40"
                    }`}>
                    {t === "protect" ? "Covered deposit" : "Underwrite"}
                  </button>
                ))}
              </div>

              {/* Amount input area */}
              <div className="border border-foreground/10 p-6 mb-6" style={{ background: "var(--background)" }}>
                <div className="flex items-center justify-between mb-5">
                  <label className="text-xs font-mono uppercase tracking-wider text-foreground/35">Amount</label>
                  <span className="text-xs font-mono px-2 py-1 rounded-full" style={{ background: "rgba(13,113,112,0.08)", color: "#0D7170" }}>
                    {tab === "protect" ? "3% annual · 7-day cover" : "Earn 3% annual premium"}
                  </span>
                </div>
                <div className="relative mb-5 border-b border-foreground/8 pb-4">
                  <input
                    type="number" min="0" value={depositInput}
                    onChange={(e) => setDepositInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full text-5xl font-bold bg-transparent pb-1 pr-24 focus:outline-none transition-colors"
                    style={{ color: depositInput ? "var(--foreground)" : "rgba(0,0,0,0.1)" }}
                  />
                  <span className="absolute right-0 bottom-5 text-sm font-mono text-foreground/30">USDC</span>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {["100", "500", "1000"].map((amt) => (
                    <button key={amt} onClick={() => setDepositInput(amt)}
                      className="px-4 py-1.5 text-xs font-mono rounded-full border border-foreground/12 text-foreground/45 hover:border-teal/50 hover:text-teal transition-all">
                      {amt} USDC
                    </button>
                  ))}
                  {walletAddress && usdcBalance > 0n && (
                    <button onClick={() => setDepositInput((Number(usdcBalance) / 10_000_000).toString())}
                      className="px-4 py-1.5 text-xs font-mono rounded-full border border-foreground/12 text-foreground/45 hover:border-teal/50 hover:text-teal transition-all">
                      Max ({fmt2(usdcBalance)})
                    </button>
                  )}
                </div>
              </div>

              {/* Summary */}
              {depositAmountRaw > 0n && (
                <div className="border border-foreground/8 p-6 mb-6 space-y-4 text-sm font-mono" style={{ background: "rgba(0,0,0,0.015)" }}>
                  {tab === "protect" ? (
                    <>
                      <div className="flex justify-between border-b border-foreground/8 pb-4">
                        <span className="text-foreground/40">Cover window</span>
                        <span>7 days</span>
                      </div>
                      <div className="flex justify-between border-b border-foreground/8 pb-4">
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
                        <div className="flex justify-between border-b border-foreground/8 pb-4">
                          <span className="text-foreground/40">Est. current APY</span>
                          <span style={{ color: "#0D7170" }}>{estUvApy.toFixed(2)}%</span>
                        </div>
                      )}
                      <div className="flex justify-between border-b border-foreground/8 pb-4">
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

              {/* Poke banner -- shown when b_rate is below checkpoint (market restricted) */}
              {walletAddress && data && rateChangeBps < 0 && (
                <div className="mb-6 p-4 border text-sm font-mono" style={{ background: "rgba(245,158,11,0.06)", borderColor: "rgba(245,158,11,0.2)", color: "#d97706" }}>
                  <p className="font-semibold mb-1">Market is restricted</p>
                  <p className="text-xs mb-3" style={{ color: "rgba(217,119,6,0.7)" }}>
                    The b_rate is below the last checkpoint. New deposits are blocked until the checkpoint is updated.
                  </p>
                  <button
                    onClick={handlePoke}
                    disabled={poking || pokeDone}
                    className="px-4 py-1.5 text-xs font-medium border transition-all disabled:opacity-50"
                    style={{ borderColor: "rgba(245,158,11,0.4)", color: "#d97706" }}>
                    {poking ? "Poking…" : pokeDone ? "✓ Checkpoint updated — try depositing now" : "Poke checkpoint →"}
                  </button>
                  {pokeError && <p className="mt-2 text-xs" style={{ color: "#EF4444" }}>{pokeError}</p>}
                </div>
              )}

              {/* CTA */}
              <button
                onClick={!walletAddress ? handleConnect : depositAmountRaw > 0n && !depositLoading ? handleDeposit : undefined}
                disabled={!!walletAddress && (depositAmountRaw === 0n || depositLoading)}
                className="w-full flex items-center justify-center gap-2 h-14 text-base font-medium transition-all disabled:opacity-40 group mb-10 hover:opacity-90"
                style={{ background: "#F3521B", color: "#1A1A1A" }}>
                {!walletAddress ? "Connect wallet to continue"
                  : depositLoading ? "Submitting…"
                  : depositAmountRaw === 0n ? "Enter an amount"
                  : tab === "protect" ? "Deposit and get covered"
                  : "Deposit to underwrite"}
                {!depositLoading && walletAddress && depositAmountRaw > 0n && (
                  <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" viewBox="0 0 16 16" fill="none">
                    <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </button>

              {depositError && <p className="mb-6 text-sm font-mono text-red">{depositError}</p>}
              {depositTxHash && <p className="mb-6 text-sm font-mono" style={{ color: "#0D7170" }}>Transaction submitted successfully.</p>}

              {/* Live pool state */}
              <div className="border-t border-foreground/10 pt-8">
                <p className="text-xs font-mono uppercase tracking-wider text-foreground/35 mb-5">Pool state</p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Covered deposits", value: loading ? "—" : `${fmt2(pvUsdc)} USDC`, accent: false },
                    { label: "Underwriting capital", value: loading ? "—" : `${fmt2(uvUsdc)} USDC`, accent: true },
                    { label: "Coverage ratio", value: loading ? "—" : coverageMult >= 1 ? `${coverageMult.toFixed(2)}x` : `${barPct.toFixed(0)}%`, accent: true },
                    { label: "Loss events", value: loading ? "—" : String(data?.marketState.lossCount ?? 0), accent: false },
                  ].map((s) => (
                    <div key={s.label} className="px-5 py-4 border border-foreground/8" style={{ background: "var(--background)" }}>
                      <p className="text-xs font-mono text-foreground/35 mb-2">{s.label}</p>
                      <p className="text-sm font-bold font-mono" style={s.accent ? { color: "#0D7170" } : {}}>{s.value}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4">
                  <div className="h-1 rounded-full overflow-hidden mb-2" style={{ background: "rgba(0,0,0,0.06)" }}>
                    <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${barPct}%`, background: "#0D7170" }} />
                  </div>
                  <p className="text-xs font-mono text-foreground/30">
                    {!loading && coverageMult >= 1
                      ? `Pool is ${coverageMult.toFixed(1)}x overcollateralized`
                      : !loading && pvFloat > 0
                      ? `${barPct.toFixed(0)}% of lender deposits are backed`
                      : "Loading pool state…"}
                  </p>
                </div>
              </div>
            </ScrollFade>

            {/* Right: what you get + setup + cover status */}
            <ScrollFade delay={160}>
              <div className="space-y-8">

                {/* What you get */}
                <div className="border border-foreground/10 p-6" style={{ background: tab === "protect" ? "rgba(13,113,112,0.03)" : "rgba(243,82,27,0.03)" }}>
                  <p className="text-xs font-mono uppercase tracking-wider text-foreground/40 mb-5">
                    {tab === "protect" ? "What you get" : "How it works"}
                  </p>
                  <ul className="space-y-3">
                    {(tab === "protect" ? [
                      { text: "7-day rolling cover window", accent: "#0D7170" },
                      { text: "On-chain payout — no claim form, no committee", accent: "#0D7170" },
                      { text: "Pro-rata on any b_rate write-down of 10+ bps", accent: "#0D7170" },
                      { text: "Exit any time outside an active loss event", accent: "#0D7170" },
                    ] : [
                      { text: "Earn 3% annual premium from covered lenders", accent: "#F3521B" },
                      { text: "Capital absorbs up to 90% of lender loss on default", accent: "#F3521B" },
                      { text: "Withdraw when pool signals are clear", accent: "#F3521B" },
                      { text: "APY rises as more lenders deposit for cover", accent: "#F3521B" },
                    ]).map((f) => (
                      <li key={f.text} className="flex items-start gap-3 text-sm">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: f.accent }} />
                        <span className="text-foreground/55 leading-relaxed">{f.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Setup checklist */}
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-foreground/40 mb-6">Setup</p>
                  <div className="space-y-6">
                    {/* Step 1 */}
                    <div className="flex gap-4 items-start pb-6 border-b border-foreground/8">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${walletAddress ? "" : "border border-foreground/20"}`}
                        style={walletAddress ? { background: "#0D7170" } : {}}>
                        {walletAddress && <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 5l2.5 2.5L8 2.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                      </div>
                      <div className="flex-1">
                        <p className={`text-sm font-medium mb-1 ${walletAddress ? "text-foreground/30 line-through" : ""}`}>Connect a wallet</p>
                        <p className="text-xs text-foreground/40">Varial, xBull, Lobstr, Rabet, and more.</p>
                      </div>
                    </div>
                    {/* Step 2 */}
                    <div className="flex gap-4 items-start pb-6 border-b border-foreground/8">
                      <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 border border-foreground/20" />
                      <div className="flex-1">
                        <p className="text-sm font-medium mb-1">Get testnet XLM</p>
                        <p className="text-xs text-foreground/40 mb-2">Required for gas fees.</p>
                        <a href={walletAddress ? `https://friendbot.stellar.org/?addr=${walletAddress}` : "https://friendbot.stellar.org"}
                          target="_blank" rel="noopener noreferrer"
                          className="text-xs font-mono transition-colors hover:underline" style={{ color: "#0D7170" }}>
                          {walletAddress ? "Fund this wallet →" : "Open Friendbot →"}
                        </a>
                      </div>
                    </div>
                    {/* Step 3 */}
                    <div className="flex gap-4 items-start">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${(usdcBalance > 0n || mintDone) ? "" : "border border-foreground/20"}`}
                        style={(usdcBalance > 0n || mintDone) ? { background: "#0D7170" } : {}}>
                        {(usdcBalance > 0n || mintDone) && <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 5l2.5 2.5L8 2.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                      </div>
                      <div className="flex-1">
                        <p className={`text-sm font-medium mb-1 ${(usdcBalance > 0n || mintDone) ? "text-foreground/30 line-through" : ""}`}>Get test USDC</p>
                        <p className="text-xs text-foreground/40 mb-2">Mint 1,000 test USDC to your wallet.</p>
                        {!(usdcBalance > 0n || mintDone) && (
                          <button onClick={handleMintUsdc} disabled={minting || !walletAddress}
                            className="text-xs font-mono disabled:opacity-40 transition-colors hover:underline" style={{ color: "#0D7170" }}>
                            {minting ? "Minting…" : "Mint USDC →"}
                          </button>
                        )}
                        {mintError && (
                          <div className="mt-2 text-xs font-mono space-y-0.5">
                            <p style={{ color: "#EF4444" }}>Mint is admin-gated — only the deployer can call this.</p>
                            <p style={{ color: "rgba(239,68,68,0.5)" }}>Contact the team for a manual USDC transfer.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Wallet balance */}
                {walletAddress && (
                  <div className="border-t border-foreground/10 pt-6 space-y-2 text-xs font-mono text-foreground/40">
                    <div className="flex justify-between">
                      <span>Wallet</span>
                      <span>{walletAddress.slice(0,6)}…{walletAddress.slice(-6)}</span>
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
                  <div className="border-2 border-teal/30 p-6" style={{ background: "rgba(13,113,112,0.04)" }}>
                    <p className="text-sm font-mono text-foreground/50 mb-2">Your payout is ready</p>
                    <p className="text-3xl font-bold font-mono mb-5" style={{ color: "#0D7170" }}>{fmt2(claimable)} USDC</p>
                    <button onClick={handleClaim}
                      className="w-full h-12 rounded-full text-sm font-medium transition-all hover:opacity-90"
                      style={{ background: "#F3521B", color: "#1A1A1A" }}>
                      Claim payout →
                    </button>
                  </div>
                )}
              </div>
            </ScrollFade>
          </div>
        </div>
      </section>

      {/* ── POOL AT A GLANCE ───────────────────────────────── */}
      <section className="relative py-24 lg:py-32 border-t border-foreground/10" style={{ background: "#FBF6EC" }}>
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">

          <div className="flex items-end justify-between gap-8 mb-16">
            <ScrollFade>
              <Eyebrow>Live stats</Eyebrow>
              <h2 className="text-4xl lg:text-6xl font-bold tracking-tight">
                Pool at a glance.
              </h2>
            </ScrollFade>
            <ScrollFade delay={100}>
              <div className="shrink-0 text-right pb-1">
                <p className="text-xs font-mono text-foreground/30 mb-1">b_rate</p>
                <p className="text-2xl font-bold font-mono" style={{ color: isLoss ? "#EF4444" : "#0D7170" }}>
                  {loading ? "—" : fmtRate(data?.bRate ?? 0n)}
                </p>
                <p className="text-xs font-mono text-foreground/25">
                  ckpt {fmtRate(data?.marketState.checkpointRate ?? 0n)}
                </p>
              </div>
            </ScrollFade>
          </div>

          {/* Three large stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 mb-12">
            {[
              {
                label: "Underwriting capital",
                value: loading ? null : fmt2(uvUsdc),
                unit: "USDC",
                note: "Capital at risk to cover losses",
                color: "#0D7170",
                accent: "#0D7170",
              },
              {
                label: "Protected deposits",
                value: loading ? null : fmt2(pvUsdc),
                unit: "USDC",
                note: "Total value currently covered",
                color: "var(--foreground)",
                accent: "rgba(0,0,0,0.15)",
              },
              {
                label: "Underwriter APY",
                value: loading ? null : estUvApy !== null ? `${estUvApy.toFixed(2)}%` : "—",
                unit: "",
                note: "From lender premiums (est.)",
                color: "#F3521B",
                accent: "#F3521B",
              },
            ].map((s, i) => (
              <ScrollFade key={s.label} delay={i * 100}
                className={`pt-6 pb-10 ${i > 0 ? "sm:border-l border-t sm:border-t-0 border-foreground/10 sm:pl-10" : ""}`}>
                <div className="w-8 h-0.5 mb-5 rounded-full" style={{ background: s.accent }} />
                <p className="text-xs font-mono uppercase tracking-wider text-foreground/40 mb-4">{s.label}</p>
                {loading ? (
                  <div className="space-y-2">
                    <div className="h-10 w-36 rounded animate-pulse" style={{ background: "rgba(0,0,0,0.06)" }} />
                    <div className="h-4 w-48 rounded animate-pulse" style={{ background: "rgba(0,0,0,0.04)" }} />
                  </div>
                ) : (
                  <>
                    <div className="text-4xl lg:text-5xl font-bold font-mono mb-2" style={{ color: s.color }}>
                      {s.value}<span className="text-xl text-foreground/30 ml-1 font-normal">{s.unit}</span>
                    </div>
                    <p className="text-sm text-foreground/40">{s.note}</p>
                  </>
                )}
              </ScrollFade>
            ))}
          </div>

          {/* Coverage bar */}
          <ScrollFade>
            <div className="border-t border-foreground/10 pt-8">
              <div className="h-1.5 rounded-full overflow-hidden mb-3" style={{ background: "rgba(0,0,0,0.06)" }}>
                <div className="h-full rounded-full transition-all duration-1000"
                  style={{ width: `${barPct}%`, background: "#0D7170" }} />
              </div>
              <div className="flex items-center justify-between text-xs font-mono text-foreground/30">
                <span>0% covered</span>
                <span className="font-medium" style={{ color: "#0D7170" }}>
                  {!loading && coverageMult >= 2 && pvFloat > 0
                    ? `${coverageMult.toFixed(0)}x overcollateralized — pool is fully backed`
                    : !loading && pvFloat > 0
                    ? `${(barPct).toFixed(0)}% covered`
                    : ""}
                </span>
                <span>100% covered</span>
              </div>
            </div>
          </ScrollFade>
        </div>
      </section>

      {/* ── LOSS HISTORY + CONTRACTS (dark teal) ────────────── */}
      <section id="activity" className="relative py-24 lg:py-32" style={{ background: "#083F3F", color: "#FAFAF8" }}>

        {/* Diagonal texture */}
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{
          backgroundImage: "repeating-linear-gradient(-45deg, transparent, transparent 40px, currentColor 40px, currentColor 41px)",
        }} />

        <div className="relative z-10 max-w-[1400px] mx-auto px-6 lg:px-12">
          <ScrollFade>
            <Eyebrow light>Activity</Eyebrow>
            <h2 className="text-4xl lg:text-6xl font-bold tracking-tight mb-16"
              style={{ color: "#FAFAF8" }}>
              On-chain record.
            </h2>
          </ScrollFade>

          <div className="grid lg:grid-cols-2 gap-16 lg:gap-24">

            {/* Loss history */}
            <div>
              <p className="text-sm font-mono uppercase tracking-wider mb-8" style={{ color: "rgba(250,250,248,0.4)" }}>
                Loss events
              </p>
              {(data?.lossEvents.length ?? 0) === 0 ? (
                <div className="py-16 border-b" style={{ borderColor: "rgba(250,250,248,0.1)" }}>
                  <div className="flex items-center gap-3 mb-3">
                    <span className="w-2 h-2 rounded-full" style={{ background: "#2BB3B0" }} />
                    <span className="text-sm font-mono" style={{ color: "rgba(250,250,248,0.4)" }}>No defaults recorded</span>
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: "rgba(250,250,248,0.3)" }}>
                    Loss events appear when b_rate drops 10+ basis points from the last checkpoint.
                  </p>
                </div>
              ) : (
                data!.lossEvents.map((ev) => (
                  <div key={ev.index} className="py-8 border-b group" style={{ borderColor: "rgba(250,250,248,0.1)" }}>
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <span className="text-xs font-mono" style={{ color: "rgba(250,250,248,0.3)" }}>Loss event #{ev.index}</span>
                        <div className="text-2xl font-bold font-mono mt-1">
                          <span style={{ color: "rgba(250,250,248,0.5)" }}>{(Number(ev.rateBefore) / 1e12).toFixed(4)}</span>
                          <span className="mx-3" style={{ color: "rgba(250,250,248,0.2)" }}>→</span>
                          <span style={{ color: "#EF4444" }}>{(Number(ev.rateAfter) / 1e12).toFixed(4)}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-mono px-2 py-1 rounded" style={{ background: "rgba(239,68,68,0.15)", color: "#EF4444" }}>
                          -{((Number(ev.rateBefore - ev.rateAfter) / Number(ev.rateBefore)) * 100).toFixed(2)}%
                        </span>
                        <p className="text-xs font-mono mt-2" style={{ color: "rgba(250,250,248,0.3)" }}>
                          {new Date(Number(ev.timestamp) * 1000).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                        </p>
                      </div>
                    </div>
                    <a href={`https://stellar.expert/explorer/testnet/contract/${CONTRACTS.MARKET}`}
                      target="_blank" rel="noopener noreferrer"
                      className="text-xs font-mono transition-colors hover:underline group-hover:translate-x-1 inline-block transition-transform duration-300"
                      style={{ color: "#2BB3B0" }}>
                      View on Stellar Expert →
                    </a>
                  </div>
                ))
              )}
            </div>

            {/* Contract addresses */}
            <div>
              <p className="text-sm font-mono uppercase tracking-wider mb-8" style={{ color: "rgba(250,250,248,0.4)" }}>
                Contract addresses
              </p>
              <div className="space-y-px">
                {visibleContractKeys.map((key) => {
                  const addr = CONTRACTS[key];
                  return (
                    <div key={key} className="flex items-center gap-4 py-4 border-b" style={{ borderColor: "rgba(250,250,248,0.08)" }}>
                      <span className="text-xs font-mono w-20 shrink-0 lowercase" style={{ color: "rgba(250,250,248,0.35)" }}>{key}</span>
                      <a href={`https://stellar.expert/explorer/testnet/contract/${addr}`}
                        target="_blank" rel="noopener noreferrer"
                        className="font-mono text-xs flex-1 truncate hover:underline transition-colors"
                        style={{ color: "rgba(250,250,248,0.5)" }}>
                        {addr}
                      </a>
                      <CopyBtn text={addr} light />
                    </div>
                  );
                })}
              </div>
              <button onClick={() => setShowAllContracts((v) => !v)}
                className="mt-4 text-xs font-mono transition-colors hover:underline"
                style={{ color: "rgba(250,250,248,0.3)" }}>
                {showAllContracts ? "Show fewer ↑" : "Show all 6 contracts ↓"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── SIMULATE ───────────────────────────────────────── */}
      <section id="simulate" className="relative py-24 lg:py-32 border-t border-foreground/10">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">

          <ScrollFade>
            <Eyebrow>Simulate</Eyebrow>
            <h2 className="text-4xl lg:text-6xl font-bold tracking-tight mb-6">
              Simulate a default.
            </h2>
            <p className="text-lg lg:text-xl text-foreground/50 leading-relaxed max-w-2xl mb-16">
              Run a scripted 4-step sequence on testnet: checkpoint, default, trigger, payout. No real funds.
            </p>
          </ScrollFade>

          <div className="grid lg:grid-cols-2 gap-16 lg:gap-24 items-start">
            {/* Demo sequence */}
            <ScrollFade delay={80}>
              <div className="rounded-2xl p-8" style={{ background: "#083F3F" }}>
                <SimulateDefaultButton
                  walletAddress={walletAddress}
                  onConnect={handleConnect}
                  onDone={refresh}
                  sign={sign}
                />
              </div>
            </ScrollFade>

            {/* On-chain proof */}
            <ScrollFade delay={160}>
              <p className="text-xs font-mono uppercase tracking-wider text-foreground/40 mb-6">On-chain proof</p>
              <p className="text-sm text-foreground/50 mb-8 leading-relaxed">
                The full 7-step flow was run on Testnet. Every transaction is verifiable on Stellar Expert.
              </p>
              <div className="space-y-px">
                {DEMO_TXS.map((tx, i) => (
                  <div key={tx.hash} className="flex items-center gap-4 py-4 border-b border-foreground/8 group">
                    <span className="text-xs font-mono text-foreground/25 w-4 shrink-0">{i + 1}</span>
                    <span className="text-xs text-foreground/55 flex-1 leading-relaxed">{tx.label}</span>
                    <a href={`https://stellar.expert/explorer/testnet/tx/${tx.hash}`}
                      target="_blank" rel="noopener noreferrer"
                      className="text-xs font-mono shrink-0 transition-colors hover:underline group-hover:translate-x-0.5 inline-block transition-transform"
                      style={{ color: "#0D7170" }}>
                      {tx.hash.slice(0, 8)}…{tx.hash.slice(-6)} →
                    </a>
                  </div>
                ))}
              </div>
            </ScrollFade>
          </div>
        </div>
      </section>

      {/* ── FOOTER ─────────────────────────────────────────── */}
      <footer className="border-t border-foreground/10 py-8">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12 flex items-center justify-between gap-4">
          <span className="text-xs font-mono text-foreground/30">
            Stellar Hacks: Full Orbit &nbsp;·&nbsp; Testnet only &nbsp;·&nbsp; No real funds at risk
          </span>
          <a href="/" className="text-xs font-mono text-foreground/30 hover:text-foreground transition-colors">
            ← Back to landing
          </a>
        </div>
      </footer>
    </div>
  );
}
