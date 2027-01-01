import { rpc as SorobanRpc, Contract, xdr, scValToNative, Address, nativeToScVal } from "@stellar/stellar-sdk";
import { MARKETS, MarketKind, RPC_URL, HORIZON_URL, SCALAR_12, SCALAR_7, EPOCH_SECONDS, USDC } from "./contracts";

const server = new SorobanRpc.Server(RPC_URL, { allowHttp: false });
const READER = "GBJLEOX2A3N3PND6MAULG3QH7PSWKAG2HEHZAMUNBVDL3Y4Y6M7Z7LWI";

export async function simCall(contractId: string, method: string, args: xdr.ScVal[] = []) {
  const { Account, TransactionBuilder, Networks } = await import("@stellar/stellar-sdk");
  const tx = new TransactionBuilder(new Account(READER, "0"), { fee: "100", networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(30)
    .build();
  const result = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationSuccess(result) && result.result) {
    return scValToNative(result.result.retval);
  }
  const error = SorobanRpc.Api.isSimulationError(result) ? result.error : "no result";
  throw new Error(`${method} could not be read: ${error}`);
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

export interface Warnings {
  poolStatusAboveOne: boolean;
  backstopHasLiabilities: boolean;
  badDebtAuctionLive: boolean;
  backstopThin: boolean;
  backstopQueueHigh: boolean;
  rateBelowCheckpoint: boolean;
  any: boolean;
}

export interface UnderwritingState {
  totalAssets: bigint;
  totalShares: bigint;
  unreleased: bigint;
}

export interface ProtectedState {
  totalBTokens: bigint;
  eventsProcessed: number;
  payoutReserve: bigint;
  coveredValue: bigint;
  requiredCapital: bigint;
}

export interface Payout {
  index: number;
  coveredB: bigint;
  gross: bigint;
  paid: bigint;
}

const big = (v: unknown) => BigInt((v as string | number | bigint | undefined) ?? 0);

export async function fetchMarketData(kind: MarketKind) {
  const m = MARKETS[kind];
  const [bRate, checkpoint, w] = await Promise.all([
    simCall(m.market, "b_rate"),
    simCall(m.market, "checkpoint"),
    simCall(m.market, "warning_signals"),
  ]);
  const marketState: MarketState = {
    checkpointRate: big(checkpoint.rate),
    checkpointTime: big(checkpoint.timestamp),
    lossCount: Number(checkpoint.loss_count),
  };
  const lossEvents: LossEvent[] = [];
  for (let start = 0; start < marketState.lossCount; start += 20) {
    const page = await simCall(m.market, "loss_events", [xdr.ScVal.scvU32(start), xdr.ScVal.scvU32(20)]);
    for (const ev of page as Array<Record<string, unknown>>) {
      lossEvents.push({
        index: Number(ev.index),
        rateBefore: big(ev.rate_before),
        rateAfter: big(ev.rate_after),
        timestamp: big(ev.timestamp),
      });
    }
  }
  const warnings: Warnings = {
    poolStatusAboveOne: Boolean(w.pool_status_above_one),
    backstopHasLiabilities: Boolean(w.backstop_has_liabilities),
    badDebtAuctionLive: Boolean(w.bad_debt_auction_live),
    backstopThin: Boolean(w.backstop_thin),
    backstopQueueHigh: Boolean(w.backstop_queue_high),
    rateBelowCheckpoint: Boolean(w.rate_below_checkpoint),
    any: false,
  };
  warnings.any = Object.entries(warnings).some(([k, v]) => k !== "any" && v);
  return { bRate: big(bRate), marketState, lossEvents, warnings };
}

export async function fetchUnderwritingState(kind: MarketKind): Promise<UnderwritingState> {
  const v = await simCall(MARKETS[kind].underwriting, "vault");
  return { totalAssets: big(v.total_assets), totalShares: big(v.total_shares), unreleased: big(v.unreleased) };
}

export async function fetchProtectedState(kind: MarketKind): Promise<ProtectedState> {
  const id = MARKETS[kind].protected;
  const [t, covered, required] = await Promise.all([
    simCall(id, "totals"),
    simCall(id, "covered_value"),
    simCall(id, "required_capital"),
  ]);
  return {
    totalBTokens: big(t.vault_b),
    eventsProcessed: Number(t.events_processed),
    payoutReserve: big(t.payout_reserve),
    coveredValue: big(covered),
    requiredCapital: big(required),
  };
}

export async function fetchPayout(kind: MarketKind, index: number): Promise<Payout | null> {
  const p = await simCall(MARKETS[kind].protected, "payout", [xdr.ScVal.scvU32(index)]);
  if (!p) return null;
  return { index, coveredB: big(p.covered_b), gross: big(p.gross), paid: big(p.paid) };
}

export interface Quote {
  premium: bigint;
  coverStarts: bigint;
  coverEnds: bigint;
  utilizationAfter: bigint;
}

export async function fetchQuote(kind: MarketKind, amount: bigint, throughEpoch: number): Promise<Quote> {
  const q = await simCall(MARKETS[kind].protected, "quote", [
    nativeToScVal(amount, { type: "i128" }),
    xdr.ScVal.scvU32(throughEpoch),
  ]);
  return {
    premium: big(q.premium),
    coverStarts: big(q.cover_starts),
    coverEnds: big(q.cover_ends),
    utilizationAfter: big(q.utilization_after),
  };
}

export async function fetchXlmBalance(address: string): Promise<number> {
  const res = await fetch(`https://horizon-testnet.stellar.org/accounts/${address}`);
  if (res.status === 404) return 0;
  if (!res.ok) throw new Error(`Horizon answered ${res.status}`);
  const json = await res.json();
  const native = (json.balances ?? []).find((b: { asset_type: string }) => b.asset_type === "native");
  return native ? parseFloat(native.balance) : 0;
}

export async function fetchUsdcBalance(address: string): Promise<bigint> {
  // Try the SAC first — works for Soroban-aware balances
  try {
    const v = big(await simCall(USDC, "balance", [Address.fromString(address).toScVal()]));
    if (v > 0n) return v;
  } catch { /* fall through to Horizon */ }

  // Fallback: Blend USDC may have been issued as a classic Stellar trustline
  try {
    const res = await fetch(`${HORIZON_URL}/accounts/${address}`);
    if (!res.ok) return 0n;
    const json = await res.json();
    let best = 0n;
    for (const b of (json.balances ?? []) as Array<{ asset_type: string; asset_code?: string; balance: string }>) {
      if (b.asset_type !== "native" && b.asset_code === "USDC") {
        const raw = BigInt(Math.round(parseFloat(b.balance) * 1e7));
        if (raw > best) best = raw;
      }
    }
    return best;
  } catch {
    return 0n;
  }
}

export interface LenderPosition {
  activeB: bigint;
  pendingB: bigint;
  pendingFrom: bigint;
  expiryEpoch: number;
  coverExpiry: bigint;
  claimable: bigint;
  heldB: bigint;
}

export async function fetchLenderPosition(kind: MarketKind, address: string): Promise<LenderPosition | null> {
  const p = await simCall(MARKETS[kind].protected, "position", [Address.fromString(address).toScVal()]);
  const activeB = big(p.active_b);
  const pendingB = big(p.pending_b);
  const claimable = big(p.claimable);
  if (activeB + pendingB === 0n && claimable === 0n) return null;
  const expiryEpoch = Number(p.expiry);
  return {
    activeB,
    pendingB,
    pendingFrom: big(p.pending_from),
    expiryEpoch,
    coverExpiry: (BigInt(expiryEpoch) + 1n) * EPOCH_SECONDS,
    claimable,
    heldB: activeB + pendingB,
  };
}

export interface UnderwriterPosition {
  shares: bigint;
  assets: bigint;
  request: { shares: bigint; unlocksAt: bigint; expiresAt: bigint } | null;
}

export async function fetchUnderwriterPosition(kind: MarketKind, address: string): Promise<UnderwriterPosition | null> {
  const id = MARKETS[kind].underwriting;
  const who = Address.fromString(address).toScVal();
  const [shares, assets, request] = await Promise.all([
    simCall(id, "shares", [who]),
    simCall(id, "assets_of", [who]),
    simCall(id, "request", [who]),
  ]);
  if (big(shares) === 0n) return null;
  return {
    shares: big(shares),
    assets: big(assets),
    request: request
      ? { shares: big(request.shares), unlocksAt: big(request.unlocks_at), expiresAt: big(request.expires_at) }
      : null,
  };
}

export function currentEpoch(nowSeconds = Math.floor(Date.now() / 1000)): number {
  return Math.floor(nowSeconds / Number(EPOCH_SECONDS));
}

export function valueOf(bTokens: bigint, bRate: bigint): bigint {
  return (bTokens * bRate) / SCALAR_12;
}

export function formatUsdc(raw: bigint): string {
  const whole = raw / SCALAR_7;
  const frac = raw % SCALAR_7;
  const fracStr = frac.toString().padStart(7, "0").replace(/0+$/, "");
  return fracStr ? `${whole}.${fracStr}` : `${whole}`;
}

export function formatRate(raw: bigint): string {
  return (Number(raw) / Number(SCALAR_12)).toFixed(6);
}

export interface ActivityEvent {
  id: string;
  kind: "deposit" | "loss" | "claim" | "withdraw" | "cover" | "underwriting";
  label: string;
  sublabel: string;
  txHash: string;
  ts: number;
  participant: string | null;
  /** Event originated from a legacy (redeployed) contract set, not the current one. */
  legacy?: boolean;
}

// Soroban public testnet RPC retention is roughly 17k-20k ledgers (~24 hours).
// Querying further back silently returns zero events instead of erroring, so we stay
// inside the retention window.
const ACTIVITY_LEDGERS = 17_000;

// Previous drill market deploys. Their events still live in the public RPC window
// (~6 days) and we surface them on the activity page with a "Legacy deploy" badge so
// users can see the historical work without pretending those contracts are live.
export const LEGACY_DRILL_SETS: Array<{ market: string; protected: string; underwriting: string }> = [
  {
    market: "CC3H3DEBMWUD7S5H5ZDLV2MVKQ7BKVXPDG3LL2PBGXN2TYZNVCH5ZQGL",
    protected: "CB6KSFMNE7PPGMHH2CEZMSTEMPMFMKORKCNTH655BZUIPGEUWN47SGEN",
    underwriting: "CB6NC7B6UKBQ3U52MXAE5LIUTOIUTDVD6KSS42OL6EBNPAAQGYVPTQ3G",
  },
  {
    market: "CBTAGZHAQUKY7JG2GXVFCKMKSUMNCJBL3TLPVMPBBHGJMEVPD5NKIYTC",
    protected: "CBOBAIDW7YW3FWJ6GDPWVRWNICAHYCGBYVGQ6VCKCOKNUNT43XMTFKMI",
    underwriting: "CAZLTPLD5JE7FESDTH4CRISCNZKOIJZQ2JLUTEBKEPALFC4WDSD5ZBON",
  },
  {
    market: "CD36PGAC3LNNVCAHCY5VSG5W6NV3O5UYRW2LXYZTKKKJXQMFZ34NNHLJ",
    protected: "CAF7OGYIWCTQV77QZIBA3HCE43EZIAM7OVHQAHFUOFVGX7KCZQHZVAND",
    underwriting: "CAU74RXDLP2ALW42DZ7MSRW2LRZB3MUL6SW5URVIKTJK3T2RZMOV7IKJ",
  },
];

function describe(topics: unknown[], value: unknown): Omit<ActivityEvent, "id" | "txHash" | "ts"> | null {
  const [scope, action, who] = topics.map((t) => (typeof t === "string" ? t : String(t)));
  const v = Array.isArray(value) ? value : [value];
  const usdc = (x: unknown) => `${formatUsdc(BigInt((x as bigint | number | string) ?? 0))} USDC`;
  const participant = typeof who === "string" && /^[GC][A-Z2-7]{55}$/.test(who) ? who : null;
  switch (`${scope}:${action}`) {
    case "pvault:deposit":
      return { kind: "deposit", label: `${usdc(v[0])} deposited with cover`, sublabel: "Protected lender", participant };
    case "pvault:extend":
      return { kind: "cover", label: "Cover extended", sublabel: "Protected lender", participant };
    case "pvault:withdraw":
      return { kind: "withdraw", label: `${usdc(v[0])} withdrawn from Blend`, sublabel: "Protected lender", participant };
    case "pvault:claim":
      return { kind: "claim", label: `${usdc(v[0] ?? value)} payout claimed`, sublabel: "Protected lender", participant };
    case "pvault:payout":
      return { kind: "loss", label: `Loss #${who} paid: ${usdc(v[2])}`, sublabel: "Underwriting vault to lenders", participant: null };
    case "market:loss":
      return { kind: "loss", label: `Loss #${who} recorded`, sublabel: "Blend wrote bad debt off", participant: null };
    case "uvault:deposit":
      return { kind: "underwriting", label: `${usdc(v[0])} underwritten`, sublabel: "Underwriter", participant };
    case "uvault:request":
      return { kind: "underwriting", label: "Withdrawal requested", sublabel: "Underwriter", participant };
    case "uvault:withdraw":
      return { kind: "withdraw", label: `${usdc(v[0])} withdrawn`, sublabel: "Underwriter", participant };
    default:
      return null;
  }
}

/** Covra's own contract events from the last ~6 days that public RPC still keeps. */
export async function fetchRecentActivity(kind: MarketKind): Promise<ActivityEvent[]> {
  const m = MARKETS[kind];
  const latest = await server.getLatestLedger();
  const startLedger = Math.max(1, latest.sequence - ACTIVITY_LEDGERS);

  // Current deploy events.
  const fetchSet = async (
    ids: string[],
    legacy: boolean,
  ): Promise<ActivityEvent[]> => {
    const res = await server.getEvents({
      startLedger,
      filters: [{ type: "contract", contractIds: ids }],
      limit: 200,
    });
    const out: ActivityEvent[] = [];
    for (const ev of res.events) {
      const topics = ev.topic.map((t) => scValToNative(t));
      const described = describe(topics, scValToNative(ev.value));
      if (!described) continue;
      const base: ActivityEvent = {
        id: ev.id,
        txHash: ev.txHash,
        ts: Math.floor(new Date(ev.ledgerClosedAt).getTime() / 1000),
        ...described,
      };
      out.push(legacy ? { ...base, legacy: true } : base);
    }
    return out;
  };

  const sets: Array<Promise<ActivityEvent[]>> = [
    fetchSet([m.market, m.protected, m.underwriting], false),
  ];
  // Only drill has legacy deploys worth surfacing. The live market uses Blend's own
  // pool which we have not redeployed.
  if (kind === "drill") {
    for (const legacy of LEGACY_DRILL_SETS) {
      sets.push(fetchSet([legacy.market, legacy.protected, legacy.underwriting], true));
    }
  }

  const all = (await Promise.all(sets)).flat();
  // Newest first.
  return all.sort((a, b) => b.ts - a.ts);
}
