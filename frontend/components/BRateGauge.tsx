"use client";

import { useEffect, useRef } from "react";

interface BRateGaugeProps {
  bRate: bigint;
  checkpointRate: bigint;
  status: "active" | "restricted" | "loss";
  loading?: boolean;
}

const COLOR_MAP = {
  active: "#0D7170",
  restricted: "#F59E0B",
  loss: "#EF4444",
};

const CIRCUMFERENCE = 2 * Math.PI * 110; // ~691.15

function clamp(v: number, min: number, max: number) {
  return Math.min(Math.max(v, min), max);
}

function angleToPoint(angleDeg: number, r: number, cx: number, cy: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export function BRateGauge({ bRate, checkpointRate, status, loading }: BRateGaugeProps) {
  const arcRef = useRef<SVGCircleElement>(null);
  const glowRef = useRef<SVGCircleElement>(null);

  const fraction = clamp(Number(bRate) / 1e12, 0, 1);
  const displayValue = loading ? "-.----" : (Number(bRate) / 1e12).toFixed(4);
  const color = COLOR_MAP[status];
  const offset = CIRCUMFERENCE * (1 - fraction);

  // Checkpoint tick angle
  const cpFraction = checkpointRate > 0n ? clamp(Number(checkpointRate) / 1e12, 0, 1) : 0;
  const cpAngleDeg = cpFraction * 360;
  const inner = angleToPoint(cpAngleDeg, 100, 140, 140);
  const outer = angleToPoint(cpAngleDeg, 120, 140, 140);

  useEffect(() => {
    if (arcRef.current) {
      arcRef.current.style.strokeDashoffset = String(offset);
    }
    if (glowRef.current) {
      glowRef.current.style.strokeDashoffset = String(offset);
    }
  }, [offset]);

  return (
    <div className="relative inline-flex flex-col items-center">
      <svg
        width="280"
        height="280"
        viewBox="0 0 280 280"
        fill="none"
        aria-label={`b_rate gauge: ${displayValue}`}
      >
        <defs>
          <filter id="glow-filter" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" result="blur" />
          </filter>
        </defs>

        {/* Background track */}
        <circle
          cx="140"
          cy="140"
          r="110"
          stroke="var(--border)"
          strokeWidth="10"
          fill="none"
        />

        {/* Glow arc (blurred duplicate) */}
        <circle
          ref={glowRef}
          cx="140"
          cy="140"
          r="110"
          stroke={color}
          strokeWidth="20"
          fill="none"
          strokeOpacity="0.3"
          strokeDasharray={`${CIRCUMFERENCE}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{
            transform: "rotate(-90deg)",
            transformOrigin: "140px 140px",
            transition: "stroke-dashoffset 1.2s ease, stroke 0.4s ease",
          }}
          filter="url(#glow-filter)"
        />

        {/* Main arc */}
        <circle
          ref={arcRef}
          cx="140"
          cy="140"
          r="110"
          stroke={color}
          strokeWidth="10"
          fill="none"
          strokeDasharray={`${CIRCUMFERENCE}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{
            transform: "rotate(-90deg)",
            transformOrigin: "140px 140px",
            transition: "stroke-dashoffset 1.2s ease, stroke 0.4s ease",
          }}
        />

        {/* Checkpoint tick */}
        {checkpointRate > 0n && (
          <line
            x1={inner.x}
            y1={inner.y}
            x2={outer.x}
            y2={outer.y}
            stroke="rgba(17,17,16,0.4)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}

        {/* Inner ring decoration */}
        <circle cx="140" cy="140" r="90" stroke="var(--border)" strokeWidth="1" fill="none" strokeDasharray="3 6" />

        {/* Center content */}
        {loading ? (
          <text
            x="140"
            y="135"
            textAnchor="middle"
            fill="var(--lo)"
            fontSize="28"
            fontFamily="var(--font-geist-mono), monospace"
            fontWeight="600"
          >
            Loading
          </text>
        ) : (
          <>
            <text
              x="140"
              y="130"
              textAnchor="middle"
              fill="var(--foreground)"
              fontSize="36"
              fontFamily="var(--font-geist-mono), monospace"
              fontWeight="600"
            >
              {displayValue}
            </text>
            <text
              x="140"
              y="155"
              textAnchor="middle"
              fill="var(--lo)"
              fontSize="12"
              fontFamily="var(--font-geist-mono), monospace"
            >
              USDC / bToken
            </text>
          </>
        )}

        {/* Label */}
        <text
          x="140"
          y="176"
          textAnchor="middle"
          fill="var(--lo)"
          fontSize="10"
          fontFamily="var(--font-instrument), 'Instrument Sans', system-ui, sans-serif"
          letterSpacing="0.1em"
          style={{ textTransform: "uppercase" }}
        >
          b_rate
        </text>
      </svg>
    </div>
  );
}
