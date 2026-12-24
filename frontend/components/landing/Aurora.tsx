"use client";
export function Aurora() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {/* violet blob top-left */}
      <div
        className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full opacity-20"
        style={{
          background: "radial-gradient(circle, #8B5CF6 0%, transparent 70%)",
          filter: "blur(80px)",
          animation: "aurora-drift-1 18s ease-in-out infinite",
        }}
      />
      {/* cyan blob bottom-right */}
      <div
        className="absolute -bottom-40 -right-20 w-[500px] h-[500px] rounded-full opacity-15"
        style={{
          background: "radial-gradient(circle, #22D3EE 0%, transparent 70%)",
          filter: "blur(80px)",
          animation: "aurora-drift-2 22s ease-in-out infinite",
        }}
      />
      {/* mint blob center */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full opacity-8"
        style={{
          background: "radial-gradient(circle, #2DD4BF 0%, transparent 70%)",
          filter: "blur(100px)",
          animation: "aurora-drift-3 26s ease-in-out infinite",
        }}
      />
      <style>{`
        @keyframes aurora-drift-1 {
          0%,100% { transform: translate(0,0) scale(1); }
          33% { transform: translate(60px,-40px) scale(1.1); }
          66% { transform: translate(-30px,50px) scale(0.95); }
        }
        @keyframes aurora-drift-2 {
          0%,100% { transform: translate(0,0) scale(1); }
          40% { transform: translate(-50px,30px) scale(1.08); }
          70% { transform: translate(40px,-60px) scale(0.92); }
        }
        @keyframes aurora-drift-3 {
          0%,100% { transform: translate(-50%,-50%) scale(1); }
          50% { transform: translate(-50%,-50%) scale(1.2); }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="aurora-drift"] { animation: none !important; }
        }
      `}</style>
    </div>
  );
}
