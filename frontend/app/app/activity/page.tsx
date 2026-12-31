"use client";

import { Fragment, useEffect, useState } from "react";
import { useApp } from "@/lib/appContext";
import { MARKETS, USDC, REGISTRY } from "@/lib/contracts";
import { fetchRecentActivity, ActivityEvent } from "@/lib/chain";
import { useNow } from "@/lib/useNow";
import { StatusDot } from "@/components/StatusDot";

// ── Types ─────────────────────────────────────────────────────────────────────

type Filter = "all" | "loss" | "deposits" | "mine";

interface ActivityItem {
  id: string;
  label: string;
  sublabel: string;
  icon: string;
  iconBg: string;
  txHash: string;
  ts: number;
  filters: Filter[];
  participantAddr?: string | null;
  legacy?: boolean;
}

// ── Map live ActivityEvent → ActivityItem ─────────────────────────────────────

function toItem(ev: ActivityEvent): ActivityItem {
  const filters: Filter[] = ["all"];
  if (ev.kind === "loss") filters.push("loss");
  if (ev.kind === "deposit" || ev.kind === "underwriting") filters.push("deposits");
  if (ev.participant) filters.push("mine");

  const { icon, iconBg } = (() => {
    switch (ev.kind) {
      case "deposit":     return { icon: "+",  iconBg: "#D8ECEA" };
      case "claim":       return { icon: "✓",  iconBg: "#D8ECEA" };
      case "loss":        return { icon: "!",  iconBg: "#FFD9C9" };
      case "withdraw":    return { icon: "←",  iconBg: "#FBF3E2" };
      case "cover":       return { icon: "↻",  iconBg: "#FBF3E2" };
      case "underwriting":return { icon: "+",  iconBg: "#D8ECEA" };
      default:            return { icon: "·",  iconBg: "#F0F4F3" };
    }
  })();

  return {
    id: ev.id,
    label: ev.label,
    sublabel: ev.sublabel,
    icon,
    iconBg,
    txHash: ev.txHash,
    ts: ev.ts,
    filters,
    participantAddr: ev.participant,
    legacy: ev.legacy,
  };
}

// ── Hardcoded demo history (pre-redeploy transactions, still on-chain) ────────
// Kept as proof-of-concept reference — real live events supplement these.

// These are real Stellar testnet transactions from a full E2E run on Dec 20 2026,
// on the previous contract deployment. Kept as proof that the full flow works end-to-end.
// Any new activity you create will appear above these in the live feed.
const DEMO_HISTORY: ActivityItem[] = [
  {
    id: "9604fd",
    label: "449.74 USDC payout claimed",
    sublabel: "Proof-of-concept · Dec 20 2026 · on-chain",
    icon: "✓", iconBg: "#D8ECEA",
    txHash: "9604fda511cf50173688aede5ef3373bd434691a51cc3b6e6dfc2aece1cd24ec",
    ts: 1766325857,
    filters: ["all", "loss"],
  },
  {
    id: "e5beb4",
    label: "Loss settled, underwriting vault paid out",
    sublabel: "Proof-of-concept · Dec 20 2026 · on-chain",
    icon: "→", iconBg: "#FBF3E2",
    txHash: "e5beb49044d405add496d406b0e520d85d8337f1476846bddc9e082a696f5cdf",
    ts: 1766325832,
    filters: ["all", "loss"],
  },
  {
    id: "f04bb2",
    label: "Loss event #0 recorded",
    sublabel: "Proof-of-concept · Dec 20 2026 · on-chain",
    icon: "!", iconBg: "#FFD9C9",
    txHash: "f04bb22149bee18e2230f6545786bc118e10562d16689d20e1d69cc18ac037b4",
    ts: 1766325817,
    filters: ["all", "loss"],
  },
  {
    id: "c0c6f9",
    label: "b_rate dropped 50%, bad debt written off",
    sublabel: "Proof-of-concept · Dec 20 2026 · on-chain",
    icon: "↓", iconBg: "#FFD9C9",
    txHash: "c0c6f9a319e0f6f0b2bf373d0c70e12cd41afd22e4fdd11cfa182dd2e9b3cb4b",
    ts: 1766325807,
    filters: ["all", "loss"],
  },
  {
    id: "400507",
    label: "Checkpoint set",
    sublabel: "Proof-of-concept · Dec 20 2026 · on-chain",
    icon: "◎", iconBg: "#FBF3E2",
    txHash: "400507469d7cf8c21ff82e251b32e35fb1a22af7ec10538403d85d6d1fa18d5a",
    ts: 1766325787,
    filters: ["all"],
  },
  {
    id: "4dc277",
    label: "1,000 USDC deposited with cover",
    sublabel: "Proof-of-concept · Dec 20 2026 · on-chain",
    icon: "+", iconBg: "#D8ECEA",
    txHash: "4dc277693b21216bac3bfeed156393b53c9314d9548e538d560b22ccf04f26ea",
    ts: 1766325757,
    filters: ["all", "deposits"],
  },
  {
    id: "4ffaa6",
    label: "10,000 USDC underwritten",
    sublabel: "Proof-of-concept · Dec 20 2026 · on-chain",
    icon: "+", iconBg: "#D8ECEA",
    txHash: "4ffaa699889e45d9f772d9b555b605a7f3b632982f982fea316212e4e62d9fe6",
    ts: 1766325747,
    filters: ["all", "deposits"],
  },
];

