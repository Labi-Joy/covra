"use client";

import {
  rpc as SorobanRpc,
  TransactionBuilder,
  Networks,
  Contract,
  Address,
  xdr,
  nativeToScVal,
} from "@stellar/stellar-sdk";
import { CONTRACTS, RPC_URL } from "./contracts";

const server = new SorobanRpc.Server(RPC_URL, { allowHttp: false });

async function buildAndSign(
  sourceAddress: string,
  contractId: string,
  method: string,
  args: xdr.ScVal[],
  signFn: (xdr: string) => Promise<string>
): Promise<string> {
  const account = await server.getAccount(sourceAddress);
  const contract = new Contract(contractId);
  const tx = new TransactionBuilder(account, {
    fee: "1000000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(300)
    .build();

  const simResult = await server.simulateTransaction(tx);
  if (!SorobanRpc.Api.isSimulationSuccess(simResult)) {
    const err = (simResult as SorobanRpc.Api.SimulateTransactionErrorResponse).error;
    throw new Error(`Simulation failed: ${err}`);
  }

  const prepared = SorobanRpc.assembleTransaction(tx, simResult).build();
  const signed = await signFn(prepared.toXDR());

  const submittable = TransactionBuilder.fromXDR(signed, Networks.TESTNET);
  const response = await server.sendTransaction(submittable);

  if (response.status === "ERROR") {
    throw new Error("Transaction failed: " + JSON.stringify(response.errorResult));
  }

  // Poll for result
  const hash = response.hash;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const status = await server.getTransaction(hash);
    if (status.status === "SUCCESS") return hash;
    if (status.status === "FAILED") throw new Error("Transaction failed on-chain");
  }
  throw new Error("Transaction timed out");
}

export async function depositToUVault(
  from: string,
  amount: bigint,
  sign: (xdr: string) => Promise<string>
): Promise<string> {
  return buildAndSign(
    from,
    CONTRACTS.UVAULT,
    "deposit",
    [
      Address.fromString(from).toScVal(),
      nativeToScVal(amount, { type: "i128" }),
    ],
    sign
  );
}

export async function depositToPVault(
  from: string,
  amount: bigint,
  sign: (xdr: string) => Promise<string>
): Promise<string> {
  return buildAndSign(
    from,
    CONTRACTS.PVAULT,
    "deposit",
    [
      Address.fromString(from).toScVal(),
      nativeToScVal(amount, { type: "i128" }),
    ],
    sign
  );
}

export async function claimPayout(
  to: string,
  sign: (xdr: string) => Promise<string>
): Promise<string> {
  return buildAndSign(
    to,
    CONTRACTS.PVAULT,
    "claim_payout",
    [Address.fromString(to).toScVal()],
    sign
  );
}

export async function approveToken(
  from: string,
  spender: string,
  amount: bigint,
  sign: (xdr: string) => Promise<string>
): Promise<string> {
  return buildAndSign(
    from,
    CONTRACTS.USDC,
    "approve",
    [
      Address.fromString(from).toScVal(),
      Address.fromString(spender).toScVal(),
      nativeToScVal(amount, { type: "i128" }),
      nativeToScVal(9999999, { type: "u32" }),
    ],
    sign
  );
}
