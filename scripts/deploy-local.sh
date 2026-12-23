#!/usr/bin/env bash
# Deploys the full Nema stack to the local network on http://localhost:8000 and
# seeds it. Writes deployments/local.json and deployments/local.env, both
# ignored by git. `make dev` calls this when the network has no deployment yet.
#
# Usage: scripts/deploy-local.sh   (or: make deploy)

set -euo pipefail
NETWORK=local exec "$(dirname "$0")/deploy-testnet.sh"
