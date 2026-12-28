# Covra Protocol — Explainer Video Production Brief

## What you're making
An **84-second animated explainer video** for Covra, a DeFi credit default swap protocol on Stellar. The video walks through the problem (lenders lose money on Blend when borrowers default), introduces Covra as the solution, explains the two user roles, shows the loss event mechanism, and ends with a CTA.

Target audience: people who already know DeFi basics. Confident, clear tone — not a tutorial, more like a product trailer.

---

## Technical specs
- **Resolution:** 1280 × 720 (16:9, YouTube standard HD)
- **Duration:** ~84 seconds
- **Style:** Dark background, minimal UI animation — think product demo meets motion graphics
- **No talking heads, no live footage** — pure animation/motion graphics

---

## Brand Kit

### Colors
| Role | Hex | Usage |
|---|---|---|
| Background dark | `#0D2E2E` | Main background |
| Background mid | `#083F3F` | Alternate scene bg |
| Background deep | `#0A1E1E` | Most scene bg |
| Cream (primary text) | `#F2E0BC` | All body text |
| Teal (accent) | `#0D7170` | Lender side, positive states |
| Teal bright | `#2BB3B0` | Highlights, hover |
| Orange (action) | `#F3521B` | CTA, underwriter side, danger |
| Green (healthy) | `#10B981` | Good b_rate, positive states |
| Red (danger) | `#EF4444` | Loss events, bad b_rate |
| Amber (warning) | `#F59E0B` | Mid-drop b_rate |

### Fonts
- **Headlines:** Space Grotesk — weight 800, tight line height
- **Body:** Space Grotesk — weight 400–600
- **Numbers / code / labels:** Space Mono — monospace, all-caps labels at 11px + 0.12em tracking

### Visual style rules
- Dark teal background at all times
- Text in cream `#F2E0BC`, never pure white
- Borders use `rgba(242,224,188,0.12)` — very subtle
- Key numbers in teal or orange, never both at once
- Scene transitions: fade (0.7s)
- Elements entrance: fade up from 18px below, staggered per element

---

## Narration Voice
**Voice:** Microsoft Aria Neural (or equivalent confident female English voice)
**Rate:** Slightly faster than default (~1.05x)
**Pitch:** Natural (1.0)
**Tone:** Confident, declarative — not warm/friendly, not robotic. Like a smart analyst explaining something clearly.

---

## Scene-by-Scene Brief

### Scene 1 — The Problem (0:00–0:06)
**Duration:** 6.5s  
**Background:** `#0A1E1E` with faint grid overlay  
**Visual:**
- Large headline fades up: `Lending on Blend` (cream) + `carries real risk.` (orange, bold)
- Subtitle below: "Pool write-offs happen. Until now, lenders had no hedge."
- Tags row: `blend v2 · stellar · credit default swap` in a monospace pill with orange border

**Narration:**  
*"When you lend USDC on Blend, you're exposed. Borrowers default. The pool writes down. And the entire loss falls on you. Until now, lenders had no hedge."*

---

### Scene 2 — How Blend Works (0:06–0:15)
**Duration:** 9s  
**Background:** `#0A1E1E` with grid  
**Visual:**
- Title top-left: "You lend USDC. Borrowers take loans."
- Three boxes animate in left to right:
  - **Left box (teal border):** "YOU (LENDER) · 500 USDC"
  - **Center box:** "BLEND POOL · b_rate = 1.0000" (1.0000 in green)
  - **Right box:** "BORROWERS · take loans"
- Dashed arrows between boxes:
  - Lender → Pool: "USDC in" (teal)
  - Pool → Lender: "bTokens" (teal)
  - Pool → Borrowers: "loans" (faint cream)
  - Borrowers → Pool: "repayments" (faint cream)
- Bottom text fades in: "When all goes well: b_rate rises, bTokens gain value." (green mono)

**Narration:**  
*"Here's how Blend works. You deposit USDC, and the pool mints bTokens representing your share. As borrowers repay with interest, b_rate rises, and your bTokens gain value. But the reverse is also true."*

---

