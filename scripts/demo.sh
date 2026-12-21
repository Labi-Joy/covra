#!/usr/bin/env bash
# Run the full demo sequence: deposit, default, trigger, claim.
# Run after deploy.sh. Requires .env.testnet.
#
# Usage: ./scripts/demo.sh

set -euo pipefail

source .env.testnet

NETWORK="testnet"
DEPLOYER="blend-cover-deployer"
DEPLOYER_ADDR=$(stellar keys address blend-cover-deployer)

echo "=== Blend Cover Demo ==="
echo ""
echo "Pool (demo):  $DEMO_POOL"
echo "Market:       $MARKET"
echo "P-Vault:      $PVAULT"
echo "U-Vault:      $UVAULT"
echo "USDC:         $USDC"
echo ""

echo "[0] Reading initial b_rate from demo pool..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" \
  --id "$DEMO_POOL" -- get_b_rate 2>&1 | grep -v "^ℹ"

echo ""
echo "[1] Underwriter deposits 10,000 USDC..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes --inclusion-fee 100000 \
  --id "$UVAULT" -- deposit \
  --from "$DEPLOYER_ADDR" \
  --amount 100000000000 2>&1 | grep -v "^ℹ"

echo ""
echo "[2] Lender deposits 1,000 USDC with cover..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes --inclusion-fee 100000 \
  --id "$PVAULT" -- deposit \
  --from "$DEPLOYER_ADDR" \
  --amount 10000000000 2>&1 | grep -v "^ℹ"

echo ""
echo "[3] Poke market - checkpoint at current b_rate..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes --inclusion-fee 100000 \
  --id "$MARKET" -- poke 2>&1 | grep -v "^ℹ"

echo ""
echo "[4] Simulate a 50% default on the demo pool..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes --inclusion-fee 100000 \
  --id "$DEMO_POOL" -- simulate_default \
  --rate_drop 500000000000 2>&1 | grep -v "^ℹ"

echo ""
echo "[5] Read b_rate after default..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" \
  --id "$DEMO_POOL" -- get_b_rate 2>&1 | grep -v "^ℹ"

echo ""
echo "[6] Trigger market - detects b_rate drop, records loss event..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes --inclusion-fee 100000 \
  --id "$MARKET" -- trigger 2>&1 | grep -v "^ℹ"

echo ""
echo "[7] Market state after trigger..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" \
  --id "$MARKET" -- get_state 2>&1 | grep -v "^ℹ"

echo ""
echo "[8] Loss event 0..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" \
  --id "$MARKET" -- get_loss_event --index 0 2>&1 | grep -v "^ℹ"

echo ""
echo "[9] Process loss event in protected vault..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes --inclusion-fee 100000 \
  --id "$PVAULT" -- process_loss_event \
  --loss_index 0 2>&1 | grep -v "^ℹ"

echo ""
echo "[10] Lender claims payout..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes --inclusion-fee 1000000 \
  --id "$PVAULT" -- claim_payout \
  --to "$DEPLOYER_ADDR" 2>&1 | grep -v "^ℹ"

echo ""
echo "=== Demo complete ==="
echo "The payout arrived automatically from Blend's own accounting."
