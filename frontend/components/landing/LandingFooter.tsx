"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

function AnimatedWave() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let time = 0;
    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    const render = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      for (let w = 0; w < 3; w++) {
        ctx.beginPath();
        ctx.moveTo(0, height/2);
        for (let x = 0; x <= width; x += 2) {
          const y = height/2 + Math.sin((x/width)*Math.PI*3 + time + w*1.2) * (20 - w*5);
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(13,113,112,${0.15 - w*0.04})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      time += 0.015;
      frameRef.current = requestAnimationFrame(render);
    };
    render();
    return () => { window.removeEventListener("resize", resize); cancelAnimationFrame(frameRef.current); };
  }, []);
  return <canvas ref={canvasRef} className="w-full h-full" />;
}

const links = {
  Protocol: [
    { name: "How it works", href: "#how" },
    { name: "Why blend-cover", href: "#why" },
    { name: "FAQ", href: "#faq" },
  ],
  Developers: [
    { name: "GitHub", href: "https://github.com/Labi-Joy/blend-cover" },
    { name: "Contracts", href: "#contracts" },
    { name: "Stellar Explorer", href: "#" },
  ],
  Legal: [
    { name: "Testnet disclaimer", href: "#" },
    { name: "No real funds", href: "#" },
  ],
};

export function LandingFooter() {
  return (
    <footer className="relative border-t border-foreground/10">
      <div className="absolute top-0 left-0 right-0 h-32 opacity-30 pointer-events-none overflow-hidden">
        <AnimatedWave />
      </div>
      <div className="relative z-10 max-w-[1400px] mx-auto px-6 lg:px-12">
        <div className="py-16 lg:py-24">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-12">
            <div className="col-span-2">
              <Link href="/" className="inline-flex items-center gap-2 mb-6">
                <div className="w-5 h-5 rounded-md flex items-center justify-center shrink-0" style={{ background: "#F3521B" }}>
                  <svg width="10" height="10" viewBox="0 0 14 14" fill="none">
                    <path d="M7 1L1 3.5v4c0 3.2 2.5 6 6 7 3.5-1 6-3.8 6-7v-4L7 1z" fill="#fff" fillOpacity="0.9"/>
                  </svg>
                </div>
                <span className="text-xl font-semibold">blend-cover</span>
              </Link>
              <p className="text-sm leading-relaxed mb-6 max-w-xs" style={{ color: "var(--muted-fg)" }}>
                On-chain default protection for Blend lenders. If the pool breaks, you&apos;re paid.
                No oracle, no vote, no committee.
              </p>
              <div className="flex items-center gap-2 text-xs font-mono" style={{ color: "var(--lo)" }}>
                <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
                Live on Stellar Testnet
              </div>
            </div>

            {Object.entries(links).map(([title, items]) => (
              <div key={title}>
                <h4 className="text-sm font-medium mb-6">{title}</h4>
                <ul className="space-y-4">
                  {items.map((item) => (
                    <li key={item.name}>
                      <a href={item.href}
                        className="text-sm inline-flex items-center gap-1 group transition-colors"
                        style={{ color: "var(--muted-fg)" }}
                        target={item.href.startsWith("http") ? "_blank" : undefined}
                        rel={item.href.startsWith("http") ? "noopener noreferrer" : undefined}>
                        {item.name}
                        {item.href.startsWith("http") && (
                          <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="py-8 border-t border-foreground/10 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm" style={{ color: "var(--muted-fg)" }}>
            2026 blend-cover · Stellar Hacks: Full Orbit · Testnet only · No real funds · Not audited
          </p>
          <div className="flex items-center gap-4 text-sm font-mono" style={{ color: "var(--lo)" }}>
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green" />
              Testnet operational
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
