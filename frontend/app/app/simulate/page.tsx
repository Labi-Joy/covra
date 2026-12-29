"use client";

import { useState } from "react";
import { useApp } from "@/lib/appContext";
import { pokeMarket, simulateDefault, triggerMarket, processLossEvent } from "@/lib/simulate";
import { fetchPVaultState } from "@/lib/chain";

// ── Types ─────────────────────────────────────────────────────────────────────

type SimStep = "poke" | "default" | "trigger" | "process";
type StepStatus = "idle" | "loading" | "success" | "error";

const SIM_STEPS: { key: SimStep; label: string; note?: string; adminOnly?: boolean }[] = [
  { key: "poke", label: "Poke checkpoint", note: "Anyone can call -- sets b_rate reference point" },
  { key: "default", label: "Simulate default", note: "Admin only on demo pool -- drops b_rate by 50%", adminOnly: true },
  { key: "trigger", label: "Trigger market", note: "Anyone can call -- detects the drop, records loss event" },
  { key: "process", label: "Process loss", note: "Anyone can call -- settles payouts from underwriting vault" },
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

// ── Simulate button ───────────────────────────────────────────────────────────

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
      const step = SIM_STEPS.find((s) => s.key === key);
      setStep(key, "loading");
      try {
        await fn();
        setStep(key, "success");
      } catch (e) {
        setStep(key, "error", e instanceof Error ? e.message : "Failed");
        if (!step?.adminOnly) {
          setRunning(false);
          return;
        }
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
      <button
        onClick={onConnect}
        className="inline-flex items-center gap-2 px-6 h-12 rounded-full border text-sm font-medium transition-all hover:border-foreground/40"
        style={{ borderColor: "rgba(250,250,248,0.2)", color: "rgba(250,250,248,0.75)" }}
      >
        Connect wallet to run demo
      </button>
    );
  }

  const allDone = Object.values(stepStatuses).every((s) => s === "success");
  const anyError = Object.values(stepStatuses).some((s) => s === "error");

  return (
    <div className="space-y-4">
      <div
        className="text-xs font-mono px-4 py-3 leading-relaxed rounded"
        style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.15)", color: "#d97706" }}
      >
        <span className="font-semibold">Step 2 is admin-only.</span>{" "}
        <code>simulate_default</code> can only be called by the deployer. Steps 1, 3, 4 are permissionless.
      </div>

      <button
        onClick={runFlow}
        disabled={running || allDone}
        className="inline-flex items-center gap-2 px-6 h-12 rounded-full text-sm font-medium transition-all disabled:opacity-50"
        style={
          allDone
            ? { background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.3)", color: "#10B981" }
            : { background: "rgba(250,250,248,0.08)", border: "1px solid rgba(250,250,248,0.2)", color: "#FAFAF8" }
        }
      >
        {running ? "Running..." : allDone ? "Sequence complete" : "Run demo sequence"}
      </button>

      <div className="space-y-px">
        {SIM_STEPS.map((step, i) => {
          const st = stepStatuses[step.key];
          const err = stepErrors[step.key];
          return (
            <div key={step.key} className="py-4 border-b transition-all" style={{ borderColor: "rgba(250,250,248,0.08)" }}>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs shrink-0 w-4" style={{ color: "rgba(250,250,248,0.2)" }}>{i + 1}</span>
                <div
                  className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors"
                  style={{
                    borderColor: st === "success" ? "#10B981" : st === "error" ? "#EF4444" : st === "loading" ? "#2BB3B0" : "rgba(250,250,248,0.2)",
                    background: st === "success" ? "rgba(16,185,129,0.1)" : st === "error" ? "rgba(239,68,68,0.1)" : st === "loading" ? "rgba(43,179,176,0.1)" : "transparent",
                  }}
                >
                  {st === "success" && (
                    <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
                      <path d="M2 5l2.5 2.5L8 2.5" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                  {st === "error" && (
                    <svg width="9" height="9" viewBox="0 0 10 10" fill="none">
                      <path d="M2 2l6 6M8 2L2 8" stroke="#EF4444" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  )}
                  {st === "loading" && (
                    <svg className="animate-spin" width="9" height="9" viewBox="0 0 10 10" fill="none">
                      <circle cx="5" cy="5" r="4" stroke="#2BB3B0" strokeWidth="1.5" strokeDasharray="6 6" />
                    </svg>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-sm font-medium"
                      style={{
                        color: st === "success" ? "#10B981" : st === "error" ? "#EF4444" : st === "loading" ? "#2BB3B0" : "rgba(250,250,248,0.75)",
                      }}
                    >
                      {step.label}
                    </span>
                    {step.adminOnly && (
                      <span className="text-xs font-mono px-1.5 py-0.5 rounded" style={{ background: "rgba(217,119,6,0.15)", color: "#d97706" }}>
                        admin
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: "rgba(250,250,248,0.3)" }}>{step.note}</p>
                </div>
              </div>
              {err && (
                <div
                  className="mt-3 ml-8 p-3 text-xs font-mono break-all leading-relaxed rounded"
                  style={{ background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.15)" }}
                >
                  {err}
                  {step.adminOnly && (
                    <span className="block mt-1 not-italic font-sans" style={{ color: "rgba(250,250,248,0.3)" }}>
                      Expected -- this step requires the deployer wallet.
                    </span>
                  )}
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

// ── Page ──────────────────────────────────────────────────────────────────────

export default function SimulatePage() {
  const { walletAddress, handleConnect, refresh, sign } = useApp();

  return (
    <div className="px-6 lg:px-8 py-6 max-w-5xl">
      <p className="text-sm text-foreground/50 leading-relaxed max-w-2xl mb-8">
        Run a scripted 4-step sequence on testnet: checkpoint, default, trigger, payout. No real funds are at risk. Step 2 is admin-only and will fail unless you hold the deployer key -- the other three steps are fully permissionless.
      </p>

      <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-start">

        {/* Demo sequence */}
        <div className="rounded-xl p-6 lg:p-8" style={{ background: "#083F3F" }}>
          <SimulateDefaultButton
            walletAddress={walletAddress}
            onConnect={handleConnect}
            onDone={refresh}
            sign={sign}
          />
        </div>

        {/* On-chain proof */}
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-foreground/40 mb-3">On-chain proof</p>
          <p className="text-sm text-foreground/50 mb-6 leading-relaxed">
            The full 7-step flow was run on Testnet. Every transaction is verifiable on Stellar Expert.
          </p>
          <div className="space-y-px">
            {DEMO_TXS.map((tx, i) => (
              <div key={tx.hash} className="flex items-center gap-4 py-3.5 border-b border-foreground/8 group">
                <span className="text-xs font-mono text-foreground/25 w-4 shrink-0">{i + 1}</span>
                <span className="text-xs text-foreground/55 flex-1 leading-relaxed">{tx.label}</span>
                <a
                  href={`https://stellar.expert/explorer/testnet/tx/${tx.hash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-mono shrink-0 hover:underline"
                  style={{ color: "#0D7170" }}
                >
                  {tx.hash.slice(0, 8)}...{tx.hash.slice(-6)} &rarr;
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
