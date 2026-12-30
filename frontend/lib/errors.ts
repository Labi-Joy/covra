const CONTRACT_ERROR = /Error\(Contract, #(\d+)\)/;

const MESSAGES: Record<number, string> = {
  2: "That amount is not valid. Enter an amount above zero.",
  3: "Cover is paused for this market because a warning signal is on (bad debt, a thin backstop or a long withdrawal queue). Withdrawals and claims still work.",
  4: "Choose a cover end between this week and eight weeks ahead.",
  5: "That cover would end before it starts. Choose a later week.",
  6: "Your cover has expired. Renew it before adding to your deposit.",
  7: "Your deposit already has a cover end. Add with the same end, or extend your cover first.",
  8: "There is not enough underwriting capacity for that much cover. Try a smaller amount.",
  9: "No underwriter capital is in this market yet, so no cover can be sold.",
  10: "You do not hold that much in this vault.",
  11: "You have nothing to claim.",
  12: "A recorded loss must be paid out first. Press Process losses, then try again.",
  13: "Your position has many losses to apply. Press Claim to settle them, then try again.",
  14: "You have no deposit in this vault.",
};

const UNDERWRITING: Record<number, string> = {
  3: "Underwriter exits are paused while a warning signal is on, so capital cannot leave ahead of a loss.",
  4: "You do not hold that many shares.",
  5: "Request a withdrawal first; it unlocks after the cooldown.",
  6: "Your withdrawal is still cooling down.",
  7: "Your withdrawal window has closed. Request again.",
  8: "That capital backs live cover and cannot leave until cover expires or more capital arrives.",
  11: "A recorded loss must be paid out first. Press Process losses, then try again.",
};

export function explain(raw: string, underwriting = false): string {
  const code = Number(CONTRACT_ERROR.exec(raw)?.[1]);
  if (!Number.isNaN(code)) {
    const table = underwriting ? UNDERWRITING : MESSAGES;
    if (table[code]) return table[code];
  }
  if (/trustline entry is missing|resulting balance is not within|Error\(Contract, #(6|8|13)\)/i.test(raw)) {
    return "Your wallet does not have enough test USDC to cover this deposit. This app runs on Stellar Testnet and uses Blend’s test token — not real money. To get some, go to testnet.blend.capital, connect your wallet, and click the faucet button. Then come back and try again.";
  }
  if (/declined|rejected|denied/i.test(raw)) return "You declined in your wallet. Nothing was sent.";
  return `The transaction was refused: ${raw.slice(0, 200)}`;
}
