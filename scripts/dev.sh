#!/usr/bin/env bash
# The whole app on a local Stellar network: no testnet, no funds, no accounts.
#
#   up       start the network, deploy and seed if needed, run the web app + API
#   network  start the network only
#   e2e      run the scripted user journey against a running `up`
#   down     delete the network and everything on it
#
# Usage: scripts/dev.sh [up|network|e2e|down]   (or: make dev, make network, ...)
# Env:   QUICKSTART_IMAGE (default stellar/quickstart:latest)
#        PORT             (default 3000)

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IMAGE="${QUICKSTART_IMAGE:-stellar/quickstart:latest}"
CONTAINER=nema-local
NODE_URL=http://localhost:8000
DEPLOYMENT="$ROOT/deployments/local.json"
LOCAL_ENV="$ROOT/deployments/local.env"
export PORT="${PORT:-3000}"

log() { printf '\n\033[1;34m▸ %s\033[0m\n' "$*"; }
die() {
  printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2
  exit 1
}
need() { command -v "$1" >/dev/null 2>&1 || die "$1 is not installed. $2"; }

rpc() {
  curl -s -m 5 -X POST "$NODE_URL/rpc" -H 'content-type: application/json' \
    -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"$1\"}" || true
}

network_is_up() { [[ "$(rpc getNetwork)" == *"Standalone Network ; February 2017"* ]]; }

# Friendbot starts last. Asked without an address it answers 400; before it is
# up, the proxy in front of it answers 502.
network_is_ready() {
  [[ "$(rpc getHealth)" == *'"healthy"'* ]] &&
    curl -sf -m 5 -o /dev/null "$NODE_URL/" &&
    [ "$(curl -s -m 5 -o /dev/null -w '%{http_code}' "$NODE_URL/friendbot")" = 400 ]
}

start_network() {
  if network_is_up; then
    log "Using the local network already running on $NODE_URL"
  else
    need docker "See https://docs.docker.com/get-docker/"
    docker info >/dev/null 2>&1 || die "Docker is installed but not running."
    if [ -z "$(docker ps -q --filter "name=^$CONTAINER\$")" ]; then
      log "Starting a local Stellar network ($IMAGE)"
      # A stopped container of ours holds nothing worth keeping.
      docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
      docker run -d --name "$CONTAINER" -p 127.0.0.1:8000:8000 "$IMAGE" --local >/dev/null ||
        die "Could not start the container. Is something else using port 8000?"
    fi
  fi

  for _ in $(seq 1 90); do
    if network_is_ready; then return; fi
    sleep 2
  done
  die "The local network was not ready after 3 minutes. See: docker logs $CONTAINER"
}

# A new container is an empty ledger, so an old record can point at nothing.
is_deployed() {
  [ -f "$LOCAL_ENV" ] && [ -f "$DEPLOYMENT" ] || return 1
  local vault
  vault=$(sed -n 's/.*"vault": "\(C[A-Z2-7]*\)".*/\1/p' "$DEPLOYMENT")
  stellar contract invoke --id "$vault" --source-account nema-local-admin --network local \
    -- total_assets >/dev/null 2>&1
}

load_env() {
  [ -f "$LOCAL_ENV" ] || die "Nothing is deployed locally yet. Run: make dev"
  set -a
  # shellcheck source=/dev/null
  . "$LOCAL_ENV"
  set +a
}

up() {
  need curl ""
  need stellar "See https://developers.stellar.org/docs/tools/cli/install-cli"
  need cargo "See https://rustup.rs"
  need npm "Install Node 22 or newer."
  start_network
  if is_deployed; then
    log "Using the contracts in deployments/local.json (make deploy replaces them)"
  else
    "$ROOT/scripts/deploy-local.sh"
  fi

  load_env
  cd "$ROOT/frontend"
  if [ ! -d node_modules ]; then
    log "Installing the web app's dependencies"
    npm ci
  fi
  log "Starting the web app and API on http://localhost:$PORT"
  exec npm run dev
}

case "${1:-up}" in
  up) up ;;
  network)
    start_network
    log "Ready on $NODE_URL"
    ;;
  e2e)
    load_env
    cd "$ROOT/frontend"
    API_URL="http://localhost:$PORT" npm run e2e
    ;;
  down)
    docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
    rm -f "$LOCAL_ENV" "$DEPLOYMENT"
    log "Local network removed"
    ;;
  *) die "Unknown command: $1" ;;
esac
