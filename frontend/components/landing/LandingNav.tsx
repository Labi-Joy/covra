"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

const links = [
  { name: "How it works", href: "#how" },
  { name: "Why", href: "#why" },
  { name: "Contracts", href: "#contracts" },
  { name: "FAQ", href: "#faq" },
];

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <header className={`fixed z-50 transition-all duration-500 ${
      scrolled ? "top-4 left-4 right-4" : "top-0 left-0 right-0"
    }`}>
      <nav className={`mx-auto transition-all duration-500 ${
        scrolled || open
          ? "bg-[#FAFAF8]/85 backdrop-blur-xl border border-foreground/10 rounded-2xl shadow-lg max-w-[1200px]"
          : "bg-transparent max-w-[1400px]"
      }`}>
        <div className={`flex items-center justify-between px-6 lg:px-8 transition-all duration-500 ${
          scrolled ? "h-14" : "h-20"
        }`}>

          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-6 h-6 rounded-md bg-orange flex items-center justify-center shrink-0">
              <svg width="11" height="11" viewBox="0 0 14 14" fill="none">
                <path d="M7 1L1 3.5v4c0 3.2 2.5 6 6 7 3.5-1 6-3.8 6-7v-4L7 1z" fill="#fff" fillOpacity="0.9"/>
              </svg>
            </div>
            <span className={`font-display tracking-tight transition-all duration-500 ${scrolled ? "text-xl" : "text-2xl"}`}>
              blend-cover
            </span>
          </Link>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-10">
            {links.map((l) => (
              <a key={l.name} href={l.href}
                className="text-sm text-foreground/60 hover:text-foreground transition-colors relative group">
                {l.name}
                <span className="absolute -bottom-0.5 left-0 w-0 h-px bg-foreground transition-all duration-300 group-hover:w-full" />
              </a>
            ))}
          </div>

          {/* Desktop CTA */}
          <div className="hidden md:flex items-center gap-5">
            <a href="https://github.com/Labi-Joy/blend-cover" target="_blank" rel="noopener noreferrer"
              className="text-sm text-foreground/60 hover:text-foreground transition-colors">
              GitHub
            </a>
            <Link href="/app"
              className="px-5 py-2 bg-foreground hover:bg-foreground/90 text-background text-sm font-medium rounded-full transition-all">
              Launch app
            </Link>
          </div>

          {/* Mobile toggle */}
          <button onClick={() => setOpen(!open)} className="md:hidden p-2" aria-label="Toggle menu">
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      <div className={`md:hidden fixed inset-0 bg-background z-40 transition-all duration-500 ${
        open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}>
        <div className="flex flex-col h-full px-8 pt-28 pb-8">
          <div className="flex-1 flex flex-col justify-center gap-8">
            {links.map((l, i) => (
              <a key={l.name} href={l.href} onClick={() => setOpen(false)}
                className={`text-5xl font-display text-foreground hover:text-muted-foreground transition-all duration-500 ${
                  open ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                }`}
                style={{ transitionDelay: open ? `${i * 75}ms` : "0ms" }}>
                {l.name}
              </a>
            ))}
          </div>
          <div className={`flex gap-4 pt-8 border-t border-foreground/10 transition-all duration-500 ${
            open ? "opacity-100" : "opacity-0"
          }`} style={{ transitionDelay: open ? "300ms" : "0ms" }}>
            <Link href="/app" onClick={() => setOpen(false)}
              className="flex-1 bg-foreground text-background rounded-full h-14 text-base font-medium flex items-center justify-center">
              Launch app
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