### Scene 3 — The Risk / b_rate Drop (0:15–0:25)
**Duration:** 10s  
**Background:** `#0A1E1E`  
**Visual (this is the most important animation in the video):**
- Title top-left: "Borrowers default. b_rate drops."
- Two boxes side by side: **CHECKPOINT: 1.0000** → **CURRENT B_RATE: 1.0000**
- Large b_rate number centered: starts at `1.0000` in green
- After 2s, the number starts counting DOWN: 1.0000 → 0.9800 → 0.8200 → 0.5000
- Color shifts: green (>0.98) → amber (0.90–0.98) → red (<0.90)
- Counter below shows: `-1800 bps from checkpoint` (red)
- At the bottom, a red box fades in: "WRITE-DOWN EVENT — LENDERS ABSORB THE LOSS · -50% · 5,000 bps below checkpoint"
- Final line: "With no insurance, the entire loss falls on the lender."

**Key:** The countdown number is the HERO of this scene. Make it large (120px), animated, color-shifting. This is the emotional hook.

**Narration:**  
*"Watch this. When borrowers default, b_rate drops below the last checkpoint. At minus eighteen hundred basis points, lenders take the full hit. No protection. No safety net. The loss is yours."*

---

### Scene 4 — Introducing Covra (0:25–0:33)
**Duration:** 8s  
**Background:** `#083F3F` (slightly greener/lighter than others)  
**Visual:**
- Particle dots drifting slowly in background (teal + orange, low opacity)
- Large centered text scales in: `covra.` (cream, 120px, Space Grotesk 800)
- Below: "Credit Default Swap · Stellar · Blend v2" (monospace, muted)
- Description fades up: "Covra watches the pool. The moment b_rate drops 10+ basis points from checkpoint, it fires a loss event and pays covered lenders automatically. No claim form. No committee. On-chain."
- Three pill tags row: `Protected Vault` (teal border) · `Underwriting Vault` (orange border) · `Market Contract` (teal border)

**Narration:**  
*"Covra changes that. It's a credit default swap built on Stellar, watching every Blend pool. The moment b_rate drops ten or more basis points from checkpoint, it fires automatically. No claim form. No committee. On-chain."*

---

### Scene 5 — Two Roles (0:33–0:43)
**Duration:** 10s  
**Background:** `#0A1E1E` with grid  
**Visual:**
- Title: "Pick your side."
- Two cards side by side, full-height:

  **LEFT — LENDER (teal)**
  - Tag: `— LENDER` with teal line
  - Headline: "Get covered."
  - Bullet list:
    - Deposit USDC into the Blend pool via Covra
    - Pay a 3% annualized premium, prorated to 7 days
    - Your position is covered against any b_rate write-down of 10+ bps
    - Payout is automatic — no form, no committee
    - Exit any time outside an active loss event
  - Stat bottom: `3%` annual premium (teal)

  **RIGHT — UNDERWRITER (orange)**
  - Tag: `— UNDERWRITER` with orange line
  - Headline: "Earn yield."
  - Bullet list:
    - Deposit USDC into the Underwriting Vault
    - Earn premiums from every lender who buys cover
    - APY = (covered deposits × 3%) ÷ underwriting capital
    - On default: absorb up to 90% of the pool write-down
    - Withdraw when pool signals are clear
  - Stat bottom: `APY rises` as more lenders deposit (orange)

- Small center label between cards: `↕ PREMIUM FLOW`

**Narration:**  
*"There are two ways in. As a lender, you pay a 3% annual premium — prorated to 7 days — and your position is fully covered. As an underwriter, you back that cover and earn those premiums as yield. The more lenders deposit, the higher your APY."*

---

### Scene 6 — Loss Event Flow (0:43–0:53)
**Duration:** 10s  
**Background:** `#0A1E1E`  
**Visual:**
- Title: "When a default fires: automatic settlement."
- Three nodes in a row, animated in left → center → right:

  **Node 1 — Protected Vault (teal box):**
  - Shield icon 🛡
  - "PROTECTED VAULT" label
  - "Covered Lenders" (teal text)
  - Sub: "499.71 USDC deposited · 7-day cover window"

  **Node 2 — Market Contract (orange box, center):**
  - Lightning bolt ⚡
  - "MARKET CONTRACT"
  - "Monitors b_rate" (orange text)
  - Sub: "Detects drop ≥ 10 bps from last checkpoint"

  **Node 3 — Underwriting Vault (cream box):**
  - Bank icon 🏦
  - "UNDERWRITING VAULT"
  - "Capital at risk"
  - Sub: "9,550 USDC backing · ~19x overcollateralized"

