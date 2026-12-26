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
  const color = state === "defaulted" ? "#EF4444" : state === "running" ? "#F59E0B" : "#10B981";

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
    <section id="demo" className="py-20 border-t border-line">
      <div className="max-w-6xl mx-auto px-6">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
        >
          <p className="text-xs font-mono text-accent uppercase tracking-widest mb-4">Live demo</p>
          <h2 className="text-5xl font-bold tracking-tight leading-[1.08] text-hi mb-6 max-w-xl">
            Watch the default play out.
          </h2>
          <p className="text-mid text-lg max-w-lg mb-16">
            The demo runs on Testnet. Connect an admin wallet in <a href="/app" className="text-accent hover:underline">/app</a> to run the real on-chain sequence.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Gauge */}
          <div className="flex flex-col items-center gap-6">
            <svg width="280" height="280" viewBox="0 0 280 280" fill="none" aria-label={`b_rate: ${bRate.toFixed(4)}`}>
              <circle cx="140" cy="140" r="110" stroke="var(--t-line)" strokeWidth="10" fill="none"/>
              <circle cx="140" cy="140" r="110"
                stroke={color} strokeWidth="10" fill="none"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={offset}
                strokeLinecap="round"
                style={{ transform: "rotate(-90deg)", transformOrigin: "140px 140px", transition: "stroke-dashoffset 1.5s ease, stroke 0.5s ease" }}
              />
              <circle cx="140" cy="140" r="90" stroke="var(--t-line-soft)" strokeWidth="1" fill="none" strokeDasharray="3 6"/>
              <text x="140" y="128" textAnchor="middle" fill={color} fontSize="40" fontFamily="var(--font-geist-mono), monospace" fontWeight="700" style={{ transition: "fill 0.5s ease" }}>
                {bRate.toFixed(4)}
              </text>
              <text x="140" y="152" textAnchor="middle" fill="var(--t-lo)" fontSize="12" fontFamily="var(--font-geist-mono), monospace">
                USDC / bToken
              </text>
              <text x="140" y="172" textAnchor="middle" fill="var(--t-lo)" fontSize="10" fontFamily="var(--font-geist-mono), monospace" letterSpacing="0.08em">
                b_rate
              </text>
            </svg>

            <div className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-mono ${
              state === "healthy" ? "border-green/40 bg-green-dim text-green" :
              state === "running" ? "border-amber/40 bg-amber-dim text-amber" :
              "border-red/40 bg-red-dim text-red"
            }`}>
              <span className={`w-2 h-2 rounded-full ${
                state === "healthy" ? "bg-green animate-pulse" :
                state === "running" ? "bg-amber animate-pulse" :
                "bg-red"
              }`}/>
              {state === "healthy" ? "Active — Pool healthy" : state === "running" ? "Simulating default..." : "Loss recorded — Payout claimable"}
            </div>

            <div className="flex gap-3">
              {state === "healthy" && (
                <button
                  onClick={runDemo}
                  className="px-5 py-2.5 rounded-xl bg-red-dim border border-red/30 text-red text-sm font-semibold hover:bg-red/20 transition-all focus-visible:ring-2 focus-visible:ring-red focus-visible:outline-none"
                >
                  Simulate default
                </button>
              )}
              {state === "defaulted" && (
                <button
                  onClick={reset}
                  className="px-5 py-2.5 rounded-xl border border-line text-mid text-sm hover:text-hi transition-all"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Timeline */}
          <div className="space-y-3">
            <div className="text-xs font-mono text-lo uppercase tracking-widest mb-4">Event timeline</div>

            {step === 0 && (
              <div className="text-center py-16 border border-dashed border-line rounded-2xl">
                <div className="w-10 h-10 rounded-full bg-base-3 border border-line flex items-center justify-center mx-auto mb-3">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2L2 4.5v4c0 3.5 2.5 6 6 7 3.5-1 6-3.5 6-7v-4L8 2z" stroke="var(--t-lo)" strokeWidth="1.5" strokeLinejoin="round"/></svg>
                </div>
                <div className="text-sm text-mid">No events yet. Pool is healthy.</div>
                <div className="text-xs text-lo mt-1 font-mono">b_rate = 1.0000</div>
              </div>
            )}

            {step >= 1 && (
              <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} className="flex gap-3 items-start">
                <div className="flex flex-col items-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-accent mt-1" />
                  {step >= 2 && <div className="w-px h-10 bg-line mt-1" />}
                </div>
                <div className="bg-base-2 border border-line rounded-xl p-4 flex-1">
                  <div className="text-xs text-accent font-mono">Checkpoint set</div>
                  <div className="text-sm text-hi mt-1 font-mono">b_rate = <span className="text-green">1.0000</span></div>
                </div>
              </motion.div>
            )}

            {step >= 2 && (
              <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="flex gap-3 items-start">
                <div className="flex flex-col items-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber mt-1" />
                  {step >= 3 && <div className="w-px h-10 bg-line mt-1" />}
                </div>
                <div className="bg-base-2 border border-line rounded-xl p-4 flex-1">
                  <div className="text-xs text-amber font-mono">Default simulated</div>
                  <div className="text-sm text-hi mt-1 font-mono">b_rate dropped 50% <span className="text-red">-50.00%</span></div>
                </div>
              </motion.div>
            )}

            {step >= 3 && (
              <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="flex gap-3 items-start">
                <div className="flex flex-col items-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-red mt-1" />
                  {step >= 4 && <div className="w-px h-10 bg-line mt-1" />}
                </div>
                <div className="bg-base-2 border border-red/20 rounded-xl p-4 flex-1">
                  <div className="text-xs text-red font-mono">Loss event #0 recorded</div>
                  <div className="grid grid-cols-2 gap-2 mt-2 text-xs font-mono">
                    <div><span className="text-lo">Rate before</span><br/><span className="text-hi">1.0000</span></div>
                    <div><span className="text-lo">Rate after</span><br/><span className="text-red">0.5000</span></div>
                  </div>
                </div>
              </motion.div>
            )}

            {step >= 4 && (
              <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="flex gap-3 items-start">
                <div className="w-2.5 h-2.5 rounded-full bg-green mt-1 shrink-0" />
                <div className="bg-base-2 border border-green/20 rounded-xl p-4 flex-1">
                  <div className="text-xs text-orange font-mono">Payout claimable</div>
                  <div className="text-2xl font-bold font-mono text-orange mt-1">+44.97 USDC</div>
                  <div className="text-xs text-lo mt-1">Pro-rata share of loss event #0</div>
                  <a
                    href="https://stellar.expert/explorer/testnet/tx/9604fda511cf50173688aede5ef3373bd434691a51cc3b6e6dfc2aece1cd24ec"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-2 text-xs text-accent hover:underline font-mono"
                  >
                    View demo tx on stellar.expert
                  </a>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function delay(ms: number) { return new Promise(r => setTimeout(r, ms)); }
