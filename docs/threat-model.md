# Threat model

This document describes who can act on the Nema vault, what the contracts
trust, which attacks the code is built to resist, and which tests actually
cover each scenario. It is written against commit
`650b52eafb35d20db0948eaa530d4c0dd5d9f9d2` (`main`).

Contracts are **unaudited**. A gap listed here is a gap; it is not implied
coverage.

## Actors

| Actor | Who | What they can do |
|---|---|---|
| User | Any Stellar account that holds USDT0 or nUSDT0 | `deposit` and `withdraw` after `require_auth`. Anyone can also call the permissionless entry points. |
| Admin | The vault admin address (intended to be a multisig) | Pause deposits, propose / activate / cancel / remove strategies, set allocation targets, lower caps, configure the peg guard, change fee / buffer / fee recipient within bounds, propose a new admin. Cannot call a function that pays user assets to an arbitrary address. |
| Keeper | Any caller. The deployed keeper key has no extra vault privilege. | `harvest`, `rebalance`, `claim_fees`, `extend_ttl`, `report_unavailable`, `restore_strategy`. Off-chain, the keeper process also bumps contract TTL and drives the mock oracle on testnet. |
| Strategy | A contract that implements `Strategy` and is bound to this vault and asset | Receives USDT0 from the vault on `rebalance` and returns it on `withdraw`. Only the vault may move strategy funds (`deposit` / `withdraw` on the adapter require vault auth). |
| Oracle | A SEP-40 price feed configured by the admin | Supplies `lastprice` and `decimals` for the peg guard. A missing, stale, future-dated, or off-peg price trips the guard. |
| External protocol | XOXNO lending controller, Aquarius pool, and the testnet mocks that stand in for them | Holds supplied or LP assets. Can pause, return less than expected, or stop answering. The vault treats a strategy that fails `balance` as impaired. |

The nUSDT0 Stellar Asset Contract is a related trust root: its admin is the
vault after deployment, and the issuer master weight is set to 0 in
`scripts/deploy-testnet.sh`. There is no contract unit test that re-checks
those Stellar account settings.

## Trust assumptions

1. **The admin key is not a custodian, but it is powerful.** A stolen admin
   key can pause deposits, point the peg guard at a hostile oracle, add a
   strategy after the timelock, and lower caps. It still cannot withdraw a
   user's nUSDT0 or send vault USDT0 to an arbitrary address, because no such
   entry point exists. Users can exit while those admin actions are pending
   or after a pause.
2. **Strategy adapters only move funds when the vault authorizes them.**
   This holds only if the deployed adapter is the one the vault bound, and
   the external protocol honors the adapter's calls.
3. **The oracle is honest enough for a coarse peg check.** The guard reads
   one SEP-40 feed. It does not prove the price, and it does not gate
   withdrawals.
4. **Share math uses checked `i128` arithmetic with `overflow-checks` in
   release.** Amounts outside that range fail instead of wrapping.
5. **Soroban keeps contract instance storage alive only while TTL is
   extended.** Every vault call extends instance TTL, and `extend_ttl` is
   permissionless. If TTL still expires, the instance is archived until
   someone restores it. User funds are not deleted by archival, but the
   vault cannot be called until restore.
6. **The frontend, API, indexer, and keeper cannot sign for users.** They
   can be wrong or down. They are outside the on-chain trust boundary.

## Attack scenarios

### Share inflation (first depositor / donation)

**Idea.** The first depositor mints a tiny number of shares, then donates
USDT0 to the vault so the next depositor's shares round down to zero or to
a loss.

**Mitigation in code.** `contracts/vault/src/math.rs` prices shares with a
virtual offset of 1 share and 1 asset. On the first deposit,
`contracts/vault/src/lib.rs` mints `LOCKED_SHARES` (1,000) to the vault
itself and requires the deposit to be larger than that lock. Conversions
round down via `mul_div_floor`.

**Tests.**

- `inflation_attack_is_unprofitable` in `contracts/vault/src/test.rs`
- `first_deposit_locks_shares_and_mints_one_to_one`
- `first_deposit_must_exceed_locked_shares`
- `round_trip_never_returns_more_than_deposited`

