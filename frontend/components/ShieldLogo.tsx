export function ShieldLogo({ size = 24 }: { size?: number }) {
  return (
    <div style={{ width: size, height: size }}
      className="rounded-md bg-orange flex items-center justify-center shrink-0">
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 14 14" fill="none">
        <path d="M7 1L1 3.5v4c0 3.2 2.5 6 6 7 3.5-1 6-3.8 6-7v-4L7 1z" fill="#fff" fillOpacity="0.9"/>
      </svg>
    </div>
  );
}
