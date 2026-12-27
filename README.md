# Covra

Default protection for Blend lenders on Stellar. When a Blend pool suffers a write-off and the b_rate drops, lenders with active cover receive a payout automatically. No oracle. No vote. No committee. The trigger is Blend's own exchange rate.

**Live demo:** https://blend-cover.vercel.app

## The problem

Blend lenders earn yield but carry silent default risk. If borrowers can't repay and the backstop is wiped out, Blend permanently writes down the `b_rate` -- the exchange rate from b-tokens to underlying. That loss hits every lender's balance with no warning and no recourse.

## How Covra works

**Three actors:**

1. **Underwriters** deposit USDC as capital. They earn premiums passively and absorb losses if a default occurs.
2. **Lenders** deposit USDC into the protected vault. The vault supplies it to Blend (earning yield) and charges a flat 3% annual premium upfront for a 7-day cover window.
3. **Anyone** calls `trigger()` after a default. The market detects the b_rate drop and settles automatically.

**The trigger mechanism:**
- `poke()` checkpoints the current b_rate.
- `trigger()` calls Blend's own `bad_debt()` function, then reads the b_rate before and after. If it dropped by at least 10 basis points, a loss event is recorded.
- The same drop cannot be counted twice (consume-once logic).
- Warning signals (high q4w queue, backstop liabilities, rate already below checkpoint) block new deposits and underwriter withdrawals.

**Payout math:**
- Gross loss = `total_b_tokens * rate_drop / 1e12`
- Underwriting vault absorbs 90% of that (capped at available capital minus 1 unit)
- Each lender gets their pro-rata share via `payout_per_b_token_e12`

## Contracts (Testnet)

| Contract | Address |
|---|---|
| market | `CCMEROS5GSKJUUAGKE63PFAP6WIPV3KDVCV4IJQR6U7USBVNQ3S34ZLY` |
| protected-vault | `CA3UHLHJNWZ45RZGAZY5TTKNTTERVVJ64FIMVD7QAMNACAMDKPGZO5NY` |
| underwriting-vault | `CAZ4RQGZKYPC6I2CILKVKZJQ44GBCU2YXNXHBCPO3AKQPP76GIN3LEJG` |
| registry | `CBEFP4RNCZZ6VZDC6V4N5MV2CITUX2IC4R4FOLBKAMKBN7U66FSL3FVU` |
| demo-pool | `CCWORLGAB2RMJTPNGXGSTBKRVCF4TUG7OYJEEURVYOP5PHHQMJNCQWYA` |
| test-usdc | `CDIUPD4GZ5XGD3N4ZT26BQ4N3BB2IBY2HQ3EYEQ3JGCTMYGMIHOYLOVU` |

## Demo transactions

The full flow was run on Testnet:

| Step | Transaction |
|---|---|
| Underwriter deposits 10,000 USDC | `4ffaa699889e45d9f772d9b555b605a7f3b632982f982fea316212e4e62d9fe6` |
| Lender deposits 1,000 USDC (pays 5.75 USDC premium) | `4dc277693b21216bac3bfeed156393b53c9314d9548e538d560b22ccf04f26ea` |
| Market poked, checkpoint set at b_rate=1e12 | `400507469d7cf8c21ff82e251b32e35fb1a22af7ec10538403d85d6d1fa18d5a` |
| simulate_default drops b_rate by 50% | `c0c6f9a319e0f6f0b2bf373d0c70e12cd41afd22e4fdd11cfa182dd2e9b3cb4b` |
| trigger() records loss event 0 | `f04bb22149bee18e2230f6545786bc118e10562d16689d20e1d69cc18ac037b4` |
| process_loss_event: UV absorbs ~4,497 USDC | `e5beb49044d405add496d406b0e520d85d8337f1476846bddc9e082a696f5cdf` |
| Lender claims 44.97 USDC payout | `9604fda511cf50173688aede5ef3373bd434691a51cc3b6e6dfc2aece1cd24ec` |

## What is NOT covered

- Losses from liquidation (expected Blend behavior, not a default)
- Losses during the 7-day waiting period after deposit
- Losses after cover expiry (must re-deposit to renew)
- Gradual rate drift below 10 basis points (rounding noise threshold)
- Pools where b_rate rises then falls -- only drops from the last checkpoint trigger

## Repository structure

```
contracts/
  market/            -- watches b_rate, checkpoints, records loss events
  protected-vault/   -- lender deposits, cover accounting, payouts
  underwriting-vault/ -- underwriter capital, premium collection, loss absorption
  registry/          -- on-chain index of deployed markets
  demo-pool/         -- Blend pool interface for testnet (simulate_default admin fn)
  test-token/        -- mintable USDC stand-in for testnet
frontend/            -- Next.js single-page app
scripts/
  deploy.sh          -- deploys and initializes all contracts
  demo.sh            -- runs the full deposit-default-trigger-claim sequence
```

## Running the tests

```bash
cargo test
```

14 unit tests in `contracts/market/src/tests.rs` cover checkpoint logic, consume-once semantics, warning signals, minimum loss threshold, and trigger mechanics.

## Judging criteria

| Criterion | How Covra addresses it |
|---|---|
| **Stellar ecosystem fit** | Built entirely on Soroban; reads Blend v2's own `b_rate` as the trigger signal |
| **Technical execution** | 5 contracts deployed and wired on Testnet; full demo flow with on-chain tx hashes |
| **Innovation** | No oracle, no governance, no committee -- the proof of default is the protocol's own state |
| **User experience** | Frontend reads chain directly; no indexer, no API keys; Freighter wallet integration |
| **Market fit** | Real gap: Blend lenders currently have no protection against write-offs |

## Trying the demo (judges)

The app is live at https://blend-cover.vercel.app. To run a full end-to-end flow on testnet:

1. **Install Freighter** — https://freighter.app. In Settings → Network, switch to **Testnet**.
2. **Fund with XLM** — visit https://friendbot.stellar.org?addr=YOUR_ADDRESS to get testnet XLM.
3. **Get test USDC** — open the app, connect Freighter, then click **"Mint test USDC"** in the deposit section. This calls the test-token contract and credits 1,000 USDC to your wallet. *(If it fails, the mint is admin-gated; reach out to the team for a manual airdrop.)*
4. **Deposit** — choose "Protect deposit" or "Underwrite", enter an amount, and confirm in Freighter.
5. **Trigger a default** — the "Run simulate default" button on the app runs the full 4-step sequence: `poke → simulate_default → trigger → process_loss_event`. Note that `simulate_default` is admin-only on the demo pool, so this step will fail for non-deployer wallets. To see the payout flow, observe the pre-run demo transactions below.
6. **Claim** — after a loss event is processed, the claim button appears if your address has a claimable balance.

**Trigger keeper note:** `trigger()` and `process_loss_event()` are permissionless — any wallet can call them. In production, a keeper bot would watch the b_rate and call them automatically. For this demo, they are called manually via the UI.

## Running locally

```bash
# Contracts
cargo test

# Deploy (requires stellar CLI and covra-deployer key)
./scripts/deploy.sh

# Frontend
cd frontend
npm install
npm run dev
```
