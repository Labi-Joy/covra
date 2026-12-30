"use client";

import { useState } from "react";
import { useApp } from "@/lib/appContext";
import { MARKETS, USDC, REGISTRY } from "@/lib/contracts";

// ── Types ─────────────────────────────────────────────────────────────────────

type Filter = "all" | "loss" | "deposits" | "mine";

interface ActivityItem {
  id: string;
  label: string;
  sublabel: string;
  icon: string;
  iconBg: string;
  txHash: string;
  ts: number; // unix seconds
  filters: Filter[]; // which filter tabs show this row
  participantAddr?: string; // for "Mine" matching
}

// ── Historical events (outside 7-day RPC window, verified on Stellar Expert) ──
// New events created via the Simulate page will be fetched live from the RPC
// for up to 7 days after they occur.

const HISTORICAL: ActivityItem[] = [
  {
    id: "9604fd",
    label: "Payout claimed",
    sublabel: "Lender",
    icon: "✓",
    iconBg: "#D8ECEA",
    txHash: "9604fda511cf50173688aede5ef3373bd434691a51cc3b6e6dfc2aece1cd24ec",
    ts: 1766325857,
    filters: ["all", "mine"],
  },
  {
    id: "e5beb4",
    label: "Loss settled",
    sublabel: "Underwriting vault",
    icon: "→",
    iconBg: "#FBF3E2",
    txHash: "e5beb49044d405add496d406b0e520d85d8337f1476846bddc9e082a696f5cdf",
    ts: 1766325832,
    filters: ["all", "loss"],
  },
  {
    id: "f04bb2",
    label: "Loss event #0 recorded",
    sublabel: "trigger()",
    icon: "!",
    iconBg: "#FFD9C9",
    txHash: "f04bb22149bee18e2230f6545786bc118e10562d16689d20e1d69cc18ac037b4",
    ts: 1766325817,
    filters: ["all", "loss"],
  },
  {
    id: "c0c6f9",
    label: "b_rate dropped 50%",
    sublabel: "simulate_default (test event)",
    icon: "↓",
    iconBg: "#FFD9C9",
    txHash: "c0c6f9a319e0f6f0b2bf373d0c70e12cd41afd22e4fdd11cfa182dd2e9b3cb4b",
    ts: 1766325807,
    filters: ["all", "loss"],
  },
  {
    id: "400507",
    label: "Checkpoint set",
    sublabel: "Market",
    icon: "◎",
    iconBg: "#FBF3E2",
    txHash: "400507469d7cf8c21ff82e251b32e35fb1a22af7ec10538403d85d6d1fa18d5a",
    ts: 1766325787,
    filters: ["all", "loss"],
  },
  {
    id: "4dc277",
    label: "1,000 USDC deposited for cover",
    sublabel: "Lender",
    icon: "+",
    iconBg: "#D8ECEA",
    txHash: "4dc277693b21216bac3bfeed156393b53c9314d9548e538d560b22ccf04f26ea",
    ts: 1766325757,
    filters: ["all", "deposits", "mine"],
  },
  {
    id: "4ffaa6",
    label: "10,000 USDC underwritten",
    sublabel: "Underwriter",
    icon: "+",
    iconBg: "#D8ECEA",
    txHash: "4ffaa699889e45d9f772d9b555b605a7f3b632982f982fea316212e4e62d9fe6",
    ts: 1766325747,
    filters: ["all", "deposits", "mine"],
  },
];

// ── Contract metadata ─────────────────────────────────────────────────────────

