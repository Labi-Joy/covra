"use client";

import { useEffect, useState, useCallback } from "react";
import { HORIZON_URL } from "@/lib/contracts";
import { StatusDot } from "@/components/StatusDot";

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
    navigator.clipboard
      .writeText(address)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch((err) => {
        console.error("Failed to copy wallet address:", err);
      });
  }, [address]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end pt-[54px] pr-6 lg:pr-8" onClick={onClose}>
      <div
        className="w-80 rounded-xl border shadow-2xl overflow-hidden"
        style={{ background: "#fff", borderColor: "rgba(17,17,16,0.12)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#E8EEED" }}>
          <div className="flex items-center gap-2">
            <StatusDot color="#0D7170" size={8} marginRight={0} />
            <span className="text-xs font-mono font-bold" style={{ color: "#0D7170" }}>Testnet · Connected</span>
          </div>
          <button
            onClick={onClose}
            className="transition-colors text-lg leading-none"
            style={{ color: "#0D7170" }}
          >
            ×
          </button>
        </div>

        {/* Address */}
        <div className="px-5 py-5 border-b" style={{ borderColor: "#E8EEED" }}>
          <p className="text-xs font-mono font-bold uppercase tracking-wider mb-2" style={{ color: "#111110" }}>Wallet address</p>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-mono font-bold" style={{ color: "#0D7170" }}>{short(address)}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={copy}
                className="text-xs font-mono px-2 py-1 rounded-md border transition-colors"
                style={{
                  background: "transparent",
                  borderColor: copied ? "#0D7170" : "rgba(13,113,112,0.35)",
                  color: "#0D7170",
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "rgba(13,113,112,0.08)";
                  (e.currentTarget as HTMLElement).style.borderColor = "#0D7170";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "transparent";
                  (e.currentTarget as HTMLElement).style.borderColor = copied ? "#0D7170" : "rgba(13,113,112,0.35)";
                }}
              >
                {copied ? "copied" : "copy"}
              </button>
              <a
                href={`https://stellar.expert/explorer/testnet/account/${address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-mono px-2 py-1 rounded-md border transition-colors"
                style={{ background: "transparent", borderColor: "rgba(13,113,112,0.35)", color: "#0D7170" }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "rgba(13,113,112,0.08)";
                  (e.currentTarget as HTMLElement).style.borderColor = "#0D7170";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.background = "transparent";
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(13,113,112,0.35)";
                }}
              >
                explorer ↗
              </a>
            </div>
          </div>
        </div>

        {/* Balances */}
        <div className="px-5 py-5 border-b space-y-4" style={{ borderColor: "#E8EEED" }}>
          <p className="text-xs font-mono font-bold uppercase tracking-wider" style={{ color: "#111110" }}>Balances</p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 flex items-center justify-center">
                <img src="/xlm.png" alt="XLM" className="w-6 h-6 rounded-full object-contain" />
              </div>
              <span className="text-sm" style={{ color: "#0D7170" }}>XLM</span>
            </div>
            <span className="text-sm font-mono font-bold" style={{ color: "#0D7170" }}>
              {xlmBalance ?? "…"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 flex items-center justify-center">
                <img src="/usdc.png" alt="USDC" className="rounded-full object-contain" style={{ width: "18px", height: "18px" }} />
              </div>
              <span className="text-sm" style={{ color: "#0D7170" }}>Test USDC</span>
            </div>
            <span className="text-sm font-mono font-bold" style={{ color: "#0D7170" }}>
              {fmt(usdcBalance)}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4">
          <button
            onClick={onDisconnect}
            className="w-full py-2.5 rounded-xl text-sm font-medium transition-all border"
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
