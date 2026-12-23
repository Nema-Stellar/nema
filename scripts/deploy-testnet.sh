#!/usr/bin/env bash
# Deploys the full Nema stack to Stellar testnet and writes the addresses to
# deployments/testnet.json (read by the backend and frontend).
# scripts/deploy-local.sh runs this same script against a local network.
#
#   - mock USDT0     classic asset + SAC; USDT0 does not exist on testnet
#   - nUSDT0         classic asset + SAC; SAC admin handed to the vault,
#                    issuer master key then disabled so nothing else can mint
#   - mock lending   XOXNO-compatible controller (until XOXNO testnet is known)
#   - mock oracle    SEP-40 feed (until RedStone's testnet feed is known)
#   - mock Aquarius  constant-product USDT0/USDC pool (same surface as Aquarius)
#   - vault          + XOXNO and Aquarius strategies, activated after the timelock
#
# Every run creates fresh issuers, so it can be re-run for a clean deployment.
#
# Usage: scripts/deploy-testnet.sh
# The backend only receives the keeper key (permissionless vault calls and the
# mock oracle) and the mock USDT0 issuer key (faucet). The admin key stays here.
#
# Env:   MOCK_APR_BPS (default 76 = 0.76%, XOXNO's measured mainnet rate)
#        STRATEGY_TIMELOCK (default 30 seconds, 5 locally; mainnet should use days)

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NETWORK="${NETWORK:-testnet}"
case "$NETWORK" in
  testnet)
    RPC_URL="https://soroban-testnet.stellar.org"
    HORIZON_URL="https://horizon-testnet.stellar.org"
    PASSPHRASE="Test SDF Network ; September 2015"
    KEYS=nema
    ;;
  local)
    RPC_URL="http://localhost:8000/rpc"
    HORIZON_URL="http://localhost:8000"
    PASSPHRASE="Standalone Network ; February 2017"
    KEYS=nema-local # never the keys that hold a testnet deployment
    STRATEGY_TIMELOCK="${STRATEGY_TIMELOCK:-5}"
    ;;
  *)
    echo "NETWORK must be testnet or local: these are mock assets with no value." >&2
    exit 1
    ;;
esac
MOCK_APR_BPS="${MOCK_APR_BPS:-76}"
STRATEGY_TIMELOCK="${STRATEGY_TIMELOCK:-30}"
FEE_BPS=1000       # 10% of profit
BUFFER_BPS=500     # 5% kept idle for instant withdrawals
TARGET_BPS=5500    # XOXNO share of TVL
AQUA_TARGET_BPS=4000
AQUA_SLIPPAGE_BPS=100
POOL_FEE=10        # 0.10%, matching the live Aquarius USDT0/USDC pool
HUB_ID=1
SPOKE_ID=1
RUN_ID="$(date +%s)"
WASM_DIR="$ROOT/contracts/target/wasm32v1-none/release"
UNIT=10000000      # 1 token = 10^7 stroops

log() { printf '\n\033[1;34m▸ %s\033[0m\n' "$*"; }

key() {
  local name="$1"
  if ! stellar keys address "$name" >/dev/null 2>&1; then
    stellar keys generate "$name" --network "$NETWORK" --fund >/dev/null
  else
    stellar keys fund "$name" --network "$NETWORK" >/dev/null 2>&1 || true
  fi
  stellar keys address "$name"
}

invoke() {
  local id="$1" source="$2"
  shift 2
  stellar contract invoke --id "$id" --source-account "$source" --network "$NETWORK" -- "$@"
}

log "Building contracts"
(cd "$ROOT/contracts" && stellar contract build >/dev/null)

log "Preparing accounts"
ADMIN_ADDR=$(key "$KEYS-admin")
KEEPER_ADDR=$(key "$KEYS-keeper")
USDT0_ISSUER=$(key "$KEYS-usdt0-issuer-$RUN_ID")
NUSDT0_ISSUER=$(key "$KEYS-nusdt0-issuer-$RUN_ID")
USDC_ISSUER=$(key "$KEYS-usdc-issuer-$RUN_ID")
echo "admin  $ADMIN_ADDR"
echo "keeper $KEEPER_ADDR"

