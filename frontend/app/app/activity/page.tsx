"use client";

import { useState } from "react";
import { useApp } from "@/lib/appContext";
import { CONTRACTS } from "@/lib/contracts";
import { fmtRate } from "@/lib/formatters";

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className="p-1.5 transition-all shrink-0"
      style={{ color: "rgba(0,0,0,0.3)" }}
      title="Copy address"
    >
      {copied ? (
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
          <path d="M2 7l3 3 6-6" stroke="#0D7170" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
          <rect x="4" y="4" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M9 4V2.5A1.5 1.5 0 007.5 1h-5A1.5 1.5 0 001 2.5v5A1.5 1.5 0 002.5 9H4" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      )}
    </button>
  );
}

const primaryContractKeys = ["MARKET", "PVAULT", "UVAULT"] as const;
const secondaryContractKeys = ["DEMO_POOL", "REGISTRY", "USDC"] as const;
const allContractKeys = [...primaryContractKeys, ...secondaryContractKeys] as const;

export default function ActivityPage() {
  const { data, chainLoading } = useApp();
  const [showAll, setShowAll] = useState(false);

  const visibleKeys = showAll ? allContractKeys : primaryContractKeys;

  return (
    <div className="px-6 lg:px-8 py-7 max-w-5xl font-sans">
      <div className="grid lg:grid-cols-[1fr_380px] gap-6 items-start">

        {/* Left: Loss Events */}
        <div>
          {chainLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-24 rounded-xl animate-pulse" style={{ background: "rgba(0,0,0,0.04)" }} />
              ))}
            </div>
          ) : (data?.lossEvents.length ?? 0) === 0 ? (
            <div className="border border-foreground/8 rounded-xl p-8 bg-white text-center">
              <div className="flex justify-center mb-4">
                <svg width="32" height="32" viewBox="0 0 32 32" fill="none" style={{ color: "#0D7170" }}>
                  <circle cx="16" cy="16" r="12" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.3" />
                  <path d="M10 16l4 4 8-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <p className="text-sm font-semibold font-sans mt-1" style={{ color: "#111110" }}>
                No loss events recorded
              </p>
              <p className="text-xs font-sans mt-1" style={{ color: "rgba(17,17,16,0.4)" }}>
                The pool has not experienced a confirmed b_rate drop since deployment.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {data!.lossEvents.map((ev) => {
                const dropPct = ((Number(ev.rateBefore - ev.rateAfter) / Number(ev.rateBefore)) * 100).toFixed(2);
                return (
                  <div
                    key={ev.index}
                    className="border border-foreground/10 rounded-xl p-6 bg-white"
                  >
                    <div className="flex justify-between items-start mb-5">
                      <span
                        className="text-[11px] font-mono"
                        style={{ color: "rgba(17,17,16,0.4)" }}
                      >
                        Loss event #{ev.index}
                      </span>
                      <span
                        className="text-[11px] font-mono"
                        style={{ color: "rgba(17,17,16,0.35)" }}
                      >
                        {new Date(Number(ev.timestamp) * 1000).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>

                    {/* Rate drop visual centrepiece */}
                    <div className="flex items-center gap-2 flex-wrap mb-5">
                      <span className="text-3xl font-bold font-mono" style={{ color: "rgba(17,17,16,0.5)" }}>
                        {fmtRate(ev.rateBefore)}
                      </span>
                      <span className="text-3xl font-mono mx-1" style={{ color: "rgba(17,17,16,0.2)" }}>
                        &rarr;
                      </span>
                      <span className="text-3xl font-bold font-mono" style={{ color: "#EF4444" }}>
                        {fmtRate(ev.rateAfter)}
                      </span>
                      <span
                        className="text-sm font-mono font-bold px-2.5 py-1 rounded-lg ml-2"
                        style={{ background: "rgba(239,68,68,0.1)", color: "#EF4444" }}
                      >
                        -{dropPct}%
                      </span>
                    </div>

                    <a
                      href={`https://stellar.expert/explorer/testnet/contract/${CONTRACTS.MARKET}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono inline-block hover:underline"
                      style={{ color: "#0D7170" }}
                    >
                      View on Stellar Expert &rarr;
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Contract Addresses */}
        <div>
          <div className="border border-foreground/8 rounded-xl p-5 bg-white">
            <p className="text-sm font-semibold font-sans mb-1" style={{ color: "#111110" }}>
              Contracts
            </p>
            <p className="text-xs font-sans mb-4" style={{ color: "rgba(17,17,16,0.4)" }}>
              Stellar Testnet · All contracts are verified open source
            </p>
            <div>
              {visibleKeys.map((key, i) => {
                const addr = CONTRACTS[key];
                return (
                  <div
                    key={key}
                    className="flex items-center gap-3 py-3 border-b"
                    style={{ borderColor: "rgba(17,17,16,0.06)" }}
                  >
                    <span
                      className="text-xs font-mono w-16 shrink-0 lowercase"
                      style={{ color: "rgba(17,17,16,0.4)" }}
                    >
                      {key.toLowerCase()}
                    </span>
                    <a
                      href={`https://stellar.expert/explorer/testnet/contract/${addr}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs flex-1 truncate hover:underline"
                      style={{ color: "rgba(17,17,16,0.6)" }}
                    >
                      {addr}
                    </a>
                    <CopyBtn text={addr} />
                  </div>
                );
              })}
            </div>
            <button
              onClick={() => setShowAll((v) => !v)}
              className="mt-3 text-xs font-mono transition-colors"
              style={{ color: "rgba(17,17,16,0.35)" }}
              onMouseEnter={(e) => ((e.target as HTMLElement).style.color = "rgba(17,17,16,0.6)")}
              onMouseLeave={(e) => ((e.target as HTMLElement).style.color = "rgba(17,17,16,0.35)")}
            >
              {showAll ? "Show fewer" : "Show all 6 contracts"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