- Animated dashed arrows between nodes:
  - Market → PVault: "1. detect loss" (orange)
  - UVault → Market: "2. pull capital" (cream faint)
  - UVault → PVault (arc under): "3. PAYOUT → covered lenders" (green, bold)

- Three step cards at bottom:
  - **Step 01:** "b_rate drops 10+ bps from checkpoint"
  - **Step 02:** "Market fires loss event · UV absorbs loss" (orange)
  - **Step 03:** "Covered lenders claim pro-rata payout" (green)

**Narration:**  
*"Here's what happens on a default. The Protected Vault holds covered lender deposits. The Market Contract monitors b_rate around the clock. When a drop triggers, it pulls capital from the Underwriting Vault and pays covered lenders automatically. Pro-rata. One transaction."*

---

### Scene 7 — The Numbers (0:53–1:02)
**Duration:** 9s  
**Background:** `#083F3F`  
**Visual:**
- Title: "Precise, on-chain, verifiable."
- Three stat cards in a row:

  **Card 1 (teal):**
  - Label: TRIGGER THRESHOLD
  - Number: `10` bps (120px, teal)
  - Description: "b_rate must drop at least 10 basis points below the last checkpoint to fire a loss event. Rounding noise cannot trigger."
  - Footer: "Anyone can call trigger() · permissionless detection"

  **Card 2 (neutral):**
  - Label: ANNUAL PREMIUM
  - Number: `3%` (120px, cream)
  - Description: "Paid by covered lenders. Prorated to the 7-day rolling cover window. Flows directly to underwriters as yield."
  - Footer: "7-day rolling cover window · renew any time"

  **Card 3 (orange):**
  - Label: MAX PAYOUT
  - Number: `90%` (120px, orange)
  - Description: "Covered lenders receive up to 90% of their pro-rata share of the write-down. The remaining 10% stays with the lender."
  - Footer: "No claim form · no committee · fully automated"

**Narration:**  
*"The trigger is 10 basis points — precise enough to catch real defaults, too tight for rounding noise. Lenders pay 3% annual, prorated to a 7-day cover window. And on default, covered lenders receive up to 90% of their share of the write-down."*

---

### Scene 8 — Get Started (1:02–1:12)
**Duration:** 10s  
**Background:** `#0A1E1E`  
**Visual:**
- Title: "Start to finish in 4 steps."
- Four cards in a row, staggered fade-up:

  **Step 01:** "Connect wallet" — Use Varial, xBull, Lobstr, or any supported Stellar wallet. Tag: `Varial · xBull · Lobstr` (teal)
  **Step 02:** "Fund your wallet" — Get testnet XLM via Friendbot (gas fees) and mint 1,000 test USDC — both free, one click each. Tag: `Testnet · Free` (teal)
  **Step 03:** "Choose your role" — Deposit with cover as a lender (pay 3% premium, get protected) or underwrite (earn premiums, absorb risk). Tag: `Lender or Underwriter` (orange)
  **Step 04:** "Claim your payout" — If a loss event fires while your cover is active, a Claim button appears on the dashboard. One transaction. Tag: `Automatic payout` (green)

- Bottom bar: ⚡ "Run the demo: deposit, simulate a 50% b_rate drop, trigger the loss event, claim payout — all on testnet in under 5 minutes."

**Narration:**  
*"To try it on testnet: connect a Stellar wallet — Varial, xBull, or Lobstr. Get free XLM from Friendbot and mint 1000 test USDC. Choose your role and deposit. If a loss event fires, one click to claim. The full demo runs in under 5 minutes."*

---

