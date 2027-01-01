"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { useApp } from "@/lib/appContext";
import { fmt2 } from "@/lib/formatters";
import { WalletModal } from "@/components/app/WalletModal";
import { useMarketChoice, chooseMarket } from "@/lib/marketChoice";
import { StatusDot } from "@/components/StatusDot";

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

function MarketToggle() {
  const market = useMarketChoice();
  return (
    <div className="px-4 pb-5" data-tour="market-toggle">
      <p className="text-[11px] font-sans uppercase tracking-widest mb-2 px-1" style={{ color: "rgba(246,231,200,0.4)" }}>
        Market
      </p>
      <div className="flex rounded-xl overflow-hidden" style={{ background: "rgba(0,0,0,0.2)" }}>
        {(["live", "drill"] as const).map((kind) => (
          <button
            key={kind}
            onClick={() => chooseMarket(kind)}
            className="flex-1 py-2.5 text-[13px] font-sans font-semibold capitalize transition-all"
            style={{
              background: market === kind ? "#F2E0BC" : "transparent",
              color: market === kind ? "#111110" : "rgba(246,231,200,0.5)",
            }}
          >
            {kind}
          </button>
        ))}
      </div>
    </div>
  );
}

function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const { walletAddress, handleConnect, handleDisconnect } = useApp();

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
              aria-label="Close menu"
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
                <li key={item.href} data-tour={`nav-${item.href.split("/").pop() || "dashboard"}`}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className="flex items-center gap-3.5 px-4 py-3.5 rounded-xl text-[14px] font-sans font-medium transition-all duration-150"
                    style={{
                      color: isActive ? "#111110" : "#F6E7C8",
                      background: isActive ? "#F2E0BC" : "transparent",
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) {
                        (e.currentTarget as HTMLElement).style.color = "#fff";
                        (e.currentTarget as HTMLElement).style.background = "rgba(246,231,200,0.1)";
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) {
                        (e.currentTarget as HTMLElement).style.color = "#F6E7C8";
                        (e.currentTarget as HTMLElement).style.background = "transparent";
                      }
                    }}
                  >
                    <span
                      className="shrink-0 flex items-center justify-center w-8 h-8 rounded-lg transition-colors"
                      style={{
                        background: isActive ? "rgba(0,0,0,0.1)" : "rgba(246,231,200,0.08)",
                        color: isActive ? "#111110" : "#F6E7C8",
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

        {/* Market toggle */}
        <MarketToggle />

        {/* Take the tour */}
        <div className="px-4 pb-5">
          <button
            onClick={async () => {
              const { runTour } = await import("@/lib/tour");
              runTour(true);
            }}
            className="w-full flex items-center justify-center gap-2 text-[12px] font-sans font-medium py-2 rounded-lg transition-all"
            style={{ color: "rgba(246,231,200,0.6)", background: "rgba(246,231,200,0.05)" }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.color = "#F6E7C8";
              (e.currentTarget as HTMLElement).style.background = "rgba(246,231,200,0.1)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.color = "rgba(246,231,200,0.6)";
              (e.currentTarget as HTMLElement).style.background = "rgba(246,231,200,0.05)";
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            Take the tour
          </button>
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Wallet */}
        <div className="mt-auto px-4 pb-6">
          {walletAddress ? (
            <>
              <div
                className="flex flex-col gap-2 p-3"
                style={{ background: "#FBF3E2", borderRadius: "14px" }}
              >
                {/* Status row */}
                <div className="flex items-center gap-2" style={{ color: "#083F3F" }}>
                  <StatusDot color="#083F3F" />
                  <span className="text-[12px] font-sans">
                    Wallet connected
                  </span>
                </div>

                {/* Address */}
                <p
                  className="text-[14px] font-mono leading-none mt-2"
                  style={{ color: "#111110", fontWeight: 800 }}
                >
                  {walletAddress.slice(0, 4)}…{walletAddress.slice(-4)}
                </p>

                {/* Disconnect button */}
                <button
                  onClick={handleDisconnect}
                  className="w-full font-sans font-bold text-[14px] transition-all hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{
                    minHeight: "44px",
                    background: "#F3521B",
                    border: 0,
                    borderRadius: "12px",
                    color: "#F2E0BC",
                  }}
                >
                  Disconnect
                </button>
              </div>

              {/* Stellar Testnet — below card */}
              <p
                className="font-mono text-[12px] mt-1.5"
                style={{ color: "#F6E7C8", paddingLeft: "14px" }}
              >
                Stellar Testnet
              </p>
            </>
          ) : (
            <button
              onClick={handleConnect}
              className="w-full font-sans font-bold text-[14px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                minHeight: "44px",
                background: "#FBF3E2",
                border: "1px solid #083F3F",
                borderRadius: "12px",
                color: "#083F3F",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = "#f4fafa";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = "#FBF3E2";
              }}
            >
              Connect wallet
            </button>
          )}
        </div>
      </aside>
    </>
  );
}

function TopBar({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const { walletAddress, usdcBalance, handleConnect, handleDisconnect } = useApp();
  const [showDisconnect, setShowDisconnect] = useState(false);
  const title = PAGE_TITLES[pathname] ?? "App";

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
            aria-label="Open menu"
            className="lg:hidden p-2 rounded-lg transition-colors"
            style={{ color: "rgba(17,17,16,0.4)" }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "rgba(17,17,16,0.06)")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M2 4.5h14M2 9h14M2 13.5h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
          <h1 className="text-[18px] font-bold font-sans" style={{ color: "#083F3F" }}>
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden sm:block text-[12px] font-sans" style={{ color: "rgba(17,17,16,0.35)" }}>
            {walletAddress ? "Testnet" : "Sample data · Testnet"}
          </span>
          <button
            data-tour="wallet-connect"
            onClick={() => walletAddress ? setShowDisconnect(true) : handleConnect()}
            className="flex items-center gap-1.5 text-[13px] font-sans font-bold px-4 py-2 rounded-xl border transition-all"
            style={{ borderColor: "rgba(17,17,16,0.15)", color: "#111110", background: "#fff" }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.borderColor = "rgba(17,17,16,0.3)")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.borderColor = "rgba(17,17,16,0.15)")}
          >
            {walletAddress ? (
              <>
                <StatusDot color="#0D7170" size={6} marginRight={0} />
                {walletAddress.slice(0, 6)}…{walletAddress.slice(-4)}
                <span style={{ color: "#0D7170" }}>▾</span>
              </>
            ) : (
              "Connect wallet"
            )}
          </button>
        </div>
      </header>

      {showDisconnect && walletAddress && (
        <WalletModal
          address={walletAddress}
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

  // The tour opens the drawer on small screens for steps that point into it.
  useEffect(() => {
    const onSidebar = (e: Event) => setSidebarOpen((e as CustomEvent<boolean>).detail);
    window.addEventListener("covra:sidebar", onSidebar);
    return () => window.removeEventListener("covra:sidebar", onSidebar);
  }, []);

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
