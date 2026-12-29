"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { useApp } from "@/lib/appContext";
import { fmt2, fmtRate } from "@/lib/formatters";

const NAV_ITEMS = [
  {
    label: "Dashboard",
    href: "/app",
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <rect x="1.5" y="1.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
        <rect x="10.5" y="1.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
        <rect x="1.5" y="10.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
        <rect x="10.5" y="10.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    ),
  },
  {
    label: "Deposit",
    href: "/app/deposit",
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path d="M9 2.5v10M5 8.5l4 4 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M2.5 15h13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    label: "Simulate",
    href: "/app/simulate",
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <circle cx="9" cy="9" r="7" stroke="currentColor" strokeWidth="1.4" />
        <path d="M7 6l5.5 3L7 12V6z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: "Activity",
    href: "/app/activity",
    icon: (
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path d="M1.5 9h2.5l2-6 3.5 12 2.5-7 1.5 3.5H16.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

const PAGE_TITLES: Record<string, string> = {
  "/app": "Dashboard",
  "/app/deposit": "Deposit",
  "/app/simulate": "Simulate",
  "/app/activity": "Activity",
};

function DisconnectPopup({
  walletAddress,
  usdcBalance,
  onDisconnect,
  onClose,
}: {
  walletAddress: string;
  usdcBalance: bigint;
  onDisconnect: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-start lg:items-center lg:justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div
        ref={ref}
        className="relative rounded-2xl p-5 shadow-2xl w-[300px] m-4"
        style={{ background: "#083F3F", border: "1px solid rgba(242,224,188,0.12)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <span className="text-[13px] font-sans font-semibold" style={{ color: "#F2E0BC" }}>
            Wallet connected
          </span>
          <button
            onClick={onClose}
            className="p-1 rounded-lg transition-colors"
            style={{ color: "rgba(242,224,188,0.4)" }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = "#F2E0BC")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = "rgba(242,224,188,0.4)")}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Address */}
        <div
          className="rounded-xl px-4 py-3 mb-3"
          style={{ background: "rgba(242,224,188,0.05)", border: "1px solid rgba(242,224,188,0.08)" }}
        >
          <p className="text-[10px] font-mono uppercase tracking-widest mb-1" style={{ color: "rgba(242,224,188,0.3)" }}>
            Address
          </p>
          <p className="text-[13px] font-mono break-all" style={{ color: "#F2E0BC" }}>
            {walletAddress.slice(0, 10)}...{walletAddress.slice(-6)}
          </p>
        </div>

        {/* Balance */}
        <div
          className="rounded-xl px-4 py-3 mb-4"
          style={{ background: "rgba(242,224,188,0.05)", border: "1px solid rgba(242,224,188,0.08)" }}
        >
          <p className="text-[10px] font-mono uppercase tracking-widest mb-1" style={{ color: "rgba(242,224,188,0.3)" }}>
            Balance
          </p>
          <p className="text-[16px] font-bold font-mono" style={{ color: "#F2E0BC" }}>
            {fmt2(usdcBalance)} <span className="text-[12px] font-normal" style={{ color: "rgba(242,224,188,0.4)" }}>USDC</span>
          </p>
        </div>

        {/* Actions */}
        <button
          onClick={() => { onDisconnect(); onClose(); }}
          className="w-full py-2.5 rounded-xl text-[13px] font-sans font-semibold transition-all"
          style={{ background: "rgba(239,68,68,0.12)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.2)" }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.2)")}
          onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.12)")}
        >
          Disconnect wallet
        </button>
        <button
          onClick={onClose}
          className="w-full py-2 mt-2 rounded-xl text-[12px] font-sans transition-all"
          style={{ color: "rgba(242,224,188,0.35)" }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = "rgba(242,224,188,0.7)")}
          onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = "rgba(242,224,188,0.35)")}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const { data, chainLoading, walletAddress, usdcBalance, handleConnect, handleDisconnect } = useApp();
  const [showDisconnect, setShowDisconnect] = useState(false);
  const isLoss = (data?.lossEvents.length ?? 0) > 0;

  const rateFloat = data ? Number(data.bRate) / 1e12 : 0;
  const cpFloat = data ? Number(data.marketState.checkpointRate) / 1e12 : 0;
  const rateChangeBps = cpFloat > 0 ? Math.round(((rateFloat - cpFloat) / cpFloat) * 10_000) : 0;

  return (
    <>
      <aside
        className="font-sans flex flex-col h-full shrink-0"
        style={{ background: "#083F3F", width: "280px" }}
      >
        {/* Logo */}
        <div
          className="flex items-center gap-3 px-7 shrink-0"
          style={{ height: "76px" }}
        >
          <Logo size={28} dark />
          <span
            className="text-[22px] font-bold font-sans"
            style={{ color: "#F2E0BC", letterSpacing: "-0.02em" }}
          >
            covra
          </span>
          {onClose && (
            <button
              onClick={onClose}
              className="ml-auto p-1.5 rounded-lg transition-colors"
              style={{ color: "rgba(242,224,188,0.4)" }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>

        {/* Nav */}
        <nav className="px-4 pt-2 pb-5">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const isActive = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className="flex items-center gap-3.5 px-4 py-3.5 rounded-xl text-[14px] font-sans font-medium transition-all duration-150"
                    style={{
                      color: isActive ? "#F2E0BC" : "rgba(242,224,188,0.45)",
                      background: isActive ? "rgba(13,113,112,0.3)" : "transparent",
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) {
                        (e.currentTarget as HTMLElement).style.color = "rgba(242,224,188,0.85)";
                        (e.currentTarget as HTMLElement).style.background = "rgba(242,224,188,0.07)";
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) {
                        (e.currentTarget as HTMLElement).style.color = "rgba(242,224,188,0.45)";
                        (e.currentTarget as HTMLElement).style.background = "transparent";
                      }
                    }}
                  >
                    <span
                      className="shrink-0 flex items-center justify-center w-8 h-8 rounded-lg transition-colors"
                      style={{
                        background: isActive ? "rgba(13,113,112,0.45)" : "rgba(242,224,188,0.07)",
                        color: isActive ? "#F2E0BC" : "rgba(242,224,188,0.4)",
                      }}
                    >
                      {item.icon}
                    </span>
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Protocol card */}
        <div className="px-5 pb-5">
          <div
            className="rounded-2xl p-5"
            style={{ background: "rgba(242,224,188,0.04)", border: "1px solid rgba(242,224,188,0.08)" }}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-[10px] font-mono uppercase tracking-widest" style={{ color: "rgba(242,224,188,0.3)" }}>
                Protocol
              </span>
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-sans px-2 py-0.5 rounded-full"
                style={
                  isLoss
                    ? { background: "rgba(239,68,68,0.15)", color: "#EF4444" }
                    : { background: "rgba(16,185,129,0.15)", color: "#10B981" }
                }
              >
                <span
                  className="inline-flex rounded-full h-1.5 w-1.5"
                  style={{ background: isLoss ? "#EF4444" : "#10B981" }}
                />
                {chainLoading ? "..." : isLoss ? "Loss event" : "Healthy"}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-widest mb-1" style={{ color: "rgba(242,224,188,0.25)" }}>
                  b_rate
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-[22px] font-bold font-mono leading-none" style={{ color: "#F2E0BC" }}>
                    {chainLoading ? "—" : fmtRate(data?.bRate ?? 0n)}
                  </span>
                  {!chainLoading && data && (
                    <span
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                      style={{
                        background: rateChangeBps >= 0 ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
                        color: rateChangeBps >= 0 ? "#10B981" : "#EF4444",
                      }}
                    >
                      {rateChangeBps > 0 ? "+" : ""}{rateChangeBps} bps
                    </span>
                  )}
                </div>
              </div>

              <div className="h-px" style={{ background: "rgba(242,224,188,0.06)" }} />

              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono" style={{ color: "rgba(242,224,188,0.3)" }}>Network</span>
                <span className="text-[11px] font-mono" style={{ color: "rgba(242,224,188,0.5)" }}>
                  <span style={{ color: "#F3521B" }}>●</span> Stellar Testnet
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Wallet */}
        <div className="px-5 pb-6 pt-4 border-t" style={{ borderColor: "rgba(242,224,188,0.08)" }}>
          {walletAddress ? (
            <button
              onClick={() => setShowDisconnect(true)}
              className="w-full text-left rounded-xl px-4 py-3.5 transition-all group"
              style={{ background: "rgba(13,113,112,0.15)", border: "1px solid rgba(13,113,112,0.25)" }}
              onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.borderColor = "rgba(13,113,112,0.45)")}
              onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.borderColor = "rgba(13,113,112,0.25)")}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: "#0D7170" }} />
                  <span className="text-[13px] font-mono truncate" style={{ color: "#F2E0BC" }}>
                    {walletAddress.slice(0, 8)}...{walletAddress.slice(-4)}
                  </span>
                </div>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="shrink-0 ml-2 opacity-40">
                  <path d="M3 4.5L6 7.5L9 4.5" stroke="#F2E0BC" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <p className="text-[12px] font-mono mt-1 pl-[18px]" style={{ color: "rgba(242,224,188,0.45)" }}>
                {fmt2(usdcBalance)} USDC
              </p>
            </button>
          ) : (
            <button
              onClick={handleConnect}
              className="w-full py-3.5 rounded-xl text-[14px] font-sans font-semibold transition-all"
              style={{ background: "#0D7170", color: "#F2E0BC" }}
              onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "#0a5f5e")}
              onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "#0D7170")}
            >
              Connect wallet
            </button>
          )}
        </div>
      </aside>

      {showDisconnect && walletAddress && (
        <DisconnectPopup
          walletAddress={walletAddress}
          usdcBalance={usdcBalance}
          onDisconnect={handleDisconnect}
          onClose={() => setShowDisconnect(false)}
        />
      )}
    </>
  );
}