USDT0_ASSET="USDT0:$USDT0_ISSUER"
NUSDT0_ASSET="nUSDT0:$NUSDT0_ISSUER"
USDC_ASSET="USDC:$USDC_ISSUER"

log "Deploying asset contracts (mock USDT0, mock USDC, nUSDT0)"
USDT0_SAC=$(stellar contract asset deploy --asset "$USDT0_ASSET" --source-account "$KEYS-usdt0-issuer-$RUN_ID" --network "$NETWORK")
USDC_SAC=$(stellar contract asset deploy --asset "$USDC_ASSET" --source-account "$KEYS-usdc-issuer-$RUN_ID" --network "$NETWORK")
NUSDT0_SAC=$(stellar contract asset deploy --asset "$NUSDT0_ASSET" --source-account "$KEYS-nusdt0-issuer-$RUN_ID" --network "$NETWORK")
echo "USDT0  $USDT0_SAC"
echo "USDC   $USDC_SAC"
echo "nUSDT0 $NUSDT0_SAC"

log "Deploying mock lending (XOXNO-compatible, ${MOCK_APR_BPS} bps APR)"
LENDING=$(stellar contract deploy --wasm "$WASM_DIR/nema_mock_lending.wasm" --source-account "$KEYS-admin" --network "$NETWORK" \
  -- --admin "$ADMIN_ADDR" --hub_id "$HUB_ID" --asset "$USDT0_SAC" --rate_bps "$MOCK_APR_BPS")
echo "lending $LENDING"
# Interest reserve: the mock has no borrowers, so the reserve pays the yield.
invoke "$USDT0_SAC" "$KEYS-usdt0-issuer-$RUN_ID" mint --to "$LENDING" --amount $((1000000 * UNIT)) >/dev/null

log "Deploying mock SEP-40 oracle"
ORACLE=$(stellar contract deploy --wasm "$WASM_DIR/nema_mock_oracle.wasm" --source-account "$KEYS-admin" --network "$NETWORK" \
  -- --admin "$KEEPER_ADDR" --decimals 8)
invoke "$ORACLE" "$KEYS-keeper" set_price --asset '{"Other":"USDT0"}' --price 100000000 >/dev/null
echo "oracle $ORACLE"

log "Deploying vault"
VAULT=$(stellar contract deploy --wasm "$WASM_DIR/nema_vault.wasm" --source-account "$KEYS-admin" --network "$NETWORK" \
  -- --admin "$ADMIN_ADDR" --asset "$USDT0_SAC" --share_token "$NUSDT0_SAC" --fee_recipient "$ADMIN_ADDR" \
     --fee_bps "$FEE_BPS" --buffer_bps "$BUFFER_BPS" --strategy_timelock "$STRATEGY_TIMELOCK")
echo "vault $VAULT"

log "Handing nUSDT0 minting to the vault and locking the issuer"
invoke "$NUSDT0_SAC" "$KEYS-nusdt0-issuer-$RUN_ID" set_admin --new_admin "$VAULT" >/dev/null
stellar tx new set-options --source-account "$KEYS-nusdt0-issuer-$RUN_ID" --master-weight 0 --network "$NETWORK" >/dev/null
echo "nUSDT0 admin = vault, issuer master weight = 0"

log "Deploying mock Aquarius pool (USDT0/USDC, fee ${POOL_FEE})"
POOL=$(stellar contract deploy --wasm "$WASM_DIR/nema_mock_aquarius.wasm" --source-account "$KEYS-admin" --network "$NETWORK" \
  -- --admin "$ADMIN_ADDR" --token_a "$USDT0_SAC" --token_b "$USDC_SAC" --fee_fraction "$POOL_FEE")
echo "pool $POOL"
# Seed deep external liquidity so the strategy is a minority LP.
stellar tx new change-trust --source-account "$KEYS-admin" --line "$USDT0_ASSET" --network "$NETWORK" >/dev/null
stellar tx new change-trust --source-account "$KEYS-admin" --line "$USDC_ASSET" --network "$NETWORK" >/dev/null
stellar tx new payment --source-account "$KEYS-usdt0-issuer-$RUN_ID" --destination "$ADMIN_ADDR" \
  --asset "$USDT0_ASSET" --amount $((500000 * UNIT)) --network "$NETWORK" >/dev/null