**Not covered.** Issue [#7](https://github.com/Nema-Stellar/nema/issues/7)
asks for property / fuzz tests of this math. Those tests are not in the
tree yet. The inflation case above is one worked example, not a search
over the input space.

### Oracle manipulation

**Idea.** A bad or manipulated price makes the vault mis-value assets, or
a stale price is treated as healthy, so deposits continue during a depeg.

**Mitigation in code.** `contracts/vault/src/guard.rs` trips on a missing
price, a timestamp in the future, a price older than `max_age`, oracle
decimals above 18, or a deviation beyond `max_depeg_bps`. A tripped guard
blocks `deposit` and makes `rebalance` pull strategy funds back.
`withdraw` does not consult the guard. The guard does **not** change share
pricing: deposits and withdrawals use vault `total_assets`, not the oracle
price.

Aquarius `balance()` is a separate oracle-like input: the adapter reports a
conservative value so a dislocated pool cannot inflate `total_assets`.

**Tests.**

- `guard_blocks_deposits_on_depeg_and_unwinds_strategies`
- `guard_treats_stale_price_as_tripped`
- `guard_config_is_validated`
- `manipulated_pool_price_cannot_over_report_balance` in
  `contracts/strategy-aquarius/src/test.rs`
- `pool_imbalance_does_not_over_report_aquarius_balance` in
  `contracts/integration-tests/tests/aquarius.rs`

**Not covered.** There is no test that a malicious oracle reporting a
healthy price during a real depeg is detected. The vault trusts the
configured feed inside the configured band. A second feed is issue #6 and
is not implemented. Share price is not tested against an oracle mark.

### Strategy loss

**Idea.** The lending market or LP loses value, returns less than the vault
accounted for, or stops answering, trapping withdrawals or letting new
depositors buy shares against inflated assets.

**Mitigation in code.** `total_assets` sums idle USDT0 and each strategy
`balance()`. If a strategy call fails, anyone can `report_unavailable`;
the strategy is then valued at zero and skipped, deposits stop, and
withdrawals of the cash the vault still holds continue.
`restore_strategy` puts it back when `balance()` works again. Loss below
the high-water mark does not mint a fee. Harvest charges a fee only on
profit above that mark.

**Tests.**

- `losses_are_not_charged_until_high_water_is_regained`
- `unavailable_strategy_can_be_reported_and_withdrawals_reopen`
- `healthy_strategy_cannot_be_reported`
- `restored_strategy_counts_again_and_recovery_is_not_charged`
- `rebalance_refuses_an_impaired_strategy`
- `admin_can_drop_an_impaired_strategy_without_moving_funds`
- `withdrawal_sources_skip_an_impaired_strategy`
- `impaired_aquarius_keeps_withdrawals_open`
- `vault_withdraw_fails_when_aquarius_cannot_exit`
- `tight_slippage_rejects_a_dislocated_entry`
- `yield_raises_share_price_and_charges_fee_on_profit_only`

**Not covered.** There is no test of a strategy that reports a **too high**
`balance()` and stays "healthy". Impairment is detected when the call
fails, not when the number is merely wrong. XOXNO `balance()` trusts the
controller's collateral reading.

### TTL expiry

**Idea.** Nobody extends instance TTL, the vault is archived, and users
cannot withdraw until the instance is restored.

**Mitigation in code.** `storage::extend_instance` runs on every mutating
vault entry point, including `deposit`, `withdraw`, `harvest`,
`rebalance`, and admin calls. `extend_ttl` is permissionless. The keeper
also extends TTL for the vault and related contracts
(`frontend/src/server/keepalive.ts`, `backend/src/keeper`). Keeper health
alerts when ledgers-left falls under a threshold.

**Tests.**

- `frontend/src/server/keeper-health.test.ts` — `alerts before expiry, not after or when healthy`
- `frontend/src/server/keeper.test.ts` — `runs keepalive (TTL), harvest and rebalance in that order`

**Not covered.** No Soroban test advances the ledger past instance TTL and
asserts archival or restore. No contract test asserts that `extend_ttl`
or a user call actually lengthens TTL. Treat TTL liveness as an
operational dependency on the keeper and on any user who can pay to call
`extend_ttl`.

### Admin key compromise

**Idea.** An attacker who holds the admin key drains the vault, bricks
withdrawals, or installs a hostile strategy immediately.

**Mitigation in code.** Admin functions call `require_admin`. Pause stops
deposits only. Caps can be lowered, not raised, through `lower_cap`. A
new strategy is inactive until `strategy_timelock` elapses, and it must
report this vault and this asset. Admin handover is two-step
(`propose_admin` / `accept_admin`). There is no upgrade entry point on the
vault. `claim_fees` sends accrued fee shares to the configured recipient;
it does not send user principal.

**Tests.**

- `admin_functions_require_admin_auth`
- `deposit_requires_depositor_auth`
- `admin_handover_is_two_step`
- `pause_blocks_deposits_but_never_withdrawals`
- `rebalance_pulls_everything_back_while_paused`
- `strategies_activate_only_after_timelock`
- `strategy_bound_to_another_vault_or_asset_is_rejected`
- `allocations_are_bounded_by_caps_and_buffer`
- `config_changes_are_bounded`
- `only_the_vault_can_move_strategy_funds` in
  `contracts/integration-tests/tests/flow.rs`
- `only_the_vault_moves_funds` in `contracts/strategy-aquarius/src/test.rs`

**Not covered.** There is no test named for "admin tries to transfer user
funds and fails". The protection is the absence of that function, which a
reviewer should confirm in `contracts/vault/src/lib.rs`. A compromised
admin can still propose a malicious strategy; the timelock is the user's
window to withdraw, and that race is not integration-tested end to end.
Immutability (no upgrade) is not asserted by a test; it is the absence of
an upgrade entry point.

## Other scenarios worth an auditor's time

| Scenario | Code | Tests |
|---|---|---|
| Withdraw more shares than owned | `withdraw` checks the share balance | `cannot_withdraw_more_shares_than_owned` |
| Slippage | `min_shares` / `min_assets` | `deposit_and_withdraw_enforce_slippage_limits` |
| Late depositor paying old profit | fee accrual before deposit and withdraw | `late_depositor_does_not_pay_for_earlier_profit` |
| Preview disagrees with execution | `preview_deposit` / `preview_withdraw` | `preview_matches_execution` |
| Removing a strategy | funds return to the vault first | `removing_a_strategy_returns_its_funds_to_the_vault` |
| Many users share yield | pro-rata shares | `many_users_share_yield_pro_rata` |

## Invariants

These are the properties the vault is written to keep. Issue
[#7](https://github.com/Nema-Stellar/nema/issues/7) is the open request to
lock the share-math and fee invariants with property, stateful, and fuzz
tests. Until that lands, each row says what exists today.

| Invariant | Where the code aims to enforce it | Current tests | Property-test issue #7 |
|---|---|---|---|
| Conversions round down, so a deposit then withdraw cannot return more assets than deposited when no yield arrived | `math::mul_div_floor`, `assets_to_shares`, `shares_to_assets` | `round_trip_never_returns_more_than_deposited` (fixed amounts) | Requested: rounding always favours the vault; deposit→withdraw never returns more than deposited without yield. **Not implemented.** |
| Share price stays defined on an empty vault | virtual shares and virtual assets | `first_deposit_locks_shares_and_mints_one_to_one` | Not listed separately in #7. |
| First-deposit inflation is unprofitable | virtual offset + `LOCKED_SHARES` | `inflation_attack_is_unprofitable` | Same rounding properties as #7. **No fuzz harness.** |
| `mul_div_floor` does not panic on overflow; it returns `ArithmeticOverflow` | checked multiply | No dedicated overflow test | Requested: no overflow panics in the `i128` range used. **Not implemented.** |
| Fee shares never exceed the configured fee, and the fee cannot be set above 20% | `fee_shares`, `MAX_FEE_BPS`, `update_config` | `config_changes_are_bounded`, `yield_raises_share_price_and_charges_fee_on_profit_only` | Requested: fee shares never exceed the cap. **No property test.** |
| High-water mark never decreases except when assets leave on withdraw, and fees are charged only above it | `accrue`, withdraw path | `losses_are_not_charged_until_high_water_is_regained`, `late_depositor_does_not_pay_for_earlier_profit` | Requested: high-water mark never decreases (as a fee invariant). **No property test.** The withdraw path does lower the stored high-water by assets paid out. |
| `total_assets` equals idle USDT0 plus strategy balances | `total_assets` | `two_strategies_keep_vault_invariants` (one snapshot, Aquarius zap costs) | Requested: stateful sequence of deposits, withdrawals, harvests, and losses. **Not implemented.** |
| Withdrawals stay open while paused or guard-tripped | `withdraw` ignores pause and guard | `pause_blocks_deposits_but_never_withdrawals`, `guard_blocks_deposits_on_depeg_and_unwinds_strategies` | Out of #7 scope. |
| Targets plus the idle buffer fit in 100%, and a target cannot exceed its cap | `validate_allocations`, `set_allocation` | `allocations_are_bounded_by_caps_and_buffer`, `rebalance_respects_target_and_idle_buffer` | Out of #7 scope. |
| Only the vault moves strategy funds | adapter `require_auth` of the vault | `only_the_vault_can_move_strategy_funds`, `only_the_vault_moves_funds` | Out of #7 scope. |

## Out of scope for this model

- Frontend, API, indexer, and keeper bugs that cannot move vault funds
  without a user signature.
- Stellar network, wallet, and Horizon / RPC failures.
- Compromise of a user's own wallet key.
- Economic failure of USDT0 itself, beyond the peg guard's deposit halt.
