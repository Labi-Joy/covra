"use client";

import { rpc as SorobanRpc, TransactionBuilder, Networks, Contract, Address, xdr, nativeToScVal } from "@stellar/stellar-sdk";
import { MARKETS, MarketKind, RPC_URL } from "./contracts";
import { explain } from "./errors";

const server = new SorobanRpc.Server(RPC_URL, { allowHttp: false });
type Sign = (xdr: string) => Promise<string>;

async function call(from: string, contractId: string, method: string, args: xdr.ScVal[], sign: Sign, underwriting = false): Promise<string> {
  const account = await server.getAccount(from);
  const tx = new TransactionBuilder(account, { fee: "1000000", networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(300)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (!SorobanRpc.Api.isSimulationSuccess(sim)) {
    const error = SorobanRpc.Api.isSimulationError(sim) ? sim.error : "the network could not check this transaction";
    throw new Error(explain(error, underwriting));
  }
  const prepared = SorobanRpc.assembleTransaction(tx, sim).build();
  const signed = await sign(prepared.toXDR());
  const res = await server.sendTransaction(TransactionBuilder.fromXDR(signed, Networks.TESTNET));
  if (res.status === "ERROR") throw new Error(explain(JSON.stringify(res.errorResult), underwriting));
  for (let i = 0; i < 30; i++) {
    await new Promise<void>((r) => setTimeout(r, 1500));
    const s = await server.getTransaction(res.hash);
    if (s.status === "SUCCESS") return res.hash;
    if (s.status === "FAILED") {
      let raw = "transaction failed on chain";
      try {
        for (const ev of s.diagnosticEventsXdr ?? []) {
          const data = ev.event.body.v0.data;
          if (data.type === "scvError" && data.error.type === "sceContract") {
            raw = `Error(Contract, #${data.error.contractCode})`;
            break;
          }
        }
      } catch { /* diagnostic events not available */ }
      throw new Error(explain(raw, underwriting));
    }
  }
  throw new Error("The transaction was not confirmed in time. Check your wallet's history before trying again.");
}

const addr = (a: string) => Address.fromString(a).toScVal();
const i128 = (v: bigint) => nativeToScVal(v, { type: "i128" });

export const depositWithCover = (kind: MarketKind, from: string, amount: bigint, throughEpoch: number, sign: Sign) =>
  call(from, MARKETS[kind].protected, "deposit", [addr(from), i128(amount), xdr.ScVal.scvU32(throughEpoch)], sign);

export const extendCover = (kind: MarketKind, owner: string, throughEpoch: number, sign: Sign) =>
  call(owner, MARKETS[kind].protected, "extend_cover", [addr(owner), xdr.ScVal.scvU32(throughEpoch)], sign);

export const withdrawProtected = (kind: MarketKind, owner: string, bTokens: bigint, sign: Sign) =>
  call(owner, MARKETS[kind].protected, "withdraw", [addr(owner), i128(bTokens)], sign);

export const withdrawFromVault = (contractId: string, owner: string, bTokens: bigint, sign: Sign) =>
  call(owner, contractId, "withdraw", [addr(owner), i128(bTokens)], sign);

export const claimPayout = (kind: MarketKind, owner: string, sign: Sign) =>
  call(owner, MARKETS[kind].protected, "claim", [addr(owner)], sign);

export const depositUnderwriting = (kind: MarketKind, from: string, amount: bigint, sign: Sign) =>
  call(from, MARKETS[kind].underwriting, "deposit", [addr(from), i128(amount)], sign, true);

export const requestUnderwritingWithdraw = (kind: MarketKind, owner: string, shares: bigint, sign: Sign) =>
  call(owner, MARKETS[kind].underwriting, "request_withdraw", [addr(owner), i128(shares)], sign, true);

export const withdrawUnderwriting = (kind: MarketKind, owner: string, sign: Sign) =>
  call(owner, MARKETS[kind].underwriting, "withdraw", [addr(owner)], sign, true);

export const cancelUnderwritingRequest = (kind: MarketKind, owner: string, sign: Sign) =>
  call(owner, MARKETS[kind].underwriting, "cancel_request", [addr(owner)], sign, true);

export const pokeMarket = (kind: MarketKind, from: string, sign: Sign) => call(from, MARKETS[kind].market, "poke", [], sign);

export const triggerMarket = (kind: MarketKind, from: string, sign: Sign) =>
  call(from, MARKETS[kind].market, "trigger", [], sign);

export const processLosses = (kind: MarketKind, from: string, sign: Sign) =>
  call(from, MARKETS[kind].protected, "process_losses", [], sign);

// Exits from a Drill set that a redeploy replaced.
export const requestWithdrawFrom = (uv: string, owner: string, shares: bigint, sign: Sign) =>
  call(owner, uv, "request_withdraw", [addr(owner), i128(shares)], sign, true);
export const withdrawUnderwritingFrom = (uv: string, owner: string, sign: Sign) =>
  call(owner, uv, "withdraw", [addr(owner)], sign, true);
export const processLossesAt = (pv: string, from: string, sign: Sign) => call(from, pv, "process_losses", [], sign);

/** Drill market only, and only the drill pool's admin can sign it. */
export const drillBadDebt = (from: string, amount: bigint, sign: Sign) =>
  call(from, MARKETS.drill.pool, "drill_bad_debt", [i128(amount)], sign);
