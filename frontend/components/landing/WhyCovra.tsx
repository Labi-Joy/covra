"use client";

import { useState } from "react";

const DEPOSIT = 1000;
// From the deployed contracts: cover pays 90% of a loss, and the top rate for new cover is 3% a year.
const COVERAGE = 0.9;
const PREMIUM = (DEPOSIT * 0.03 * 30) / 365;

const PRESETS = [
  { label: "No loss", pct: 0 },
  { label: "10%", pct: 10 },
  { label: "February 2026", pct: 52.4 },
];

const REASONS = [
  {
    title: "The pool is the proof",
    desc: "Covra reads the same rate Blend uses to work out your balance. If that rate is cut, the loss is on record. No outside price feed is involved.",
  },
  {
    title: "No one judges your claim",
    desc: "Anyone can record the loss, and the contract works out each share. You then claim yours from your own wallet.",
  },
  {
    title: "You know the cost first",
    desc: "Cover costs 1% to 3% a year, paid once upfront. You see the exact amount before you sign.",
  },
];

const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Outcome({ name, left, note, color, strong }: { name: string; left: number; note: string; color: string; strong?: boolean }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="text-[16px] font-semibold" style={{ color: "#0A1E1E" }}>{name}</span>
        <span className={`${strong ? "text-4xl lg:text-5xl" : "text-3xl lg:text-4xl"} font-bold tracking-tight tabular-nums`} style={{ color }}>
          {money(left)} <span className="text-[16px] font-semibold tracking-normal">USDC</span>
        </span>
      </div>
      <div className="mt-3 h-4 rounded-full overflow-hidden" style={{ background: "rgba(10,30,30,0.1)" }}>
        <div className="h-full rounded-full" style={{ width: `${(left / DEPOSIT) * 100}%`, background: color }} />
      </div>
      <p className="mt-3 text-sm leading-relaxed tabular-nums" style={{ color: "#4A5F5F" }}>{note}</p>
    </div>
  );
}

export function WhyCovra() {
  const [pct, setPct] = useState(52.4);
  const loss = (DEPOSIT * pct) / 100;
  const payout = loss * COVERAGE;

  return (
    <section id="why" className="relative py-24 lg:py-32 scroll-mt-16">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
        <div className="grid lg:grid-cols-[5fr_6fr] gap-12 lg:gap-20 items-center">
          <div>
            <span className="inline-flex items-center gap-3 text-sm font-mono mb-6" style={{ color: "#4A5F5F" }}>
              <span className="w-8 h-px bg-foreground/30" />
              Why Covra
            </span>
            <h2 className="text-4xl lg:text-6xl font-bold tracking-tight" style={{ textWrap: "balance" }}>
              The pool takes a loss.
              <br />
              <span style={{ color: "#0D7170" }}>You get 90% of yours back.</span>
            </h2>
            <p className="mt-6 text-lg max-w-xl leading-relaxed" style={{ color: "#4A5F5F" }}>
              Blend lenders share any loss the pool can&apos;t absorb. With active cover, you can claim most of your
              share back, up to what underwriters have put in.
            </p>
          </div>

          <div className="rounded-3xl p-6 sm:p-8 lg:p-10" style={{ background: "#FBF3E2" }}>
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="why-loss" className="text-[16px] font-semibold" style={{ color: "#0A1E1E" }}>
                If the pool cuts balances by
              </label>
              <span className="text-2xl font-bold tabular-nums" style={{ color: "#0A1E1E" }}>{pct.toFixed(1)}%</span>
            </div>
            <input
              id="why-loss"
              type="range"
              min={0}
              max={60}
              step={0.1}
              value={pct}
              onChange={(e) => setPct(Number(e.target.value))}
              className="w-full h-11 mt-1 cursor-pointer"
              style={{ accentColor: "#F3521B" }}
            />
            <div className="flex flex-wrap gap-2 mt-1">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={pct === p.pct}
                  onClick={() => setPct(p.pct)}
                  className="min-h-11 px-4 rounded-full text-sm font-semibold"
                  style={{
                    background: pct === p.pct ? "#083F3F" : "#fff",
                    color: pct === p.pct ? "#F2E0BC" : "#083F3F",
                    border: "1px solid #083F3F",
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="mt-9 space-y-9">
              <Outcome name="Without Covra" left={DEPOSIT - loss} color="#C73E0E" note={loss ? `You lose ${money(loss)}.` : "You lose nothing."} />
              <Outcome
                strong
                name="With Covra"
                left={DEPOSIT - loss + payout - PREMIUM}
                color="#0D7170"
                note={loss ? `You claim ${money(payout)}, after paying ${money(PREMIUM)} for cover.` : `You paid ${money(PREMIUM)} for cover you didn't need.`}
              />
            </div>

            <p className="mt-8 text-sm leading-relaxed" style={{ color: "#4A5F5F" }}>
              Example: 1,000 USDC covered for 30 days at the highest rate, with enough underwriting to pay in full.
              Interest not included. In February 2026, one pool cut XLM deposits by about 52%.
            </p>
          </div>
        </div>

        <div className="mt-16 lg:mt-24 grid md:grid-cols-3 gap-10 lg:gap-16">
          {REASONS.map((r) => (
            <div key={r.title}>
              <h3 className="text-xl lg:text-2xl font-bold tracking-tight" style={{ color: "#0A1E1E" }}>{r.title}</h3>
              <p className="mt-3 text-[16px] leading-relaxed" style={{ color: "#4A5F5F" }}>{r.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
