"use client";

import { MARKETS } from "@/lib/contracts";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/Logo";

const NAV = [
  {
    heading: "Protocol",
    links: [
      { label: "How it works",  href: "#how" },
      { label: "Why Covra",     href: "#why" },
      { label: "FAQ",           href: "#faq" },
    ],
  },
  {
    heading: "App",
    links: [
      { label: "Dashboard",  href: "/app#dashboard" },
      { label: "Deposit",    href: "/app#deposit" },
      { label: "Launch app", href: "/app" },
    ],
  },
  {
    heading: "Developers",
    links: [
      { label: "GitHub",           href: "https://github.com/Labi-Joy/covra", external: true },
      { label: "Contracts",        href: "/app#contracts" },
      { label: "Stellar Explorer", href: `https://stellar.expert/explorer/testnet/contract/${MARKETS.live.market}`, external: true },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Testnet disclaimer", href: "#" },
      { label: "No real funds",      href: "#" },
    ],
  },
];

export function LandingFooter() {
  return (
    <footer className="relative overflow-hidden" style={{ background: "#083F3F" }}>

      {/* Giant decorative wordmark */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <span
          className="font-bold leading-none whitespace-nowrap select-none"
          style={{
            fontSize: "clamp(96px, 22vw, 340px)",
            color: "rgba(255,255,255,0.04)",
          }}
        >
          covra
        </span>
      </div>

      <div className="relative z-10 max-w-[1400px] mx-auto px-6 lg:px-12">

        {/* ── Top ── */}
        <div className="py-20 lg:py-28 flex flex-col items-center text-center gap-6">
          <h2 className="text-4xl lg:text-6xl font-bold tracking-tight leading-[0.95]" style={{ color: "#fff" }}>
            If the pool breaks,{" "}
            <span style={{ color: "#F3521B" }}>you&apos;re paid.</span>
          </h2>
          <p className="text-base lg:text-lg max-w-lg leading-relaxed" style={{ color: "rgba(255,255,255,0.55)" }}>
            On-chain default protection for pool lenders.
            No oracle, no vote, no committee.
          </p>
          <Link
            href="/app"
            className="inline-flex items-center gap-2 px-8 h-13 text-base font-medium rounded-full transition-all hover:opacity-90"
            style={{ background: "#F3521B", color: "#1A1A1A" }}
          >
            Launch app →
          </Link>
        </div>

        {/* ── Top divider ── */}
        <div style={{ borderTop: "1px solid rgba(255,255,255,0.13)" }} />

        {/* ── Link columns ── */}
        <div className="py-12 lg:py-16 grid grid-cols-2 md:grid-cols-4 gap-10 lg:gap-12">
          {NAV.map(({ heading, links }) => (
            <div key={heading}>
              <h4 className="text-sm font-semibold mb-5 tracking-wide" style={{ color: "#fff" }}>
                {heading}
              </h4>
              <ul className="space-y-3">
                {links.map(({ label, href, external }) => (
                  <li key={label}>
                    <a
                      href={href}
                      className="inline-flex items-center gap-1 text-sm transition-colors group"
                      style={{ color: "#B7CFCF" }}
                      onMouseEnter={e => (e.currentTarget.style.color = "#fff")}
                      onMouseLeave={e => (e.currentTarget.style.color = "#B7CFCF")}
                      target={external ? "_blank" : undefined}
                      rel={external ? "noopener noreferrer" : undefined}
                    >
                      {label}
                      {external && (
                        <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-0.5 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* ── Bottom divider ── */}
        <div style={{ borderTop: "1px solid rgba(255,255,255,0.13)" }} />

        {/* ── Bottom bar ── */}
        <div className="py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
          {/* Logo + wordmark */}
          <Link href="/" className="inline-flex items-center gap-2">
            <Logo size={26} dark />
            <span className="text-lg font-bold" style={{ color: "#fff" }}>covra</span>
          </Link>

          {/* Copyright */}
          <p className="text-sm order-last md:order-none" style={{ color: "rgba(255,255,255,0.4)" }}>
            © 2026 Covra · Testnet only · Not audited
          </p>

          {/* Live status */}
          <span className="inline-flex items-center gap-2 text-sm font-mono" style={{ color: "rgba(255,255,255,0.4)" }}>
            <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
            Live on Stellar Testnet
          </span>
        </div>

      </div>
    </footer>
  );
}
