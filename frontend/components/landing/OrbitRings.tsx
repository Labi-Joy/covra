"use client";
export function OrbitRings() {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden" aria-hidden="true">
      {[280, 420, 560, 700].map((r, i) => (
        <div
          key={r}
          className="absolute rounded-full border border-white/[0.03]"
          style={{
            width: r,
            height: r,
            animation: `orbit-spin ${20 + i * 8}s linear infinite ${i % 2 ? "reverse" : ""}`,
          }}
        />
      ))}
      {/* dashed orbit */}
      <div
        className="absolute rounded-full"
        style={{
          width: 500,
          height: 500,
          border: "1px dashed rgba(139,92,246,0.12)",
          animation: "orbit-spin 40s linear infinite",
        }}
      />
      <style>{`
        @keyframes orbit-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="orbit-spin"] { animation: none !important; }
        }
      `}</style>
    </div>
  );
}
