#!/usr/bin/env bash
# Runs the drill market's full cycle on Testnet and prints each transaction hash:
# underwriter deposit, protected deposit, waiting period, bad debt, trigger, payout, claim.
#
#   COVRA_DEPLOYER=<admin identity> COVRA_UNDERWRITER=<identity> COVRA_LENDER=<identity> ./scripts/demo.sh
#
# Each identity needs Testnet XLM (Friendbot) and Blend's test USDC (https://testnet.blend.capital faucet).
# The lender's cover starts 12 hours after the deposit; run the script with STEP=deposit first, then
# STEP=loss at least 12 hours later.
set -euo pipefail
: "${COVRA_DEPLOYER:?}" "${COVRA_UNDERWRITER:?}" "${COVRA_LENDER:?}"
NETWORK="${COVRA_NETWORK:-testnet}"
D=deployments/testnet.json
get() { python3 -c "import json,sys;print(json.load(open('$D'))$1)"; }
POOL=$(get "['drill']['pool']"); MARKET=$(get "['drill']['market']"); UV=$(get "['drill']['underwriting']"); PV=$(get "['drill']['protected']")
run() { local who="$1"; shift; stellar contract invoke --network "$NETWORK" --source-account "$who" --send=yes "$@"; }
EPOCH=$(( $(date +%s) / 604800 ))

case "${STEP:-deposit}" in
  deposit)
    run "$COVRA_UNDERWRITER" --id "$UV" -- deposit --from "$(stellar keys address "$COVRA_UNDERWRITER")" --amount 1000000000
    run "$COVRA_LENDER" --id "$PV" -- deposit --from "$(stellar keys address "$COVRA_LENDER")" --amount 500000000 --through_epoch $((EPOCH + 2))
    echo "Cover starts in 12 hours. Then run STEP=loss."
    ;;
  loss)
    run "$COVRA_DEPLOYER" --id "$POOL" -- drill_bad_debt --amount 100000000
    run "$COVRA_DEPLOYER" --id "$MARKET" -- trigger
    run "$COVRA_DEPLOYER" --id "$PV" -- process_losses
    run "$COVRA_LENDER" --id "$PV" -- claim --owner "$(stellar keys address "$COVRA_LENDER")"
    ;;
esac