// ── Contract metadata ─────────────────────────────────────────────────────────

const CONTRACT_META = [
  { addr: MARKETS.drill.market,       name: "Market (drill)",          desc: "Watches b_rate on drill pool" },
  { addr: MARKETS.drill.protected,    name: "Protected vault (drill)", desc: "Holds covered deposits" },
  { addr: MARKETS.drill.underwriting, name: "Underwriting vault (drill)", desc: "Backs the payouts" },
  { addr: MARKETS.live.market,        name: "Market (live)",           desc: "Watches Blend TestnetV2" },
  { addr: MARKETS.live.protected,     name: "Protected vault (live)",  desc: "Live covered deposits" },
  { addr: USDC,                       name: "USDC",                    desc: "Stellar Asset Contract" },
  { addr: REGISTRY,                   name: "Registry",                desc: "Market registry" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function hashShort(h: string) { return `${h.slice(0, 6)}…${h.slice(-4)}`; }

function fmtEventDate(ts: number) {
  return new Date(ts * 1000).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  }).toUpperCase();
}

/** Relative time like "5 mins ago", falling back to the absolute date past 7 days. */
function fmtRelativeTime(ts: number, nowSeconds: number): string {
  const diff = Math.max(0, nowSeconds - ts);
  if (diff < 45) return "just now";
  if (diff < 90) return "1 min ago";
  const mins = Math.round(diff / 60);
  if (mins < 60) return `${mins} mins ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return hrs === 1 ? "1 hr ago" : `${hrs} hrs ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return days === 1 ? "1 day ago" : `${days} days ago`;
  return fmtEventDate(ts);
}

