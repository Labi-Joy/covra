"use client";
import { useState, useRef } from "react";
import { motion, useInView } from "framer-motion";

const steps = [
  {
    n: "01",
    title: "Deposit with cover",
    body: "Deposit USDC into the protected vault. Pay a 3% annual premium upfront for a 7-day cover window. Your USDC supplies to Blend and earns lending yield.",
    stat: { label: "Annual premium", value: "3%" },
  },
  {
    n: "02",
    title: "Pool is watched",
    body: "The market contract tracks Blend's b_rate. A checkpoint is set when you call poke(). If b_rate drops 10+ basis points from that checkpoint, the trigger condition is met.",
    stat: { label: "Trigger threshold", value: "10 bps" },
  },
  {
    n: "03",
    title: "Anyone triggers",
    body: "No oracle, no vote, no committee. Any wallet can call trigger(). The proof of default is Blend's own state. The loss event is recorded on-chain, immutably.",
    stat: { label: "Who can call trigger()", value: "Anyone" },
  },
  {
    n: "04",
    title: "Claim your payout",
    body: "Your claimable payout appears immediately after the loss event is processed. Pro-rata share of the loss, funded by the underwriting vault. No waiting period.",
    stat: { label: "Lender retains", value: "10%" },
  },
];

export function HowItWorksLanding() {
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section id="how" className="py-20 border-t border-line">
      <div className="max-w-6xl mx-auto px-6">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
        >
          <h2 className="text-6xl sm:text-7xl font-black tracking-tighter leading-[0.93] text-hi mb-4">
            Four steps.<br /><span className="text-orange">No committee.</span>
          </h2>
          <p className="text-mid max-w-md mb-16 leading-relaxed">Deposit, watch, trigger, claim. Each step is permissionless and on-chain.</p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
          <div className="space-y-3">
            {steps.map((step, i) => (
              <motion.button
                key={step.n}
                onClick={() => setActive(i)}
                className={`w-full text-left rounded-2xl border p-6 transition-all duration-200 ${
                  active === i
                    ? "border-orange/40 bg-orange-dim"
                    : "border-line bg-base-2 hover:border-lo"
                }`}
                initial={{ opacity: 0, x: -16 }}
                animate={inView ? { opacity: 1, x: 0 } : {}}
                transition={{ duration: 0.5, delay: i * 0.08 }}
                whileTap={{ scale: 0.99 }}
              >
                <div className="flex items-start gap-5">
                  <span className={`text-3xl font-black font-mono shrink-0 leading-none mt-0.5 ${active === i ? "text-orange" : "text-lo"}`}>
                    {step.n}
                  </span>
                  <div className="flex-1">
                    <div className={`text-base font-bold mb-1 ${active === i ? "text-hi" : "text-mid"}`}>
                      {step.title}
                    </div>
                    {active === i && (
                      <motion.p
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        className="text-sm text-mid leading-relaxed"
                      >
                        {step.body}
                      </motion.p>
                    )}
                  </div>
                </div>
              </motion.button>
            ))}
          </div>

          {/* Right: stat card */}
          <div className="hidden lg:block sticky top-28">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="rounded-2xl border border-line bg-base-2 p-10 space-y-6"
            >
              <div className="text-xs font-mono text-teal-text">{steps[active].n}</div>
              <h3 className="text-3xl font-bold text-hi tracking-tight">{steps[active].title}</h3>
              <p className="text-mid leading-relaxed">{steps[active].body}</p>
              <div className="border-t border-line pt-6">
                <div className="text-xs text-lo font-mono uppercase tracking-wider mb-1">{steps[active].stat.label}</div>
                <div className="text-4xl font-bold font-mono text-orange">{steps[active].stat.value}</div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
