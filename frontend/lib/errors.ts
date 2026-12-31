const CONTRACT_ERROR = /Error\(Contract, #(\d+)\)/;

// Covra protected vault errors
const VAULT: Record<number, string> = {
  2:  "That amount is not valid. Enter an amount greater than zero.",
  3:  "Deposits are paused — a warning signal is active on this market (bad debt, thin backstop, or a long withdrawal queue). Withdrawals and claims still work.",
  4:  "Choose a cover end between this week and eight weeks ahead.",
  5:  "That cover end is in the past. Choose a later week.",
  6:  "Your cover has expired. Renew it before adding to your deposit.",
  7:  "Your deposit already has a cover end. Use the same end, or extend your cover first.",
  8:  "Not enough underwriting capacity for that amount. Try a smaller deposit, or come back when more underwriters have joined.",
  9:  "No underwriter capital is in this market yet — cover cannot be priced. Underwriters need to deposit first.",
  10: "You do not hold that many b-tokens in this vault. Try a smaller amount.",
  11: "Nothing to claim. No payout has been assigned to your position.",
  12: "A loss event must be settled first. Click 'Process losses', wait for the transaction, then try again.",
  13: "Your position has accumulated losses that need to be applied first. Click 'Claim' to settle them, then retry.",
  14: "No deposit found for your wallet. Make a deposit first.",
};

// Covra underwriting vault errors
const UNDERWRITING: Record<number, string> = {
  3:  "Underwriter exits are paused while a warning signal is on. Capital cannot leave until the market is healthy again.",
  4:  "You do not hold that many shares. Enter a smaller amount.",
  5:  "You need to request a withdrawal first. It unlocks after the cooldown period.",
  6:  "Your withdrawal is still in the cooldown period. Check back later.",
  7:  "Your withdrawal window has closed. Submit a new withdrawal request.",
  8:  "That capital is backing live cover and cannot leave until the cover expires or more capital is added.",
  11: "A loss event must be settled first. Click 'Process losses', then try again.",
};

// Drill pool errors (1200-1203)
const DRILL: Record<number, string> = {
  1200: "Bad request to the drill pool — check the amount. It must be greater than zero and no larger than the total USDC currently held in the pool.",
  1201: "Asset not found in the drill pool. The pool only holds USDC.",
  1202: "The drill pool does not hold enough USDC. Deposit into the drill market first so there is something to write off.",
  1203: "No active auction found in the drill pool.",
};

// Math errors from covra_common (900-901)
const MATH: Record<number, string> = {
  900: "A number overflowed inside the contract. Try a smaller amount.",
  901: "The drill market is in a stuck state — its internal rate has fallen to zero after too many bad-debt drills. New deposits are blocked until it is redeployed. On the live market this cannot happen.",
};

// Stellar Asset Contract (USDC SAC) errors — same codes as Soroban token spec
const SAC: Record<number, string> = {
  2:  "Negative transfer amount — something is wrong with the amount calculation.",
  10: "The contract does not hold enough USDC to complete this transfer. Make sure there is a deposit in the pool before running this step.",
  13: "No USDC trustline found for the destination account. The receiving account needs to trust the USDC asset on Stellar before it can receive funds.",
};

export type ErrorContext = "vault" | "underwriting" | "drill" | "sac" | "market";

export function explain(raw: string, underwritingOrContext: boolean | ErrorContext = false): string {
  // Normalise the legacy boolean parameter
  const ctx: ErrorContext =
    underwritingOrContext === true  ? "underwriting" :
    underwritingOrContext === false ? "vault" :
    underwritingOrContext;

  // Wallet rejection
  if (/declined|rejected|denied/i.test(raw)) {
    return "You declined the transaction in your wallet. Nothing was sent.";
  }

  // Timeout
  if (/not confirmed in time/i.test(raw)) {
    return "The transaction was not confirmed within 45 seconds. Check your wallet history before trying again — it may still land.";
  }

  // Auth failure
  if (/missing signature|auth/i.test(raw) && !/unauthorized/i.test(raw)) {
    return "Authorisation failed. Make sure the right wallet is connected.";
  }

  // Parse Error(Contract, #N)
  const code = Number(CONTRACT_ERROR.exec(raw)?.[1] ?? NaN);

  if (!isNaN(code)) {
    // Math errors (900-901) are unambiguous across all contexts
    if (MATH[code]) return MATH[code];

    // Drill pool codes are unambiguous (1200+)
    if (code >= 1200 && DRILL[code]) return DRILL[code];

    // Pick the right table based on context
    if (ctx === "underwriting" && UNDERWRITING[code]) return UNDERWRITING[code];
    if (ctx === "drill"  && SAC[code])  return SAC[code];
    if (ctx === "sac"    && SAC[code])  return SAC[code];
    if (ctx === "vault"  && VAULT[code]) return VAULT[code];
    if (ctx === "market" && VAULT[code]) return VAULT[code]; // market reuses vault table

    // Cross-table fallback: try all tables in priority order
    const hit = VAULT[code] ?? UNDERWRITING[code] ?? SAC[code] ?? DRILL[code];
    if (hit) return hit;
  }

  // SAC text patterns
  if (/trustline entry is missing/i.test(raw)) {
    return "No USDC trustline found for the destination account. That account needs to trust USDC on Stellar before receiving funds.";
  }
  if (/resulting balance.*not within/i.test(raw)) {
    return "Transfer rejected — the resulting balance would breach a Stellar limit. Check trustline limits.";
  }
  if (/insufficient balance/i.test(raw)) {
    return "Not enough USDC. Check your wallet balance and try again.";
  }

  // Faucet nudge: covers cases where the user has zero testnet USDC
  if (/Error\(Contract, #(10|13)\)/i.test(raw)) {
    return "Not enough testnet USDC. This app uses Blend's testnet token — not real money. Go to testnet.blend.capital, connect your wallet, and click the faucet. Then come back and try again.";
  }

  // Generic fallback — strip the raw XDR noise
  const clean = raw.replace(/HostError:\s*/i, "").replace(/\s+/g, " ").slice(0, 160);
  return `Transaction failed: ${clean}. If this keeps happening, check your wallet balance and try a smaller amount.`;
}

// Convenience wrapper for the drill API route
export function explainDrillApi(raw: string): string {
  // If it's an SAC error (pool has no USDC), give a clear action
  if (/Error\(Contract, #10\)/i.test(raw)) {
    return "The drill pool has no USDC to write off. Deposit into the Drill market first (Deposit page → switch to Drill), then run this step.";
  }
  if (/Error\(Contract, #13\)/i.test(raw)) {
    return "No USDC trustline found for the admin account. Contact the Covra team.";
  }
  // Transient RPC issue: Soroban RPC sometimes lags Horizon and briefly claims
  // the account doesn't exist. Suggest a retry.
  if (/Account not found/i.test(raw)) {
    return "The Stellar testnet RPC briefly lost sight of the demo admin account. This is a transient network blip — wait a few seconds and press 'Run step 2' again.";
  }
  return explain(raw, "drill");
}
