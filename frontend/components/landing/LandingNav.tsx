"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { ShieldLogo } from "@/components/ShieldLogo";

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-5xl transition-all duration-300 ${
      scrolled ? "top-2" : "top-4"
    }`}>
      <div className={`flex items-center justify-between px-5 h-13 rounded-2xl border border-white/10 backdrop-blur-xl transition-all duration-300 ${
        scrolled ? "bg-surface/80 shadow-2xl shadow-black/40" : "bg-surface/40"
      }`}>
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <ShieldLogo size={22} />
          <span className="font-bold text-sm tracking-tight text-ink">blend-cover</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full border border-brand-amber/50 text-brand-amber font-mono hidden sm:block">
            Testnet
          </span>
        </Link>

        {/* Links */}
        <div className="hidden md:flex items-center gap-6">
          {[
            ["How it works", "#how"],
            ["Demo", "#demo"],
            ["FAQ", "#faq"],
            ["Verify", "#verify"],
          ].map(([label, href]) => (
            <a key={href} href={href} className="text-sm text-ink-secondary hover:text-ink transition-colors">
              {label}
            </a>
          ))}
        </div>

        {/* CTA */}
        <Link
          href="/app"
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-brand-violet to-brand-cyan text-white text-sm font-semibold hover:opacity-90 active:scale-95 transition-all focus-visible:ring-2 focus-visible:ring-brand-violet focus-visible:outline-none"
        >
          Launch app
        </Link>
      </div>
    </nav>
  );
}
