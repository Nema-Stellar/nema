#!/usr/bin/env bash
# Build the Soroban contracts and regenerate TypeScript bindings under
# frontend/src/contracts. The output is committed so CI can prove it still
# matches the wasm without hand-maintaining call encodings.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
wasm_dir="$root/contracts/target/wasm32v1-none/release"
out_dir="$root/frontend/src/contracts"

cd "$root/contracts"
stellar contract build

mkdir -p "$out_dir"

generate() {
  local wasm="$1"
  local name="$2"
  local dest="$out_dir/$name"
  if [[ ! -f "$wasm_dir/$wasm" ]]; then
    echo "Missing wasm: $wasm_dir/$wasm" >&2
    exit 1
  fi
  stellar contract bindings typescript \
    --wasm "$wasm_dir/$wasm" \
    --output-dir "$dest" \
    --overwrite
  # Consume TypeScript source directly (Next.js / tsx); skip a separate tsc step.
  python3 - "$dest/package.json" <<'PY'
import json, sys
path = sys.argv[1]
with open(path) as f:
    pkg = json.load(f)
pkg["type"] = "module"
pkg["exports"] = "./src/index.ts"
pkg["types"] = "./src/index.ts"
pkg.pop("typings", None)
# Align with the app's stellar-sdk major so the Client types resolve once.
pkg["dependencies"]["@stellar/stellar-sdk"] = "^17.3.0"
with open(path, "w") as f:
    json.dump(pkg, f, indent=2)
    f.write("\n")
PY
}

generate nema_vault.wasm vault
generate nema_strategy_xoxno.wasm strategy-xoxno
generate nema_mock_lending.wasm mock-lending
generate nema_mock_oracle.wasm mock-oracle

echo "Bindings written to $out_dir"
