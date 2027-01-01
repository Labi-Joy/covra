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
    coverStartsLabel: "Starts 12 hours after you deposit, on the next full hour",
    withdrawLabel: "Withdrawals take 7 days, then you have 2 days to finish. They pause during pool warnings or while your money backs active cover",
    cooldownLabel: "7-day cooldown · 2-day window",
  },
  drill: {
    coverStartsLabel: "Starts on the next full hour. Live waits 12 hours",
    withdrawLabel: "Withdrawals take 7 days, then you have 2 days to finish. They pause during a loss or while your money backs active cover",
    cooldownLabel: "7-day cooldown · 2-day window",
  },
};
