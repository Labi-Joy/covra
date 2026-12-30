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
export const COVERAGE_PCT = 90;
export const WAITING_HOURS = 12;
export const MAX_WEEKS_AHEAD = 8;
export const UNDERWRITER_COOLDOWN_DAYS = 7;
export const UNDERWRITER_WINDOW_DAYS = 2;
