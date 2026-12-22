#!/usr/bin/env bash
# Build the Soroban contracts and regenerate TypeScript bindings under
# frontend/src/contracts. The output is committed so CI can prove it still
# matches the wasm without hand-maintaining call encodings.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
wasm_dir="$root/contracts/target/wasm32v1-none/release"
out_dir="$root/frontend/src/contracts"

# wasm32v1-none needs a current stable toolchain; older default rustc cannot target it.
if ! rustup target list --installed 2>/dev/null | grep -qx wasm32v1-none; then
  export RUSTUP_TOOLCHAIN="${RUSTUP_TOOLCHAIN:-stable}"
fi

cd "$root/contracts"
stellar contract build --locked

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
  # Keep generated clients compatible with backend verbatimModuleSyntax.
  python3 - "$dest/src/index.ts" <<'PY'
from pathlib import Path
import sys
path = Path(sys.argv[1])
text = path.read_text()
old = """import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from \"@stellar/stellar-sdk/contract\";
"""
new = """import {
  AssembledTransaction,
  Client as ContractClient,
  Spec as ContractSpec,
} from \"@stellar/stellar-sdk/contract\";
import type {
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
} from \"@stellar/stellar-sdk/contract\";
"""
if old not in text:
    raise SystemExit(f"unexpected generated imports in {path}")
path.write_text(text.replace(old, new, 1))
PY
}

generate nema_vault.wasm vault
generate nema_strategy_xoxno.wasm strategy-xoxno
generate nema_strategy_aquarius.wasm strategy-aquarius
generate nema_mock_lending.wasm mock-lending
generate nema_mock_oracle.wasm mock-oracle
generate nema_mock_aquarius.wasm mock-aquarius

echo "Bindings written to $out_dir"
