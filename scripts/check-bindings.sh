#!/usr/bin/env bash
# Fail if committed TypeScript bindings do not match a fresh generation
# from the current contract wasm. Changing a contract signature without
# regenerating bindings must fail CI.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

./scripts/generate-bindings.sh

if ! git diff --quiet -- frontend/src/contracts; then
  echo "TypeScript bindings are out of date. Run ./scripts/generate-bindings.sh and commit the result." >&2
  git --no-pager diff --stat -- frontend/src/contracts >&2
  exit 1
fi

if [[ -n "$(git ls-files --others --exclude-standard -- frontend/src/contracts)" ]]; then
  echo "Untracked binding files found under frontend/src/contracts; add them to the commit." >&2
  git ls-files --others --exclude-standard -- frontend/src/contracts >&2
  exit 1
fi

echo "Bindings are up to date."
