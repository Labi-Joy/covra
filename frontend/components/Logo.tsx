interface LogoProps {
  size?: number;
  dark?: boolean;
}

export function Logo({ size = 32, dark = false }: LogoProps) {
  const teal = dark ? "#2BB3B0" : "#0D7170";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Covra logo"
    >
      <path d="M28 28h144v68H96v76H28z" fill={teal} />
      <rect
        x="112"
        y="112"
        width="64"
        height="64"
        rx="8"
        fill="#F3521B"
        transform="rotate(12 144 144)"
      />
    </svg>
  );
}
