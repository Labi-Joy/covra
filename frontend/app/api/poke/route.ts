import { NextResponse } from "next/server";
import { Keypair } from "@stellar/stellar-sdk";
import { isDeployed, MARKETS, MarketKind } from "@/lib/contracts";
import { adminInvoke, adminRead, errorText } from "@/lib/adminTx";

/**
 * Keeper. Cover starts on the hour and only becomes active once the market is poked after that, so each
 * market needs one healthy poke per hour. Called hourly by .github/workflows/keeper.yml, and by the app when
 * it sees cover waiting for a poke. poke() is permissionless and moves no funds. A market already poked this
 * hour is skipped, so calling this repeatedly costs nothing.
 */
export async function POST() {
  const secret = process.env.COVRA_ADMIN_SECRET;
  if (!secret) return NextResponse.json({ error: "Keeper key not configured" }, { status: 500 });
  const kp = Keypair.fromSecret(secret);
  const hour = Math.floor(Date.now() / 3_600_000) * 3600;
  const result: Record<string, string> = {};
  let failed = false;
  // One at a time: both transactions use the same account sequence.
  for (const kind of ["live", "drill"] as MarketKind[]) {
    if (!isDeployed(kind)) continue;
    try {
      const { timestamp } = await adminRead(kp, MARKETS[kind].market, "checkpoint");
      result[kind] = Number(timestamp) >= hour ? "fresh" : await adminInvoke(kp, MARKETS[kind].market, "poke");
    } catch (e) {
      failed = true;
      result[kind] = `failed: ${errorText(e).slice(0, 160)}`;
    }
  }
  return NextResponse.json(result, { status: failed ? 502 : 200 });
}
