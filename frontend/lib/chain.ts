import { rpc as SorobanRpc, Contract, xdr, scValToNative } from "@stellar/stellar-sdk";
import { CONTRACTS, RPC_URL, SCALAR_12, SCALAR_7 } from "./contracts";

const server = new SorobanRpc.Server(RPC_URL, { allowHttp: false });

async function simCall(contractId: string, method: string, args: xdr.ScVal[] = []) {
  const { Account, TransactionBuilder, Networks } = await import("@stellar/stellar-sdk");
  const contract = new Contract(contractId);
  const op = contract.call(method, ...args);
  const account = new Account(
    "GBJLEOX2A3N3PND6MAULG3QH7PSWKAG2HEHZAMUNBVDL3Y4Y6M7Z7LWI",
    "0"
  );
  const tx = new TransactionBuilder(account, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(op)
    .setTimeout(30)
    .build();

  const result = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationSuccess(result) && result.result) {
    return scValToNative(result.result.retval);
  }
  throw new Error("Simulation failed");
}

export interface MarketState {
  checkpointRate: bigint;
  checkpointTime: bigint;
  lossCount: number;
}

export interface LossEvent {
  index: number;
  rateBefore: bigint;
  rateAfter: bigint;
  timestamp: bigint;
}

export interface VaultState {
  totalShares: bigint;
  totalAssets: bigint;
}

export async function fetchMarketData() {
  const [bRate, state] = await Promise.all([
    simCall(CONTRACTS.DEMO_POOL, "get_b_rate"),
    simCall(CONTRACTS.MARKET, "get_state"),
  ]);

  const marketState: MarketState = {
    checkpointRate: BigInt(state.checkpoint_rate),
    checkpointTime: BigInt(state.checkpoint_time),
    lossCount: Number(state.loss_count),
  };

  const lossEvents: LossEvent[] = [];
  for (let i = 0; i < marketState.lossCount; i++) {
    const ev = await simCall(
      CONTRACTS.MARKET,
      "get_loss_event",
      [xdr.ScVal.scvU32(i)]
    );
    lossEvents.push({
      index: i,
      rateBefore: BigInt(ev.rate_before),
      rateAfter:  BigInt(ev.rate_after),
      timestamp:  BigInt(ev.timestamp),
    });
  }

  return { bRate: BigInt(bRate), marketState, lossEvents };
}

export async function fetchUVaultState(): Promise<VaultState> {
  const state = await simCall(CONTRACTS.UVAULT, "get_share_state");
  return {
    totalShares: BigInt(state.total_shares),
    totalAssets: BigInt(state.total_assets),
  };
}

export async function fetchPVaultState(): Promise<VaultState & { totalBTokens: bigint; nextLossIndex: number }> {
  const state = await simCall(CONTRACTS.PVAULT, "get_share_state");
  return {
    totalShares: BigInt(state.total_shares),
    totalAssets: BigInt(state.total_assets ?? 0),
    totalBTokens: BigInt(state.total_b_tokens ?? 0),
    nextLossIndex: Number(state.next_loss_index ?? 0),
  };
}

export async function fetchXlmBalance(address: string): Promise<number> {
  try {
    const res = await fetch(`https://horizon-testnet.stellar.org/accounts/${address}`);
    if (!res.ok) return 0;
    const json = await res.json();
    const native = (json.balances ?? []).find(
      (b: { asset_type: string; balance: string }) => b.asset_type === "native"
    );
    return native ? parseFloat(native.balance) : 0;
  } catch {
    return 0;
  }
}

export async function fetchUsdcBalance(address: string): Promise<bigint> {
  const { xdr: Xdr, Address } = await import("@stellar/stellar-sdk");
  const bal = await simCall(
    CONTRACTS.USDC,
    "balance",
    [Address.fromString(address).toScVal()]
  );
  return BigInt(bal ?? 0);
}

export interface LenderPosition {
  shares: bigint;
  coverStart: bigint;
  coverExpiry: bigint;
  lastLossIndexClaimed: number;
  premiumPaid: bigint;
  claimable: bigint;
}

export async function fetchLenderPosition(address: string): Promise<LenderPosition | null> {
  try {
    const { Address } = await import("@stellar/stellar-sdk");
    const pos = await simCall(
      CONTRACTS.PVAULT,
      "get_lender_position",
      [Address.fromString(address).toScVal()]
    );
    if (!pos || BigInt(pos.shares ?? 0) === 0n) return null;
    return {
      shares: BigInt(pos.shares ?? 0),
      coverStart: BigInt(pos.cover_start ?? 0),
      coverExpiry: BigInt(pos.cover_expiry ?? 0),
      lastLossIndexClaimed: Number(pos.last_loss_index_claimed ?? 0),
      premiumPaid: BigInt(pos.premium_paid ?? 0),
      claimable: BigInt(pos.claimable ?? 0),
    };
  } catch {
    return null;
  }
}

export function formatUsdc(raw: bigint): string {
  const whole = raw / SCALAR_7;
  const frac = raw % SCALAR_7;
  const fracStr = frac.toString().padStart(7, "0").replace(/0+$/, "");
  return fracStr ? `${whole}.${fracStr}` : `${whole}`;
}

export function formatRate(raw: bigint): string {
  // b_rate is 12-decimal; 1e12 = 1.000000
  const pct = Number(raw) / Number(SCALAR_12) * 100;
  return pct.toFixed(4) + "%";
}

export function calcPremium(amount: bigint): bigint {
  return amount * 300n * 604800n / (10000n * 31536000n);
}
