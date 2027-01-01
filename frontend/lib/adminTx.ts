import { Contract, Keypair, Networks, TransactionBuilder, rpc as SorobanRpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { RPC_URL } from "./contracts";

// Server only. COVRA_ADMIN_SECRET must never reach a client bundle.
const server = new SorobanRpc.Server(RPC_URL, { allowHttp: false });

function build(account: ConstructorParameters<typeof TransactionBuilder>[0], id: string, method: string, args: xdr.ScVal[]) {
  return new TransactionBuilder(account, { fee: "1000000", networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(id).call(method, ...args))
    .setTimeout(120)
    .build();
}

async function getAccount(address: string) {
  // The public RPC occasionally reports a funded account as missing for a moment.
  for (let i = 0; ; i++) {
    try {
      return await server.getAccount(address);
    } catch (e) {
      if (i === 2) throw e;
      await new Promise((r) => setTimeout(r, 800));
    }
  }
}

/** Signs one call with the demo admin key, sends it and waits for the result. */
export async function adminInvoke(kp: Keypair, id: string, method: string, args: xdr.ScVal[] = []): Promise<string> {
  const tx = build(await getAccount(kp.publicKey()), id, method, args);
  const sim = await server.simulateTransaction(tx);
  if (!SorobanRpc.Api.isSimulationSuccess(sim)) {
    throw new Error(SorobanRpc.Api.isSimulationError(sim) ? sim.error : "simulation failed");
  }
  const prepared = SorobanRpc.assembleTransaction(tx, sim).build();
  prepared.sign(kp);
  const res = await server.sendTransaction(prepared);
  if (res.status === "ERROR") throw new Error(JSON.stringify(res.errorResult));
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const s = await server.getTransaction(res.hash);
    if (s.status === "SUCCESS") return res.hash;
    if (s.status === "FAILED") throw new Error("transaction failed on chain");
  }
  throw new Error("transaction not confirmed in time");
}

export async function adminRead(kp: Keypair, id: string, method: string, args: xdr.ScVal[] = []) {
  const sim = await server.simulateTransaction(build(await getAccount(kp.publicKey()), id, method, args));
  if (!SorobanRpc.Api.isSimulationSuccess(sim) || !sim.result) throw new Error(`${method} could not be read`);
  return scValToNative(sim.result.retval);
}

export const errorText = (e: unknown) =>
  typeof e === "object" && e !== null && "message" in e ? String((e as { message: unknown }).message) : "unknown error";
