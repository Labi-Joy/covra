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
    <div className="px-6 lg:px-8 py-6 max-w-5xl">
      <div className="grid lg:grid-cols-2 gap-10 lg:gap-16">

        {/* Loss events */}
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-foreground/40 mb-5">Loss events</p>

          {chainLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-16 rounded-lg animate-pulse" style={{ background: "rgba(0,0,0,0.04)" }} />
              ))}
            </div>
          ) : (data?.lossEvents.length ?? 0) === 0 ? (
            <div className="border border-foreground/10 rounded-lg p-6">
              <div className="flex items-center gap-2.5 mb-2">
                <span className="w-2 h-2 rounded-full" style={{ background: "#0D7170" }} />
                <span className="text-sm font-mono text-foreground/50">No defaults recorded</span>
              </div>
              <p className="text-sm leading-relaxed text-foreground/35 pl-4">
                Loss events appear when b_rate drops 10+ basis points from the last checkpoint.
              </p>
            </div>
          ) : (
            <div className="space-y-px">
              {data!.lossEvents.map((ev) => (
                <div key={ev.index} className="border border-foreground/10 rounded-lg p-5 group">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <span className="text-xs font-mono text-foreground/35">Loss event #{ev.index}</span>
                      <div className="text-xl font-bold font-mono mt-1 tracking-tight">
                        <span className="text-foreground/50">{fmtRate(ev.rateBefore)}</span>
                        <span className="mx-2 text-foreground/20">&rarr;</span>
                        <span style={{ color: "#EF4444" }}>{fmtRate(ev.rateAfter)}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className="text-xs font-mono px-2 py-1 rounded"
                        style={{ background: "rgba(239,68,68,0.1)", color: "#EF4444" }}
                      >
                        -{((Number(ev.rateBefore - ev.rateAfter) / Number(ev.rateBefore)) * 100).toFixed(2)}%
                      </span>
                      <p className="text-xs font-mono mt-1.5 text-foreground/35">
                        {new Date(Number(ev.timestamp) * 1000).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                    </div>
                  </div>
                  <a
                    href={`https://stellar.expert/explorer/testnet/contract/${CONTRACTS.MARKET}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-mono hover:underline"
                    style={{ color: "#0D7170" }}
                  >
                    View on Stellar Expert &rarr;
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Contract addresses */}
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-foreground/40 mb-5">Contract addresses</p>
          <div className="border border-foreground/10 rounded-lg overflow-hidden">
            <div className="space-y-px">
              {visibleKeys.map((key, i) => {
                const addr = CONTRACTS[key];
                return (
                  <div
                    key={key}
                    className="flex items-center gap-3 px-4 py-3.5"
                    style={i > 0 ? { borderTop: "1px solid rgba(17,17,16,0.06)" } : {}}
                  >
                    <span className="text-xs font-mono w-20 shrink-0 lowercase text-foreground/40">{key}</span>
                    <a
                      href={`https://stellar.expert/explorer/testnet/contract/${addr}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs flex-1 truncate hover:underline text-foreground/55"
                    >
                      {addr}
                    </a>
                    <CopyBtn text={addr} />
                  </div>
                );
              })}
            </div>
          </div>
          <button
            onClick={() => setShowAll((v) => !v)}
            className="mt-3 text-xs font-mono text-foreground/35 hover:text-foreground/60 transition-colors"
          >
            {showAll ? "Show fewer" : "Show all 6 contracts"}
          </button>
        </div>
      </div>
    </div>
  );
}