stellar tx new payment --source-account "$KEYS-usdc-issuer-$RUN_ID" --destination "$ADMIN_ADDR" \
  --asset "$USDC_ASSET" --amount $((500000 * UNIT)) --network "$NETWORK" >/dev/null
invoke "$POOL" "$KEYS-admin" deposit --user "$ADMIN_ADDR" --desired_amounts "[\"$((500000 * UNIT))\", \"$((500000 * UNIT))\"]" --min_shares 0 >/dev/null

log "Deploying XOXNO strategy"
STRATEGY=$(stellar contract deploy --wasm "$WASM_DIR/nema_strategy_xoxno.wasm" --source-account "$KEYS-admin" --network "$NETWORK" \
  -- --vault "$VAULT" --asset "$USDT0_SAC" --controller "$LENDING" --hub_id "$HUB_ID" --spoke_id "$SPOKE_ID")
echo "strategy $STRATEGY"

log "Deploying Aquarius strategy"
AQUA_STRATEGY=$(stellar contract deploy --wasm "$WASM_DIR/nema_strategy_aquarius.wasm" --source-account "$KEYS-admin" --network "$NETWORK" \
  -- --vault "$VAULT" --asset "$USDT0_SAC" --pool "$POOL" --max_slippage_bps "$AQUA_SLIPPAGE_BPS")
echo "aquarius strategy $AQUA_STRATEGY"

log "Proposing strategies (timelock ${STRATEGY_TIMELOCK}s)"
invoke "$VAULT" "$KEYS-admin" propose_strategy --strategy "$STRATEGY" --cap_bps 10000 >/dev/null
invoke "$VAULT" "$KEYS-admin" propose_strategy --strategy "$AQUA_STRATEGY" --cap_bps 10000 >/dev/null
sleep $((STRATEGY_TIMELOCK + 6))
invoke "$VAULT" "$KEYS-admin" activate_strategy --strategy "$STRATEGY" >/dev/null
invoke "$VAULT" "$KEYS-admin" activate_strategy --strategy "$AQUA_STRATEGY" >/dev/null
invoke "$VAULT" "$KEYS-admin" set_allocation --strategy "$STRATEGY" --target_bps "$TARGET_BPS" >/dev/null
invoke "$VAULT" "$KEYS-admin" set_allocation --strategy "$AQUA_STRATEGY" --target_bps "$AQUA_TARGET_BPS" >/dev/null

log "Enabling peg guard (1% band, 1 day max age)"
invoke "$VAULT" "$KEYS-admin" set_guard --config \
  "{\"oracle\":\"$ORACLE\",\"asset\":{\"Other\":\"USDT0\"},\"max_depeg_bps\":100,\"max_age\":86400}" >/dev/null

log "Seeding the vault (first deposit locks the dead shares)"
stellar tx new change-trust --source-account "$KEYS-admin" --line "$USDT0_ASSET" --network "$NETWORK" >/dev/null
stellar tx new change-trust --source-account "$KEYS-admin" --line "$NUSDT0_ASSET" --network "$NETWORK" >/dev/null
stellar tx new payment --source-account "$KEYS-usdt0-issuer-$RUN_ID" --destination "$ADMIN_ADDR" \
  --asset "$USDT0_ASSET" --amount $((10000 * UNIT)) --network "$NETWORK" >/dev/null
invoke "$VAULT" "$KEYS-admin" deposit --from "$ADMIN_ADDR" --assets $((100 * UNIT)) --min_shares 0 >/dev/null
invoke "$VAULT" "$KEYS-keeper" rebalance --strategy "$STRATEGY" >/dev/null
invoke "$VAULT" "$KEYS-keeper" rebalance --strategy "$AQUA_STRATEGY" >/dev/null
echo "seeded 100 USDT0, total assets: $(invoke "$VAULT" "$KEYS-keeper" total_assets 2>/dev/null)"