### Scene 9 — CTA (1:12–1:24)
**Duration:** 8s  
**Background:** `#083F3F` with radial teal glow behind the text  
**Visual:**
- Small label top-center: `— ON-CHAIN CREDIT PROTECTION · STELLAR TESTNET —`
- Large centered logo: `covra.` (cream, 140px, Space Grotesk 800)
- Tagline: "Credit default swaps for Blend v2 lenders."
- CTA box (orange border): `covra-protocol.vercel.app →`
- Disclaimer: "Testnet only · No real funds · Hackathon prototype"
- Three stats fade in at bottom:
  - `10` bps trigger · `3%` annual premium · `90%` max payout

**Narration:**  
*"Covra. Credit default swaps for Blend v2 lenders. Permissionless, automated, on-chain. Live on Stellar testnet now. app dot covra dot xyz."*

---

## Full Narration Script (clean copy)

**Scene 1 (0:00):** When you lend USDC on Blend, you're exposed. Borrowers default. The pool writes down. And the entire loss falls on you. Until now, lenders had no hedge.

**Scene 2 (0:06):** Here's how Blend works. You deposit USDC, and the pool mints bTokens representing your share. As borrowers repay with interest, b_rate rises, and your bTokens gain value. But the reverse is also true.

**Scene 3 (0:15):** Watch this. When borrowers default, b_rate drops below the last checkpoint. At minus eighteen hundred basis points, lenders take the full hit. No protection. No safety net. The loss is yours.

**Scene 4 (0:25):** Covra changes that. It's a credit default swap built on Stellar, watching every Blend pool. The moment b_rate drops ten or more basis points from checkpoint, it fires automatically. No claim form. No committee. On-chain.

**Scene 5 (0:33):** There are two ways in. As a lender, you pay a 3% annual premium — prorated to 7 days — and your position is fully covered. As an underwriter, you back that cover and earn those premiums as yield. The more lenders deposit, the higher your APY.

**Scene 6 (0:43):** Here's what happens on a default. The Protected Vault holds covered lender deposits. The Market Contract monitors b_rate around the clock. When a drop triggers, it pulls capital from the Underwriting Vault and pays covered lenders automatically. Pro-rata. One transaction.

**Scene 7 (0:53):** The trigger is 10 basis points — precise enough to catch real defaults, too tight for rounding noise. Lenders pay 3% annual, prorated to a 7-day cover window. And on default, covered lenders receive up to 90% of their share of the write-down.

**Scene 8 (1:02):** To try it on testnet: connect a Stellar wallet — Varial, xBull, or Lobstr. Get free XLM from Friendbot and mint 1000 test USDC. Choose your role and deposit. If a loss event fires, one click to claim. The full demo runs in under 5 minutes.

**Scene 9 (1:12):** Covra. Credit default swaps for Blend v2 lenders. Permissionless, automated, on-chain. Live on Stellar testnet now. app dot covra dot xyz.

---

## Instructions for the video creator

1. **Follow the scene brief exactly.** Each scene has a duration — keep narration within it.
2. **The b_rate countdown in Scene 3 is the emotional centrepiece.** It must be animated live, big, color-shifting green → amber → red as the number drops. This is what makes the problem visceral.
3. **Scene 4 is the reveal.** `covra.` should feel like a brand drop — big, centered, confident. Use particle/glow effects in the background.
4. **Typography-first.** Most scenes are text + simple diagrams. Clean typographic motion is better than complex 3D.
5. **Transitions are opacity fades, 0.7s.** No slides, no zooms between scenes.
6. **Within each scene, elements stagger in** — headline first, then body, then supporting detail. Each delayed ~0.3s.
7. **Brand colours are non-negotiable.** Background always dark teal family. Text always cream. Teal for lender/positive. Orange for underwriter/action/CTA.
8. **The reference HTML file** (`explainer/index.html`) shows the exact layout, animations, and timing for each scene. Use it as a blueprint for the visual structure.

---

## Reference HTML

The file `explainer/index.html` is a fully working self-contained animated version of this video built in HTML/CSS/JS. Open it in Chrome at 1280x720 to see exactly what each scene looks like, including the b_rate animation, flow diagrams, and entrance animations. Use it as the visual reference.
