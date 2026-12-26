"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <header className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
      scrolled ? "bg-[#010A0A]/80 backdrop-blur-xl border-b border-white/8" : ""
    }`}>
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-7 h-7 rounded-lg bg-orange flex items-center justify-center">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 1L1 3.5v4c0 3.2 2.5 6 6 7 3.5-1 6-3.8 6-7v-4L7 1z" fill="#1A1A1A" fillOpacity="0.9"/>
              <circle cx="7" cy="7" r="2" fill="#1A1A1A" fillOpacity="0.5"/>
            </svg>
          </div>
          <span className="font-semibold text-sm text-hi tracking-tight">blend-cover</span>
        </Link>

        {/* Links */}
        <nav className="hidden md:flex items-center gap-7">
          {[["How it works","#how"],["Demo","#demo"],["FAQ","#faq"],["Contracts","#contracts"]].map(([l,h]) => (
            <a key={h} href={h} className="text-sm text-mid hover:text-hi transition-colors">{l}</a>
          ))}
        </nav>

        {/* Right */}
        <div className="flex items-center gap-3">
          <span className="hidden sm:block text-xs font-mono px-2.5 py-1 rounded-md bg-orange-dim text-orange border border-orange/20">
            Testnet
          </span>
          <ThemeToggle />
          <Link
            href="/app"
            className="px-4 py-2 rounded-lg bg-orange hover:bg-orange-hi text-[#1A1A1A] text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            Launch app
          </Link>
        </div>
      </div>
    </header>
  );
}
