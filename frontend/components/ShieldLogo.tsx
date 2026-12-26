export function ShieldLogo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {/* shield body */}
      <path
        d="M12 2L4 5.5v5.5c0 4.8 3.4 9.3 8 10.5 4.6-1.2 8-5.7 8-10.5V5.5L12 2z"
        fill="url(#shield-grad)"
        opacity="0.9"
      />
      {/* orbit ring with dip */}
      <ellipse cx="12" cy="12" rx="6" ry="2.5" stroke="#22D3EE" strokeWidth="1" fill="none" opacity="0.7"
        strokeDasharray="2 1.5"
      />
      {/* center dot */}
      <circle cx="12" cy="12" r="1.5" fill="#0D9488" />
      <defs>
        <linearGradient id="shield-grad" x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
    </svg>
  );
}
