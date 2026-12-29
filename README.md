<div align="center">

# C &thinsp; O &thinsp; V &thinsp; R &thinsp; A

**On-chain default protection for Blend v2 lenders on Stellar.**

*When the pool loses, Covra pays out. Automatically. No oracle. No vote. No committee.*

[![Built on Stellar](https://img.shields.io/badge/Built%20on-Stellar%20Testnet-3D5AFE?style=flat-square&logo=stellar&logoColor=white)](https://stellar.org)
[![Soroban](https://img.shields.io/badge/Soroban-Smart%20Contracts-00897B?style=flat-square)](https://soroban.stellar.org)
[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2016-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![Hackathon](https://img.shields.io/badge/Stellar%20Hacks-Full%20Orbit-F3521B?style=flat-square)](https://stellar.org/blog/developers/stellar-hacks-full-orbit)

**[Live Demo](https://covra-protocol.vercel.app) &nbsp;|&nbsp; [Watch the 2-min explainer](https://youtu.be/kfuf5WEespg) &nbsp;|&nbsp; [Stellar Expert (Testnet)](https://stellar.expert/explorer/testnet)**

</div>

---

<div align="center">
<img src="frontend/public/screenshot-landing.png" width="49%" alt="Covra landing page" />
<img src="frontend/public/screenshot-app.png" width="49%" alt="Covra app" />
</div>

---

## The Problem

On **22 February 2026**, a Blend pool on Stellar Mainnet suffered a real default. The XLM reserve b_rate was written down to **0.4756** -- lenders who held b-tokens lost 52% of their position, permanently, on-chain, with no recourse.

```
XLM reserve b_rate:    1.0000  -->  0.4756  (47.44% written off)
USDC reserve b_rate:   1.0000  -->  0.9926  (0.74% written off)
Backstop capital:      $10M+   -->  $0
```

Blend lenders earn yield, but they silently carry the full default risk. If borrowers cannot repay and the backstop is depleted, Blend permanently writes down the `b_rate`. That loss hits every lender with no warning and no way out.

**Covra fixes this.** Lenders can now buy protection against that exact event -- the b_rate drop -- and get paid out the moment it happens.

---

## How Covra Works

Covra watches Blend's own `b_rate` as the trigger signal. No external oracle is needed. The proof of default is the protocol's own state.

```
                        Blend Pool
                       (b_rate lives here)
                            |
              poke()        |        trigger()
         checkpoints   <----+---->  reads b_rate before/after
         current rate        |      bad_debt() call
                             |
                         Loss Event
                        /          \
           Lenders claim      Underwriting vault
           pro-rata payout    absorbs 90% of gross loss
```

**Three actors:**

| Role | What they do | What they earn / risk |
|---|---|---|
| **Lenders** | Deposit USDC into the protected vault, pay a 3% annual premium upfront | Cover for 7 days; pro-rata payout on a confirmed loss event |
| **Underwriters** | Deposit USDC as backstop capital | 3% annual premium income; absorb up to 90% of verified lender losses |
| **Keepers** | Call `poke()` and `trigger()` | Permissionless -- any wallet, any bot |

**The trigger is automatic and trustless:**
- `poke()` -- checkpoints the current b_rate from Blend's storage
- `trigger()` -- calls Blend's `bad_debt()`, reads the b_rate before and after. If it dropped by >= 10 basis points, a loss event is recorded
- Same drop cannot be counted twice (consume-once logic)
- Warning signals (high q4w queue, backstop liabilities, rate already below checkpoint) block new deposits and underwriter withdrawals immediately

**Payout math:**
```
gross_loss         = total_b_tokens * rate_drop / 1e12
underwriter_cover  = min(gross_loss * 0.90, vault_balance - 1)
payout_per_b_token = underwriter_cover / total_b_tokens (scaled to e12)
lender_payout      = lender_b_tokens * payout_per_b_token / 1e12
```

---

## Contracts (Stellar Testnet)

| Contract | Address | Explorer |
|---|---|---|
| `market` | `CCMEROS5GSKJUUAGKE63PFAP6WIPV3KDVCV4IJQR6U7USBVNQ3S34ZLY` | [view](https://stellar.expert/explorer/testnet/contract/CCMEROS5GSKJUUAGKE63PFAP6WIPV3KDVCV4IJQR6U7USBVNQ3S34ZLY) |
| `protected-vault` | `CA3UHLHJNWZ45RZGAZY5TTKNTTERVVJ64FIMVD7QAMNACAMDKPGZO5NY` | [view](https://stellar.expert/explorer/testnet/contract/CA3UHLHJNWZ45RZGAZY5TTKNTTERVVJ64FIMVD7QAMNACAMDKPGZO5NY) |
| `underwriting-vault` | `CAZ4RQGZKYPC6I2CILKVKZJQ44GBCU2YXNXHBCPO3AKQPP76GIN3LEJG` | [view](https://stellar.expert/explorer/testnet/contract/CAZ4RQGZKYPC6I2CILKVKZJQ44GBCU2YXNXHBCPO3AKQPP76GIN3LEJG) |
| `registry` | `CBEFP4RNCZZ6VZDC6V4N5MV2CITUX2IC4R4FOLBKAMKBN7U66FSL3FVU` | [view](https://stellar.expert/explorer/testnet/contract/CBEFP4RNCZZ6VZDC6V4N5MV2CITUX2IC4R4FOLBKAMKBN7U66FSL3FVU) |
| `demo-pool` | `CCWORLGAB2RMJTPNGXGSTBKRVCF4TUG7OYJEEURVYOP5PHHQMJNCQWYA` | [view](https://stellar.expert/explorer/testnet/contract/CCWORLGAB2RMJTPNGXGSTBKRVCF4TUG7OYJEEURVYOP5PHHQMJNCQWYA) |
| `test-usdc` | `CDIUPD4GZ5XGD3N4ZT26BQ4N3BB2IBY2HQ3EYEQ3JGCTMYGMIHOYLOVU` | [view](https://stellar.expert/explorer/testnet/contract/CDIUPD4GZ5XGD3N4ZT26BQ4N3BB2IBY2HQ3EYEQ3JGCTMYGMIHOYLOVU) |

---

## Verified Demo Transactions

The full deposit-default-trigger-claim flow was run end-to-end on Stellar Testnet. Every step is verifiable on-chain.

| Step | Transaction hash | Explorer |
|---|---|---|
| Underwriter deposits 10,000 USDC | `4ffaa699...d9fe6` | [view](https://stellar.expert/explorer/testnet/tx/4ffaa699889e45d9f772d9b555b605a7f3b632982f982fea316212e4e62d9fe6) |
| Lender deposits 1,000 USDC (pays 5.75 USDC premium) | `4dc27769...26ea` | [view](https://stellar.expert/explorer/testnet/tx/4dc277693b21216bac3bfeed156393b53c9314d9548e538d560b22ccf04f26ea) |
| Market poked, checkpoint set at b_rate = 1e12 | `400507469d...8d5a` | [view](https://stellar.expert/explorer/testnet/tx/400507469d7cf8c21ff82e251b32e35fb1a22af7ec10538403d85d6d1fa18d5a) |
| `simulate_default` drops b_rate by 50% | `c0c6f9a3...b4b` | [view](https://stellar.expert/explorer/testnet/tx/c0c6f9a319e0f6f0b2bf373d0c70e12cd41afd22e4fdd11cfa182dd2e9b3cb4b) |
| `trigger()` records loss event 0 | `f04bb221...37b4` | [view](https://stellar.expert/explorer/testnet/tx/f04bb22149bee18e2230f6545786bc118e10562d16689d20e1d69cc18ac037b4) |
| `process_loss_event`: underwriting vault absorbs ~4,497 USDC | `e5beb490...9df` | [view](https://stellar.expert/explorer/testnet/tx/e5beb49044d405add496d406b0e520d85d8337f1476846bddc9e082a696f5cdf) |
| Lender claims 44.97 USDC payout | `9604fda5...ec` | [view](https://stellar.expert/explorer/testnet/tx/9604fda511cf50173688aede5ef3373bd434691a51cc3b6e6dfc2aece1cd24ec) |

---

## Trying the Demo

> The app is live at **https://covra-protocol.vercel.app**
>
> Watch the full walkthrough first: **https://youtu.be/kfuf5WEespg**

> **Desktop only.** Varia (formerly Freighter) is a browser extension (Chrome, Firefox, Brave) and is not available on mobile. The live demo requires a desktop browser with Varia installed to sign transactions.

**Step 1 -- Set up a Stellar wallet**
- Any Stellar wallet works: **Varia** (formerly Freighter, desktop extension), **xBull** (browser extension), or **LOBSTR** (mobile + web)
- Varia: https://varialwallet.com -- go to **Settings > Network Settings**, switch to **Testnet**
- xBull: https://xbull.app -- switch to **Testnet** in network settings
- LOBSTR: https://lobstr.co -- enable **Testnet mode** in settings

**Step 2 -- Fund your wallet**
- Get free testnet XLM from Friendbot: open `https://friendbot.stellar.org?addr=YOUR_ADDRESS` in a browser (replace `YOUR_ADDRESS` with your wallet address). Your wallet needs at least 1 XLM to exist on-chain and a small amount for transaction fees.

**Step 3 -- Get test USDC**
- Connect Varia on the app
- Click **"Mint test USDC"** in the deposit section -- this calls the test-token contract and credits 1,000 USDC to your wallet
- *(If the mint fails, it may be admin-gated. See the demo transactions above for a verified pre-run flow.)*

**Step 4 -- Deposit as a lender or underwriter**
- Choose "Protect deposit" (lender) or "Underwrite" (underwriter)
- Enter an amount and confirm in Varia

**Step 5 -- Trigger a default** *(admin-only on the demo pool)*
- The "Run simulate default" button on the app runs the full 4-step sequence: `poke > simulate_default > trigger > process_loss_event`
- `simulate_default` is admin-gated on the demo pool to prevent griefing. The pre-run transactions above prove the full flow
- `trigger()` and `process_loss_event()` are permissionless -- any wallet can call them once a real default occurs

**Step 6 -- Claim your payout**
- After a loss event is processed, the claim button appears if your address has a claimable balance
- Confirm in Varia, receive USDC in the same transaction

---

## What Is NOT Covered

Covra is precise about what it protects against. These cases are explicitly outside scope:

- Losses from liquidation (expected Blend behavior, not a default event)
- Losses during the 7-day cover window before deposit expires
- Losses after cover expiry -- re-deposit to renew
- Gradual rate drift below 10 basis points (rounding noise, not a real default)
- b_rate drops from pools where it rose between the checkpoint and the drop -- only drops from the last `poke()` count

---

## Tech Stack

| Layer | Technology |
|---|---|
| Smart contracts | Soroban (Rust), 6 contracts |
| Blockchain | Stellar Testnet |
| Lending protocol | Blend v2 |
| Frontend | Next.js 16, Tailwind v4, Framer Motion |
| Wallet | Varia (varialwallet.com) |
| Chain reads | Direct RPC -- no indexer, no API keys |
| Deployment | Vercel |

---

## Repository Structure

```
contracts/
  market/              -- watches b_rate, checkpoints, records loss events
  protected-vault/     -- lender deposits, cover accounting, payouts
  underwriting-vault/  -- underwriter capital, premium collection, loss absorption
  registry/            -- on-chain index of deployed markets
  demo-pool/           -- Blend pool interface for testnet (simulate_default admin fn)
  test-token/          -- mintable USDC stand-in for testnet
frontend/              -- Next.js app
scripts/
  deploy.sh            -- deploys and initializes all contracts in order
  demo.sh              -- runs the full deposit-default-trigger-claim sequence
```

---

## Running Locally

**Prerequisites:** Node.js 18+, Rust + `cargo`, Stellar CLI (for contract deployment only)

**No environment variables required.** The frontend reads all state directly from Stellar RPC.

```bash
# Start the frontend (the only thing most reviewers need)
cd frontend
npm install
npm run dev
# opens at http://localhost:3000
```

The app points at the already-deployed testnet contracts by default. No wallet key or API key needed to run it.

```bash
# Run contract unit tests (14 tests)
cargo test

# Deploy contracts (requires stellar CLI and a funded covra-deployer key)
./scripts/deploy.sh

# Run the full deposit-default-trigger-claim sequence on testnet
./scripts/demo.sh
```

---

<div align="center">

*Covra is a Stellar Testnet prototype built for the Stellar Hacks: Full Orbit hackathon.*
*No real funds are at risk.*

</div>
