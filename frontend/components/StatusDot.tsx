interface StatusDotProps {
  /** Color of the dot. Defaults to currentColor so it inherits from the surrounding text. */
  color?: string;
  /** Pixel size of the dot. Defaults to 8. */
  size?: number;
}

/** Small blinking status dot used inline before status badges (e.g. "● READY"). */
export function StatusDot({ color = "currentColor", size = 8 }: StatusDotProps) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: "50%",
        background: color,
        marginRight: 6,
        verticalAlign: "middle",
        animation: "covra-pulse 1.6s ease-in-out infinite",
      }}
    />
  );
}
