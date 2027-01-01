"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/appContext";
import { pokeMarket, processLosses, triggerMarket } from "@/lib/txbuilder";
import { isDeployed, MARKETS, USDC } from "@/lib/contracts";
import { fetchLenderPosition, simCall } from "@/lib/chain";
import { Address } from "@stellar/stellar-sdk";
import { StatusDot } from "@/components/StatusDot";

// ── Constants ─────────────────────────────────────────────────────────────────

const DEMO_STEPS = 2200; // ms between demo step transitions

// Run on the current Drill contracts, Jan 1 2027.
const PROOF_TXS = [
  { label: "Underwriter deposits 800 USDC", hash: "d2fcc3a7c98314054e14493e77396a104aa657445135db458a505c4fc93e0bf7" },
  { label: "Lender deposits 50 USDC with cover (premium 0.0187 USDC)", hash: "9547b1be5ea670f3f74d21f58b94dc2f2053fc22ec4534c9e005ab14ecc71efb" },
  { label: "drill_bad_debt writes off 5 USDC after cover starts", hash: "f495765cedc299d6cd604bfd43d3d9167440f82539fa926dbc3e24a8a537f026" },
  { label: "trigger() records loss event 2 (b_rate 0.0929 to 0.0857)", hash: "9c21ec097baa98eff46024b192cdf31e3003cfb84d545b8a31e3603a51837e17" },
  { label: "process_losses moves 3.86 USDC from underwriters to the vault", hash: "f7b0a53f484ac1fbe63fd8cc69e965bcf4b103f8894b7d97ac1e71c4bb00e804" },
  { label: "Lender claims their share, 3.46 USDC", hash: "2dd004040f67520a138ef7f47ba4aa939133b8080b8c1001082b82d20246ac6d" },
];

type SimStep = "poke" | "default" | "trigger" | "process";
type StepStatus = "idle" | "loading" | "success" | "error";

