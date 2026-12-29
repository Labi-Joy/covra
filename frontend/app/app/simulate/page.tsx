"use client";

import { useState } from "react";
import { useApp } from "@/lib/appContext";
import { pokeMarket, simulateDefault, triggerMarket, processLossEvent } from "@/lib/simulate";
import { fetchPVaultState } from "@/lib/chain";
import { fmt2 } from "@/lib/formatters";

// ── Types ─────────────────────────────────────────────────────────────────────

type SimStep = "poke" | "default" | "trigger" | "process";
type StepStatus = "idle" | "loading" | "success" | "error";

const SIM_STEPS: { key: SimStep; label: string; note: string; adminOnly?: boolean }[] = [
  { key: "poke", label: "Poke checkpoint", note: "Anyone can call -- sets b_rate reference point" },
  { key: "default", label: "Simulate default", note: "Admin only -- drops b_rate by 50%", adminOnly: true },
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

// ── Page ──────────────────────────────────────────────────────────────────────

export default function SimulatePage() {
  const { walletAddress, handleConnect, refresh, sign, claimable } = useApp();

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
    refresh();
  }

  const allDone = Object.values(stepStatuses).every((s) => s === "success");

  return (
    <div className="px-6 lg:px-8 py-7 max-w-5xl font-sans">

      <p className="text-sm font-sans mb-6 max-w-2xl" style={{ color: "rgba(17,17,16,0.5)" }}>
        Run the 4-step default sequence on testnet: set checkpoint &rarr; simulate drop &rarr; trigger market &rarr; process payout. Connect any testnet wallet to execute steps 1, 3, and 4. Step 2 requires the deployer key.
      </p>

      <div className="grid lg:grid-cols-[1fr_1fr] gap-6 items-start">

        {/* Left: Run Sequence */}
        <div className="border border-foreground/10 rounded-2xl bg-white p-6">
          <p className="text-base font-semibold font-sans mb-4" style={{ color: "#111110" }}>
            Run sequence
          </p>

          {/* Admin warning */}
          <div
            className="text-xs font-sans px-3 py-2 rounded-lg mb-5"
            style={{
              background: "rgba(245,158,11,0.06)",
              border: "1px solid rgba(245,158,11,0.2)",
              color: "#d97706",
            }}
          >
            Step 2 (simulate default) is admin-only. Steps 1, 3, 4 are open to any wallet.
          </div>

          {!walletAddress ? (
            <button
              onClick={handleConnect}
              className="w-full h-12 rounded-xl text-sm font-semibold font-sans border transition-all hover:border-foreground/30"
              style={{ borderColor: "rgba(17,17,16,0.15)", color: "rgba(17,17,16,0.5)" }}
            >
              Connect wallet to run demo
            </button>
          ) : (
            <>
              <button
                onClick={runFlow}
                disabled={running || allDone}
                className="inline-flex items-center gap-2 px-6 h-12 rounded-xl text-sm font-semibold font-sans transition-all disabled:opacity-50 mb-5"
                style={
                  allDone
                    ? { background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.3)", color: "#10B981" }
                    : { background: "#083F3F", color: "#F2E0BC" }
                }
              >
                {running ? "Running..." : allDone ? "Sequence complete" : "Run demo sequence"}
              </button>

              {/* Steps list */}
              <div>
                {SIM_STEPS.map((step, i) => {
                  const st = stepStatuses[step.key];
                  const err = stepErrors[step.key];
                  return (
                    <div
                      key={step.key}
                      className="flex items-start gap-4 py-4 border-b"
                      style={{ borderColor: "rgba(17,17,16,0.08)" }}
                    >
                      <span
                        className="text-[11px] font-mono w-5 shrink-0 mt-0.5"
                        style={{ color: "rgba(17,17,16,0.25)" }}
                      >
                        {i + 1}
                      </span>
                      <div
                        className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition-colors"
                        style={{
                          borderColor:
                            st === "success"
                              ? "#10B981"
                              : st === "error"
                              ? "#EF4444"
                              : st === "loading"
                              ? "#0D7170"
                              : "rgba(17,17,16,0.2)",
                          background:
                            st === "success"
                              ? "rgba(16,185,129,0.1)"
                              : st === "error"
                              ? "rgba(239,68,68,0.1)"
                              : st === "loading"
                              ? "rgba(13,113,112,0.1)"
                              : "transparent",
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
                            <circle cx="5" cy="5" r="4" stroke="#0D7170" strokeWidth="1.5" strokeDasharray="6 6" />
                          </svg>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="text-sm font-semibold font-sans"
                            style={{
                              color:
                                st === "success"
                                  ? "#10B981"
                                  : st === "error"
                                  ? "#EF4444"
                                  : st === "loading"
                                  ? "#0D7170"
                                  : "#111110",
                            }}
                          >
                            {step.label}
                          </span>
                          {step.adminOnly && (
                            <span
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                              style={{ background: "rgba(245,158,11,0.12)", color: "#d97706" }}
                            >
                              Admin
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-sans mt-0.5" style={{ color: "rgba(17,17,16,0.4)" }}>
                          {step.note}
                        </p>
                        {err && (
                          <p className="text-xs font-mono mt-2 leading-relaxed" style={{ color: "#EF4444" }}>
                            {err}
                            {step.adminOnly && (
                              <span className="block mt-0.5" style={{ color: "rgba(17,17,16,0.3)" }}>
                                Expected -- this step requires the deployer wallet.
                              </span>
                            )}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Claimable after run */}
          {allDone && claimable > 0n && (
            <div
              className="mt-5 p-4 border rounded-xl"
              style={{ borderColor: "rgba(13,113,112,0.2)", background: "rgba(13,113,112,0.04)" }}
            >
              <p className="text-xs font-mono mb-1" style={{ color: "rgba(17,17,16,0.4)" }}>
                Payout available
              </p>
              <p className="text-xl font-bold font-mono" style={{ color: "#0D7170" }}>
                {fmt2(claimable)} USDC
              </p>
              <p className="text-xs font-sans mt-1" style={{ color: "rgba(17,17,16,0.4)" }}>
                Go to Dashboard to claim.
              </p>
            </div>
          )}
        </div>

        {/* Right: On-chain Proof */}
        <div className="border border-foreground/10 rounded-2xl bg-white p-6">
          <p className="text-base font-semibold font-sans mb-1" style={{ color: "#111110" }}>
            On-chain proof
          </p>
          <p className="text-xs font-sans mb-5" style={{ color: "rgba(17,17,16,0.4)" }}>
            Full 7-step flow verified on Stellar Testnet
          </p>
          <div>
            {DEMO_TXS.map((tx, i) => (
              <div
                key={tx.hash}
                className="flex items-center justify-between py-3 border-b"
                style={{ borderColor: "rgba(17,17,16,0.06)" }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="text-[11px] font-mono w-5 shrink-0"
                    style={{ color: "rgba(17,17,16,0.25)" }}
                  >
                    {i + 1}
                  </span>
                  <span className="text-sm font-sans truncate" style={{ color: "rgba(17,17,16,0.6)" }}>
                    {tx.label}
                  </span>
                </div>
                <a
                  href={`https://stellar.expert/explorer/testnet/tx/${tx.hash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-mono shrink-0 ml-3 hover:underline"
                  style={{ color: "#0D7170" }}
                >
                  {tx.hash.slice(0, 6)}...{tx.hash.slice(-4)} &rarr;
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
