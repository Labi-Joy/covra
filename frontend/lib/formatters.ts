export function fmt2(raw: bigint): string {
  return (Number(raw) / 10_000_000).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fmtRate(raw: bigint): string {
  return (Number(raw) / 1e12).toFixed(4);
}

export function calcPremiumDisplay(raw: bigint): string {
  // 3% annual, 7-day cover window
  const premium = raw * 300n * 604800n / (10000n * 31536000n);
  return fmt2(premium);
}
