#!/usr/bin/env bash
# Pokes every Covra market once. .github/workflows/keeper.yml already does this hourly through /api/poke;
# use this script to run your own keeper:
#
#   COVRA_KEEPER=<funded identity> ./scripts/keeper.sh
#
# A poke records that Blend's rate was healthy at that moment. Cover that finished its waiting period
# only counts for a loss recorded after a healthy poke, so a write-off that nobody saw for hours can
# never pay cover that was still waiting when it happened. Any wallet can poke; it costs a fraction of
# a cent in XLM and needs no permission.
set -euo pipefail
: "${COVRA_KEEPER:?set COVRA_KEEPER to a funded stellar identity}"
NETWORK="${COVRA_NETWORK:-testnet}"
D="$(dirname "$0")/../frontend/lib/deployment.json"
for kind in live drill; do
  MARKET=$(python3 -I -c "import json,sys;print(json.load(open(sys.argv[1])).get(sys.argv[2],{}).get('market',''))" "$D" "$kind")
  if [ -z "$MARKET" ]; then
    echo "skip $kind: not deployed"
    continue
  fi
  echo "poke $kind $MARKET"
  stellar contract invoke --network "$NETWORK" --source-account "$COVRA_KEEPER" --send=yes --id "$MARKET" -- poke
done
