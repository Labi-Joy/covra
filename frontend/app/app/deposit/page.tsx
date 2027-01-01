"use client";

import { useEffect, useState } from "react";
import { useApp, ChainData } from "@/lib/appContext";
import {
  cancelUnderwritingRequest,
  claimPayout,
  depositUnderwriting,
  depositWithCover,
  extendCover,
  pokeMarket,
  processLosses,
  requestUnderwritingWithdraw,
  withdrawProtected,
  withdrawUnderwriting,
  withdrawFromVault,
} from "@/lib/txbuilder";
import { currentEpoch, fetchQuote, fetchRecentActivity, LEGACY_DRILL_SETS, LenderPosition, Quote, UnderwriterPosition, valueOf } from "@/lib/chain";
import { fmt2 } from "@/lib/formatters";
import { useNow } from "@/lib/useNow";
import { BLEND_FAUCET_URL, MARKETS, MARKET_PARAMS, MAX_WEEKS_AHEAD, MarketKind } from "@/lib/contracts";
import { LegacyUnderwriting } from "@/components/app/LegacyUnderwriting";
import { ConfirmSignModal, ConfirmLine } from "@/components/app/ConfirmSignModal";

// ── Shared button styles ──────────────────────────────────────────────────────

const ACT: React.CSSProperties = {
  minHeight: 44,
  border: "1px solid #083F3F",
  borderRadius: 12,
  background: "#fff",
  color: "#083F3F",
  fontFamily: "inherit",
  fontWeight: 700,
  fontSize: 14,
  cursor: "pointer",
  padding: "0 14px",
};

// ── Active cover card ─────────────────────────────────────────────────────────

function Row({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #D9E2E0" }}>
      <span style={{ fontSize: 13, color: "#4A5F5F" }}>{label}</span>
      <span style={{ fontSize: 13, fontFamily: "var(--font-jetbrains), monospace", color: warn ? "#F3521B" : "#0B2323" }} suppressHydrationWarning>
        {value}
      </span>
    </div>
  );
}

const day = (ts: bigint) => new Date(Number(ts) * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function ActiveCoverCard({
  lenderPosition,
  data,
  market,
  walletAddress,
  sign,
  done,
}: {
  lenderPosition: LenderPosition;
  data: ChainData | null;
  market: MarketKind;
  walletAddress: string;
  sign: (xdr: string) => Promise<string>;
  done: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nowSeconds = useNow();
  const now = BigInt(nowSeconds);
  const live = lenderPosition.expiryEpoch >= currentEpoch(nowSeconds);
  const waiting = lenderPosition.pendingB > 0n && lenderPosition.pendingFrom > now;
  // The start time alone does not activate cover: the market needs a healthy poke after it.
  const needsPoke = lenderPosition.pendingB > 0n && !waiting;
  const value = data ? valueOf(lenderPosition.heldB, data.bRate) : 0n;
  const status = !live ? "Cover expired" : waiting ? `Cover starts ${day(lenderPosition.pendingFrom)}` : needsPoke ? "Cover not active yet" : "Cover active";

  async function act(run: () => Promise<string>) {
    setBusy(true);
    setError(null);
    try {
      await run();
      await done();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not go through. Nothing moved.");
    } finally {
      setBusy(false);
    }
  }

  const nextEnd = Math.min(currentEpoch(nowSeconds) + MAX_WEEKS_AHEAD, (live ? lenderPosition.expiryEpoch : currentEpoch(nowSeconds)) + 1);

  return (
    <div style={{ border: "1px solid #D9E2E0", borderRadius: 20, padding: 20, background: "#fff" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: live ? "#0D7170" : "#F3521B", display: "inline-block" }} />
        <span style={{ fontSize: 12, fontFamily: "var(--font-jetbrains), monospace", color: live ? "#0D7170" : "#F3521B" }} suppressHydrationWarning>
          {status}
        </span>
      </div>
      <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: "#0B2323" }}>Your protected deposit</p>
      <Row label="Value now" value={`${fmt2(value)} USDC`} />
      <Row label={live ? "Cover ends" : "Cover ended"} value={day(lenderPosition.coverExpiry)} warn={!live} />
      {lenderPosition.claimable > 0n && <Row label="Payout to claim" value={`${fmt2(lenderPosition.claimable)} USDC`} />}
      <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
        <button style={ACT} disabled={busy || (nextEnd <= lenderPosition.expiryEpoch && live)} onClick={() => act(() => extendCover(market, walletAddress, nextEnd, sign))}>
          {live ? "Extend one week" : "Renew for one week"}
        </button>
        <button style={ACT} disabled={busy} onClick={() => act(() => withdrawProtected(market, walletAddress, lenderPosition.heldB, sign))}>
          Withdraw all
        </button>
      </div>
      {error && <p style={{ margin: "10px 0 0", fontSize: 13, color: "#B42318" }}>{error}</p>}
    </div>
  );
}

