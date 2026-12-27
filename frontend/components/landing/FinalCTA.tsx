"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

function AsciiTetrahedron() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const chars = "░▒▓█▀▄╭╮╰╯│─";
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
    const verts = [
      { x: 0, y: 1, z: 0 },
      { x: -0.943, y: -0.333, z: -0.5 },
      { x: 0.943, y: -0.333, z: -0.5 },
      { x: 0, y: -0.333, z: 1 },
    ];
    const edges = [[0,1],[0,2],[0,3],[1,2],[2,3],[3,1]];
    const ry = (p: {x:number;y:number;z:number}, a: number) => ({ x: p.x*Math.cos(a)-p.z*Math.sin(a), y:p.y, z: p.x*Math.sin(a)+p.z*Math.cos(a) });
    const rx = (p: {x:number;y:number;z:number}, a: number) => ({ x:p.x, y: p.y*Math.cos(a)-p.z*Math.sin(a), z: p.y*Math.sin(a)+p.z*Math.cos(a) });
    const render = () => {
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
      const cx = rect.width/2, cy = rect.height/2;
      const scale = Math.min(rect.width, rect.height) * 0.65;
      ctx.font = "16px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const pts: {x:number;y:number;z:number;char:string}[] = [];
      edges.forEach(([i,j]) => {
        for (let t = 0; t <= 1; t += 0.04) {
          let p = { x: verts[i].x+(verts[j].x-verts[i].x)*t, y: verts[i].y+(verts[j].y-verts[i].y)*t, z: verts[i].z+(verts[j].z-verts[i].z)*t };
          p = ry(p, time*0.4); p = rx(p, time*0.3);
          const depth = (p.z+1.5)/3;
          pts.push({ x: cx+p.x*scale, y: cy-p.y*scale, z: p.z, char: chars[Math.min(Math.floor(depth*(chars.length-1)), chars.length-1)] });
        }
      });
      pts.sort((a,b) => a.z-b.z);
      pts.forEach((pt) => {
        const alpha = 0.1 + (pt.z+1.5)*0.25;
        ctx.fillStyle = `rgba(13,113,112,${Math.min(alpha,0.85)})`;
        ctx.fillText(pt.char, pt.x, pt.y);
      });
      time += 0.015;
      frameRef.current = requestAnimationFrame(render);
    };
    render();
    return () => { window.removeEventListener("resize", resize); cancelAnimationFrame(frameRef.current); };
  }, []);
  return <canvas ref={canvasRef} className="w-full h-full block" />;
}

export function FinalCTA() {
  const [vis, setVis] = useState(false);
  const [mouse, setMouse] = useState({ x: 50, y: 50 });
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVis(true); }, { threshold: 0.2 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  const onMouse = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setMouse({ x: ((e.clientX-r.left)/r.width)*100, y: ((e.clientY-r.top)/r.height)*100 });
  };

  return (
    <section className="relative py-24 lg:py-32 overflow-hidden">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
        <div ref={ref}
          className={`relative border border-foreground transition-all duration-1000 ${vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}
          onMouseMove={onMouse}>
          <div className="absolute inset-0 opacity-10 pointer-events-none transition-opacity duration-300"
            style={{ background: `radial-gradient(600px circle at ${mouse.x}% ${mouse.y}%, rgba(243,82,27,0.2), transparent 40%)` }} />
          <div className="relative z-10 px-8 lg:px-16 py-16 lg:py-24">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-16">
              <div className="flex-1">
                <h2 className="text-4xl lg:text-7xl font-display tracking-tight mb-8 leading-[0.95]">
                  Ready to lend
                  <br />
                  without fear?
                </h2>
                <p className="text-xl mb-12 leading-relaxed max-w-xl" style={{ color: "var(--muted-fg)" }}>
                  Blend pools carry real default risk — b_rate can drop to zero.
                  blend-cover is the first on-chain protection layer built directly on Blend&apos;s own mechanics.
                </p>
                <div className="flex flex-col sm:flex-row items-start gap-4">
                  <Link href="/app"
                    className="inline-flex items-center gap-2 px-8 h-14 bg-foreground hover:bg-foreground/90 text-background text-base font-medium rounded-full transition-all group">
                    Launch app
                    <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" viewBox="0 0 16 16" fill="none">
                      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </Link>
                  <a href="https://github.com/Labi-Joy/blend-cover" target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center h-14 px-8 text-base border border-foreground/20 hover:bg-foreground/5 rounded-full transition-all"
                    style={{ color: "var(--muted-fg)" }}>
                    View contracts
                  </a>
                </div>
                <p className="text-sm font-mono mt-8" style={{ color: "var(--lo)" }}>
                  Testnet only · no real funds at risk · not audited
                </p>
              </div>
              <div className="hidden lg:flex items-center justify-center w-[380px] h-[380px] -mr-8">
                <AsciiTetrahedron />
              </div>
            </div>
          </div>
          <div className="absolute top-0 right-0 w-24 h-24 border-b border-l border-foreground/15" />
          <div className="absolute bottom-0 left-0 w-24 h-24 border-t border-r border-foreground/15" />
        </div>
      </div>
    </section>
  );
}
