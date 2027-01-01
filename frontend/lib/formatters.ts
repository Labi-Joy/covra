export function fmt2(raw: bigint): string {
  return (Number(raw) / 10_000_000).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fmtRate(raw: bigint): string {
  return (Number(raw) / 1e12).toFixed(4);
}