function TopBar({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const { data, chainLoading, walletAddress, usdcBalance, handleConnect, handleDisconnect } = useApp();
  const [showDisconnect, setShowDisconnect] = useState(false);
  const title = PAGE_TITLES[pathname] ?? "App";
  const isLoss = (data?.lossEvents.length ?? 0) > 0;

  return (
    <>
      <header
        className="flex items-center justify-between shrink-0 px-6 lg:px-8 border-b"
        style={{
          height: "68px",
          borderColor: "rgba(17,17,16,0.08)",
          background: "#FAFAF8",
        }}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 rounded-lg transition-colors"
            style={{ color: "rgba(17,17,16,0.4)" }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "rgba(17,17,16,0.06)")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M2 4.5h14M2 9h14M2 13.5h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
          <h1 className="text-[18px] font-bold font-sans" style={{ color: "#111110" }}>
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          {!chainLoading && (
            <span
              className="hidden sm:inline-flex items-center gap-1.5 text-[12px] font-sans px-3 py-1.5 rounded-full font-medium"
              style={
                isLoss
                  ? { background: "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.15)" }
                  : { background: "rgba(16,185,129,0.08)", color: "#10B981", border: "1px solid rgba(16,185,129,0.15)" }
              }
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: isLoss ? "#EF4444" : "#10B981" }} />
              {isLoss ? "Loss recorded" : "Pool healthy"}
            </span>
          )}
          <span
            className="hidden sm:inline-flex text-[11px] font-mono px-2.5 py-1.5 rounded-full"
            style={{ background: "rgba(243,82,27,0.08)", color: "#F3521B", border: "1px solid rgba(243,82,27,0.12)" }}
          >
            Testnet
          </span>
          <button
            onClick={() => walletAddress ? setShowDisconnect(true) : handleConnect()}
            className="text-[13px] font-mono px-4 py-2 rounded-xl border transition-all font-medium"
            style={{
              borderColor: walletAddress ? "rgba(13,113,112,0.3)" : "rgba(17,17,16,0.15)",
              color: walletAddress ? "#0D7170" : "rgba(17,17,16,0.5)",
              background: walletAddress ? "rgba(13,113,112,0.06)" : "transparent",
            }}
            onMouseEnter={(e) => {
              if (!walletAddress) {
                (e.currentTarget as HTMLElement).style.borderColor = "rgba(13,113,112,0.4)";
                (e.currentTarget as HTMLElement).style.color = "#0D7170";
              }
            }}
            onMouseLeave={(e) => {
              if (!walletAddress) {
                (e.currentTarget as HTMLElement).style.borderColor = "rgba(17,17,16,0.15)";
                (e.currentTarget as HTMLElement).style.color = "rgba(17,17,16,0.5)";
              }
            }}
          >
            {walletAddress
              ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
              : "Connect wallet"}
          </button>
        </div>
      </header>

      {showDisconnect && walletAddress && (
        <DisconnectPopup
          walletAddress={walletAddress}
          usdcBalance={usdcBalance}
          onDisconnect={handleDisconnect}
          onClose={() => setShowDisconnect(false)}
        />
      )}
    </>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden font-sans bg-[#FAFAF8]">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex">
        <Sidebar />
      </div>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10">
            <Sidebar onClose={() => setSidebarOpen(false)} />
          </div>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <TopBar onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto bg-[#FAFAF8]">
          {children}
        </main>
      </div>
    </div>
  );
}
