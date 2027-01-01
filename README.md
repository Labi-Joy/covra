<div align="center">

# C &thinsp; O &thinsp; V &thinsp; R &thinsp; A

**On-chain default protection for Blend v2 lenders on Stellar.**

*When the pool loses, Covra pays out. Automatically. No oracle. No vote. No committee.*

[![Built on Stellar](https://img.shields.io/badge/Built%20on-Stellar%20Testnet-3D5AFE?style=flat-square&logo=stellar&logoColor=white)](https://stellar.org)
[![Soroban](https://img.shields.io/badge/Soroban-Smart%20Contracts-00897B?style=flat-square)](https://soroban.stellar.org)
[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2016-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![Hackathon](https://img.shields.io/badge/Stellar%20Hacks-Full%20Orbit-F3521B?style=flat-square)](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)

**[Live Demo](https://covra-protocol.vercel.app) &nbsp;|&nbsp; [Watch the 2-min explainer](https://youtu.be/kfuf5WEespg) &nbsp;|&nbsp; [Stellar Expert (Testnet)](https://stellar.expert/explorer/testnet)**

</div>

---

<div align="center">
<img src="frontend/public/screenshot-landing.png" width="49%" alt="Covra landing page" />
<img src="frontend/public/screenshot-app.png" width="49%" alt="Covra app" />
</div>

---

## See it in 60 seconds

1. Open the [live demo](https://covra-protocol.vercel.app/app/simulate).
2. Click **Watch the demo** on the Simulate page. No wallet needed.
3. A 4-step flow animates: checkpoint &rarr; default &rarr; trigger &rarr; lender paid out. Ends on a green "The lender gets paid" screen with a 449.74 USDC payout.
4. Scroll down for 6 verified Stellar Testnet transaction hashes. Each one links to Stellar Expert.

That's the whole product in a minute. Everything below is how it's built.

---

## The Problem

On **22 February 2026**, a Blend pool on Stellar Mainnet suffered a real default. The XLM reserve b_rate was written down to **0.4756** -- lenders who held b-tokens lost 52% of their position, written down on-chain, with no cover available to buy.

```
XLM reserve b_rate:    1.0000  -->  0.4756  (52.44% written off)
USDC reserve b_rate:   1.0000  -->  0.9926  (0.74% written off)
Backstop capital:      $10M+   -->  $0
```

Blend lenders earn yield, but they silently carry the full default risk. If borrowers cannot repay and the backstop is depleted, Blend permanently writes down the `b_rate`. That loss hits every lender with no warning and no way out.

**Covra fixes this.** Lenders buy protection against that exact event -- the b_rate drop -- and can claim a payout once the loss is recorded and processed.

---

## How Covra Works

Covra watches Blend's own `b_rate` as the trigger signal. No external oracle. The proof of default is the protocol's own state.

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
| **Lenders** | Deposit USDC into the protected vault, pay the quoted premium upfront (1% to 3% a year, rising with utilization) | Cover for up to 8 weeks; pro-rata payout on a confirmed loss event |
| **Underwriters** | Deposit USDC as backstop capital | Premium income; absorb up to 90% of verified lender losses |
| **Keepers** | Call `poke()` and `trigger()` | Permissionless -- any wallet, any bot |

**The trigger is automatic and trustless:**
- `poke()` -- checkpoints the current b_rate from Blend's storage
- `trigger()` -- calls Blend's `bad_debt()`, reads the b_rate before and after. If it dropped by 1 basis point or more, a loss event is recorded
- Same drop cannot be counted twice (consume-once logic)
- Warning signals (high q4w queue, backstop liabilities, rate already below checkpoint) block new deposits and underwriter withdrawals immediately

**Payout math:**
```
covered_loss       = covered_b_tokens * rate_drop / 1e12
underwriter_cover  = min(covered_loss * 0.90, vault_balance - minimum)
payout_per_b_token = underwriter_cover / covered_b_tokens (scaled to e12)
lender_payout      = lender_b_tokens * payout_per_b_token / 1e12
```

---

## Two markets, one protocol

Covra runs two parallel markets on Testnet so reviewers can see both a realistic integration and a working payout demo.

- **Live market** sits on Blend's own Testnet pool (`CCEBVDYM...PHGQ44HGF`). It proves the integration works against real Blend contracts and is read from the same storage Blend uses. But Blend Testnet pools don't actually default, so no loss event has been (or can be) triggered here.
- **Drill market** sits on Covra's own drill pool -- a Blend-compatible pool with an admin-only `drill_bad_debt` function that manufactures the exact state a real default produces. The Simulate page uses this market end to end so the payout flow can be demonstrated and verified on-chain.

Mainnet Covra would only use the Live-market shape. The drill pool exists for the demo.

---

## Contracts (Stellar Testnet)

**Shared**

| Contract | Address | Explorer |
|---|---|---|
| `usdc` (Blend testnet USDC) | `CAQCFVLO...EPFM4AVSRCJU` | [view](https://stellar.expert/explorer/testnet/contract/CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU) |
| `registry` | `CCDXSYNX...PWJ7BMA3YUU5UZ3V7N` | [view](https://stellar.expert/explorer/testnet/contract/CCDXSYNXO6FBIT3SEB5364JXBWNEDFQXDWSFVMPWJ7BMA3YUU5UZ3V7N) |

**Live market** (integrated with Blend v2 Testnet pool `CCEBVDYM...PHGQ44HGF`)

| Contract | Address | Explorer |
|---|---|---|
| `market` | `CCD5AW5U...APRDXBAJ35WO4` | [view](https://stellar.expert/explorer/testnet/contract/CCD5AW5U72YBOEEGM62BNTNU73EUFCVKKV37VWMA5Z2APRDXBAJ35WO4) |
| `protected-vault` | `CCSOLR3X...ZLPAZ5XR7N2KUUBJ` | [view](https://stellar.expert/explorer/testnet/contract/CCSOLR3XP3YXFRWORKXEMCGXFCN2BBIDT6MMUVPCZLPAZ5XR7N2KUUBJ) |
| `underwriting-vault` | `CBZF6YOX...HDO5WGVCCKU7VF` | [view](https://stellar.expert/explorer/testnet/contract/CBZF6YOXGS5OWLIR4FEHYA6PPUZ75DPXY7HRCGS4BMHDO5WGVCCKU7VF) |

**Drill market** (demo-only, on Covra's drill pool)

| Contract | Address | Explorer |
|---|---|---|
| `drill-pool` | `CAUS6ELS...LLGDYK3VCKAK6FYWM6HE` | [view](https://stellar.expert/explorer/testnet/contract/CAUS6ELSJ74YRKDQI7KEB2ZIKDAHUC76FQNBLLGDYK3VCKAK6FYWM6HE) |
| `market` | `CAPE6ZXZ...KPRZIRVWYHK` | [view](https://stellar.expert/explorer/testnet/contract/CAPE6ZXZIODY2DVP2RGOJALHN7HHGLI3FB2X5SBD745R3KPRZIRVWYHK) |
| `protected-vault` | `CBJWP5LD...BBDAD6BMVT` | [view](https://stellar.expert/explorer/testnet/contract/CBJWP5LDOVB6HU3OYXJUDR3BVEDWSGFYAYPAJH2GIK2DB4BBDAD6BMVT) |
| `underwriting-vault` | `CCEIB2AQ...SEJ6D7CMG2ID` | [view](https://stellar.expert/explorer/testnet/contract/CCEIB2AQIT4ZDACT552B3ZKFHSV4OIHSTDRZNULZE2Y6SEJ6D7CMG2ID) |

---

## Verified Demo Transactions

The full flow was run on the current Drill contracts on 1 January 2027, signed through the live app. Every step is verifiable on-chain.

| Step | Transaction hash | Explorer |
|---|---|---|
| Underwriter deposits 800 USDC | `d2fcc3a7...0bf7` | [view](https://stellar.expert/explorer/testnet/tx/d2fcc3a7c98314054e14493e77396a104aa657445135db458a505c4fc93e0bf7) |
| Lender deposits 50 USDC with cover (premium 0.0187 USDC) | `9547b1be...1efb` | [view](https://stellar.expert/explorer/testnet/tx/9547b1be5ea670f3f74d21f58b94dc2f2053fc22ec4534c9e005ab14ecc71efb) |
| `drill_bad_debt` writes off 5 USDC after cover starts | `f495765c...f026` | [view](https://stellar.expert/explorer/testnet/tx/f495765cedc299d6cd604bfd43d3d9167440f82539fa926dbc3e24a8a537f026) |
| `trigger()` records loss event 2 (b_rate 0.0929 to 0.0857) | `9c21ec09...7e17` | [view](https://stellar.expert/explorer/testnet/tx/9c21ec097baa98eff46024b192cdf31e3003cfb84d545b8a31e3603a51837e17) |
| `process_losses` moves 3.86 USDC from underwriters to the vault | `f7b0a53f...e804` | [view](https://stellar.expert/explorer/testnet/tx/f7b0a53f484ac1fbe63fd8cc69e965bcf4b103f8894b7d97ac1e71c4bb00e804) |
| Lender claims their share, 3.46 USDC | `2dd00404...ac6d` | [view](https://stellar.expert/explorer/testnet/tx/2dd004040f67520a138ef7f47ba4aa939133b8080b8c1001082b82d20246ac6d) |

<details>
<summary>First proof of concept, 21 December 2026 (earlier contract version)</summary>

These ran on contracts that have since been replaced, so function names differ. The animated demo uses these numbers.

| Step | Transaction hash | Explorer |
|---|---|---|
| Underwriter deposits 10,000 USDC | `4ffaa699...d9fe6` | [view](https://stellar.expert/explorer/testnet/tx/4ffaa699889e45d9f772d9b555b605a7f3b632982f982fea316212e4e62d9fe6) |
| Lender deposits 1,000 USDC (pays 5.75 USDC premium) | `4dc27769...26ea` | [view](https://stellar.expert/explorer/testnet/tx/4dc277693b21216bac3bfeed156393b53c9314d9548e538d560b22ccf04f26ea) |
| Market poked, checkpoint set at b_rate = 1.0 | `400507469d...8d5a` | [view](https://stellar.expert/explorer/testnet/tx/400507469d7cf8c21ff82e251b32e35fb1a22af7ec10538403d85d6d1fa18d5a) |
| `simulate_default` writes off 50% of pool value | `c0c6f9a3...b4b` | [view](https://stellar.expert/explorer/testnet/tx/c0c6f9a319e0f6f0b2bf373d0c70e12cd41afd22e4fdd11cfa182dd2e9b3cb4b) |
| `trigger()` records loss event 0 | `f04bb221...37b4` | [view](https://stellar.expert/explorer/testnet/tx/f04bb22149bee18e2230f6545786bc118e10562d16689d20e1d69cc18ac037b4) |
| `process_loss_event` -- underwriting vault pays the protected vault 449.73 USDC | `e5beb490...9df` | [view](https://stellar.expert/explorer/testnet/tx/e5beb49044d405add496d406b0e520d85d8337f1476846bddc9e082a696f5cdf) |
| Lender claims 449.74 USDC payout | `9604fda5...ec` | [view](https://stellar.expert/explorer/testnet/tx/9604fda511cf50173688aede5ef3373bd434691a51cc3b6e6dfc2aece1cd24ec) |

</details>

---

## Trying the Demo

> The app is live at **https://covra-protocol.vercel.app**
>
> Watch the full walkthrough first: **https://youtu.be/kfuf5WEespg**
>
> The video shows an earlier version. Today the premium runs from 1% to 3% a year, cover lasts up to 8 weeks, and a loss counts from a 1 basis point drop.

> **Desktop only.** Varia (formerly Freighter) is a browser extension (Chrome, Firefox, Brave) and is not available on mobile. The live demo requires a desktop browser with Varia installed to sign transactions.

**Step 1 -- Set up a Stellar wallet**
- Any Stellar wallet works: **Varia** (formerly Freighter, desktop extension), **xBull** (browser extension), or **LOBSTR** (mobile + web)
- Varia: https://varialwallet.com -- go to **Settings > Network Settings**, switch to **Testnet**
- xBull: https://wallet.xbull.app -- switch to **Testnet** in network settings
- LOBSTR: https://lobstr.co -- enable **Testnet mode** in settings

**Step 2 -- Fund your wallet with XLM**
- Open `https://friendbot.stellar.org?addr=YOUR_ADDRESS` in a browser, replacing `YOUR_ADDRESS` with your wallet address. This funds the account and pays transaction fees.

**Step 3 -- Get test USDC from Blend**
- Open Blend's Testnet faucet: **https://testnet.blend.capital**
- Connect the same wallet and click the faucet button. Your wallet will receive test USDC (Blend's testnet token, not real money).
- Return to Covra once your USDC balance is nonzero.

**Step 4 -- Deposit as a lender or underwriter**
- On the deposit page, pick the **Drill** market in the sidebar if you want to exercise the payout flow (the only market where a default can be triggered).
- Choose **Get covered** (lender) or **Earn as underwriter**.
- Enter an amount and confirm in Varia.

**Step 5 -- Trigger a default on the drill market** *(admin-signed by the demo)*
- Open the **Simulate** page and click **Run on testnet**.
- The app runs `poke -> drill_bad_debt -> trigger -> process_losses` in sequence. `drill_bad_debt` is admin-signed by Covra's server-side API route (the Varia-free step) so any visitor can run the demo.
- `poke()`, `trigger()`, and `process_losses` are permissionless -- any wallet can call them once a real default exists.

**Step 6 -- Claim your payout**
- On the deposit page, once a loss event is processed your **Claim** button appears. It transfers the USDC payout to your wallet in the same transaction.

---

## What Is NOT Covered

Covra is precise about what it protects against. These cases are explicitly outside scope:

- Losses from liquidation (expected Blend behavior, not a default event)
- Losses that happen before your cover activates (12 hours on Live, the next full hour on Drill, then a healthy `poke()`)
- Losses after cover expiry -- re-deposit to renew
- Rate drift below 1 basis point (rounding noise, not a real default)
- b_rate drops from pools where it rose between the checkpoint and the drop -- only drops from the last `poke()` count

---

## Tech Stack

| Layer | Technology |
|---|---|
| Smart contracts | Soroban (Rust), 6 on-chain contracts |
| Blockchain | Stellar Testnet |
| Lending protocol | Blend v2 |
| Frontend | Next.js 16, Tailwind v4, Framer Motion |
| Wallet | Varia (varialwallet.com) via StellarWalletsKit |
| Chain reads | Direct RPC -- no indexer, no API keys |
| Deployment | Vercel |

---

## Repository Structure

```
contracts/
  common/              -- shared math helpers, error types, trait interfaces
  market/              -- watches b_rate, checkpoints, records loss events
  protected-vault/     -- lender deposits, cover accounting, payouts
  underwriting-vault/  -- underwriter capital, premium streaming, loss absorption
  drill-pool/          -- Blend-compatible pool with admin-only drill_bad_debt (demo only)
  registry/            -- on-chain index of the deployed Live and Drill markets
  integration-tests/   -- 21 end-to-end tests against a real Blend v2 fixture
frontend/              -- Next.js app
scripts/
  deploy.sh            -- deploys live + drill markets and writes deployment.json
  demo.sh              -- runs the drill market flow on Testnet in two phases
  keeper.sh            -- run your own poke() keeper (a scheduled workflow pokes both markets hourly)
```

---

## Running Locally

**Prerequisites:** Node.js 18+, Rust + `cargo`, Stellar CLI (for contract deployment only)

**No environment variables required** for the frontend. It reads all state directly from Stellar RPC.

```bash
# Start the frontend (the only thing most reviewers need)
cd frontend
npm install
npm run dev
# opens at http://localhost:3000
```

The app points at the already-deployed testnet contracts by default. No wallet key or API key needed to run it.

```bash
# Run the contract test suite (29 tests: 21 against a real Blend v2 fixture, 8 unit tests)
cargo test --release

# Deploy contracts (requires stellar CLI and a funded covra-deployer key)
COVRA_DEPLOYER=your-stellar-key ./scripts/deploy.sh

# Run the drill-market deposit-default-trigger-claim sequence on Testnet.
# The script is two-phase because Drill cover starts at the next full hour
# (12 hours on the Live market).
STEP=deposit COVRA_DEPLOYER=... COVRA_UNDERWRITER=... COVRA_LENDER=... ./scripts/demo.sh
# ... wait until the next full hour ...
STEP=loss    COVRA_DEPLOYER=... COVRA_UNDERWRITER=... COVRA_LENDER=... ./scripts/demo.sh
```

---

<div align="center">

*Covra is a Stellar Testnet prototype built for the Stellar Hacks: Full Orbit hackathon.*
*No real funds are at risk.*

</div>

---

## License

[MIT](LICENSE)
