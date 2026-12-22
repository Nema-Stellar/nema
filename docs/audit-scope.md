# Audit scope

Preparation package for an external review of the Nema contracts.
Commit under review:

```
650b52eafb35d20db0948eaa530d4c0dd5d9f9d2
```

That commit is `main` at the time this document was written
(`feat(frontend): add Playwright browser e2e with mocked wallet (#47)`).
If the review is of a later commit, replace this hash and re-read
`docs/threat-model.md` against that tree.

Contracts are unaudited. This file does not claim otherwise.

## In scope

| Path | Contract | Role |
|---|---|---|
| `contracts/vault` | `NemaVault` | Deposits, withdrawals, share math, fees, caps, timelock, pause, peg guard, TTL bump |
| `contracts/strategy-xoxno` | `XoxnoStrategy` | XOXNO adapter; only the vault may move funds |
| `contracts/strategy-aquarius` | Aquarius adapter | Single-sided USDT0 LP entry and exit; conservative `balance()` |
| `contracts/interfaces` | Shared traits | `Strategy`, XOXNO controller client, Aquarius pool client, SEP-40 client |
| `contracts/mock-lending` | Test double | XOXNO-compatible controller used on testnet |
| `contracts/mock-aquarius` | Test double | Constant-product pool used on testnet |
| `contracts/mock-oracle` | Test double | SEP-40 feed used on testnet |
| `contracts/integration-tests` | Tests | Vault + adapters + mocks with wallet auth trees |

## Out of scope

- `frontend/`, `backend/`, `sdk/`, and Supabase migrations, except as
  context for how the keeper calls permissionless vault functions.
- Live XOXNO, Aquarius, USDT0, and the production SEP-40 feed. Those
  systems are dependencies, not this codebase.
- Mainnet deployment procedure (issue #14 is still open). Testnet deploy
  is `scripts/deploy-testnet.sh`.

## Build and test

Prerequisites: Rust with the `wasm32v1-none` target, Stellar CLI (CI pins
`30.1.0`), Node 20 or newer if you also run the apps.

```bash
cd contracts
cargo fmt --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked
stellar contract build --locked
```

Release Wasm is written under
`contracts/target/wasm32v1-none/release/`. CI fails a module larger than
131072 bytes.

`contracts/Cargo.toml` sets `overflow-checks = true` on the release
profile.

There is no `cargo fuzz` target and no proptest suite. Issue
[#7](https://github.com/Nema-Stellar/nema/issues/7) tracks that work.

## Known issues and review notes

1. **Unaudited.** No third-party audit has been completed.
2. **Property tests are missing.** `math.rs` is covered by example tests
   only. See the invariant table in `docs/threat-model.md`.
3. **TTL archival is untested on chain.** Instance TTL is extended in
   code; no test expires it.
4. **Admin fund-drain is argued from missing entry points**, not from a
   negative test that attempts a transfer.
5. **One oracle.** The peg guard trusts a single SEP-40 feed. A healthy
   but false price inside the band is not detected.
6. **Strategy `balance()` is trusted when the call succeeds.** Impairment
   handling triggers when the call fails.
7. **Testnet is not mainnet.** Testnet uses mock USDT0, MockLending, and
   MockAquarius. The production adapters are in tree; the live protocol
   addresses are not what the default testnet record points at.
8. **nUSDT0 mint authority** depends on deploy-time Stellar operations
   (`set_admin` to the vault, issuer master weight 0), which contract
   unit tests do not replay.
9. **Fee recipient and admin** are whatever the constructor stored. A
   compromised admin can change the fee recipient through `update_config`.
10. **Test count.** `cargo test --locked` on this commit runs 51 tests
    (34 vault, 6 Aquarius adapter, 6 Aquarius integration, 5 XOXNO
    integration). Mock crates and `strategy-xoxno` contribute no unit
    tests of their own.

## Suggested review order

1. `contracts/vault/src/math.rs` and `deposit` / `withdraw` / `accrue`.
2. Admin surface in `contracts/vault/src/lib.rs` (`require_admin` paths).
3. `contracts/vault/src/guard.rs`.
4. Strategy adapters and the `Strategy` trait: auth, `balance()`, and
   withdraw shortfalls.
5. Integration tests in `contracts/integration-tests/tests/`.
6. `docs/threat-model.md` against the tests named there. If a scenario
   says it is untested, that statement is intentional.
