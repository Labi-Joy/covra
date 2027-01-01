"use client";

import { useCallback, useEffect, useState } from "react";
import { Address } from "@stellar/stellar-sdk";
import { LEGACY_DRILL_SETS, simCall } from "@/lib/chain";
import { fmt2 } from "@/lib/formatters";
import { useNow } from "@/lib/useNow";
import { processLossesAt, requestWithdrawFrom, withdrawUnderwritingFrom } from "@/lib/txbuilder";

interface Found {
  set: (typeof LEGACY_DRILL_SETS)[number];
  shares: bigint;
  assets: bigint;
  unlocksAt: number;
  expiresAt: number;
}

const when = (s: number) =>
  new Date(s * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Lets an underwriter leave a Drill vault that a redeploy replaced. Same cooldown as any other exit. */
export function LegacyUnderwriting({ walletAddress, sign, done }: {
  walletAddress: string;
  sign: (xdr: string) => Promise<string>;
  done: () => Promise<void>;
}) {
  const now = useNow();
  const [found, setFound] = useState<Found[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const who = Address.fromString(walletAddress).toScVal();
    const all = await Promise.all(LEGACY_DRILL_SETS.map(async (set) => {
      try {
        const shares = BigInt(await simCall(set.underwriting, "shares", [who]));
        if (shares === 0n) return null;
        const [assets, req] = await Promise.all([
          simCall(set.underwriting, "assets_of", [who]),
          simCall(set.underwriting, "request", [who]),
        ]);
        return { set, shares, assets: BigInt(assets), unlocksAt: Number(req?.unlocks_at ?? 0), expiresAt: Number(req?.expires_at ?? 0) };
      } catch {
        return null;
      }
    }));
    return all.filter((f): f is Found => f !== null);
  }, [walletAddress]);

  useEffect(() => {
    let cancelled = false;
    load().then((f) => { if (!cancelled) setFound(f); });
    return () => { cancelled = true; };
  }, [load]);

  async function act(f: Found, run: () => Promise<string>) {
    setBusy(true);
    setError(null);
    try {
      try {
        await run();
      } catch (e) {
        // The old vault refuses exits until every recorded loss is settled. Settle, then retry once.
        if (!(e instanceof Error) || !/loss event must be settled/i.test(e.message)) throw e;
        await processLossesAt(f.set.protected, walletAddress, sign);
        await run();
      }
      setFound(await load());
      await done();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not go through. Nothing moved.");
    } finally {
      setBusy(false);
    }
  }

  return found.map((f) => {
    const open = f.unlocksAt > 0 && now < f.expiresAt;
    const ready = open && now >= f.unlocksAt;
    return (
      <section key={f.set.underwriting} style={{ background: "#FFF7ED", border: "2px solid #F3521B", borderRadius: 16, padding: 16, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
        <div style={{ flex: "1 1 260px", minWidth: 0 }}>
          <b style={{ color: "#F3521B" }}>{fmt2(f.assets)} USDC of underwriting is in an earlier Drill version.</b>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "#4A5F5F" }} suppressHydrationWarning>
            {ready
              ? `Ready to withdraw. The window closes ${when(f.expiresAt)}.`
              : open
              ? `Withdrawal requested. It unlocks ${when(f.unlocksAt)}, then stays open for 2 days.`
              : "We replaced that version. Request your withdrawal now; it unlocks after the usual 7-day cooldown."}
          </p>
          {error && <p style={{ margin: "4px 0 0", fontSize: 12, color: "#B42318" }}>{error}</p>}
        </div>
        {(ready || !open) && (
          <button
            disabled={busy}
            onClick={() => act(f, () => ready
              ? withdrawUnderwritingFrom(f.set.underwriting, walletAddress, sign)
              : requestWithdrawFrom(f.set.underwriting, walletAddress, f.shares, sign))}
            className="transition-all hover:opacity-90"
            style={{ minHeight: 40, padding: "0 18px", background: "#F3521B", color: "#F2E0BC", border: 0, borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1 }}
          >
            {busy ? "Working…" : ready ? "Withdraw USDC" : "Request withdrawal"}
          </button>
        )}
      </section>
    );
  });
}