function UnderwriterCard({
  position,
  market,
  walletAddress,
  sign,
  done,
}: {
  position: UnderwriterPosition;
  market: MarketKind;
  walletAddress: string;
  sign: (xdr: string) => Promise<string>;
  done: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nowSeconds = useNow();
  const now = BigInt(nowSeconds);
  const request = position.request;
  const open = request !== null && now >= request.unlocksAt && now < request.expiresAt;

  async function act(run: () => Promise<string>) {
    setBusy(true);
    setError(null);
    try {
      await run();
      await done();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not go through. Nothing moved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ border: "1px solid #D9E2E0", borderRadius: 20, padding: 20, background: "#fff" }}>
      <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: "#0B2323" }}>Your underwriting</p>
      <Row label="Value now" value={`${fmt2(position.assets)} USDC`} />
      {request && <Row label="Withdrawal opens" value={day(request.unlocksAt)} />}
      {request && <Row label="Window closes" value={day(request.expiresAt)} />}
      <p style={{ fontSize: 12, color: "#4A5F5F", margin: "10px 0 0" }}>
        {MARKET_PARAMS[market].cooldownLabel}. Your capital stays exposed to losses while it waits.
      </p>
      <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
        {!request && (
          <button style={ACT} disabled={busy} onClick={() => act(() => requestUnderwritingWithdraw(market, walletAddress, position.shares, sign))}>
            Request withdrawal
          </button>
        )}
        {open && (
          <button style={ACT} disabled={busy} onClick={() => act(() => withdrawUnderwriting(market, walletAddress, sign))}>
            Withdraw now
          </button>
        )}
        {request && (
          <button style={ACT} disabled={busy} onClick={() => act(() => cancelUnderwritingRequest(market, walletAddress, sign))}>
            Cancel request
          </button>
        )}
      </div>
      {error && <p style={{ margin: "10px 0 0", fontSize: 13, color: "#B42318" }}>{error}</p>}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function DepositPage() {
  const {
    data,
    chainLoading,
    refresh,
    market,
    walletAddress,
    usdcBalance,
    xlmBalance,
    walletDataLoading,
    claimable,
    lenderPosition,
    underwriterPosition,
    handleConnect,
    sign,
    refreshWallet,
  } = useApp();

  // ── Cross-market presence: flag positions the user has on the OTHER market ─
  // so a user who's looking at Drill but deposited on Live (or vice versa) doesn't
  // think their money vanished.
  const [otherMarketInfo, setOtherMarketInfo] = useState<{
    market: MarketKind;
    uwShares: bigint;
    heldB: bigint;
  } | null>(null);
  useEffect(() => {
    if (!walletAddress) { setOtherMarketInfo(null); return; }
    let cancelled = false;
    const other: MarketKind = market === "drill" ? "live" : "drill";
    (async () => {
      try {
        const { Address } = await import("@stellar/stellar-sdk");
        const { simCall } = await import("@/lib/chain");
        const { MARKETS } = await import("@/lib/contracts");
        const who = Address.fromString(walletAddress).toScVal();
        const [shares, pos] = await Promise.all([
          simCall(MARKETS[other].underwriting, "shares", [who]).catch(() => 0n),
          simCall(MARKETS[other].protected, "position", [who]).catch(() => null),
        ]);
        if (cancelled) return;
        const uwShares = BigInt((shares as string | number | bigint) ?? 0);
        const heldB = pos
          ? BigInt(((pos as Record<string, unknown>).active_b as string | number | bigint) ?? 0)
            + BigInt(((pos as Record<string, unknown>).pending_b as string | number | bigint) ?? 0)
          : 0n;
        if (uwShares > 0n || heldB > 0n) setOtherMarketInfo({ market: other, uwShares, heldB });
        else setOtherMarketInfo(null);
      } catch {
        if (!cancelled) setOtherMarketInfo(null);
      }
    })();
    return () => { cancelled = true; };
  }, [walletAddress, market]);

  // ── Legacy recovery ─────────────────────────────────────────────────────────
  // Each legacy drill PV address a user may have deposited into before a redeploy.
  //  - recoverable: the pool still functions; the UI can call withdraw to return funds.
  //  - stranded: the pool's b_rate hit zero (fixed in the current deploy with MIN_B_RATE),
  //    so withdraw panics. The admin refunds affected depositors directly instead.
  const LEGACY_DRILL_PVS = [
    {
      addr: "CB6KSFMNE7PPGMHH2CEZMSTEMPMFMKORKCNTH655BZUIPGEUWN47SGEN",
      status: "recoverable" as const,
    },
    {
      addr: "CBOBAIDW7YW3FWJ6GDPWVRWNICAHYCGBYVGQ6VCKCOKNUNT43XMTFKMI",
      status: "stranded" as const,
    },
    {
      // Previous drill PV (waiting=12h). Replaced by waiting=0 drill so judges
      // can test the payout flow end-to-end in minutes.
      addr: "CAF7OGYIWCTQV77QZIBA3HCE43EZIAM7OVHQAHFUOFVGX7KCZQHZVAND",
      status: "recoverable" as const,
    },
  ];
  const [legacyBTokens, setLegacyBTokens] = useState<bigint | null>(null);
  const [legacyValue, setLegacyValue] = useState<bigint | null>(null);
  const [legacyPv, setLegacyPv] = useState<(typeof LEGACY_DRILL_PVS)[number] | null>(null);
  const [legacyLoading, setLegacyLoading] = useState(false);
  const [legacyTxHash, setLegacyTxHash] = useState<string | null>(null);
  const [legacyError, setLegacyError] = useState<string | null>(null);

  // Dismissed-banner state. Persisted in localStorage so users aren't nagged across
  // page loads. Only applies to informational / confirmation states; the recoverable
  // state has no close button because leaving funds behind is the emergency case.
  const DISMISS_KEY = "covra:legacy-banner-dismissed";
  const [legacyDismissed, setLegacyDismissed] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DISMISS_KEY);
      if (raw) setLegacyDismissed(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);
  function dismissLegacy(key: string) {
    const next = { ...legacyDismissed, [key]: true };
    setLegacyDismissed(next);
    try {
      localStorage.setItem(DISMISS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    if (!walletAddress) return;
    let cancelled = false;
    (async () => {
      const { Address } = await import("@stellar/stellar-sdk");
      const { simCall } = await import("@/lib/chain");
      for (const pv of LEGACY_DRILL_PVS) {
        try {
          const p = (await simCall(pv.addr, "position", [
            Address.fromString(walletAddress).toScVal(),
          ])) as Record<string, unknown>;
          const active = BigInt((p.active_b as string | number | bigint) ?? 0);
          const pending = BigInt((p.pending_b as string | number | bigint) ?? 0);
          const total = active + pending;
          if (total > 0n && !cancelled) {
            setLegacyBTokens(total);
            const set = LEGACY_DRILL_SETS.find((l) => l.protected === pv.addr);
            const rate = set ? BigInt(await simCall(set.market, "b_rate")) : 0n;
            if (cancelled) return;
            setLegacyValue(valueOf(total, rate));
            setLegacyPv(pv);
            return;
          }
        } catch {
          /* no position on this PV */
        }
      }
      if (!cancelled) {
        setLegacyBTokens(null);
        setLegacyPv(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [walletAddress]);

  async function recoverLegacy() {
    if (!walletAddress || !legacyBTokens || !legacyPv) return;
    if (legacyPv.status === "stranded") return; // not recoverable on-chain
    setLegacyLoading(true);
    setLegacyError(null);
    try {
      const hash = await withdrawFromVault(legacyPv.addr, walletAddress, legacyBTokens, sign);
      setLegacyTxHash(hash);
      setLegacyBTokens(null);
      if (walletAddress) refreshWallet(walletAddress);
    } catch (e) {
      setLegacyError(e instanceof Error ? e.message : "Recovery failed");
    } finally {
      setLegacyLoading(false);
    }
  }

  const [tab, setTabRaw] = useState<"protect" | "underwrite">("protect");
  const setTab = (t: "protect" | "underwrite") => {
    setTabRaw(t);
    setDepositInput("");
    setDepositError(null);
    setDepositTxHash(null);
  };
  const [depositInput, setDepositInput] = useState("");
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositTxHash, setDepositTxHash] = useState<string | null>(null);
  const [depositError, setDepositError] = useState<string | null>(null);
  // Pre-sign confirmation modal state. Any user-initiated signed action opens
  // this first; on Confirm we actually dispatch the underlying work that calls
  // the wallet. Cancel means no wallet prompt happens at all.
  const [confirm, setConfirm] = useState<null | {
    title: string;
    description?: string;
    lines: ConfirmLine[];
    confirmLabel?: string;
    destructive?: boolean;
    run: () => Promise<void> | void;
  }>(null);
  const [weeks, setWeeks] = useState(market === "drill" ? 1 : 4);
  const [quoted, setQuoted] = useState<{ key: string; quote: Quote | null; error: string | null } | null>(null);
  const [processing, setProcessing] = useState(false);

  // ── Computed ────────────────────────────────────────────────────────────────

  const depositAmountRaw = (() => {
    const n = parseFloat(depositInput);
    return !isNaN(n) && n > 0 ? BigInt(Math.floor(n * 10_000_000)) : 0n;
  })();

  const rateFloat = data ? Number(data.bRate) / 1e12 : 0;
  const cpFloat = data ? Number(data.marketState.checkpointRate) / 1e12 : 0;
  const rateChangeBps = cpFloat > 0 ? Math.round(((rateFloat - cpFloat) / cpFloat) * 10_000) : 0;
  void rateChangeBps;

  const uvUsdc = data?.uvault.totalAssets ?? 0n;
  const pvUsdc =
    data && data.pvault.totalBTokens > 0n && data.bRate > 0n
      ? (data.pvault.totalBTokens * data.bRate) / BigInt("1000000000000")
      : 0n;
  const uvFloat = Number(uvUsdc) / 10_000_000;
  const pvFloat = Number(pvUsdc) / 10_000_000;
  const coverageMult = pvFloat > 0 ? uvFloat / pvFloat : 0;
  const use = uvFloat > 0 ? Math.min(1, pvFloat / uvFloat) : 0;
  const rateAtUse = use <= 0.8 ? 1 + (2 * use) / 0.8 : 3 + (17 * (use - 0.8)) / 0.2;
  const estUvApy = uvFloat > 0 && pvFloat > 0 ? rateAtUse * use : null;
  const lossCount = data?.marketState.lossCount ?? 0;

  const nowSeconds = useNow();
  useEffect(() => { setWeeks(market === "drill" ? 1 : 4); }, [market]);
  const liveCover = !!lenderPosition && lenderPosition.heldB > 0n && lenderPosition.expiryEpoch >= currentEpoch(nowSeconds);
  const throughEpoch = liveCover && lenderPosition ? lenderPosition.expiryEpoch : currentEpoch(nowSeconds) + weeks;
  const unpaidLosses = data ? data.marketState.lossCount - data.pvault.eventsProcessed : 0;

  // ── Journey step for covered depositors ─────────────────────────────────────
  // The contract keeps no record of past claims on a position, so read them from its events.
  const [lastPayout, setLastPayout] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    (walletAddress ? fetchRecentActivity(market) : Promise.resolve([]))
      .then((evs) => {
        const claim = evs.find((e) => e.kind === "claim" && !e.legacy && e.participant === walletAddress);
        // Events expire from the RPC after a few days, so remember the last one seen.
        const key = `covra:paid:${MARKETS[market].protected}:${walletAddress}`;
        const label = claim ? `${parseFloat(claim.label.replace(/,/g, "")).toFixed(2)} USDC` : null;
        if (label) localStorage.setItem(key, label);
        if (!cancelled) setLastPayout(label ?? localStorage.getItem(key));
      })
      .catch(() => { if (!cancelled) setLastPayout(null); });
    return () => { cancelled = true; };
  }, [walletAddress, market, claimable]);
  const coverPending = !!lenderPosition && lenderPosition.activeB === 0n && lenderPosition.pendingB > 0n;
  const coverActive = !!lenderPosition && lenderPosition.activeB > 0n;
  const coverNeedsPoke = coverPending && lenderPosition!.pendingFrom <= BigInt(nowSeconds);
  const journeyStep: null | "pending" | "ready_to_simulate" | "process_needed" | "payout_ready" | "paid" =
    !lenderPosition ? null :
    claimable > 0n ? "payout_ready" :
    unpaidLosses > 0 ? "process_needed" :
    coverActive ? (lastPayout !== null ? "paid" : "ready_to_simulate") :
    coverPending ? "pending" :
    null;

  // Ask the keeper first, so finished cover switches on without the user signing anything.
  useEffect(() => {
    if (!coverNeedsPoke || !walletAddress) return;
    let cancelled = false;
    fetch("/api/poke", { method: "POST" })
      .then(() => { if (!cancelled) return refreshWallet(walletAddress); })
      .catch(() => { /* the Activate cover button is still there */ });
    return () => { cancelled = true; };
  }, [coverNeedsPoke, walletAddress, refreshWallet]);

  const quoteKey = `${market}:${depositAmountRaw}:${throughEpoch}`;
  const wantsQuote = tab === "protect" && depositAmountRaw > 0n && !!data;
  useEffect(() => {
    if (!wantsQuote) return;
    let cancelled = false;
    const id = setTimeout(() => {
      fetchQuote(market, depositAmountRaw, throughEpoch)
        .then((quote) => !cancelled && setQuoted({ key: quoteKey, quote, error: null }))
        .catch(
          () =>
            !cancelled &&
            setQuoted({ key: quoteKey, quote: null, error: "No quote: there may not be enough underwriting capacity for this amount." })
        );
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [wantsQuote, quoteKey, market, depositAmountRaw, throughEpoch]);
  const current = wantsQuote && quoted?.key === quoteKey ? quoted : null;
  const quote = current?.quote ?? null;
  const quoteError = current?.error ?? null;

  const premium = quote?.premium ?? 0n;
  const premiumFloat = Number(premium) / 1e7;

  // ── Guide logic ─────────────────────────────────────────────────────────────

  const step1Done = !!walletAddress;
  const step2Done = xlmBalance > 0;
  const step3Done = usdcBalance > 0n;
  const allSetupDone = step1Done && step2Done && step3Done;
  const nextStep = !step1Done ? 1 : !step2Done ? 2 : !step3Done ? 3 : 4;

  // Setup guide visibility rules:
  //  - Hide entirely once the user has ever completed setup (persisted per
  //    wallet so a post-deposit USDC=0 balance doesn't resurrect the guide).
  //  - Hide entirely if the user dismisses it with the × button.
  //  - On the completion transition, keep it on-screen for 4 seconds with a
  //    green confirmation so they see all four steps tick green.
  const GUIDE_DISMISS_KEY = walletAddress ? `covra:guide-done:${walletAddress}` : null;
  const [guideDismissed, setGuideDismissed] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !GUIDE_DISMISS_KEY) { setGuideDismissed(false); return; }
    setGuideDismissed(!!window.localStorage.getItem(GUIDE_DISMISS_KEY));
  }, [GUIDE_DISMISS_KEY]);
  function dismissGuide() {
    if (GUIDE_DISMISS_KEY) window.localStorage.setItem(GUIDE_DISMISS_KEY, "1");
    setGuideDismissed(true);
  }

  const [keepGuideUntil, setKeepGuideUntil] = useState<number>(0);
  useEffect(() => {
    if (allSetupDone) {
      setKeepGuideUntil(Date.now() + 4000);
      // Also persist "setup done for this wallet" so a later USDC=0 balance
      // after a deposit doesn't bring the guide back.
      if (GUIDE_DISMISS_KEY) window.localStorage.setItem(GUIDE_DISMISS_KEY, "1");
    }
  }, [allSetupDone, GUIDE_DISMISS_KEY]);
  const nowMs = useNow() * 1000;
  const showGuide = !guideDismissed
    && !(walletAddress && walletDataLoading)
    && (!allSetupDone || nowMs < keepGuideUntil);

  // When the user returns from the Blend faucet tab, auto-refresh the USDC
  // balance so they don't have to hit reload to see their funds arrived.
  useEffect(() => {
    if (!walletAddress) return;
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshWallet(walletAddress);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [walletAddress, refreshWallet]);

  const friendbotUrl = walletAddress
    ? `https://friendbot.stellar.org/?addr=${walletAddress}`
    : "https://friendbot.stellar.org";

  const balanceLabel = walletAddress ? (() => {
    const usdcFloat = Number(usdcBalance) / 1e7;
    // Below 100 USDC the user can't even hit the smallest quick-amount preset,
    // so flag it in brand orange so they notice before clicking a disabled button.
    const lowBalance = usdcFloat < 100;
    return (
      <>
        <b style={{ fontWeight: 700, color: lowBalance ? "#F3521B" : "#0B2323" }}>
          {usdcFloat.toFixed(2)} USDC
        </b>{" "}
        in your wallet
      </>
    );
  })() : (
    "Amount in USDC"
  );

  // ── Handlers ────────────────────────────────────────────────────────────────

  async function doDeposit() {
    if (!walletAddress || depositAmountRaw === 0n) return;
    setDepositLoading(true);
    setDepositError(null);
    setDepositTxHash(null);
    try {
      if (tab === "protect") await depositWithCover(market, walletAddress, depositAmountRaw, throughEpoch, sign);
      else await depositUnderwriting(market, walletAddress, depositAmountRaw, sign);
      setDepositTxHash("submitted");
      setDepositInput("");
      await Promise.all([refresh(), refreshWallet(walletAddress)]);
    } catch (e) {
      setDepositError(e instanceof Error ? e.message : "The deposit did not go through. Nothing moved.");
    } finally {
      setDepositLoading(false);
    }
  }

  function handleDeposit() {
    if (!walletAddress || depositAmountRaw === 0n) return;
    const amountStr = `${(Number(depositAmountRaw) / 1e7).toFixed(2)} USDC`;
    const premiumStr = quoted?.quote ? `${(Number(quoted.quote.premium) / 1e7).toFixed(4)} USDC` : "—";
    const totalStr = quoted?.quote
      ? `${((Number(depositAmountRaw) + Number(quoted.quote.premium)) / 1e7).toFixed(2)} USDC`
      : amountStr;
    const marketLabel = market === "drill" ? "Drill (testnet-only)" : "Live (Blend testnet)";

    const lines: ConfirmLine[] = tab === "protect"
      ? [
          { label: "Action", value: "Deposit with cover" },
          { label: "Market", value: marketLabel },
          { label: "Deposit", value: amountStr, highlight: true },
          { label: "Premium", value: premiumStr },
          { label: "You pay today", value: totalStr, highlight: true },
          { label: "Cover through", value: quoted?.quote ? new Date(Number(quoted.quote.coverEnds) * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—" },
        ]
      : [
          { label: "Action", value: "Deposit as underwriter" },
          { label: "Market", value: marketLabel },
          { label: "Deposit", value: amountStr, highlight: true },
          { label: "Locked for", value: MARKET_PARAMS[market].cooldownLabel },
          { label: "Role", value: "You earn premium in exchange for covering losses" },
        ];

    setConfirm({
      title: tab === "protect" ? "Confirm: Deposit with cover" : "Confirm: Deposit as underwriter",
      description: tab === "protect"
        ? "You're about to lock funds into the protected vault and pay the quoted premium upfront."
        : "You're about to lock funds into the underwriting vault. This capital absorbs losses if a covered default happens.",
      lines,
      confirmLabel: "Confirm and sign",
      run: doDeposit,
    });
  }

  async function doClaim() {
    if (!walletAddress) return;
    try {
      await claimPayout(market, walletAddress, sign);
      await refreshWallet(walletAddress);
    } catch (e) {
      setDepositError(e instanceof Error ? e.message : "The claim did not go through. Nothing moved.");
    }
  }

  function handleClaim() {
    if (!walletAddress) return;
    setConfirm({
      title: "Confirm: Claim payout",
      description: "Transfers your accrued payout from the protected vault to your wallet.",
      lines: [
        { label: "Action", value: "Claim" },
        { label: "Market", value: market === "drill" ? "Drill" : "Live" },
        { label: "Amount", value: `${fmt2(claimable)} USDC`, highlight: true },
      ],
      confirmLabel: "Confirm and sign",
      run: doClaim,
    });
  }

  async function handleActivate() {
    if (!walletAddress) return;
    setProcessing(true);
    setDepositError(null);
    try {
      await pokeMarket(market, walletAddress, sign);
      await Promise.all([refresh(), refreshWallet(walletAddress)]);
    } catch (e) {
      setDepositError(e instanceof Error ? e.message : "Cover could not be activated. Nothing moved.");
    } finally {
      setProcessing(false);
    }
  }

  async function handleProcess() {
    if (!walletAddress) return;
    setProcessing(true);
    try {
      await processLosses(market, walletAddress, sign);
      await Promise.all([refresh(), refreshWallet(walletAddress)]);
    } catch (e) {
      setDepositError(e instanceof Error ? e.message : "Losses could not be processed.");
    } finally {
      setProcessing(false);
    }
  }

  async function reloadAll() {
    await refresh();
    if (walletAddress) await refreshWallet(walletAddress);
  }

  const ctaDisabled = !!walletAddress && (depositAmountRaw === 0n || depositLoading);
  const ctaLabel = !walletAddress
    ? "Connect wallet"
    : depositLoading
    ? "Submitting…"
    : depositAmountRaw === 0n
    ? tab === "protect" ? "Deposit and get covered" : "Deposit to underwrite"
    : tab === "protect"
    ? "Deposit and get covered"
    : "Deposit to underwrite";

  // ── Step card helper ─────────────────────────────────────────────────────────

  function stepLabel(num: number, done: boolean, label: string) {
    return done ? `✓ ${label}` : `${num}. ${label}`;
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="px-8 lg:px-12 py-10" style={{ color: "#0B2323", overflowX: "hidden" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

        {/* ── Cross-market position alert ────────────────────────────────── */}
        {otherMarketInfo && (
          <section
            style={{
              background: "#F4FBF9",
              border: "1px solid #0D7170",
              borderRadius: 16,
              padding: 14,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ color: "#083F3F", fontWeight: 700 }}>
                You have a position on the {otherMarketInfo.market === "drill" ? "Drill" : "Live"} market.
              </b>
              <span style={{ fontSize: 13, color: "#4A5F5F", marginLeft: 8 }}>
                {otherMarketInfo.uwShares > 0n && "Underwriter shares here. "}
                {otherMarketInfo.heldB > 0n && "Protected deposit here. "}
                Switch markets in the sidebar to manage it.
              </span>
            </div>
            <button
              onClick={async () => {
                const { chooseMarket } = await import("@/lib/marketChoice");
                chooseMarket(otherMarketInfo.market);
              }}
              className="transition-all hover:opacity-90"
              style={{
                minHeight: 36,
                padding: "0 14px",
                background: "#0D7170",
                color: "#F6E7C8",
                border: 0,
                borderRadius: 10,
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Switch to {otherMarketInfo.market === "drill" ? "Drill" : "Live"}
            </button>
          </section>
        )}

        {walletAddress && <LegacyUnderwriting walletAddress={walletAddress} sign={sign} done={() => refreshWallet(walletAddress)} />}

        {/* ── Legacy recovery banner ─────────────────────────────────────── */}
        {walletAddress && (() => {
          const bannerKey = legacyTxHash
            ? `recovered:${legacyTxHash}`
            : legacyPv?.status === "stranded"
              ? `stranded:${legacyPv.addr}`
              : legacyPv?.status === "recoverable"
                ? `recoverable:${legacyPv.addr}`
                : null;
          if (!bannerKey) return null;
          if (!legacyBTokens && !legacyTxHash) return null;
          const isDismissible = legacyPv?.status !== "recoverable";
          if (isDismissible && legacyDismissed[bannerKey]) return null;
          return (
            <section style={{ background: "#FFF7ED", border: "2px solid #F3521B", borderRadius: 16, padding: 16, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                {legacyTxHash ? (
                  <>
                    <b style={{ fontWeight: 700, color: "#0B2323" }}>Funds recovered.</b>
                    <span style={{ fontSize: 13, color: "#4A5F5F", marginLeft: 8 }}>
                      Your USDC is back in your wallet.{" "}
                      <a href={`https://stellar.expert/explorer/testnet/tx/${legacyTxHash}`} target="_blank" rel="noopener noreferrer" style={{ color: "#083F3F" }}>View tx ↗</a>
                    </span>
                  </>
                ) : legacyPv?.status === "stranded" ? (
                  <>
                    <b style={{ fontWeight: 700, color: "#0B2323" }}>Stranded drill position detected.</b>
                    <span style={{ fontSize: 13, color: "#4A5F5F", marginLeft: 8 }}>
                      ~{legacyBTokens ? (Number(legacyBTokens) / 1e7).toFixed(2) : "—"} USDC worth of b-tokens are frozen in a previous drill pool where b_rate hit zero.
                      The current deploy enforces a floor so this can&apos;t happen again. Affected testnet depositors have been refunded by the admin directly;
                      check your USDC balance.
                    </span>
                  </>
                ) : (
                  <>
                    <b style={{ fontWeight: 700, color: "#F3521B" }}>Recoverable deposit found.</b>
                    <span style={{ fontSize: 13, color: "#4A5F5F", marginLeft: 8 }}>
                      {legacyValue !== null ? fmt2(legacyValue) : "—"} USDC is in an earlier Drill version. That is what your deposit is worth after the test losses there. Withdraw it to your wallet.
                    </span>
                  </>
                )}
                {legacyError && <p style={{ margin: "4px 0 0", fontSize: 12, color: "#B42318" }}>{legacyError}</p>}
              </div>
              {!legacyTxHash && legacyPv?.status === "recoverable" && (
                <button
                  onClick={recoverLegacy}
                  disabled={legacyLoading}
                  className="transition-all hover:opacity-90"
                  style={{ minHeight: 40, padding: "0 18px", background: "#F3521B", color: "#F2E0BC", border: 0, borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: legacyLoading ? "default" : "pointer", opacity: legacyLoading ? 0.6 : 1 }}
                >
                  {legacyLoading ? "Recovering…" : "Recover USDC"}
                </button>
              )}
              {isDismissible && (
                <button
                  onClick={() => dismissLegacy(bannerKey)}
                  aria-label="Dismiss"
                  title="Dismiss"
                  style={{
                    width: 28, height: 28, padding: 0,
                    background: "transparent", color: "#4A5F5F",
                    border: "1px solid #D9E2E0", borderRadius: 8,
                    fontSize: 16, lineHeight: 1,
                    cursor: "pointer",
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                  }}
                >
                  ×
                </button>
              )}
            </section>
          );
        })()}

        {/* ── Guide ──────────────────────────────────────────────────────── */}
        {showGuide && (
          <section style={{ background: "#083F3F", borderRadius: 20, padding: 20, display: "flex", flexDirection: "column", gap: 12, position: "relative" }}>
            <button
              onClick={dismissGuide}
              aria-label="Dismiss setup guide"
              title="Dismiss setup guide"
              style={{
                position: "absolute", top: 12, right: 12,
                width: 28, height: 28, padding: 0,
                background: "transparent", color: "rgba(242,224,188,0.5)",
                border: "1px solid rgba(242,224,188,0.2)", borderRadius: 8,
                fontSize: 16, lineHeight: 1,
                cursor: "pointer",
                display: "inline-flex", alignItems: "center", justifyContent: "center",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.color = "#F2E0BC";
                (e.currentTarget as HTMLElement).style.borderColor = "rgba(242,224,188,0.4)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.color = "rgba(242,224,188,0.5)";
                (e.currentTarget as HTMLElement).style.borderColor = "rgba(242,224,188,0.2)";
              }}
            >
              ×
            </button>
            <div style={{ paddingRight: 36 }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: allSetupDone ? "#6EE7B7" : "#F2E0BC" }}>
                {allSetupDone ? "You're all set. Deposit below." : "Don't know where to start?"}
              </h2>
              <span style={{ fontSize: 14, color: "rgba(242,224,188,0.65)" }}>
                {allSetupDone ? "Wallet connected, XLM funded, USDC in hand. Pick cover or underwriting." : "Almost there. Finish the next step."}
              </span>
            </div>
            <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", gap: 10 }}>

              {/* Step 1 */}
              <li style={{ flex: "1 1 180px", background: "#fff", borderRadius: 14, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
                <b style={{ fontWeight: 700 }}>{stepLabel(1, step1Done, "Connect wallet")}</b>
                <span style={{ fontSize: 13, color: "#4A5F5F", flex: 1 }}>So Covra knows which account is yours.</span>
                {nextStep === 1 && (
                  <button
                    onClick={handleConnect}
                    className="transition-colors"
                    style={{ ...ACT, border: "1px solid #F3521B", color: "#F3521B" }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "#F3521B";
                      (e.currentTarget as HTMLElement).style.color = "#F2E0BC";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "#fff";
                      (e.currentTarget as HTMLElement).style.color = "#F3521B";
                    }}
                  >
                    Connect wallet
                  </button>
                )}
              </li>

              {/* Step 2 */}
              <li style={{ flex: "1 1 180px", background: "#fff", borderRadius: 14, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
                <b style={{ fontWeight: 700 }}>{stepLabel(2, step2Done, "Get testnet XLM")}</b>
                <span style={{ fontSize: 13, color: "#4A5F5F", flex: 1 }}>Free. It pays the network fees.</span>
                {nextStep === 2 && (
                  <a href={friendbotUrl} target="_blank" rel="noopener noreferrer" style={{ ...ACT, display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
                    Fund this wallet →
                  </a>
                )}
              </li>

              {/* Step 3 */}
              <li style={{ flex: "1 1 180px", background: "#fff", borderRadius: 14, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
                <b style={{ fontWeight: 700 }}>{stepLabel(3, step3Done, "Get test USDC")}</b>
                <span style={{ fontSize: 13, color: "#4A5F5F", flex: 1 }}>
                  {nextStep === 3 ? (
                    <>
                      Covra uses Blend&apos;s test USDC, a fake token with no real value, used only on Testnet.
                      Your wallet needs some before you can deposit.{" "}
                      <a href={BLEND_FAUCET_URL} target="_blank" rel="noreferrer" style={{ color: "#0D7170", fontWeight: 600 }}>
                        Open Blend Testnet faucet →
                      </a>
                      {" "}Connect your wallet there and hit the faucet button. Come back once your balance shows above 0.
                    </>
                  ) : (
                    "Blend's test USDC, the asset this market covers."
                  )}
                </span>
                {nextStep === 3 && (
                  <a href={BLEND_FAUCET_URL} target="_blank" rel="noopener noreferrer" style={{ ...ACT, display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
                    Go to faucet →
                  </a>
                )}
              </li>

              {/* Step 4 */}
              <li style={{ flex: "1 1 180px", background: "#fff", borderRadius: 14, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
                <b style={{ fontWeight: 700 }}>4. Deposit</b>
                <span style={{ fontSize: 13, color: "#4A5F5F", flex: 1 }}>Pick cover or underwriting below.</span>
              </li>

            </ol>
          </section>
        )}

        {/* ── Journey banner ─────────────────────────────────────────────── */}
        {walletAddress && journeyStep !== null && (
          <section style={{ background: "#fff", border: "1px solid #D9E2E0", borderRadius: 20, padding: 20 }}>
            <p style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 700, color: "#0B2323" }}>Your cover, step by step</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              {[
                {
                  done: journeyStep !== "pending",
                  active: journeyStep === "pending",
                  label: coverNeedsPoke ? "Activate your cover" : "Wait for cover to activate",
                  detail: coverNeedsPoke
                    ? "The waiting period is over. One transaction confirms the pool is healthy and turns your cover on. It moves no USDC."
                    : journeyStep === "pending" && lenderPosition
                    ? `Your deposit is pending. Cover starts ${new Date(Number(lenderPosition.pendingFrom) * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}. Nothing to do yet.`
                    : "Cover is active.",
                  action: null,
                },
                {
                  done: journeyStep === "process_needed" || journeyStep === "payout_ready" || journeyStep === "paid",
                  active: journeyStep === "ready_to_simulate",
                  label: market === "drill" ? "Simulate a loss" : "Blend records a loss",
                  detail: journeyStep === "ready_to_simulate"
                    ? market === "drill"
                      ? "Your cover is active. Run all 4 steps on the Simulate page, then come back here."
                      : "You are covered. Nothing to do unless Blend writes lenders down."
                    : journeyStep === "pending"
                    ? "Only counts once cover is active."
                    : "Loss recorded.",
                  action: market === "drill" && journeyStep === "ready_to_simulate" ? { href: "/app/simulate", label: "Go to Simulate →" } : null,
                },
                {
                  done: journeyStep === "payout_ready" || journeyStep === "paid",
                  active: journeyStep === "process_needed",
                  label: "Process the recorded loss",
                  detail: journeyStep === "process_needed"
                    ? `${unpaidLosses} loss event${unpaidLosses > 1 ? "s" : ""} recorded. Click Process below.`
                    : journeyStep === "payout_ready" || journeyStep === "paid" ? "Underwriters have paid your share." : "Waiting for a loss.",
                  action: null,
                },
                {
                  done: journeyStep === "paid",
                  active: journeyStep === "payout_ready",
                  label: journeyStep === "paid" ? "Payout received" : "Claim your payout",
                  detail: journeyStep === "paid"
                    ? `${lastPayout} is in your wallet. Your cover is still active.`
                    : journeyStep === "payout_ready"
                    ? `${fmt2(claimable)} USDC is ready.`
                    : "The claim button appears here once your payout is ready.",
                  action: market === "drill" && journeyStep === "paid" ? { href: "/app/simulate", label: "Run another loss →" } : null,
                },
              ].map((s, i) => (
                <div
                  key={i}
                  style={{
                    flex: "1 1 180px",
                    background: s.active ? "#FBF3E2" : s.done ? "#F4FBF9" : "#FAFAFA",
                    border: `1px solid ${s.active ? "#F3521B" : s.done ? "#0D7170" : "#D9E2E0"}`,
                    borderRadius: 14,
                    padding: 14,
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{
                      flexShrink: 0, width: 22, height: 22, borderRadius: "50%",
                      background: s.done ? "#0D7170" : s.active ? "#F3521B" : "#D9E2E0",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 11, fontWeight: 700, color: s.done || s.active ? "#fff" : "#4A5F5F",
                    }}>
                      {s.done ? "✓" : i + 1}
                    </span>
                    <b style={{ fontSize: 13, fontWeight: 700, color: s.active ? "#F3521B" : s.done ? "#0D7170" : "#4A5F5F" }}>
                      {s.label}
                    </b>
                  </div>
                  <p style={{ margin: 0, fontSize: 12, color: "#4A5F5F", lineHeight: 1.5 }} suppressHydrationWarning>
                    {s.detail}
                  </p>
                  {i === 0 && coverNeedsPoke && (
                    <button onClick={handleActivate} disabled={processing} style={{ ...ACT, fontSize: 13, opacity: processing ? 0.6 : 1 }}>
                      {processing ? "Activating…" : "Activate cover"}
                    </button>
                  )}
                  {i === 3 && journeyStep === "payout_ready" && (
                    <button onClick={handleClaim} style={{ ...ACT, fontSize: 13, background: "#F3521B", border: "none", color: "#F2E0BC" }}>
                      Claim payout
                    </button>
                  )}
                  {s.action && (
                    <a
                      href={s.action.href}
                      style={{
                        marginTop: 4, display: "inline-block", fontSize: 13, fontWeight: 700,
                        color: "#0D7170", textDecoration: "none",
                      }}
                    >
                      {s.action.label}
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── Form + Before you sign ─────────────────────────────────────── */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>

          {/* Form card */}
          <div style={{
            boxSizing: "border-box",
            minWidth: 0,
            flex: "1 1 min(420px, 100%)",
            border: "1px solid #D9E2E0",
            borderRadius: 24,
            padding: 24,
            display: "flex",
            flexDirection: "column",
            gap: 16,
            background: "#fff",
          }}>

            {/* Role toggle */}
            <div role="group" aria-label="Role" style={{ display: "flex", gap: 8 }}>
              {(["protect", "underwrite"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  aria-pressed={tab === t}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    border: "1px solid #083F3F",
                    borderRadius: 999,
                    background: tab === t ? "#083F3F" : "#fff",
                    color: tab === t ? "#F6E7C8" : "#083F3F",
                    fontFamily: "inherit",
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: "pointer",
                  }}
                >
                  {t === "protect" ? "Get covered" : "Earn as underwriter"}
                </button>
              ))}
            </div>

            {/* Title */}
            <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, color: "#0B2323", lineHeight: 1.2 }}>
              {tab === "protect" ? "Protect your deposit" : "Earn as underwriter"}
            </h1>

            {/* Amount label */}
            <label htmlFor="dep-amt" style={{ fontSize: 14, color: "#4A5F5F" }}>
              {balanceLabel}
            </label>

            {/* Input row */}
            <div style={{ display: "flex", gap: 10 }}>
              <input
                id="dep-amt"
                type="text"
                inputMode="decimal"
                value={depositInput}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "" || /^\d*\.?\d*$/.test(v)) setDepositInput(v);
                }}
                placeholder="0"
                style={{
                  flex: 1,
                  minWidth: 0,
                  minHeight: 64,
                  border: "2px solid #083F3F",
                  borderRadius: 14,
                  padding: "0 16px",
                  fontFamily: "var(--font-jetbrains), monospace",
                  fontWeight: 700,
                  fontSize: 30,
                  color: "#0B2323",
                  background: "#fff",
                  outline: "none",
                }}
              />
              <button
                onClick={() => walletAddress && usdcBalance > 0n && setDepositInput((Number(usdcBalance) / 1e7).toFixed(2))}
                style={ACT}
              >
                Max
              </button>
            </div>

            {/* Quick amounts */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {["100", "250", "500"].map((amt) => {
                const amtRaw = BigInt(parseFloat(amt) * 10_000_000);
                const tooHigh = walletAddress && usdcBalance > 0n && amtRaw > usdcBalance;
                return (
                  <button
                    key={amt}
                    onClick={() => !tooHigh && setDepositInput(amt)}
                    disabled={!!tooHigh}
                    style={{
                      ...ACT,
                      opacity: tooHigh ? 0.35 : 1,
                      cursor: tooHigh ? "not-allowed" : "pointer",
                    }}
                  >
                    {amt}
                  </button>
                );
              })}
            </div>

            {/* Error */}
            <span role="status" style={{ fontSize: 14, minHeight: 20, color: "#B42318" }}>
              {depositError ?? ""}
            </span>

            {/* Weeks of cover */}
            {tab === "protect" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label htmlFor="weeks" style={{ fontSize: 14, color: "#4A5F5F" }}>
                  {liveCover
                    ? "Added to your current cover, which ends the same week"
                    : market === "drill"
                    ? "Cover length · week 1 recommended for testing"
                    : "Cover length"}
                </label>
                <select
                  id="weeks"
                  value={weeks}
                  disabled={liveCover}
                  onChange={(e) => setWeeks(Number(e.target.value))}
                  style={{
                    ...ACT,
                    minHeight: 48,
                    fontSize: 15,
                    padding: "0 40px 0 14px",
                    appearance: "none",
                    WebkitAppearance: "none",
                    MozAppearance: "none",
                    backgroundImage:
                      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23083F3F' stroke-width='1.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")",
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "right 16px center",
                    backgroundSize: "12px 8px",
                  }}
                >
                  {Array.from({ length: MAX_WEEKS_AHEAD }, (_, i) => i + 1).map((w) => (
                    <option key={w} value={w}>
                      Through week {w} from now
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Warnings */}
            {data && data.warnings.any && (
              <div style={{ padding: 14, border: "1px solid rgba(245,158,11,0.4)", borderRadius: 14, background: "rgba(245,158,11,0.06)" }}>
                <p style={{ margin: "0 0 6px", fontSize: 14, fontWeight: 600, color: "#d97706" }}>New cover is paused</p>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "rgba(217,119,6,0.9)" }}>
                  {data.warnings.backstopHasLiabilities && <li>Blend&apos;s backstop holds bad debt.</li>}
                  {data.warnings.badDebtAuctionLive && <li>A bad-debt auction is running.</li>}
                  {data.warnings.backstopThin && <li>The backstop is thin.</li>}
                  {data.warnings.backstopQueueHigh && <li>Many backstop deposits are queued to leave.</li>}
                  {data.warnings.poolStatusAboveOne && <li>The pool is on ice or frozen.</li>}
                  {data.warnings.rateBelowCheckpoint && <li>The rate is below its last checkpoint.</li>}
                </ul>
                <p style={{ margin: "8px 0 0", fontSize: 12, color: "rgba(217,119,6,0.8)" }}>
                  Cover cannot be bought, and underwriters cannot leave, while a loss may be coming. Withdrawals and claims still work.
                </p>
              </div>
            )}
            {walletAddress && unpaidLosses > 0 && (
              <button onClick={handleProcess} disabled={processing} style={{ ...ACT, fontSize: 13 }}>
                {processing ? "Processing…" : `Process ${unpaidLosses} recorded loss${unpaidLosses > 1 ? "es" : ""}`}
              </button>
            )}

            {/* CTA */}
            <button
              onClick={!walletAddress ? handleConnect : depositAmountRaw > 0n && !depositLoading ? handleDeposit : undefined}
              disabled={ctaDisabled}
              className="transition-all hover:opacity-90"
              style={{
                minHeight: 56,
                border: 0,
                borderRadius: 999,
                background: ctaDisabled ? "#D9E2E0" : "#F3521B",
                color: ctaDisabled ? "#0B2323" : "#F2E0BC",
                fontFamily: "inherit",
                fontWeight: 700,
                fontSize: 17,
                cursor: ctaDisabled ? "default" : "pointer",
              }}
            >
              {ctaLabel}
            </button>

            {/* Success */}
            {depositTxHash && (
              <span role="status" style={{ fontSize: 14, color: "#0D7170" }}>Transaction submitted successfully.</span>
            )}
          </div>

          {/* Before you sign / How it works */}
          <div style={{
            boxSizing: "border-box",
            minWidth: 0,
            flex: "1 1 min(320px, 100%)",
            background: "#FBF3E2",
            borderRadius: 24,
            padding: 24,
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#0B2323" }}>
              {tab === "protect" ? "Before you sign" : "Before you deposit"}
            </h2>

            {tab === "protect" ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                  <span style={{ fontSize: 15, color: "#0B2323" }}>Premium</span>
                  <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#0B2323" }}>
                    {quote ? `${premiumFloat.toFixed(4)} USDC` : quoteError ?? "Enter an amount"}
                  </b>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                  <span style={{ fontSize: 15, color: "#0B2323" }}>You pay today</span>
                  <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#0B2323" }}>
                    {quote ? `${((Number(depositAmountRaw) + Number(premium)) / 1e7).toFixed(2)} USDC` : "—"}
                  </b>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                  <span style={{ fontSize: 15, color: "#0B2323" }}>Cover runs</span>
                  <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#0B2323" }} suppressHydrationWarning>
                    {quote ? `${day(quote.coverStarts)} to ${day(quote.coverEnds)}` : "—"}
                  </b>
                </div>
                <span style={{ fontSize: 14, lineHeight: 1.6, color: "#4A5F5F" }}>
                  Blend supplies your USDC and you keep its yield. If Blend writes bad debt off against lenders, you are paid 90% of your loss. {MARKET_PARAMS[market].coverStartsLabel} The premium is paid on top of your deposit.
                </span>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.7, color: "#4A5F5F" }}>
                  <li>Paid in proportion to your cover for any write-down of 1 basis point or more</li>
                  <li>Withdraw any time, even while new cover is paused</li>
                  <li>Not covered: liquidity freezes, depegs, frozen USDC, or bad debt Blend&apos;s backstop still holds</li>
                </ul>
              </>
            ) : (
              <>
                {estUvApy !== null && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                    <span style={{ fontSize: 15, color: "#0B2323" }}>Premium yield at today&apos;s use</span>
                    <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#0B2323" }}>
                      {estUvApy.toFixed(2)}%
                    </b>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                  <span style={{ fontSize: 15, color: "#0B2323" }}>Max loss exposure</span>
                  <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#B42318" }}>
                    up to 90%
                  </b>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid #EADFC4", paddingBottom: 10 }}>
                  <span style={{ fontSize: 15, color: "#0B2323" }}>Premium rate</span>
                  <b style={{ fontFamily: "var(--font-jetbrains), monospace", textAlign: "right", color: "#0B2323" }}>1% to 20% a year, by use</b>
                </div>
                <span style={{ fontSize: 14, lineHeight: 1.6, color: "#4A5F5F" }}>
                  Your capital absorbs up to 90% of lender losses. You earn premiums in return.
                </span>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.7, color: "#4A5F5F" }}>
                  <li>Earn the premiums lenders pay, released to you over each cover&apos;s term</li>
                  <li>{MARKET_PARAMS[market].withdrawLabel}</li>
                </ul>
              </>
            )}

            {/* Active cover card */}
            {walletAddress && lenderPosition !== null && claimable === 0n && (
              <ActiveCoverCard
                lenderPosition={lenderPosition}
                data={data}
                market={market}
                walletAddress={walletAddress}
                sign={sign}
                done={reloadAll}
              />
            )}

            {/* Underwriter card */}
            {walletAddress && underwriterPosition !== null && (
              <UnderwriterCard position={underwriterPosition} market={market} walletAddress={walletAddress} sign={sign} done={reloadAll} />
            )}

            {/* Payout */}
            {walletAddress && claimable > 0n && (
              <div style={{ border: "2px solid rgba(13,113,112,0.3)", borderRadius: 16, padding: 16, background: "#fff" }}>
                <p style={{ margin: "0 0 6px", fontSize: 12, fontFamily: "var(--font-jetbrains), monospace", color: "#4A5F5F" }}>Your payout is ready</p>
                <p style={{ margin: "0 0 14px", fontSize: 28, fontWeight: 700, fontFamily: "var(--font-jetbrains), monospace", color: "#0D7170" }}>
                  {fmt2(claimable)} USDC
                </p>
                <button
                  onClick={handleClaim}
                  className="transition-all hover:opacity-90"
                  style={{ ...ACT, width: "100%", borderRadius: 999, minHeight: 44, background: "#F3521B", border: "none", color: "#F2E0BC" }}
                >
                  Claim payout →
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ── Who's backing you ──────────────────────────────────────────── */}
        <div>
          <h2 style={{ margin: "4px 0 12px", fontSize: 18, fontWeight: 700, color: "#0B2323" }}>Who&apos;s backing you</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {[
              { label: "Covered deposits", value: chainLoading ? "—" : pvFloat.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
              { label: "Underwriting capital", value: chainLoading ? "—" : uvFloat.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
              {
                label: "Coverage ratio",
                value: chainLoading || pvFloat === 0
                  ? "—"
                  : coverageMult >= 1
                    ? `${coverageMult.toFixed(2)}×`
                    : `${((uvFloat / pvFloat) * 100).toFixed(0)}%`,
              },
              { label: "Loss events so far", value: chainLoading ? "—" : String(lossCount) },
            ].map((s) => (
              <div key={s.label} style={{ flex: "1 1 120px", border: "1px solid #D9E2E0", borderRadius: 20, padding: 20 }}>
                <div style={{ fontSize: 13, color: "#4A5F5F", marginBottom: 6 }}>{s.label}</div>
                <b style={{ fontFamily: "var(--font-jetbrains), monospace", fontSize: 22, fontWeight: 700, color: "#0B2323" }}>
                  {s.value}
                </b>
              </div>
            ))}
          </div>
        </div>

      </div>

      <ConfirmSignModal
        open={confirm !== null}
        title={confirm?.title ?? ""}
        description={confirm?.description}
        lines={confirm?.lines ?? []}
        confirmLabel={confirm?.confirmLabel}
        destructive={confirm?.destructive}
        onConfirm={async () => {
          const c = confirm;
          setConfirm(null);
          if (c) await c.run();
        }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
