import deployment from "./deployment.json";

export const NETWORK = "TESTNET";
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const BLEND_FAUCET_URL = "https://testnet.blend.capital";

export type MarketKind = "live" | "drill";

export interface MarketAddresses {
  pool: string;
  backstop: string;
  market: string;
  underwriting: string;
  protected: string;
}

export const USDC: string = deployment.usdc;
export const REGISTRY: string = deployment.registry;
export const DRILL_ADMIN: string = deployment.admin;

export const MARKETS: Record<MarketKind, MarketAddresses> = {
  live: deployment.live,
  drill: deployment.drill,
};

export function isDeployed(kind: MarketKind): boolean {
  const m = MARKETS[kind];
  return m.market !== "" && m.protected !== "" && m.underwriting !== "";
}

export const SCALAR_12 = 1_000_000_000_000n;
export const SCALAR_7 = 10_000_000n;
export const EPOCH_SECONDS = 604_800n;
export const MAX_WEEKS_AHEAD = 8;
export const COVERAGE_PCT = 90;

export interface MarketParams {
  /** How cover activation is described to the user. */
  coverStartsLabel: string;
  /** Full sentence about withdrawal timing. */
  withdrawLabel: string;
  /** Short cooldown label for the underwriter card. */
  cooldownLabel: string;
}

export const MARKET_PARAMS: Record<MarketKind, MarketParams> = {
  live: {
    coverStartsLabel: "Cover starts 1 hour after you deposit.",
    withdrawLabel: "Withdraw after a 7-day cooldown, within a 2-day window, while no warning signal is on and your capital is not backing live cover.",
    cooldownLabel: "7-day cooldown · 2-day window",
  },
  drill: {
    coverStartsLabel: "Cover starts at the top of the next full hour (up to 60 minutes). This market is for testing — cooldowns and waiting times are shortened.",
    withdrawLabel: "Withdraw after a 60-second cooldown, within a 2-minute window. Shortened for testing.",
    cooldownLabel: "60-second cooldown · 2-minute window",
  },
};
