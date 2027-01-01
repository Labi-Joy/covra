"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const words = ["covered.", "protected.", "paid."];

function AsciiSphere() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const chars = "░▒▓█▀▄▌▐│─┤├┴┬╭╮╰╯·+×";
    let time = 0;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    };
    resize();
    window.addEventListener("resize", resize);
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
      const cx = rect.width / 2, cy = rect.height / 2;
      const radius = Math.min(rect.width, rect.height) * 0.44;
      ctx.font = "11px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const pts: { x: number; y: number; z: number; char: string; teal: boolean }[] = [];
      for (let phi = 0; phi < Math.PI * 2; phi += 0.14) {
        for (let theta = 0; theta < Math.PI; theta += 0.14) {
          const x = Math.sin(theta) * Math.cos(phi + time * 0.5);
          const y = Math.sin(theta) * Math.sin(phi + time * 0.5);
          const z = Math.cos(theta);
          const ry = time * 0.3;
          const nx = x * Math.cos(ry) - z * Math.sin(ry);
          const nz = x * Math.sin(ry) + z * Math.cos(ry);
          const rx = time * 0.2;
          const ny = y * Math.cos(rx) - nz * Math.sin(rx);
          const fz = y * Math.sin(rx) + nz * Math.cos(rx);
          const depth = (fz + 1) / 2;
          pts.push({
            x: cx + nx * radius, y: cy + ny * radius, z: fz,
            char: chars[Math.floor(depth * (chars.length - 1))],
            teal: phi < Math.PI * 0.65,
          });
        }
      }
      pts.sort((a, b) => a.z - b.z);
      pts.forEach((pt) => {
        const alpha = 0.1 + (pt.z + 1) * 0.4;
        ctx.fillStyle = pt.teal
          ? `rgba(13,113,112,${alpha})`
          : `rgba(243,82,27,${Math.min(alpha * 0.7, 0.55)})`;
        ctx.fillText(pt.char, pt.x, pt.y);
      });
      time += 0.018;
      frameRef.current = requestAnimationFrame(render);
    };
    render();
    return () => { window.removeEventListener("resize", resize); cancelAnimationFrame(frameRef.current); };
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}

export function Hero() {
  const [visible, setVisible] = useState(true);
  const [wordIdx, setWordIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setWordIdx((i) => (i + 1) % words.length), 2800);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="relative min-h-screen flex flex-col justify-center overflow-hidden">
      {/* ASCII sphere */}
      <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[500px] h-[500px] lg:w-[700px] lg:h-[700px] opacity-55 pointer-events-none">
        <AsciiSphere />
      </div>

      {/* Grid lines */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-20">
        {[...Array(7)].map((_, i) => (
          <div key={`h${i}`} className="absolute h-px bg-foreground/20"
            style={{ top: `${14.28 * (i + 1)}%`, left: 0, right: 0 }} />
        ))}
        {[...Array(10)].map((_, i) => (
          <div key={`v${i}`} className="absolute w-px bg-foreground/20"
            style={{ left: `${10 * (i + 1)}%`, top: 0, bottom: 0 }} />
        ))}
      </div>

      <div className="relative z-10 w-full max-w-[1400px] mx-auto px-6 lg:px-12 pt-32 pb-20 lg:pt-36 lg:pb-24">
        {/* Eyebrow */}
        <div className={`mb-10 transition-all duration-700 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
          <span className="inline-flex items-center gap-3 text-sm font-mono text-foreground/50">
            <span className="w-8 h-px bg-foreground/30" />
            <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
            Live on Stellar Testnet
          </span>
        </div>

        {/* Headline */}
        <div className="mb-14">
          <h1 className={`text-[clamp(2.5rem,7vw,6.5rem)] font-bold leading-[0.9] tracking-tight transition-all duration-1000 ${
            visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}>
            <span className="block">If the pool</span>
            <span className="block">breaks,</span>
            <span className="block" style={{ color: "#F3521B" }}>
              you&apos;re{" "}
              <span key={wordIdx} className="inline-flex overflow-hidden">
                {words[wordIdx].split("").map((ch, i) => (
                  <span key={`${wordIdx}-${i}`} className="inline-block animate-char-in"
                    style={{ animationDelay: `${i * 45}ms` }}>
                    {ch}
                  </span>
                ))}
              </span>
            </span>
          </h1>
        </div>

        {/* Body + CTAs */}
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-24 items-end">
          <p className={`text-lg lg:text-xl leading-relaxed max-w-lg transition-all duration-700 delay-200 ${
            visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`} style={{ color: "var(--muted-fg)" }}>
            When a Blend pool writes lenders down, Covra records the loss on-chain and
            pays covered lenders 90% of it. No oracle, no vote, no committee.
          </p>

          <div className={`flex flex-col sm:flex-row items-start gap-4 transition-all duration-700 delay-300 ${
            visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}>
            <Link href="/app"
              className="inline-flex items-center gap-2 px-8 h-14 bg-teal hover:bg-teal-hi text-background text-base font-medium rounded-full transition-all group">
              Launch app
              <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" viewBox="0 0 16 16" fill="none">
                <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </Link>
            <a href="#how"
              className="inline-flex items-center h-14 px-8 text-base border border-foreground/40 rounded-full transition-all hover:border-foreground/70 hover:text-foreground"
              style={{ color: "var(--foreground)", background: "rgba(250,250,248,0.75)", backdropFilter: "blur(8px)" }}>
              How it works
            </a>
          </div>
        </div>
      </div>

      {/* Stats marquee */}
      <div className={`absolute bottom-16 left-0 right-0 overflow-hidden transition-all duration-700 delay-500 border-t border-foreground/8 pt-6 ${
        visible ? "opacity-100" : "opacity-0"
      }`}>
        <div className="flex gap-20 marquee whitespace-nowrap">
          {[...Array(2)].map((_, rep) => (
            <div key={rep} className="flex gap-20 shrink-0">
              {[
                { value: "1-3%", label: "annual premium", note: "RISES WITH DEMAND" },
                { value: "1bp", label: "trigger threshold", note: "B_RATE DROP" },
                { value: "8 weeks", label: "maximum cover", note: "YOU CHOOSE" },
                { value: "∞", label: "anyone triggers", note: "PERMISSIONLESS" },
                { value: "$10M+", label: "lost to pool write-offs", note: "FEB 2026" },
              ].map((s) => (
                <div key={`${s.note}-${rep}`} className="flex items-baseline gap-4">
                  <span className="text-3xl lg:text-4xl font-bold" style={{ color: "var(--foreground)" }}>{s.value}</span>
                  <span className="text-sm" style={{ color: "var(--muted-fg)" }}>
                    {s.label}
                    <span className="block font-mono text-[10px] mt-0.5" style={{ color: "var(--lo)" }}>{s.note}</span>
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Background atmosphere */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 right-0 -translate-y-1/2 w-[800px] h-[800px]"
          style={{ background: "radial-gradient(ellipse at right, rgba(13,113,112,0.12) 0%, transparent 60%)" }} />
        <div className="absolute bottom-0 left-1/4 w-[600px] h-[300px]"
          style={{ background: "radial-gradient(ellipse at bottom, rgba(243,82,27,0.05) 0%, transparent 70%)" }} />
      </div>
    </section>
  );
}
