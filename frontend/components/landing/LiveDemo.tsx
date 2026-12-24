"use client";
import { useState, useRef } from "react";
import { motion, useInView } from "framer-motion";

const CIRCUMFERENCE = 2 * Math.PI * 110;

type DemoState = "healthy" | "running" | "defaulted";

export function LiveDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-100px" });
  const [state, setState] = useState<DemoState>("healthy");
  const [step, setStep] = useState(0);

  const bRate = state === "defaulted" ? 0.5 : 1.0;
  const fraction = bRate;
  const offset = CIRCUMFERENCE * (1 - fraction);
  const color = state === "defaulted" ? "#F87171" : state === "running" ? "#F59E0B" : "#2DD4BF";

  async function runDemo() {
    setState("running");
    setStep(1);
    await delay(800);
    setStep(2);
    await delay(800);
    setStep(3);
    await delay(600);
    setState("defaulted");
    setStep(4);
  }

  function reset() {
    setState("healthy");
    setStep(0);
  }

  return (
    <section id="demo" className="py-24 max-w-6xl mx-auto px-4">
      <div className="text-xs font-mono text-brand-cyan uppercase tracking-widest mb-3">Live demo</div>
      <h2 className="text-4xl font-bold tracking-tight text-ink mb-4 max-w-xl">
        Watch the default play out.
      </h2>
      <p className="text-ink-secondary mb-12 max-w-lg">
        The demo flow runs on Testnet. Connect a wallet with admin rights to run the real sequence, or watch the visualisation below.
      </p>

      <div ref={ref} className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* Gauge */}
        <div className="flex flex-col items-center gap-6">
          <motion.svg
            width="280" height="280" viewBox="0 0 280 280" fill="none"
            aria-label={`b_rate: ${bRate.toFixed(4)}`}
          >
            <defs>
              <filter id="demo-glow">
                <feGaussianBlur stdDeviation="6" result="blur"/>
              </filter>
            </defs>
            {/* track */}
            <circle cx="140" cy="140" r="110" stroke="#1E2D4A" strokeWidth="10" fill="none"/>
            {/* glow */}
            <circle cx="140" cy="140" r="110"
              stroke={color} strokeWidth="20" fill="none"
              strokeOpacity="0.3"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={offset}
              strokeLinecap="round"
              filter="url(#demo-glow)"
              style={{ transform: "rotate(-90deg)", transformOrigin: "140px 140px", transition: "stroke-dashoffset 1.5s ease, stroke 0.5s ease" }}
            />
            {/* arc */}
            <circle cx="140" cy="140" r="110"
              stroke={color} strokeWidth="10" fill="none"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={offset}
              strokeLinecap="round"
              style={{ transform: "rotate(-90deg)", transformOrigin: "140px 140px", transition: "stroke-dashoffset 1.5s ease, stroke 0.5s ease" }}
            />
            {/* inner dashed ring */}
            <circle cx="140" cy="140" r="90" stroke="#142038" strokeWidth="1" fill="none" strokeDasharray="3 6"/>
            {/* value */}
            <text x="140" y="128" textAnchor="middle" fill={color} fontSize="40" fontFamily="var(--font-geist-mono), monospace" fontWeight="700" style={{ transition: "fill 0.5s ease" }}>
              {bRate.toFixed(4)}
            </text>
            <text x="140" y="152" textAnchor="middle" fill="#6B82A8" fontSize="12" fontFamily="var(--font-geist-mono), monospace">
              USDC / bToken
            </text>
            <text x="140" y="172" textAnchor="middle" fill="#3D5278" fontSize="10" fontFamily="var(--font-geist-sans), sans-serif" style={{ textTransform: "uppercase", letterSpacing: "0.1em" }}>
              b_rate
            </text>
          </motion.svg>

          {/* Status */}
          <div className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-mono ${
            state === "healthy" ? "border-brand-mint/40 bg-brand-mint/10 text-brand-mint" :
            state === "running" ? "border-brand-amber/40 bg-brand-amber/10 text-brand-amber" :
            "border-brand-coral/40 bg-brand-coral/10 text-brand-coral"
          }`}>
            <span className={`w-2 h-2 rounded-full ${
              state === "healthy" ? "bg-brand-mint animate-pulse" :
              state === "running" ? "bg-brand-amber animate-pulse" :
              "bg-brand-coral"
            }`}/>
            {state === "healthy" ? "Active - Pool healthy" : state === "running" ? "Simulating default..." : "Loss recorded - Payout claimable"}
          </div>

          <div className="flex gap-3">
            {state === "healthy" && (
              <button
                onClick={runDemo}
                className="px-5 py-2.5 rounded-xl bg-brand-coral/10 border border-brand-coral/40 text-brand-coral text-sm font-semibold hover:bg-brand-coral/20 transition-all focus-visible:ring-2 focus-visible:ring-brand-coral focus-visible:outline-none"
              >
                Simulate default
              </button>
            )}
            {state === "defaulted" && (
              <button
                onClick={reset}
                className="px-5 py-2.5 rounded-xl border border-edge text-ink-secondary text-sm hover:text-ink transition-all"
              >
                Reset
              </button>
            )}
          </div>

          <p className="text-xs text-ink-muted text-center max-w-xs">
            This is a UI visualisation. Connect the admin wallet in{" "}
            <a href="/app" className="text-brand-violet hover:underline">/app</a>{" "}
            to run the real on-chain sequence.
          </p>
        </div>

        {/* Timeline */}
        <div className="space-y-3">
          <div className="text-xs font-mono text-ink-muted uppercase tracking-widest mb-4">Event timeline</div>

          {step === 0 && (
            <div className="text-center py-16 border border-dashed border-edge rounded-2xl">
              <div className="text-4xl mb-3">🛡</div>
              <div className="text-sm text-ink-secondary">No events yet. Pool is healthy.</div>
              <div className="text-xs text-ink-muted mt-1 font-mono">b_rate = 1.0000</div>
            </div>
          )}

          {step >= 1 && (
            <motion.div
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex gap-3 items-start"
            >
              <div className="flex flex-col items-center">
                <div className="w-2.5 h-2.5 rounded-full bg-brand-violet mt-1" />
                {step >= 2 && <div className="w-px h-10 bg-edge mt-1" />}
              </div>
              <div className="bg-surface-card border border-edge rounded-xl p-4 flex-1">
                <div className="text-xs text-brand-violet font-mono">Checkpoint set</div>
                <div className="text-sm text-ink mt-1 font-mono">b_rate = <span className="text-brand-mint">1.0000</span></div>
              </div>
            </motion.div>
          )}

          {step >= 2 && (
            <motion.div
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="flex gap-3 items-start"
            >
              <div className="flex flex-col items-center">
                <div className="w-2.5 h-2.5 rounded-full bg-brand-amber mt-1" />
                {step >= 3 && <div className="w-px h-10 bg-edge mt-1" />}
              </div>
              <div className="bg-surface-card border border-edge rounded-xl p-4 flex-1">
                <div className="text-xs text-brand-amber font-mono">Default simulated</div>
                <div className="text-sm text-ink mt-1 font-mono">b_rate dropped 50% <span className="text-brand-coral">-50.00%</span></div>
              </div>
            </motion.div>
          )}

          {step >= 3 && (
            <motion.div
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="flex gap-3 items-start"
            >
              <div className="flex flex-col items-center">
                <div className="w-2.5 h-2.5 rounded-full bg-brand-coral mt-1" />
                {step >= 4 && <div className="w-px h-10 bg-edge mt-1" />}
              </div>
              <div className="bg-surface-card border border-brand-coral/20 rounded-xl p-4 flex-1">
                <div className="text-xs text-brand-coral font-mono">Loss event #0 recorded</div>
                <div className="grid grid-cols-2 gap-2 mt-2 text-xs font-mono">
                  <div><span className="text-ink-muted">Rate before</span><br/><span className="text-ink">1.0000</span></div>
                  <div><span className="text-ink-muted">Rate after</span><br/><span className="text-brand-coral">0.5000</span></div>
                </div>
              </div>
            </motion.div>
          )}

          {step >= 4 && (
            <motion.div
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="flex gap-3 items-start"
            >
              <div className="w-2.5 h-2.5 rounded-full bg-brand-mint mt-1 shrink-0" />
              <div className="bg-surface-card border border-brand-mint/20 rounded-xl p-4 flex-1">
                <div className="text-xs text-brand-mint font-mono">Payout claimable</div>
                <div className="text-2xl font-bold font-mono text-brand-mint mt-1">+44.97 USDC</div>
                <div className="text-xs text-ink-muted mt-1">Pro-rata share of loss event #0</div>
                <a
                  href="https://stellar.expert/explorer/testnet/tx/9604fda511cf50173688aede5ef3373bd434691a51cc3b6e6dfc2aece1cd24ec"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-2 text-xs text-brand-violet hover:underline font-mono"
                >
                  View demo tx on stellar.expert
                </a>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
}

function delay(ms: number) { return new Promise(r => setTimeout(r, ms)); }
