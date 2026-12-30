"use client";
import { rpc as SorobanRpc, TransactionBuilder, Networks, Contract, Address, xdr, nativeToScVal } from "@stellar/stellar-sdk";
import { MARKETS, RPC_URL } from "./contracts";

const server = new SorobanRpc.Server(RPC_URL, { allowHttp: false });

async function call(
  from: string,
  contractId: string,
  method: string,
  args: xdr.ScVal[],
  sign: (xdr: string) => Promise<string>
): Promise<string> {
  const account = await server.getAccount(from);
  const contract = new Contract(contractId);
  const tx = new TransactionBuilder(account, { fee: "1000000", networkPassphrase: Networks.TESTNET })
    .addOperation(contract.call(method, ...args))
    .setTimeout(300)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (!SorobanRpc.Api.isSimulationSuccess(sim)) {
    const err = (sim as SorobanRpc.Api.SimulateTransactionErrorResponse).error;
    throw new Error(`Simulation failed: ${err}`);
  }
  const prepared = SorobanRpc.assembleTransaction(tx, sim).build();
  const signed = await sign(prepared.toXDR());
  const sub = TransactionBuilder.fromXDR(signed, Networks.TESTNET);
  const res = await server.sendTransaction(sub);
  if (res.status === "ERROR") throw new Error("Transaction failed: " + JSON.stringify(res.errorResult));
  const hash = res.hash;
  for (let i = 0; i < 20; i++) {
    await new Promise<void>((r) => setTimeout(r, 1500));
    const s = await server.getTransaction(hash);
    if (s.status === "SUCCESS") return hash;
    if (s.status === "FAILED") throw new Error("Transaction failed on-chain");
  }
  throw new Error("Transaction timed out");
}

// Sets a new b_rate checkpoint. Public function -- any wallet can call.
export async function pokeMarket(from: string, sign: (xdr: string) => Promise<string>) {
  return call(from, MARKETS.live.market, "poke", [], sign);
}

// Drops b_rate by 50%. ADMIN ONLY -- will fail for non-deployer wallets.
export async function simulateDefault(from: string, sign: (xdr: string) => Promise<string>) {
  return call(from, MARKETS.live.pool, "simulate_default", [], sign);
}

// Records a loss event if b_rate dropped from checkpoint. Public.
export async function triggerMarket(from: string, sign: (xdr: string) => Promise<string>) {
  return call(from, MARKETS.live.market, "trigger", [], sign);
}

// Processes loss event at index. Public.
export async function processLossEvent(
  from: string,
  index: number,
  sign: (xdr: string) => Promise<string>
) {
  return call(from, MARKETS.live.market, "process_loss_event", [xdr.ScVal.scvU32(index)], sign);
}

// Mints 1,000 test USDC to the caller. Only works if caller is the contract admin.
export async function mintTestUsdc(to: string, sign: (xdr: string) => Promise<string>) {
  const amount = 1_000n * 10_000_000n; // 1,000 USDC (7 decimals)
  return call(to, MARKETS.live.protected, "mint", [
    Address.fromString(to).toScVal(),
    nativeToScVal(amount, { type: "i128" }),
  ], sign);
}