function fmtAbsoluteTooltip(ts: number): string {
  return new Date(ts * 1000).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

function fmtRate(raw: bigint) { return (Number(raw) / 1e12).toFixed(4); }

// ── Copy button ───────────────────────────────────────────────────────────────

function CopyBtn({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      aria-label={`Copy ${label} address`}
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); }}
      style={{
        minHeight: 44, border: "1px solid #083F3F", borderRadius: 12,
        background: "#fff", color: "#083F3F",
        fontFamily: "inherit", fontWeight: 700, fontSize: 14,
        cursor: "pointer", padding: "0 14px", flexShrink: 0,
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
  const { data, chainLoading, chainError, refresh, walletAddress, market } = useApp();
  const nowSeconds = useNow();
  const [filter, setFilter] = useState<Filter>("all");
  const [showAllContracts, setShowAllContracts] = useState(false);
  const [liveItems, setLiveItems] = useState<ActivityItem[]>([]);
  const [liveLoading, setLiveLoading] = useState(true);
  const [liveError, setLiveError] = useState<string | null>(null);

  // Fetch live events from both markets on mount
  useEffect(() => {
    let cancelled = false;
    setLiveLoading(true);
    setLiveError(null);
    Promise.all([
      fetchRecentActivity("drill").catch(() => [] as ActivityEvent[]),
      fetchRecentActivity("live").catch(() => [] as ActivityEvent[]),
    ]).then(([drillEvs, liveEvs]) => {
      if (cancelled) return;
      const all = [...drillEvs, ...liveEvs]
        .map(toItem)
        .sort((a, b) => b.ts - a.ts);
      setLiveItems(all);
      setLiveLoading(false);
    }).catch(() => {
      if (!cancelled) { setLiveError("Could not fetch recent events."); setLiveLoading(false); }
    });
    return () => { cancelled = true; };
  }, []);

  const lossEvents = data?.lossEvents ?? [];
  const latestLoss = lossEvents.length > 0 ? lossEvents[lossEvents.length - 1] : null;

  // Merge: live first (newest), then demo history (older reference), deduplicated by id
  const seenIds = new Set<string>();
  const liveOnly: ActivityItem[] = [];
  for (const item of liveItems) {
    if (!seenIds.has(item.id)) { seenIds.add(item.id); liveOnly.push(item); }
  }
  const demoOnly: ActivityItem[] = [];
  for (const item of DEMO_HISTORY) {
    if (!seenIds.has(item.id)) { seenIds.add(item.id); demoOnly.push(item); }
  }
  const allItems: ActivityItem[] = [...liveOnly, ...demoOnly];

  function itemVisible(item: ActivityItem): boolean {
    if (filter === "all") return true;
    if (filter === "mine") {
      if (!walletAddress) return false;
      return item.participantAddr === walletAddress;
    }
    return item.filters.includes(filter);
  }

  const visibleItems = allItems.filter(itemVisible);
  const contractsToShow = showAllContracts ? CONTRACT_META : CONTRACT_META.slice(0, 4);

  const isLoading = chainLoading || liveLoading;

  const SEG: React.CSSProperties = {
    minHeight: 44, border: "1px solid #083F3F", borderRadius: 999,
    background: "#fff", color: "#083F3F",
    fontFamily: "inherit", fontWeight: 700, fontSize: 14,
    cursor: "pointer", padding: "0 18px", flexShrink: 0,
  };
  const SEG_ON: React.CSSProperties = { ...SEG, background: "#083F3F", color: "#F6E7C8" };

  return (
    <div className="px-8 lg:px-12 py-10" style={{ overflowX: "hidden" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        {chainLoading ? (
          <div style={{ background: "#083F3F", borderRadius: 24, padding: 32, minHeight: 160, display: "flex", alignItems: "center" }}>
            <div style={{ width: "60%", height: 36, background: "rgba(246,231,200,0.1)", borderRadius: 8 }} />
          </div>
        ) : chainError ? (
          <div style={{ background: "#083F3F", color: "#F6E7C8", borderRadius: 24, padding: 32, display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={{ color: "#FF9B85", fontWeight: 700, fontSize: 13 }}><StatusDot />ERROR</span>
            <p style={{ margin: 0, fontSize: 18 }}>Could not load chain data.</p>
            <button onClick={refresh} className="transition-all hover:opacity-90" style={{ alignSelf: "flex-start", minHeight: 44, padding: "0 20px", background: "#F3521B", color: "#F2E0BC", border: 0, borderRadius: 999, fontWeight: 700, fontSize: 15, cursor: "pointer" }}>Retry</button>
          </div>
        ) : !latestLoss ? (
          <section style={{ background: "#083F3F", color: "#F6E7C8", borderRadius: 24, padding: 32 }}>
            <span style={{ font: "700 13px var(--font-jetbrains, monospace)", color: "#6EE7B7" }}>
              <StatusDot />
              {market === "drill" ? "DRILL MARKET · READY" : "LIVE MARKET · HEALTHY"}
            </span>
            <h1 style={{ margin: "12px 0 8px", fontSize: 40, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.1 }}>No loss events yet. Pool is healthy.</h1>
            <span style={{ fontSize: 16 }}>
              {market === "drill"
                ? "The drill pool has not been drilled yet. Deposits and other activity still appear below; use the Simulate page to generate a test loss."
                : "No cover has been triggered. Deposits, withdrawals, and pokes still appear below as they happen."}
            </span>
          </section>
        ) : (
          <section style={{ background: "#083F3F", color: "#F6E7C8", borderRadius: 24, padding: 32, display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 min(360px, 100%)", minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
              <span suppressHydrationWarning style={{ font: "700 13px var(--font-jetbrains, monospace)", color: "#FF9B85" }}>
                <StatusDot />
                LOSS EVENT #{latestLoss.index} · {fmtEventDate(Number(latestLoss.timestamp))}
              </span>
              <h1 style={{ margin: 0, fontSize: 40, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.1 }}>The pool dropped. Covra settled it on-chain.</h1>
              <span style={{ fontSize: 16 }}>
                {market === "drill"
                  ? "A test loss was recorded on the drill pool. Every step below has a transaction."
                  : "A real loss was recorded on the Blend pool. Every step below has a transaction."}
              </span>
            </div>
            <div style={{ flex: "1 1 min(360px, 100%)", minWidth: 0, display: "flex", flexDirection: "column", gap: 10 }}>
              <span style={{ fontFamily: "var(--font-jetbrains, monospace)", fontSize: 13 }}>b_rate</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "baseline", fontFamily: "var(--font-jetbrains, monospace)", fontWeight: 700, fontSize: "clamp(28px, 6vw, 44px)" }}>
                <span>{fmtRate(latestLoss.rateBefore)}</span>
                <span>→</span>
                <span style={{ color: "#FF9B85" }}>{fmtRate(latestLoss.rateAfter)}</span>
              </div>
              {(() => {
                const pct = ((Number(latestLoss.rateBefore - latestLoss.rateAfter) / Number(latestLoss.rateBefore)) * 100).toFixed(2);
                return (
                  <span style={{ alignSelf: "flex-start", background: "#F3521B", color: "#0B2323", borderRadius: 99, padding: "4px 14px", fontWeight: 700 }}>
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
          <section style={{ boxSizing: "border-box", minWidth: 0, flex: "2 1 min(440px, 100%)", border: "1px solid #D9E2E0", borderRadius: 20, padding: 20 }}>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#083F3F" }}>Activity</h2>
              {!liveLoading && (() => {
                const currentCount = liveItems.filter((i) => !i.legacy).length;
                const legacyCount = liveItems.filter((i) => i.legacy).length;
                return (
                  <span style={{ fontSize: 12, color: "#4A5F5F" }}>
                    {currentCount} live event{currentCount !== 1 ? "s" : ""}
                    {legacyCount > 0 && ` · ${legacyCount} legacy`} · {DEMO_HISTORY.length} demo reference
                  </span>
                );
              })()}
            </div>

            {/* Filter bar */}
            <div role="group" aria-label="Filter activity" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 4 }}>
              {(["all", "loss", "deposits", "mine"] as Filter[]).map((f) => (
                <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} style={filter === f ? SEG_ON : SEG}>
                  {f === "all" ? "All" : f === "loss" ? "Loss events" : f === "deposits" ? "Deposits" : "Mine"}
                </button>
              ))}
            </div>

            {liveError && (
              <p style={{ margin: "8px 0 0", fontSize: 13, color: "#B42318" }}>
                {liveError} Showing demo reference only.
              </p>
            )}

            {/* Event list */}
            <ol style={{ margin: "8px 0 0", padding: 0, listStyle: "none" }}>
              {isLoading ? (
                <Skeleton />
              ) : filter === "mine" && !walletAddress ? (
                <li style={{ padding: "32px 0", textAlign: "center" }}>
                  <p style={{ margin: 0, fontWeight: 700, color: "#0B2323" }}>Connect a wallet to see your activity.</p>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "#4A5F5F" }}>Your deposits, payouts, and withdrawals will appear here.</p>
                </li>
              ) : visibleItems.length === 0 ? (
                <li style={{ padding: "32px 0", textAlign: "center" }}>
                  <p style={{ margin: 0, fontWeight: 700, color: "#0B2323" }}>
                    {filter === "mine" ? "No on-chain activity for this wallet yet." : "No events yet."}
                  </p>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "#4A5F5F" }}>
                    {filter === "mine"
                      ? "Make a deposit or run the simulate sequence; your transactions will show here in real time."
                      : "Events appear here as they happen on-chain."}
                  </p>
                </li>
              ) : (
                visibleItems.map((item, i) => {
                  // Insert a separator before the first demo history item
                  const isDemoItem = DEMO_HISTORY.some(d => d.id === item.id);
                  const prevIsDemoItem = i > 0 && DEMO_HISTORY.some(d => d.id === visibleItems[i - 1].id);
                  const showSeparator = isDemoItem && !prevIsDemoItem && liveOnly.length > 0;
                  return (
                  <Fragment key={item.id}>
                  {showSeparator && (
                    <li style={{ padding: "10px 0", display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ flex: 1, height: 1, background: "#D9E2E0" }} />
                      <span style={{ fontSize: 11, color: "#8A9F9F", whiteSpace: "nowrap", fontWeight: 600 }}>
                        PROOF-OF-CONCEPT · DEC 20 2026 · REAL TESTNET TXS
                      </span>
                      <div style={{ flex: 1, height: 1, background: "#D9E2E0" }} />
                    </li>
                  )}
                  <li
                    style={{
                      display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap",
                      padding: "14px 0",
                      borderBottom: i < visibleItems.length - 1 ? "1px solid #D9E2E0" : "none",
                      opacity: item.legacy ? 0.7 : 1,
                    }}
                  >
                    <span aria-hidden="true" style={{ width: 36, height: 36, flexShrink: 0, borderRadius: "50%", background: item.iconBg, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 15 }}>
                      {item.icon}
                    </span>
                    <span style={{ flex: "1 1 180px", minWidth: 0, display: "flex", flexDirection: "column" }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <b style={{ fontWeight: 700 }}>{item.label}</b>
                        {item.legacy && (
                          <span
                            title="Event from an earlier drill deploy that has since been replaced."
                            style={{
                              fontSize: 10, fontWeight: 700,
                              padding: "2px 6px",
                              background: "#F0F4F3", color: "#4A5F5F",
                              border: "1px solid #D9E2E0", borderRadius: 999,
                              textTransform: "uppercase", letterSpacing: 0.3,
                              whiteSpace: "nowrap",
                            }}
                          >
                            Legacy deploy
                          </span>
                        )}
                      </span>
                      <span style={{ fontSize: 13, color: "#4A5F5F" }}>{item.sublabel}</span>
                      <span
                        style={{ fontSize: 11, color: "#8A9F9F", marginTop: 2 }}
                        suppressHydrationWarning
                      >
                        {fmtRelativeTime(item.ts, nowSeconds)}
                        <span style={{ color: "#B5C2C2", marginLeft: 6 }}>
                          · {fmtAbsoluteTooltip(item.ts)}
                        </span>
                      </span>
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
                  </Fragment>
                  );
                })
              )}
            </ol>
          </section>

          {/* Contracts */}
          <section style={{ boxSizing: "border-box", minWidth: 0, flex: "1 1 min(300px, 100%)", background: "#FBF3E2", borderRadius: 20, padding: 20 }}>
            <h2 style={{ margin: "0 0 2px", fontSize: 20, fontWeight: 700, color: "#083F3F" }}>Contracts</h2>
            <span style={{ fontSize: 14, color: "#4A5F5F" }}>Stellar Testnet, all verified on-chain</span>

            <ul style={{ margin: "8px 0", padding: 0, listStyle: "none" }}>
              {contractsToShow.map((c, i) => (
                <li key={c.addr} style={{ padding: "12px 0", borderBottom: i < contractsToShow.length - 1 ? "1px solid #EADFC4" : "none", display: "flex", gap: 10, alignItems: "center" }}>
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                    <b style={{ fontWeight: 700 }}>{c.name}</b>
                    <span style={{ fontSize: 13, color: "#4A5F5F" }}>{c.desc}</span>
                    <code style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block", color: "#0B2323" }}>
                      {c.addr.slice(0, 30)}…
                    </code>
                  </span>
                  <CopyBtn text={c.addr} label={c.name} />
                </li>
              ))}
            </ul>

            <button
              onClick={() => setShowAllContracts((v) => !v)}
              style={{ minHeight: 44, border: "1px solid #083F3F", borderRadius: 12, background: "#fff", color: "#083F3F", fontFamily: "inherit", fontWeight: 700, fontSize: 14, cursor: "pointer", padding: "0 14px" }}
            >
              {showAllContracts ? "Show fewer" : `Show all ${CONTRACT_META.length} contracts`}
            </button>
          </section>

        </div>
      </div>
    </div>
  );
}
