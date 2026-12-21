#!/usr/bin/env bash
# Deploy all contracts to Testnet and run the full demo sequence.
# Run once after `stellar contract build` succeeds.
#
# Usage: ./scripts/deploy.sh
#
# Requires: stellar CLI v30+, funded blend-cover-deployer key on testnet.

set -euo pipefail

NETWORK="testnet"
DEPLOYER="blend-cover-deployer"
WASM_DIR="target/wasm32-unknown-unknown/release"

# Existing Testnet USDC (blend-utils deployment)
USDC="CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU"

echo "=== Deploying blend-cover contracts to Testnet ==="
echo ""

# 1. Deploy demo pool
echo "[1/5] Deploying demo-pool..."
DEMO_POOL=$(stellar contract deploy \
  --network "$NETWORK" \
  --source-account "$DEPLOYER" \
  --wasm "$WASM_DIR/demo_pool.wasm" \
  2>&1 | grep -v "^ℹ" | head -1)
echo "  demo-pool: $DEMO_POOL"

# 2. Deploy market
echo "[2/5] Deploying market..."
MARKET=$(stellar contract deploy \
  --network "$NETWORK" \
  --source-account "$DEPLOYER" \
  --wasm "$WASM_DIR/market.wasm" \
  2>&1 | grep -v "^ℹ" | head -1)
echo "  market: $MARKET"

# 3. Deploy underwriting vault
echo "[3/5] Deploying underwriting-vault..."
UVAULT=$(stellar contract deploy \
  --network "$NETWORK" \
  --source-account "$DEPLOYER" \
  --wasm "$WASM_DIR/underwriting_vault.wasm" \
  2>&1 | grep -v "^ℹ" | head -1)
echo "  underwriting-vault: $UVAULT"

# 4. Deploy protected vault
echo "[4/5] Deploying protected-vault..."
PVAULT=$(stellar contract deploy \
  --network "$NETWORK" \
  --source-account "$DEPLOYER" \
  --wasm "$WASM_DIR/protected_vault.wasm" \
  2>&1 | grep -v "^ℹ" | head -1)
echo "  protected-vault: $PVAULT"

# 5. Deploy registry
echo "[5/5] Deploying registry..."
REGISTRY=$(stellar contract deploy \
  --network "$NETWORK" \
  --source-account "$DEPLOYER" \
  --wasm "$WASM_DIR/registry.wasm" \
  2>&1 | grep -v "^ℹ" | head -1)
echo "  registry: $REGISTRY"

DEPLOYER_ADDR=$(stellar keys address "$DEPLOYER")

echo ""
echo "=== Initializing contracts ==="

# Initialize demo pool
echo "[1] Initializing demo-pool..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes \
  --id "$DEMO_POOL" -- initialize \
  --admin "$DEPLOYER_ADDR" \
  --asset "$USDC" 2>&1 | grep -v "^ℹ"

# Initialize market (10 bps min loss threshold)
echo "[2] Initializing market..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes \
  --id "$MARKET" -- initialize \
  --pool "$DEMO_POOL" \
  --asset "$USDC" \
  --backstop "$DEMO_POOL" \
  --min_loss_bps 10 2>&1 | grep -v "^ℹ"

# Initialize underwriting vault
echo "[3] Initializing underwriting-vault..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes \
  --id "$UVAULT" -- initialize \
  --asset "$USDC" \
  --market "$MARKET" 2>&1 | grep -v "^ℹ"

# Initialize protected vault
echo "[4] Initializing protected-vault..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes \
  --id "$PVAULT" -- initialize \
  --asset "$USDC" \
  --market "$MARKET" \
  --blend_pool "$DEMO_POOL" \
  --uvault "$UVAULT" 2>&1 | grep -v "^ℹ"

# Wire protected vault to underwriting vault
echo "[5] Registering protected-vault in underwriting-vault..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes \
  --id "$UVAULT" -- set_protected_vault \
  --pv "$PVAULT" 2>&1 | grep -v "^ℹ"

# Register market in registry
echo "[6] Registering market..."
stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes \
  --id "$REGISTRY" -- initialize \
  --admin "$DEPLOYER_ADDR" 2>&1 | grep -v "^ℹ"

stellar contract invoke \
  --network "$NETWORK" --source-account "$DEPLOYER" --send=yes \
  --id "$REGISTRY" -- register_market \
  --entry "{\"pool\":\"$DEMO_POOL\",\"asset\":\"$USDC\",\"market\":\"$MARKET\",\"protected_vault\":\"$PVAULT\",\"underwriting_vault\":\"$UVAULT\"}" \
  2>&1 | grep -v "^ℹ"

echo ""
echo "=== Deployment complete ==="
echo ""
echo "Contract IDs:"
echo "  demo-pool:          $DEMO_POOL"
echo "  market:             $MARKET"
echo "  protected-vault:    $PVAULT"
echo "  underwriting-vault: $UVAULT"
echo "  registry:           $REGISTRY"
echo ""
echo "Save these IDs to .env.testnet"

cat > .env.testnet <<EOF
DEMO_POOL=$DEMO_POOL
MARKET=$MARKET
PVAULT=$PVAULT
UVAULT=$UVAULT
REGISTRY=$REGISTRY
USDC=$USDC
DEPLOYER=$DEPLOYER_ADDR
EOF

echo "Written to .env.testnet"