const CONTRACT_META: { addr: string; name: string; desc: string }[] = [
  { addr: MARKETS.live.market,      name: "Market",            desc: "Watches b_rate" },
  { addr: MARKETS.live.protected,   name: "Protected vault",   desc: "Holds covered deposits" },
  { addr: MARKETS.live.underwriting,name: "Underwriting vault",desc: "Backs the payouts" },
  { addr: MARKETS.live.pool,        name: "Blend pool",        desc: "Reference Blend pool" },
  { addr: REGISTRY,                 name: "Registry",          desc: "Asset registry" },
  { addr: USDC,                     name: "USDC",              desc: "Test USDC token" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function hashShort(h: string) { return `${h.slice(0, 6)}…${h.slice(-4)}`; }

function fmtEventDate(ts: number) {
  return new Date(ts * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase();
}

function fmtRate(raw: bigint) { return (Number(raw) / 1e12).toFixed(4); }

// ── Copy button ───────────────────────────────────────────────────────────────

function CopyBtn({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      aria-label={`Copy ${label} address`}
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      style={{
        minHeight: 44, border: "1px solid #083F3F", borderRadius: 12,
        background: "#fff", color: "#083F3F",
        fontFamily: "inherit", fontWeight: 700, fontSize: 14,
        cursor: "pointer", padding: "0 14px", flexShrink: 0,
        transition: "background 0.15s",
      }}
    >
      {copied ? "✓" : "Copy"}
    </button>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {[80, 60, 70, 55, 65].map((w, i) => (
        <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", padding: "14px 0", borderBottom: "1px solid #D9E2E0" }}>
          <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#E8EFEE", flexShrink: 0 }} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ height: 14, background: "#E8EFEE", borderRadius: 4, width: `${w}%` }} />
            <div style={{ height: 11, background: "#F0F4F3", borderRadius: 4, width: "40%" }} />
          </div>
          <div style={{ height: 11, background: "#E8EFEE", borderRadius: 4, width: 70 }} />
        </div>
      ))}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ActivityPage() {
  const { data, chainLoading, chainError, refresh, walletAddress } = useApp();
  const [filter, setFilter] = useState<Filter>("all");
  const [showAllContracts, setShowAllContracts] = useState(false);

  const lossEvents = data?.lossEvents ?? [];
  const latestLoss = lossEvents.length > 0 ? lossEvents[lossEvents.length - 1] : null;

  // For "Mine" filter: show events that involved the connected wallet.
  // The historical events are from the original simulate flow (single deployer wallet).
  // New events fetched from RPC would need address matching.
  // We show empty state for Mine unless wallet matches a known participant.
  const KNOWN_PARTICIPANTS = new Set<string>();

  function itemVisible(item: ActivityItem): boolean {
    if (filter === "all") return true;
    if (filter === "mine") {
      if (!walletAddress) return false;
      return item.participantAddr === walletAddress ||
        (item.filters.includes("mine") && KNOWN_PARTICIPANTS.has(walletAddress));
    }
    return item.filters.includes(filter);
  }

  const visibleItems = HISTORICAL.filter(itemVisible);
  const contractsToShow = showAllContracts ? CONTRACT_META : CONTRACT_META.slice(0, 3);

  const SEG: React.CSSProperties = {
    minHeight: 44, border: "1px solid #083F3F", borderRadius: 999,
    background: "#fff", color: "#083F3F",
    fontFamily: "inherit", fontWeight: 700, fontSize: 14,
    cursor: "pointer", padding: "0 18px", flexShrink: 0,
  };
  const SEG_ON: React.CSSProperties = { ...SEG, background: "#083F3F", color: "#F6E7C8" };

  return (
    <div style={{ padding: "0 24px 24px", overflowX: "hidden" }}>
      <div style={{ maxWidth: 1160, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        {chainLoading ? (
          <div style={{ background: "#083F3F", borderRadius: 24, padding: 32, minHeight: 160, display: "flex", alignItems: "center" }}>
            <div style={{ width: "60%", height: 36, background: "rgba(246,231,200,0.1)", borderRadius: 8 }} />
          </div>
        ) : chainError ? (
          <div style={{ background: "#083F3F", color: "#F6E7C8", borderRadius: 24, padding: 32, display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={{ color: "#FF9B85", fontWeight: 700, fontSize: 13 }}>● ERROR</span>
            <p style={{ margin: 0, fontSize: 18 }}>Could not load chain data.</p>
            <button
              onClick={refresh}
              style={{ alignSelf: "flex-start", minHeight: 44, padding: "0 20px", background: "#F3521B", color: "#0B2323", border: 0, borderRadius: 999, fontWeight: 700, fontSize: 15, cursor: "pointer" }}
            >
              Retry
            </button>
          </div>
        ) : !latestLoss ? (
          <section style={{ background: "#083F3F", color: "#F6E7C8", borderRadius: 24, padding: 32 }}>
            <span style={{ font: "700 13px var(--font-jetbrains, monospace)", color: "#6EE7B7" }}>● NO LOSS EVENTS</span>
            <h1 style={{ margin: "12px 0 8px", fontSize: 40, lineHeight: 1.1 }}>No loss events. Pool is healthy.</h1>
            <span style={{ fontSize: 16 }}>The b_rate has held its checkpoint since deployment. Nothing to settle.</span>
          </section>
        ) : (
          <section style={{
            background: "#083F3F", color: "#F6E7C8", borderRadius: 24, padding: 32,
            display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start",
          }}>
            {/* Left */}
            <div style={{ flex: "1 1 min(360px, 100%)", minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
              <span suppressHydrationWarning style={{ font: "700 13px var(--font-jetbrains, monospace)", color: "#FF9B85" }}>
                ● LOSS EVENT #{latestLoss.index} · {fmtEventDate(Number(latestLoss.timestamp))}
              </span>
              <h1 style={{ margin: 0, fontSize: 40, lineHeight: 1.1 }}>The pool dropped. Covra settled it on-chain.</h1>
              <span style={{ fontSize: 16 }}>A test default on Stellar Testnet. Every step below has a transaction.</span>
            </div>
            {/* Right */}
            <div style={{ flex: "1 1 min(360px, 100%)", minWidth: 0, display: "flex", flexDirection: "column", gap: 10 }}>
              <span style={{ fontFamily: "var(--font-jetbrains, monospace)", fontSize: 13 }}>b_rate</span>
              <div style={{
                display: "flex", flexWrap: "wrap", gap: 14, alignItems: "baseline",
                fontFamily: "var(--font-jetbrains, monospace)", fontWeight: 700,
                fontSize: "clamp(28px, 6vw, 44px)",
              }}>
                <span>{fmtRate(latestLoss.rateBefore)}</span>
                <span>→</span>
                <span style={{ color: "#FF9B85" }}>{fmtRate(latestLoss.rateAfter)}</span>
              </div>
              {(() => {
                const pct = ((Number(latestLoss.rateBefore - latestLoss.rateAfter) / Number(latestLoss.rateBefore)) * 100).toFixed(2);
                return (
                  <span style={{
                    alignSelf: "flex-start", background: "#F3521B", color: "#0B2323",
                    borderRadius: 99, padding: "4px 14px", fontWeight: 700,
                  }}>
                    −{pct}%
                  </span>
                );
              })()}
            </div>
          </section>
        )}

        {/* ── Main two-column ──────────────────────────────────────────────── */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>

          {/* Timeline */}
          <section style={{
            boxSizing: "border-box", minWidth: 0,
            flex: "2 1 min(440px, 100%)",
            border: "1px solid #D9E2E0", borderRadius: 20, padding: 20,
          }}>
            {/* Filter bar */}
            <div role="group" aria-label="Filter activity" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {(["all", "loss", "deposits", "mine"] as Filter[]).map((f) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  style={filter === f ? SEG_ON : SEG}
                >
                  {f === "all" ? "All" : f === "loss" ? "Loss event" : f === "deposits" ? "Deposits" : "Mine"}
                </button>
              ))}
            </div>

            {/* Event list */}
            <ol style={{ margin: "8px 0 0", padding: 0, listStyle: "none" }}>
              {chainLoading ? (
                <Skeleton />
              ) : filter === "mine" && !walletAddress ? (
                <li style={{ padding: "32px 0", textAlign: "center" }}>
                  <p style={{ margin: 0, fontWeight: 700, color: "#0B2323" }}>Connect a wallet to see your activity.</p>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "#4A5F5F" }}>
                    Connect the wallet that made the deposit or payout.
                  </p>
                </li>
              ) : visibleItems.length === 0 ? (
                <li style={{ padding: "32px 0", textAlign: "center" }}>
                  <p style={{ margin: 0, fontWeight: 700, color: "#0B2323" }}>
                    {filter === "mine" ? "No activity for this wallet." : "No events yet."}
                  </p>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "#4A5F5F" }}>
                    {filter === "mine"
                      ? "Connect the wallet that made the deposit or payout."
                      : "Events will appear here when they occur."}
                  </p>
                </li>
              ) : (
                visibleItems.map((item, i) => (
                  <li
                    key={item.id}
                    style={{
                      display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap",
                      padding: "14px 0",
                      borderBottom: i < visibleItems.length - 1 ? "1px solid #D9E2E0" : "none",
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 36, height: 36, flexShrink: 0, borderRadius: "50%",
                        background: item.iconBg,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontWeight: 700, fontSize: 15,
                      }}
                    >
                      {item.icon}
                    </span>
                    <span style={{ flex: "1 1 180px", minWidth: 0, display: "flex", flexDirection: "column" }}>
                      <b style={{ fontWeight: 700 }}>{item.label}</b>
                      <span style={{ fontSize: 13, color: "#4A5F5F" }}>{item.sublabel}</span>
                    </span>
                    <a
                      href={`https://stellar.expert/explorer/testnet/tx/${item.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontFamily: "var(--font-jetbrains, monospace)", fontSize: 13, color: "#083F3F", whiteSpace: "nowrap" }}
                    >
                      {hashShort(item.txHash)} ↗
                    </a>
                  </li>
                ))
              )}
            </ol>
          </section>

          {/* Contracts */}
          <section style={{
            boxSizing: "border-box", minWidth: 0,
            flex: "1 1 min(300px, 100%)",
            background: "#FBF3E2", borderRadius: 20, padding: 20,
          }}>
            <h2 style={{ margin: "0 0 2px", fontSize: 20 }}>Contracts</h2>
            <span style={{ fontSize: 14, color: "#4A5F5F" }}>Stellar Testnet</span>

            <ul style={{ margin: "8px 0", padding: 0, listStyle: "none" }}>
              {contractsToShow.map((c, i) => {
                const addr = c.addr;
                return (
                  <li
                    key={c.addr}
                    style={{
                      padding: "12px 0",
                      borderBottom: i < contractsToShow.length - 1 ? "1px solid #EADFC4" : "none",
                      display: "flex", gap: 10, alignItems: "center",
                    }}
                  >
                    <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                      <b style={{ fontWeight: 700 }}>{c.name}</b>
                      <span style={{ fontSize: 13, color: "#4A5F5F" }}>{c.desc}</span>
                      <code style={{
                        fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        display: "block", color: "#0B2323",
                      }}>
                        {addr.slice(0, 30)}…
                      </code>
                    </span>
                    <CopyBtn text={addr} label={c.name} />
                  </li>
                );
              })}
            </ul>

            <button
              onClick={() => setShowAllContracts((v) => !v)}
              style={{
                minHeight: 44, border: "1px solid #083F3F", borderRadius: 12,
                background: "#fff", color: "#083F3F",
                fontFamily: "inherit", fontWeight: 700, fontSize: 14,
                cursor: "pointer", padding: "0 14px",
              }}
            >
              {showAllContracts ? "Show fewer" : "Show all 6 contracts"}
            </button>
          </section>

        </div>
      </div>
    </div>
  );
}
