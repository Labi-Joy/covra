#!/usr/bin/env bash
# Deploys Covra to Stellar Testnet with your own key.
#
#   COVRA_DEPLOYER=<stellar CLI identity> ./scripts/deploy.sh
#
# Two markets are deployed:
#   1. live   - on Blend's own Testnet pool (TestnetV2), USDC reserve. Deposits really go into Blend.
#   2. drill  - on Covra's drill pool, whose admin can create bad debt, so a payout can be shown on
#               Testnet. A real Blend default cannot be produced on Testnet (see README).
# Addresses are written to deployments/testnet.json, which the frontend reads.
set -euo pipefail

: "${COVRA_DEPLOYER:?set COVRA_DEPLOYER to a funded stellar CLI identity}"
NETWORK="${COVRA_NETWORK:-testnet}"
WASM="target/wasm32v1-none/release"
ADMIN=$(stellar keys address "$COVRA_DEPLOYER")

# Blend v2 on Testnet: https://github.com/blend-capital/blend-utils/blob/main/testnet.contracts.json
BLEND_POOL="CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF"
BLEND_BACKSTOP="CBDVWXT433PRVTUNM56C3JREF3HIZHRBA64NB2C3B2UNCKIS65ZYCLZA"
USDC="CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU"

MARKET_PARAMS='{"min_loss":"100000000","min_backstop_threshold":"12500000","max_backstop_queue":"3000000"}'
UNDERWRITING_PARAMS='{"cooldown":604800,"window":172800}'
# Live market uses the real 12-hour waiting period (anti-adverse-selection).
LIVE_PROTECTED_PARAMS='{"coverage_bps":"9000","waiting":43200,"max_epochs_ahead":8,"max_util":"8000000","curve":{"f0":"100","fk":"300","fmax":"2000","uk":"8000000"}}'
# Drill market uses waiting=0 so reviewers can test the full payout flow
# end-to-end in minutes instead of hours. The contract still ceils the cover
# start to the next full hour, so worst-case wait is ~60 minutes.
DRILL_PROTECTED_PARAMS='{"coverage_bps":"9000","waiting":0,"max_epochs_ahead":8,"max_util":"8000000","curve":{"f0":"100","fk":"300","fmax":"2000","uk":"8000000"}}'

stellar contract build

deploy() {
  local wasm="$1"; shift
  stellar contract deploy --network "$NETWORK" --source-account "$COVRA_DEPLOYER" --wasm "$WASM/$wasm.wasm" -- "$@"
}

invoke() {
  local id="$1"; shift
  stellar contract invoke --network "$NETWORK" --source-account "$COVRA_DEPLOYER" --send=yes --id "$id" -- "$@"
}

market_set() {
  local pool="$1" backstop="$2" pv_params="$3"
  local market uv pv
  market=$(deploy market --pool "$pool" --asset "$USDC" --backstop "$backstop" --params "$MARKET_PARAMS")
  uv=$(deploy underwriting_vault --admin "$ADMIN" --asset "$USDC" --market "$market" --params "$UNDERWRITING_PARAMS")
  pv=$(deploy protected_vault --admin "$ADMIN" --asset "$USDC" --market "$market" --pool "$pool" --underwriting "$uv" --params "$pv_params")
  invoke "$uv" set_protected_vault --protected "$pv" >/dev/null
  echo "$market $uv $pv"
}

echo "Live market on Blend TestnetV2"
read -r LIVE_MARKET LIVE_UV LIVE_PV <<<"$(market_set "$BLEND_POOL" "$BLEND_BACKSTOP" "$LIVE_PROTECTED_PARAMS")"

echo "Drill market on Covra's drill pool"
DRILL_POOL=$(deploy drill_pool --admin "$ADMIN" --asset "$USDC")
read -r DRILL_MARKET DRILL_UV DRILL_PV <<<"$(market_set "$DRILL_POOL" "$DRILL_POOL" "$DRILL_PROTECTED_PARAMS")"

REGISTRY=$(deploy registry --admin "$ADMIN")
entry() {
  printf '{"pool":"%s","asset":"%s","market":"%s","protected_vault":"%s","underwriting_vault":"%s","drill":%s}' "$@"
}
invoke "$REGISTRY" register_market --entry "$(entry "$BLEND_POOL" "$USDC" "$LIVE_MARKET" "$LIVE_PV" "$LIVE_UV" false)" >/dev/null
invoke "$REGISTRY" register_market --entry "$(entry "$DRILL_POOL" "$USDC" "$DRILL_MARKET" "$DRILL_PV" "$DRILL_UV" true)" >/dev/null

mkdir -p deployments
cat > deployments/testnet.json <<JSON
{
  "network": "testnet",
  "usdc": "$USDC",
  "registry": "$REGISTRY",
  "admin": "$ADMIN",
  "live": {
    "pool": "$BLEND_POOL",
    "backstop": "$BLEND_BACKSTOP",
    "market": "$LIVE_MARKET",
    "underwriting": "$LIVE_UV",
    "protected": "$LIVE_PV"
  },
  "drill": {
    "pool": "$DRILL_POOL",
    "backstop": "$DRILL_POOL",
    "market": "$DRILL_MARKET",
    "underwriting": "$DRILL_UV",
    "protected": "$DRILL_PV"
  }
}
JSON
cp deployments/testnet.json frontend/lib/deployment.json
echo "Wrote deployments/testnet.json and frontend/lib/deployment.json"
