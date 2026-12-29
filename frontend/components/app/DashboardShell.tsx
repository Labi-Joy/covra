"use client";

import { useState } from "react";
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
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="1" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
        <rect x="9" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
        <rect x="1" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
        <rect x="9" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    ),
  },
  {
    label: "Deposit",
    href: "/app/deposit",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M8 2v9M4 7l4 4 4-4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M2 13h12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    label: "Simulate",
    href: "/app/simulate",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.3" />
        <path d="M6 5.5l5 2.5-5 2.5V5.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: "Activity",
    href: "/app/activity",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M1 8h2l2-5 3 10 2-6 1 3h4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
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

function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const { data, chainLoading, walletAddress, usdcBalance, handleConnect, handleDisconnect } = useApp();
  const isLoss = (data?.lossEvents.length ?? 0) > 0;

  const rateFloat = data ? Number(data.bRate) / 1e12 : 0;
  const cpFloat = data ? Number(data.marketState.checkpointRate) / 1e12 : 0;
  const rateChangeBps = cpFloat > 0 ? Math.round(((rateFloat - cpFloat) / cpFloat) * 10_000) : 0;

  return (
    <aside
      className="font-sans flex flex-col h-full shrink-0"
      style={{ background: "#083F3F", width: "260px" }}
    >
      {/* Logo area */}
      <div
        className="flex items-center gap-3 px-6 shrink-0 border-b"
        style={{ height: "72px", borderColor: "rgba(242,224,188,0.1)" }}
      >
        <Logo size={26} dark />
        <span
          className="text-xl font-bold font-sans tracking-tight"
          style={{ color: "#F2E0BC" }}
        >
          covra
        </span>
        {onClose && (
          <button
            onClick={onClose}
            className="ml-auto p-1"
            style={{ color: "rgba(242,224,188,0.4)" }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      {/* Nav section */}
      <nav className="px-4 pt-5 pb-3">
        <p
          className="text-[11px] font-mono uppercase tracking-[0.1em] mb-2 px-2"
          style={{ color: "rgba(242,224,188,0.3)" }}
        >
          Navigation
        </p>
        <ul>
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href;
            return (
              <li key={item.href} className="my-0.5">
                <Link
                  href={item.href}
                  onClick={onClose}
                  className="flex items-center gap-3 px-3 py-3 rounded-xl text-[14px] font-sans font-medium transition-all duration-150"
                  style={{
                    color: isActive ? "#F2E0BC" : "rgba(242,224,188,0.5)",
                    background: isActive ? "rgba(13,113,112,0.25)" : "transparent",
                    borderLeft: isActive ? "2px solid #0D7170" : "2px solid transparent",
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLElement).style.color = "rgba(242,224,188,0.8)";
                      (e.currentTarget as HTMLElement).style.background = "rgba(242,224,188,0.06)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLElement).style.color = "rgba(242,224,188,0.5)";
                      (e.currentTarget as HTMLElement).style.background = "transparent";
                    }
                  }}
                >
                  <span style={{ color: isActive ? "#F2E0BC" : "rgba(242,224,188,0.5)" }}>
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Pool status */}
      <div className="px-5 py-4 border-t" style={{ borderColor: "rgba(242,224,188,0.08)" }}>
        <p
          className="text-[11px] font-mono uppercase tracking-widest mb-3"
          style={{ color: "rgba(242,224,188,0.3)" }}
        >
          Pool Status
        </p>
        <div>
          <span
            className="inline-flex items-center gap-1.5 text-xs font-sans px-2.5 py-1 rounded-full"
            style={
              isLoss
                ? { background: "rgba(239,68,68,0.15)", color: "#EF4444" }
                : { background: "rgba(16,185,129,0.15)", color: "#10B981" }
            }
          >
            <span className="relative flex h-1.5 w-1.5">
              {!isLoss && (
                <span
                  className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                  style={{ background: "#10B981" }}
                />
              )}
              <span
                className="relative inline-flex rounded-full h-1.5 w-1.5"
                style={{ background: isLoss ? "#EF4444" : "#10B981" }}
              />
            </span>
            {chainLoading ? "Loading..." : isLoss ? "Loss recorded" : "Healthy"}
          </span>
        </div>
        <p className="text-[11px] font-mono mt-2" style={{ color: "rgba(242,224,188,0.4)" }}>
          b_rate{" "}
          <span className="font-semibold" style={{ color: "#F2E0BC" }}>
            {chainLoading ? "—" : fmtRate(data?.bRate ?? 0n)}
          </span>
          {!chainLoading && data && (
            <span
              className="ml-1.5 px-1 py-0.5 rounded text-[10px]"
              style={{
                background: rateChangeBps >= 0 ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
                color: rateChangeBps >= 0 ? "#10B981" : "#EF4444",
              }}
            >
              {rateChangeBps > 0 ? "+" : ""}{rateChangeBps} bps
            </span>
          )}
        </p>
      </div>

      {/* Network */}
      <div className="px-5 py-3 border-t" style={{ borderColor: "rgba(242,224,188,0.08)" }}>
        <span className="text-[11px] font-mono" style={{ color: "rgba(242,224,188,0.3)" }}>
          <span style={{ color: "#F3521B" }}>●</span> Stellar Testnet
        </span>
      </div>

      {/* Wallet */}
      <div className="px-4 pb-5 pt-3 border-t" style={{ borderColor: "rgba(242,224,188,0.08)" }}>
        {walletAddress ? (
          <div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "#0D7170" }} />
              <span
                className="text-[13px] font-mono truncate"
                style={{ color: "rgba(242,224,188,0.7)" }}
              >
                {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
              </span>
            </div>
            <p
              className="text-[12px] font-mono mt-1 pl-4"
              style={{ color: "rgba(242,224,188,0.4)" }}
            >
              {fmt2(usdcBalance)} USDC
            </p>
            <button
              onClick={handleDisconnect}
              className="mt-2 text-[12px] font-sans pl-4 transition-colors block"
              style={{ color: "rgba(242,224,188,0.3)" }}
              onMouseEnter={(e) => ((e.target as HTMLElement).style.color = "#EF4444")}
              onMouseLeave={(e) => ((e.target as HTMLElement).style.color = "rgba(242,224,188,0.3)")}
            >
              Disconnect
            </button>
          </div>
        ) : (
          <button
            onClick={handleConnect}
            className="w-full py-2.5 rounded-xl text-[14px] font-sans font-medium border transition-all"
            style={{
              borderColor: "rgba(13,113,112,0.4)",
              background: "rgba(13,113,112,0.12)",
              color: "#F2E0BC",
            }}
            onMouseEnter={(e) =>
              ((e.currentTarget as HTMLElement).style.background = "rgba(13,113,112,0.22)")
            }
            onMouseLeave={(e) =>
              ((e.currentTarget as HTMLElement).style.background = "rgba(13,113,112,0.12)")
            }
          >
            Connect wallet
          </button>
        )}
      </div>
    </aside>
  );
}