if [ "$NETWORK" = local ]; then
  # Testnet has visitors. Locally, one depositor gives the app a position,
  # a deposit and a withdrawal to show.
  log "Seeding a demo depositor"
  DEMO_ADDR=$(key "$KEYS-demo")
  for asset in "$USDT0_ASSET" "$NUSDT0_ASSET"; do
    stellar tx new change-trust --source-account "$KEYS-demo" --line "$asset" --network "$NETWORK" >/dev/null
  done
  stellar tx new payment --source-account "$KEYS-usdt0-issuer-$RUN_ID" --destination "$DEMO_ADDR" \
    --asset "$USDT0_ASSET" --amount $((5000 * UNIT)) --network "$NETWORK" >/dev/null
  invoke "$VAULT" "$KEYS-demo" deposit --from "$DEMO_ADDR" --assets $((1000 * UNIT)) --min_shares 0 >/dev/null
  invoke "$VAULT" "$KEYS-demo" withdraw --from "$DEMO_ADDR" --shares $((200 * UNIT)) --min_assets 0 >/dev/null
  echo "$DEMO_ADDR deposited 1,000 USDT0 and returned 200 nUSDT0"
fi

DEPLOYMENT="$ROOT/deployments/$NETWORK.json"
log "Writing deployments/$NETWORK.json"
mkdir -p "$ROOT/deployments"
cat > "$DEPLOYMENT" <<EOF
{
  "network": "$NETWORK",
  "rpcUrl": "$RPC_URL",
  "horizonUrl": "$HORIZON_URL",
  "networkPassphrase": "$PASSPHRASE",
  "deployedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "admin": "$ADMIN_ADDR",
  "assets": {
    "usdt0": { "code": "USDT0", "issuer": "$USDT0_ISSUER", "contract": "$USDT0_SAC", "mock": true },
    "nusdt0": { "code": "nUSDT0", "issuer": "$NUSDT0_ISSUER", "contract": "$NUSDT0_SAC" },
    "usdc": { "code": "USDC", "issuer": "$USDC_ISSUER", "contract": "$USDC_SAC", "mock": true }
  },
  "contracts": {
    "vault": "$VAULT",
    "strategyXoxno": "$STRATEGY",
    "strategyAquarius": "$AQUA_STRATEGY",
    "aquariusPool": "$POOL",
    "lending": "$LENDING",
    "oracle": "$ORACLE"
  },
  "lending": { "mock": true, "hubId": $HUB_ID, "spokeId": $SPOKE_ID, "aprBps": $MOCK_APR_BPS },
  "vault": { "feeBps": $FEE_BPS, "bufferBps": $BUFFER_BPS, "targetBps": $TARGET_BPS, "aquariusTargetBps": $AQUA_TARGET_BPS }
}
EOF

KEEPER_SECRET=$(stellar keys show "$KEYS-keeper")
FAUCET_ISSUER_SECRET=$(stellar keys show "$KEYS-usdt0-issuer-$RUN_ID")

if [ "$NETWORK" = local ]; then
  # Kept out of backend/.env and frontend/.env.local, so a contributor's testnet
  # settings survive. scripts/dev.sh exports these instead.
  (
    umask 077
    cat > "$ROOT/deployments/local.env" <<EOF
NEMA_NETWORK=local
NEMA_LOCAL_DEPLOYMENT_JSON='$(tr -d '\n' < "$DEPLOYMENT")'
KEEPER_SECRET=$KEEPER_SECRET
FAUCET_ISSUER_SECRET=$FAUCET_ISSUER_SECRET
EOF
  )
else
  mkdir -p "$ROOT/frontend/src/config"
  cp "$DEPLOYMENT" "$ROOT/frontend/src/config/testnet.json"

  ENV_FILE="$ROOT/backend/.env"
  touch "$ENV_FILE"
  set_env() {
    local k="$1" v="$2"
    grep -v "^$k=" "$ENV_FILE" > "$ENV_FILE.tmp" || true
    mv "$ENV_FILE.tmp" "$ENV_FILE"
    echo "$k=$v" >> "$ENV_FILE"
  }
  set_env KEEPER_SECRET "$KEEPER_SECRET"
  set_env FAUCET_ISSUER_SECRET "$FAUCET_ISSUER_SECRET"
fi

log "Done"
cat "$DEPLOYMENT"
