"use client";

import Link from "next/link";

interface AppNavProps {
  walletAddress: string | null;
  onConnect: () => void;
}

export function AppNav({ walletAddress, onConnect }: AppNavProps) {
  return (
    <header className="fixed top-4 left-4 right-4 z-50">
      <nav className="mx-auto max-w-[1200px] bg-[#FAFAF8]/85 backdrop-blur-xl border border-foreground/10 rounded-2xl shadow-lg">
        <div className="flex items-center justify-between px-6 h-14">

          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-6 h-6 rounded-md bg-orange flex items-center justify-center shrink-0">
              <svg width="11" height="11" viewBox="0 0 14 14" fill="none">
                <path d="M7 1L1 3.5v4c0 3.2 2.5 6 6 7 3.5-1 6-3.8 6-7v-4L7 1z" fill="#fff" fillOpacity="0.9"/>
              </svg>
            </div>
            <span className="font-semibold text-xl tracking-tight">blend-cover</span>
          </Link>

          {/* Center links */}
          <div className="hidden md:flex items-center gap-8">
            {[
              { label: "Dashboard", href: "#hero" },
              { label: "Deposit", href: "#deposit" },
              { label: "How it works", href: "#how" },
              { label: "Contracts", href: "#contracts" },
            ].map((l) => (
              <a key={l.label} href={l.href}
                className="text-sm text-foreground/60 hover:text-foreground transition-colors relative group">
                {l.label}
                <span className="absolute -bottom-0.5 left-0 w-0 h-px bg-foreground transition-all duration-300 group-hover:w-full" />
              </a>
            ))}
          </div>

          {/* Right: testnet + wallet */}
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono text-foreground/40 px-2.5 py-1 border border-foreground/10 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
              Testnet
            </span>
            <button
              onClick={onConnect}
              className="text-sm font-mono px-4 py-1.5 rounded-full border border-foreground/20 hover:border-teal/50 hover:text-teal text-foreground/60 transition-all"
            >
              {walletAddress
                ? `${walletAddress.slice(0, 4)}…${walletAddress.slice(-4)}`
                : "Connect Freighter"}
            </button>
          </div>
        </div>
      </nav>
    </header>
  );
}