function TopBar({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const { data, chainLoading, walletAddress, handleConnect } = useApp();
  const title = PAGE_TITLES[pathname] ?? "App";
  const isLoss = (data?.lossEvents.length ?? 0) > 0;

  return (
    <header
      className="flex items-center justify-between shrink-0 px-6 lg:px-8 border-b"
      style={{
        height: "64px",
        borderColor: "rgba(17,17,16,0.08)",
        background: "#FAFAF8",
      }}
    >
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-1.5 rounded transition-colors"
          style={{ color: "rgba(17,17,16,0.4)" }}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M2 4.5h14M2 9h14M2 13.5h14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>
        <h1
          className="text-[16px] font-semibold font-sans"
          style={{ color: "#111110" }}
        >
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        {/* Pool health chip */}
        {!chainLoading && (
          <span
            className="hidden sm:inline-flex text-[12px] font-sans px-3 py-1.5 rounded-full font-medium"
            style={
              isLoss
                ? { background: "rgba(239,68,68,0.1)", color: "#EF4444" }
                : { background: "rgba(16,185,129,0.1)", color: "#10B981" }
            }
          >
            {isLoss ? "● Loss recorded" : "● Pool healthy"}
          </span>
        )}
        {/* Testnet badge */}
        <span
          className="hidden sm:inline-flex text-[11px] font-mono px-2.5 py-1 rounded-full"
          style={{ background: "rgba(243,82,27,0.08)", color: "#F3521B" }}
        >
          Testnet
        </span>
        {/* Wallet button */}
        <button
          onClick={!walletAddress ? handleConnect : undefined}
          className="text-[13px] font-mono px-4 py-2 rounded-xl border transition-all"
          style={{
            borderColor: walletAddress ? "rgba(13,113,112,0.3)" : "rgba(17,17,16,0.15)",
            color: walletAddress ? "#0D7170" : "rgba(17,17,16,0.5)",
            background: walletAddress ? "rgba(13,113,112,0.06)" : "transparent",
          }}
          onMouseEnter={(e) => {
            if (!walletAddress)
              (e.currentTarget as HTMLElement).style.borderColor = "rgba(13,113,112,0.4)";
          }}
          onMouseLeave={(e) => {
            if (!walletAddress)
              (e.currentTarget as HTMLElement).style.borderColor = "rgba(17,17,16,0.15)";
          }}
        >
          {walletAddress
            ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
            : "Connect wallet"}
        </button>
      </div>
    </header>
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
