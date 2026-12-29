"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { WalletModal } from "@/components/app/WalletModal";

interface AppNavProps {
  walletAddress: string | null;
  usdcBalance: bigint;
  onConnect: () => void;
  onDisconnect: () => void;
}

export function AppNav({ walletAddress, usdcBalance, onConnect, onDisconnect }: AppNavProps) {
  const [scrolled, setScrolled] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  function handleWalletClick() {
    if (walletAddress) {
      setModalOpen(true);
    } else {
      onConnect();
    }
  }

  function handleDisconnect() {
    setModalOpen(false);
    onDisconnect();
  }

  return (
    <>
      <header className={`fixed z-50 transition-all duration-500 ${
        scrolled ? "top-4 left-4 right-4" : "top-0 left-0 right-0"
      }`}>
        <nav className={`mx-auto transition-all duration-500 ${
          scrolled
            ? "bg-[#FAFAF8]/85 backdrop-blur-xl border border-foreground/10 rounded-2xl shadow-lg max-w-[1200px]"
            : "bg-transparent max-w-[1400px]"
        }`}>
          <div className={`flex items-center justify-between px-6 lg:px-12 transition-all duration-500 ${
            scrolled ? "h-16" : "h-20"
          }`}>

            {/* Logo */}
            <Link href="/" className="flex items-center gap-2.5 group">
              <Logo size={scrolled ? 28 : 32} />
              <span className={`font-bold tracking-tight transition-all duration-500 ${scrolled ? "text-xl" : "text-2xl"}`}>
                covra
              </span>
            </Link>

            {/* Center links */}
            <div className="hidden md:flex items-center gap-8">
              {[
                { label: "Dashboard", href: "#hero" },
                { label: "Deposit", href: "#deposit" },
                { label: "Simulate", href: "#simulate" },
              ].map((l) => (
                <a key={l.label} href={l.href}
                  className="text-sm text-foreground/50 hover:text-foreground transition-colors relative group">
                  {l.label}
                  <span className="absolute -bottom-0.5 left-0 w-0 h-px bg-foreground transition-all duration-300 group-hover:w-full" />
                </a>
              ))}
            </div>

            {/* Right: testnet + wallet */}
            <div className="flex items-center gap-4">
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono text-foreground/40">
                <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
                Testnet
              </span>
              <button
                onClick={handleWalletClick}
                className={`text-sm font-medium px-5 py-2 rounded-full border transition-all ${
                  walletAddress
                    ? "border-teal/60 text-teal bg-teal/10 hover:bg-teal/20"
                    : "border-foreground/20 hover:border-teal/60 hover:text-teal text-foreground/60"
                }`}
              >
                {walletAddress
                  ? `${walletAddress.slice(0, 4)}…${walletAddress.slice(-4)}`
                  : "Connect wallet"}
              </button>
            </div>
          </div>
        </nav>
      </header>

      {modalOpen && walletAddress && (
        <WalletModal
          address={walletAddress}
          usdcBalance={usdcBalance}
          onDisconnect={handleDisconnect}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  );
}
