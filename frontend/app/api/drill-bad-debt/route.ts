import { NextRequest, NextResponse } from "next/server";
import { Address, Keypair, StrKey, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { EPOCH_SECONDS, MARKETS, USDC } from "@/lib/contracts";
import { adminInvoke, adminRead, errorText } from "@/lib/adminTx";
import { explainDrillApi } from "@/lib/errors";

const COOLDOWN_SECONDS = 120;
const refuse = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Creates bad debt on the Drill pool. Public, so it only runs for a wallet the loss would actually pay. */
export async function POST(req: NextRequest) {
  const secret = process.env.COVRA_ADMIN_SECRET;
  if (!secret) return refuse("Admin key not configured", 500);

  let amount: bigint;
  let wallet: string;
  try {
    const body = await req.json();
    amount = BigInt(body.amount);
    wallet = String(body.wallet);
  } catch {
    return refuse("Invalid request body");
  }
  if (amount <= 0n) return refuse("Enter an amount greater than zero.");
  if (!StrKey.isValidEd25519PublicKey(wallet)) return refuse("Connect a wallet first.");

  try {
    const kp = Keypair.fromSecret(secret);
    const drill = MARKETS.drill;
    const [position, reserve, checkpoint] = await Promise.all([
      adminRead(kp, drill.protected, "position", [Address.fromString(wallet).toScVal()]),
      adminRead(kp, drill.pool, "get_reserve", [Address.fromString(USDC).toScVal()]),
      adminRead(kp, drill.market, "checkpoint"),
    ]);
    const now = Math.floor(Date.now() / 1000);

    if (BigInt(position.active_b) === 0n || (BigInt(position.expiry) + 1n) * EPOCH_SECONDS <= BigInt(now)) {
      return refuse("This wallet has no active cover on the Drill market, so the loss would pay it nothing.");
    }
    if (BigInt(reserve.data.d_supply) > 0n) {
      return refuse("Bad debt is already waiting in the pool. Run step 3 to record it.", 409);
    }
    const half = (BigInt(reserve.data.b_supply) * BigInt(reserve.data.b_rate)) / 2_000_000_000_000n;
    if (amount > half) {
      return refuse(`One drill can write off at most half the pool: ${(Number(half) / 1e7).toFixed(2)} USDC right now.`);
    }
    const losses = Number(checkpoint.loss_count);
    if (losses > 0) {
      const last = await adminRead(kp, drill.market, "loss_event", [xdr.ScVal.scvU32(losses - 1)]);
      const wait = Number(last.timestamp) + COOLDOWN_SECONDS - now;
      if (wait > 0) return refuse(`Someone just ran a drill. Try again in ${wait} seconds.`, 429);
    }

    return NextResponse.json({ hash: await adminInvoke(kp, drill.pool, "drill_bad_debt", [nativeToScVal(amount, { type: "i128" })]) });
  } catch (e) {
    return refuse(explainDrillApi(errorText(e)), 502);
  }
}
