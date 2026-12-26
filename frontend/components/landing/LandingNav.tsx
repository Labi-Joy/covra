"use client";
import Link from "next/link";
import { useState, useEffect } from "react";

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <header className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
      scrolled ? "bg-base/80 backdrop-blur-xl border-b border-line" : ""
    }`}>
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">

        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-md bg-orange flex items-center justify-center shrink-0">
            <svg width="11" height="11" viewBox="0 0 14 14" fill="none">
              <path d="M7 1L1 3.5v4c0 3.2 2.5 6 6 7 3.5-1 6-3.8 6-7v-4L7 1z" fill="#1A1A1A" fillOpacity="0.9"/>
            </svg>
          </div>
          <span className="font-bold text-sm tracking-tight text-hi">blend-cover</span>
        </Link>

        <nav className="hidden md:flex items-center gap-8">
          {[["How it works","#how"],["Why","#why"],["FAQ","#faq"],["Contracts","#contracts"]].map(([l,h]) => (
            <a key={h} href={h} className="text-sm text-lo hover:text-hi transition-colors tracking-wide">{l}</a>
          ))}
        </nav>

        <div className="flex items-center gap-4">
          <a href="https://github.com/Labi-Joy/blend-cover" target="_blank" rel="noopener noreferrer"
            className="hidden sm:block text-sm text-lo hover:text-hi transition-colors">
            Docs
          </a>
          <Link
            href="/app"
            className="px-4 py-2 rounded-lg bg-orange hover:bg-orange-hi text-[#1A1A1A] text-sm font-semibold transition-colors"
          >
            Launch app →
          </Link>
        </div>

      </div>
    </header>
  );
}
