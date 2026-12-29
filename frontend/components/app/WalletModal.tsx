"use client";

import { useEffect, useState, useCallback } from "react";
import { HORIZON_URL } from "@/lib/contracts";

interface WalletModalProps {
  address: string;
  usdcBalance: bigint;
  onDisconnect: () => void;
  onClose: () => void;
}

function fmt(n: bigint, decimals = 7) {
  const s = n.toString().padStart(decimals + 1, "0");
  const int = s.slice(0, s.length - decimals) || "0";
  const dec = s.slice(-decimals).replace(/0+$/, "") || "0";
  return `${Number(int + "." + dec).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

function short(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-6)}`;
}

export function WalletModal({ address, usdcBalance, onDisconnect, onClose }: WalletModalProps) {
  const [xlmBalance, setXlmBalance] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`${HORIZON_URL}/accounts/${address}`)
      .then((r) => r.json())
      .then((data) => {
        const xlm = data.balances?.find((b: { asset_type: string }) => b.asset_type === "native");
        if (xlm) setXlmBalance(parseFloat(xlm.balance).toLocaleString(undefined, { maximumFractionDigits: 2 }));
      })
      .catch(() => setXlmBalance("—"));
  }, [address]);

  const copy = useCallback(() => {
    navigator.clipboard.writeText(address).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [address]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end pt-24 pr-4 lg:pr-12" onClick={onClose}>
      <div
        className="w-80 border border-foreground/15 shadow-2xl"
        style={{ background: "#083F3F" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-foreground/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green animate-pulse" />
            <span className="text-xs font-mono" style={{ color: "rgba(242,224,188,0.75)" }}>Testnet · Connected</span>
          </div>
          <button onClick={onClose} className="text-foreground/40 hover:text-foreground transition-colors text-lg leading-none">
            ×
          </button>
        </div>

        {/* Address */}
        <div className="px-5 py-5 border-b border-foreground/10">
          <p className="text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "rgba(242,224,188,0.65)" }}>Wallet address</p>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-mono" style={{ color: "#F2E0BC" }}>{short(address)}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={copy}
                className="text-xs font-mono px-2 py-1 border transition-colors"
                style={{
                  borderColor: copied ? "#0D7170" : "rgba(242,224,188,0.25)",
                  color: copied ? "#0D7170" : "rgba(242,224,188,0.75)",
                }}
              >
                {copied ? "copied" : "copy"}
              </button>
              <a
                href={`https://stellar.expert/explorer/testnet/account/${address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-mono px-2 py-1 border transition-colors hover:border-teal/60"
                style={{ borderColor: "rgba(242,224,188,0.25)", color: "rgba(242,224,188,0.75)" }}
              >
                explorer ↗
              </a>
            </div>
          </div>
        </div>

        {/* Balances */}
        <div className="px-5 py-5 border-b border-foreground/10 space-y-4">
          <p className="text-xs font-mono uppercase tracking-wider" style={{ color: "rgba(242,224,188,0.65)" }}>Balances</p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold" style={{ background: "rgba(242,224,188,0.1)", color: "#F2E0BC" }}>
                ✦
              </div>
              <span className="text-sm" style={{ color: "rgba(242,224,188,0.85)" }}>XLM</span>
            </div>
            <span className="text-sm font-mono font-semibold" style={{ color: "#F2E0BC" }}>
              {xlmBalance ?? "…"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold" style={{ background: "rgba(242,224,188,0.1)", color: "#F2E0BC" }}>
                $
              </div>
              <span className="text-sm" style={{ color: "rgba(242,224,188,0.85)" }}>Test USDC</span>
            </div>
            <span className="text-sm font-mono font-semibold" style={{ color: "#F2E0BC" }}>
              {fmt(usdcBalance)}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4">
          <button
            onClick={onDisconnect}
            className="w-full py-2.5 text-sm font-medium transition-all border"
            style={{ borderColor: "rgba(243,82,27,0.4)", color: "#F3521B" }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.background = "rgba(243,82,27,0.08)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.background = "transparent";
            }}
          >
            Disconnect wallet
          </button>
        </div>
      </div>
    </div>
  );
}