const STEPS: { key: SimStep; label: string; note: string; who: string; adminOnly?: boolean }[] = [
  { key: "poke",    label: "1. Poke checkpoint",  note: "Saves today's b_rate as the reference.", who: "Anyone" },
  { key: "default", label: "2. Create bad debt",  note: "The drill pool moves USDC out as bad debt, signed by the demo admin key automatically.", who: "Demo admin (server-signed)" },
  { key: "trigger", label: "3. Trigger market",   note: "Spots the drop and records the loss.",   who: "Anyone" },
  { key: "process", label: "4. Process loss",     note: "Moves the payout from the underwriting vault.", who: "Anyone" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function stepBorderColor(status: StepStatus, isDemo: boolean, demoActive: boolean): string {
  if (status === "success") return "#6EE7B7";
  if (status === "error")   return "#FF9B85";
  if (status === "loading") return "#F3521B";
  return "transparent";
}

function hashShort(hash: string) {
  return `${hash.slice(0, 6)}…${hash.slice(-4)}`;
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function SimulatePage() {
  const { walletAddress, sign, refresh } = useApp();

  // ── Demo mode state
  const [mode, setMode] = useState<"idle" | "demo" | "testnet">("idle");
  const [demoStep, setDemoStep] = useState(0); // 0=not started, 1-4=active step index
  const [demoDone, setDemoDone] = useState(false);
  const demoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Testnet state
  const [tnStatuses, setTnStatuses] = useState<Record<SimStep, StepStatus>>({
    poke: "idle", default: "idle", trigger: "idle", process: "idle",
  });
  const [tnErrors, setTnErrors] = useState<Record<SimStep, string | null>>({
    poke: null, default: null, trigger: null, process: null,
  });
  const [tnRunning, setTnRunning] = useState(false);
  const [tnStatusMsg, setTnStatusMsg] = useState<string>("");
  const [drillAmount, setDrillAmount] = useState("");
  const [drillMax, setDrillMax] = useState<number | null>(null);
  const drillEdited = useRef(false);


  // ── Derived demo values
  const demoRate = demoStep >= 2 ? 0.5 : 1.0;
  const demoBarPct = demoStep >= 2 ? 50 : 100;
  const demoPayout = demoStep >= 4 ? 449.74 : 0;
  const demoCheckpoint = demoStep >= 1 ? "1.0000" : "not set";

  const statusLabel =
    mode === "idle" ? "READY" :
    mode === "demo" && !demoDone ? "SIMULATED" :
    mode === "demo" && demoDone ? "SIMULATED" :
    mode === "testnet" ? (tnRunning ? "RUNNING" : "TESTNET") :
    "READY";
  const statusBadge = (<><StatusDot />{statusLabel}</>);

  const headline =
    mode === "demo" && demoDone
      ? "The lender gets paid."
      : "See what happens when a pool breaks.";

  const headlineColor = mode === "demo" && demoDone ? "#6EE7B7" : "#F6E7C8";

  // ── Demo runner
  function startDemo() {
    if (demoTimerRef.current) clearTimeout(demoTimerRef.current);
    setMode("demo");
    setDemoStep(0);
    setDemoDone(false);

    let step = 0;
    function advance() {
      step += 1;
      setDemoStep(step);
      if (step < 4) {
        demoTimerRef.current = setTimeout(advance, DEMO_STEPS);
      } else {
        demoTimerRef.current = setTimeout(() => setDemoDone(true), DEMO_STEPS);
      }
    }
    demoTimerRef.current = setTimeout(advance, DEMO_STEPS);
  }

  function replayDemo() {
    startDemo();
  }

  useEffect(() => {
    return () => { if (demoTimerRef.current) clearTimeout(demoTimerRef.current); };
  }, []);

  /** A loss only pays cover that was active before it, so refuse a drill that would pay this wallet nothing. */
  async function assertCovered(requireActive: boolean) {
    const p = await fetchLenderPosition("drill", walletAddress!);
    const now = BigInt(Math.floor(Date.now() / 1000));
    if (!p || p.heldB === 0n) {
      throw new Error("You have no covered deposit on the Drill market, so this loss would pay you nothing. Deposit with cover first.");
    }
    if (p.coverExpiry <= now) throw new Error("Your cover has expired, so this loss would pay you nothing. Renew it on the Deposit page first.");
    if (p.activeB > 0n) return;
    if (p.pendingFrom > now) {
      const at = new Date(Number(p.pendingFrom) * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      throw new Error(`Your cover starts ${at}. A loss before then would shrink your deposit and pay nothing. Come back after that.`);
    }
    if (requireActive) throw new Error("Your cover is not active yet. Run step 1 first: it turns your cover on.");
  }

  // ── Testnet runner
  async function runTestnet() {
    if (!walletAddress || tnRunning) return;
    setTnRunning(true);
    setTnStatusMsg("");
    setTnStatuses({ poke: "idle", default: "idle", trigger: "idle", process: "idle" });
    setTnErrors({ poke: null, default: null, trigger: null, process: null });

    const run = async (key: SimStep, fn: () => Promise<unknown>, adminOnly = false) => {
      setTnStatuses((p) => ({ ...p, [key]: "loading" }));
      try {
        await fn();
        setTnStatuses((p) => ({ ...p, [key]: "success" }));
        return true;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Failed";
        setTnStatuses((p) => ({ ...p, [key]: "error" }));
        setTnErrors((p) => ({ ...p, [key]: msg }));
        if (adminOnly) {
          setTnStatusMsg("Step 2 needs the drill pool's admin key. Steps 3 and 4 are open to anyone once bad debt exists.");
        }
        return adminOnly; // only continue if adminOnly (expected failure)
      }
    };

    if (!isDeployed("drill")) {
      setTnStatusMsg("The drill market is not deployed yet. Run scripts/deploy.sh first.");
      setTnRunning(false);
      return;
    }
    const ok1 = await run("poke", async () => {
      await assertCovered(false);
      await pokeMarket("drill", walletAddress, sign);
    });
    if (!ok1) { setTnRunning(false); return; }

    const drillRaw = BigInt(Math.floor((parseFloat(drillAmount) || 0) * 10_000_000));
    const ok2 = await run("default", async () => {
      await assertCovered(true);
      const res = await fetch("/api/drill-bad-debt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: drillRaw.toString(), wallet: walletAddress }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to create bad debt");
      }
    });
    if (!ok2) { setTnRunning(false); return; }

    const ok3 = await run("trigger", () => triggerMarket("drill", walletAddress, sign));
    if (!ok3) { setTnRunning(false); return; }

    const ok4 = await run("process", () => processLosses("drill", walletAddress, sign)
    );

    if (ok4) {
      setTnStatusMsg("All steps done. Go to the Deposit page to claim your payout.");
      refresh();
    }
    refreshBalances();
    setTnRunning(false);
  }

  const tnAllDone = Object.values(tnStatuses).every((s) => s === "success" || (s === "error" && STEPS.find((st) => st.adminOnly)));
  const tnSequenceDone = tnStatuses.poke === "success" && tnStatuses.default === "success" && tnStatuses.trigger === "success" && tnStatuses.process === "success";

  // ── Demo step status helper
  function demoStepStatus(idx: number): StepStatus {
    if (mode !== "demo") return "idle";
    if (demoStep > idx) return "success";
    if (demoStep === idx && demoDone) return "success";
    if (demoStep === idx && !demoDone) return "loading";
    return "idle";
  }

  // For testnet, map step index to status
  function tnStepStatus(key: SimStep): StepStatus {
    if (mode !== "testnet") return "idle";
    return tnStatuses[key];
  }

  function activeStepStatus(key: SimStep, idx: number): StepStatus {
    if (mode === "demo") return demoStepStatus(idx + 1);
    if (mode === "testnet") return tnStepStatus(key);
    return "idle";
  }

  const showTestnetPanel = mode === "testnet";

  // ── Load how much can be written off when testnet panel opens / after runs
  const refreshBalances = useCallback(async () => {
    try {
      const reserve = await simCall(MARKETS.drill.pool, "get_reserve", [Address.fromString(USDC).toScVal()]);
      // The server allows at most half the pool per drill, so nobody's test deposit is wiped out.
      const half = Number((BigInt(reserve.data.b_supply) * BigInt(reserve.data.b_rate)) / 2_000_000_000_000n) / 1e7;
      setDrillMax(half);
      if (!drillEdited.current) setDrillAmount((Math.floor(half * 50) / 100).toFixed(2));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!showTestnetPanel) return;
    refreshBalances();
    const t = setInterval(refreshBalances, 15_000);
    return () => clearInterval(t);
  }, [showTestnetPanel, refreshBalances]);

  return (
    <div className="px-8 lg:px-12 py-10" style={{ overflowX: "hidden" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <section style={{
          background: "#083F3F",
          color: "#F6E7C8",
          borderRadius: 24,
          padding: 32,
          display: "flex",
          flexWrap: "wrap",
          gap: 32,
        }}>
          {/* Left column */}
          <div style={{ flex: "1 1 min(360px, 100%)", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            <span style={{ font: "700 13px var(--font-jetbrains, monospace)", color: "#6EE7B7" }}>
              {statusBadge}
            </span>
            <h1 style={{ margin: 0, fontSize: 40, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.1, color: headlineColor, transition: "color 0.6s" }}>
              {headline}
            </h1>
            {mode === "demo" && demoDone ? (
              <span style={{ fontSize: 16 }}>
                A 1,000 USDC deposit just paid out 449.74 USDC. That&apos;s 90% of the write-down, from underwriters.
              </span>
            ) : (
              <span style={{ fontSize: 16 }}>
                Four steps, about 10 seconds. No wallet needed to watch.
              </span>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
              {/* Watch demo button */}
              {mode === "demo" && demoDone ? (
                <button
                  onClick={replayDemo}
                  className="transition-all hover:opacity-90"
                  style={{
                    minHeight: 48, padding: "0 28px",
                    background: "#F3521B", color: "#F2E0BC",
                    border: 0, borderRadius: 999,
                    font: "700 16px var(--font-instrument), sans-serif",
                    cursor: "pointer",
                  }}
                >
                  Replay
                </button>
              ) : (
                <button
                  onClick={startDemo}
                  disabled={mode === "demo" && !demoDone}
                  className="transition-all hover:opacity-90"
                  style={{
                    minHeight: 48, padding: "0 28px",
                    background: "#F3521B", color: "#F2E0BC",
                    border: 0, borderRadius: 999,
                    font: "700 16px var(--font-instrument), sans-serif",
                    cursor: mode === "demo" && !demoDone ? "default" : "pointer",
                    opacity: mode === "demo" && !demoDone ? 0.6 : 1,
                  }}
                >
                  Watch the demo
                </button>
              )}

              {/* Run on testnet button */}
              {!walletAddress ? (
                <button
                  onClick={() => { /* handled by shell connect */ }}
                  style={{
                    minHeight: 48, padding: "0 24px",
                    background: "transparent", color: "#F6E7C8",
                    border: "1px solid #F6E7C8", borderRadius: 999,
                    font: "700 16px var(--font-instrument), sans-serif",
                    cursor: "not-allowed",
                    opacity: 0.5,
                  }}
                  title="Connect a wallet first"
                >
                  Run on testnet
                </button>
              ) : (
                <button
                  onClick={() => { if (mode !== "testnet") { setMode("testnet"); return; } if (!tnRunning && !tnSequenceDone) runTestnet(); }}
                  disabled={tnRunning || tnSequenceDone}
                  style={{
                    minHeight: 48, padding: "0 24px",
                    background: "transparent", color: tnSequenceDone ? "rgba(246,231,200,0.45)" : "#F6E7C8",
                    border: `1px solid ${tnSequenceDone ? "rgba(246,231,200,0.25)" : "#F6E7C8"}`, borderRadius: 999,
                    font: "700 16px var(--font-instrument), sans-serif",
                    cursor: tnRunning || tnSequenceDone ? "default" : "pointer",
                    opacity: tnRunning ? 0.6 : 1,
                  }}
                >
                  {tnRunning ? "Running…" : tnSequenceDone ? "Sequence done" : mode === "testnet" ? "Run all 4 steps" : "Run on testnet"}
                </button>
              )}
            </div>

            {/* Status message */}
            <span role="status" style={{ fontSize: 13, color: "#6EE7B7", minHeight: 20 }}>
              {tnSequenceDone ? (
                <>All steps done. <a href="/app/deposit" style={{ color: "#6EE7B7", textDecoration: "underline" }}>Go to Deposit page to claim your payout →</a></>
              ) : tnStatusMsg}</span>
          </div>

          {/* Right column — b_rate display */}
          <div style={{ flex: "1 1 min(360px, 100%)", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            <span style={{ font: "13px var(--font-jetbrains, monospace)" }}>SIMULATED b_rate</span>
            <span style={{
              font: "700 72px var(--font-jetbrains, monospace)",
              lineHeight: 1,
              color: "#6EE7B7",
              transition: "color 0.6s",
            }}>
              {mode === "demo" ? demoRate.toFixed(4) : "1.0000"}
            </span>

            {/* Bar */}
            <div style={{ height: 14, borderRadius: 99, background: "#1F5757", overflow: "hidden" }}>
              <div style={{
                height: 14,
                width: `${mode === "demo" ? demoBarPct : 100}%`,
                background: "#6EE7B7",
                transition: "width 1.2s ease",
              }} />
            </div>

            {/* Stats */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              <div style={{ flex: "1 1 90px" }}>
                <div style={{ fontSize: 12 }}>Covered deposit</div>
                <b style={{ font: "700 20px var(--font-jetbrains, monospace)" }}>1,000.00</b>
              </div>
              <div style={{ flex: "1 1 90px" }}>
                <div style={{ fontSize: 12 }}>Lender payout</div>
                <b style={{ font: "700 20px var(--font-jetbrains, monospace)", color: demoPayout > 0 ? "#6EE7B7" : "inherit", transition: "color 0.6s" }}>
                  {demoPayout > 0 ? demoPayout.toFixed(2) : "0.00"}
                </b>
              </div>
              <div style={{ flex: "1 1 90px" }}>
                <div style={{ fontSize: 12 }}>Checkpoint</div>
                <b style={{ font: "700 20px var(--font-jetbrains, monospace)" }}>
                  {mode === "demo" ? demoCheckpoint : "not set"}
                </b>
              </div>
            </div>
          </div>
        </section>

        {/* ── Drill amount input ───────────────────────────────────────────── */}
        {showTestnetPanel && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <label style={{ fontSize: 14, color: "#4A5F5F", whiteSpace: "nowrap" }}>
              Bad debt amount (USDC)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={drillAmount}
              onChange={(e) => { const v = e.target.value; if (v === "" || /^\d*\.?\d*$/.test(v)) { drillEdited.current = true; setDrillAmount(v); } }}
              style={{
                width: 120, minHeight: 40,
                border: "2px solid #083F3F", borderRadius: 10,
                padding: "0 12px", fontFamily: "var(--font-jetbrains, monospace)",
                fontWeight: 700, fontSize: 16, color: "#0B2323", background: "#fff", outline: "none",
              }}
            />
            <span style={{ fontSize: 13, color: "#4A5F5F" }}>
              {drillMax === null ? "Reading the pool…" : `Up to ${(Math.floor(drillMax * 100) / 100).toFixed(2)} USDC per drill, half the pool.`}
            </span>
          </div>
        )}

        {/* ── Step cards ───────────────────────────────────────────────────── */}
        <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", gap: 12 }}>
          {STEPS.map((step, i) => {
            const status = activeStepStatus(step.key, i);
            const border =
              status === "success" ? "2px solid #6EE7B7" :
              status === "error"   ? "2px solid #FF9B85" :
              status === "loading" ? "2px solid #F3521B" :
              "2px solid transparent";

            return (
              <li
                key={step.key}
                style={{
                  flex: "1 1 180px",
                  background: "#FBF3E2",
                  border,
                  borderRadius: 16,
                  padding: 16,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  transition: "border-color 0.4s",
                }}
              >
                <b style={{ fontWeight: 700 }}>
                  {status === "success" ? `✓ ${step.label}` : step.label}
                </b>
                <span style={{ fontSize: 13, color: "#4A5F5F", flex: 1 }}>{step.note}</span>
                <code style={{ fontSize: 12 }}>{step.who}</code>

                {/* Per-step run button */}
                {showTestnetPanel && status !== "success" && (
                  <button
                    disabled={tnRunning}
                    onClick={async () => {
                      if (!walletAddress || tnRunning) return;
                      setTnRunning(true);
                      setTnErrors((p) => ({ ...p, [step.key]: null }));
                      setTnStatuses((p) => ({ ...p, [step.key]: "loading" }));
                      try {
                        const drillRaw = BigInt(Math.floor((parseFloat(drillAmount) || 0) * 10_000_000));
                        if (step.key === "poke") await pokeMarket("drill", walletAddress, sign);
                        else if (step.key === "default") {
                          await assertCovered(true);
                          const res = await fetch("/api/drill-bad-debt", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ amount: drillRaw.toString(), wallet: walletAddress }),
                          });
                          if (!res.ok) {
                            const data = await res.json().catch(() => ({}));
                            throw new Error(data.error || "Failed to create bad debt");
                          }
                        }
                        else if (step.key === "trigger") await triggerMarket("drill", walletAddress, sign);
                        else if (step.key === "process") await processLosses("drill", walletAddress, sign);
                        setTnStatuses((p) => ({ ...p, [step.key]: "success" }));
                        refresh();
                      } catch (e) {
                        setTnStatuses((p) => ({ ...p, [step.key]: "error" }));
                        setTnErrors((p) => ({ ...p, [step.key]: e instanceof Error ? e.message : "Failed" }));
                      } finally {
                        refreshBalances();
                        setTnRunning(false);
                      }
                    }}
                    style={{
                      marginTop: 6, minHeight: 36, padding: "0 14px",
                      border: "1px solid #083F3F", borderRadius: 8,
                      background: "#fff", color: "#083F3F",
                      fontFamily: "inherit", fontWeight: 700, fontSize: 13,
                      cursor: tnRunning ? "default" : "pointer",
                      opacity: tnRunning ? 0.5 : 1,
                    }}
                  >
                    {tnStatuses[step.key] === "loading" ? "Running…" : `Run step ${i + 1}`}
                  </button>
                )}

                {/* Error messages */}
                {status === "error" && mode === "testnet" && (
                  <p style={{ margin: 0, fontSize: 12, color: "#B42318" }}>
                    {tnErrors[step.key] || "Step failed."}
                  </p>
                )}
              </li>
            );
          })}
        </ol>

        {/* ── Proof list ───────────────────────────────────────────────────── */}
        <section style={{ border: "1px solid #D9E2E0", borderRadius: 20, padding: 20 }}>
          <h2 style={{ margin: "0 0 4px", fontSize: 20, fontWeight: 700, color: "#083F3F" }}>Don&apos;t take our word for it</h2>
          <span style={{ fontSize: 14, color: "#4A5F5F" }}>
            The full payout flow, recorded on Stellar Testnet.
          </span>
          <ol style={{ margin: "8px 0 0", padding: 0, listStyle: "none" }}>
            {PROOF_TXS.map((tx, i) => (
              <li
                key={tx.hash}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "6px 16px",
                  padding: "12px 0",
                  borderBottom: i < PROOF_TXS.length - 1 ? "1px solid #D9E2E0" : "none",
                }}
              >
                <span style={{ color: "#0B2323", fontSize: 14 }}>
                  {i + 1}. {tx.label}
                </span>
                <a
                  href={`https://stellar.expert/explorer/testnet/tx/${tx.hash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontFamily: "var(--font-jetbrains, monospace)", fontSize: 13, color: "#083F3F" }}
                >
                  {hashShort(tx.hash)} ↗
                </a>
              </li>
            ))}
          </ol>
        </section>

      </div>
    </div>
  );
}
