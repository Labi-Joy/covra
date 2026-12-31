import { NextRequest, NextResponse } from "next/server";
import {
  rpc as SorobanRpc,
  TransactionBuilder,
  Networks,
  Contract,
  Address,
  nativeToScVal,
  Keypair,
} from "@stellar/stellar-sdk";
import { MARKETS, RPC_URL, USDC } from "@/lib/contracts";
import { explainDrillApi } from "@/lib/errors";

const server = new SorobanRpc.Server(RPC_URL, { allowHttp: false });

export async function POST(req: NextRequest) {
  const secret = process.env.COVRA_ADMIN_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Admin key not configured" }, { status: 500 });
  }

  let amount: bigint;
  try {
    const body = await req.json().catch(() => ({}));
    amount = BigInt(body.amount ?? 1_000_000_000n);
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (amount <= 0n) {
    return NextResponse.json({ error: "Amount must be greater than zero" }, { status: 400 });
  }

  try {
    const kp = Keypair.fromSecret(secret);
    const from = kp.publicKey();

    let account;
    let lastErr: unknown;
    for (let i = 0; i < 3; i++) {
      try {
        account = await server.getAccount(from);
        break;
      } catch (err) {
        lastErr = err;
        await new Promise<void>((r) => setTimeout(r, 800));
      }
    }
    if (!account) throw lastErr ?? new Error("Account not found");

    const tx = new TransactionBuilder(account, {
      fee: "1000000",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        new Contract(USDC).call(
          "transfer",
          Address.fromString(from).toScVal(),
          Address.fromString(MARKETS.drill.pool).toScVal(),
          nativeToScVal(amount, { type: "i128" }),
        ),
      )
      .setTimeout(300)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (!SorobanRpc.Api.isSimulationSuccess(sim)) {
      const raw = SorobanRpc.Api.isSimulationError(sim) ? sim.error : "simulation failed";
      return NextResponse.json({ error: explainDrillApi(raw) }, { status: 400 });
    }

    const prepared = SorobanRpc.assembleTransaction(tx, sim).build();
    prepared.sign(kp);

    const res = await server.sendTransaction(prepared);
    if (res.status === "ERROR") {
      return NextResponse.json(
        { error: explainDrillApi(JSON.stringify(res.errorResult)) },
        { status: 400 },
      );
    }

    for (let i = 0; i < 30; i++) {
      await new Promise<void>((r) => setTimeout(r, 1500));
      const s = await server.getTransaction(res.hash);
      if (s.status === "SUCCESS") return NextResponse.json({ hash: res.hash, amount: amount.toString() });
      if (s.status === "FAILED") {
        return NextResponse.json({ error: explainDrillApi("transaction failed on chain") }, { status: 400 });
      }
    }

    return NextResponse.json({ error: "transaction not confirmed in time" }, { status: 408 });
  } catch (e) {
    const raw =
      e instanceof Error
        ? e.message
        : typeof e === "object" && e !== null && "message" in e
          ? String((e as { message: unknown }).message)
          : "unknown error";
    return NextResponse.json({ error: explainDrillApi(raw) }, { status: 500 });
  }
}
