# Nema — USDT0 yield vault on Stellar

[![CI](https://github.com/Nema-Stellar/nema/actions/workflows/ci.yml/badge.svg)](https://github.com/Nema-Stellar/nema/actions/workflows/ci.yml)

Deposit USDT0, receive **nUSDT0**, earn yield from XOXNO lending. Non-custodial: the team never holds funds, and withdrawals can never be paused.

HackMeridian 2026 · Lisbon. Product decisions live in `NEMA_BRIEF.md`; the build plan is in `PLAN.md`.

```
            Freighter / Lobstr / xBull (Stellar Wallets Kit)
                    │ deposit USDT0        ▲ nUSDT0 (classic asset, SAC admin = vault)
                    ▼                      │
 SEP-40 oracle ──► NemaVault (Soroban) ────┘        Keeper (permissionless)
   peg guard        shares · fees · caps · timelock ◄── harvest / rebalance / TTL
                    │ one strategy per tx
                    ▼
            XoxnoStrategy ──► XOXNO controller (mainnet)
                          └─► MockLending  (testnet, same interface)
            AquariusStrategy ─► Aquarius USDT0/USDC pool (mainnet)
                          └─► MockAquarius (testnet, same pool surface)
```

## Repository

| Path | What |
|---|---|
| `contracts/vault` | The vault: deposit/withdraw, share math, performance fee, caps, timelocked strategies, pause, peg guard |
| `contracts/strategy-xoxno` | XOXNO adapter (owns one XOXNO account, pre-authorizes the pool pull) |
| `contracts/strategy-aquarius` | Aquarius LP adapter: single-sided USDT0 entry/exit, conservative `balance()` |
| `contracts/mock-lending` | XOXNO-compatible controller for testnet (interest from a funded reserve) |
| `contracts/mock-aquarius` | Aquarius-compatible constant-product pool for testnet |
| `contracts/mock-oracle` | SEP-40 feed for testnet (lets you simulate a depeg) |
| `contracts/interfaces` | Shared `Strategy`, XOXNO controller and SEP-40 client traits |
| `contracts/integration-tests` | Vault + adapter + mock lending, with real wallet auth trees |
| `frontend` | Next.js 16 app: landing, `/app` vault, `/transparency`, and the canonical server (`src/server`) |
| `backend` | Thin Node entry for local `e2e` / `keeper:once`; imports the shared server modules |
| `sdk` | `@nema/earn-sdk`: TypeScript SDK and embeddable `<nema-earn>` widget for wallets (see `sdk/README.md`) |
| `docs/threat-model.md` | Actors, trust assumptions, attack scenarios, and which test covers each |
| `docs/audit-scope.md` | Contracts in scope, commit, build commands, known issues |
| `frontend/src/contracts` | Generated TypeScript clients (`stellar contract bindings typescript`) for vault, strategies, and mocks |
| `scripts/deploy-testnet.sh` | Full testnet deployment; writes `deployments/testnet.json` |
| `scripts/deploy-local.sh` | The same deployment on a local network, plus seeded data |
| `scripts/dev.sh`, `Makefile` | One-command local stack (`make dev`) |
| `scripts/generate-bindings.sh` | Builds contracts and regenerates `frontend/src/contracts` |

## Run it

With Docker, Rust (`wasm32v1-none` target), Stellar CLI ≥ 27 and Node ≥ 22 installed:

```bash
make dev      # local Stellar network, contracts, seeded data, web app + API on http://localhost:3000
make e2e      # in another terminal: the scripted user journey
```

No testnet account or funds are needed. [`CONTRIBUTING.md`](CONTRIBUTING.md) covers setup,
wallets on the local network, tests, pull requests and how to add a strategy.

The **Vercel / Next.js runtime is canonical**. Keeper, indexer, vault reader, faucet and Soroban helpers live once in `frontend/src/server`. Storage is a single interface: Supabase `kv` (and related tables) on Vercel, in-memory (JSON files under `backend/data` for snapshots and events) for the Node process. Local `cd frontend && npm run dev` serves the UI and `/api` together.

### Run it on testnet

```bash
# 1. Contracts: test, build, and refresh TypeScript bindings
cd contracts && cargo test
cd .. && ./scripts/generate-bindings.sh

# 2. Deploy everything to testnet (fresh issuers each run, ~1 min)
./scripts/deploy-testnet.sh

# 3. Web app + API  (http://localhost:3000)
cd frontend && npm install && npm run dev

# Optional: same modules as a standalone Node API  (http://localhost:8787)
cd backend && npm install && npm run dev

# Optional: one keeper round, or the scripted user journey
cd backend && npm run keeper:once
cd frontend && npm run e2e          # against Next.js on :3000
cd backend && npm run e2e           # against the Node API on :8787

# Optional: browser UI e2e (mocked Stellar Wallets Kit + local API stubs; no real funds)
cd frontend && npm run e2e:browser
```

The deploy script writes `backend/.env` with only two keys: the keeper (permissionless calls, mock oracle) and the mock USDT0 issuer (faucet). Copy those into `frontend/.env.local` for local Next.js. On Vercel, set the same secrets plus Supabase. Without Supabase, local Next.js uses the memory store. The admin key never leaves the Stellar CLI keystore.

## Security model

The contracts are unaudited. The threat model, including scenarios that
are **not** covered by a test, is in [`docs/threat-model.md`](docs/threat-model.md).
The audit package is [`docs/audit-scope.md`](docs/audit-scope.md).

- **Funds only move to vetted places.** No admin function transfers assets
  ([`require_admin` paths in `contracts/vault/src/lib.rs`](contracts/vault/src/lib.rs);
  there is no admin transfer entry point, and no negative test attempts one).
  Strategies are bound to this vault and asset
  ([`strategy_bound_to_another_vault_or_asset_is_rejected`](contracts/vault/src/test.rs)),
  and only become active after a timelock
  ([`strategies_activate_only_after_timelock`](contracts/vault/src/test.rs)).
  Caps can only be lowered
  ([`allocations_are_bounded_by_caps_and_buffer`](contracts/vault/src/test.rs),
  `lower_cap`).
- **Withdrawals are always open.** `withdraw` ignores pause and the peg guard
  ([`withdraw` in `contracts/vault/src/lib.rs`](contracts/vault/src/lib.rs);
  [`pause_blocks_deposits_but_never_withdrawals`](contracts/vault/src/test.rs);
  [`guard_blocks_deposits_on_depeg_and_unwinds_strategies`](contracts/vault/src/test.rs)).
  It unwinds strategies on demand
  ([`withdrawal_sources_partial_unwind_of_the_first_strategy`](contracts/vault/src/test.rs)).
- **Share math favors the vault.** Every conversion rounds down
  ([`contracts/vault/src/math.rs`](contracts/vault/src/math.rs);
  [`round_trip_never_returns_more_than_deposited`](contracts/vault/src/test.rs)).
  A virtual offset plus 1,000 shares locked on the first deposit are the
  inflation defense
  ([`first_deposit_locks_shares_and_mints_one_to_one`](contracts/vault/src/test.rs);
  [`inflation_attack_is_unprofitable`](contracts/vault/src/test.rs)).
  Property tests for this math are still open in
  [#7](https://github.com/Nema-Stellar/nema/issues/7).
- **Fair fees.** Profit above a high-water mark is charged before deposits
  and withdrawals
  ([`accrue` in `contracts/vault/src/lib.rs`](contracts/vault/src/lib.rs);
  [`yield_raises_share_price_and_charges_fee_on_profit_only`](contracts/vault/src/test.rs);
  [`late_depositor_does_not_pay_for_earlier_profit`](contracts/vault/src/test.rs);
  [`losses_are_not_charged_until_high_water_is_regained`](contracts/vault/src/test.rs)).
  The fee cannot be set above 20%
  ([`MAX_FEE_BPS`](contracts/vault/src/lib.rs);
  [`config_changes_are_bounded`](contracts/vault/src/test.rs)).
  The deployed default is 10% (`FEE_BPS` in `scripts/deploy-testnet.sh`).
- **No hidden minting.** nUSDT0's SAC admin is the vault and the issuer's
  master key is set to weight 0 at deployment
  ([`scripts/deploy-testnet.sh`](scripts/deploy-testnet.sh)).
  No contract test replays those Stellar account settings.
- **Immutable.** No upgrade entry point exists on the vault or the
  strategies (search `contracts/` for an upgrade call; none is defined).
  No test asserts that absence.
- **Soroban specifics.** Rebalancing touches one strategy per transaction
  ([`rebalance` in `contracts/vault/src/lib.rs`](contracts/vault/src/lib.rs);
  [`rebalance_respects_target_and_idle_buffer`](contracts/vault/src/test.rs)).
  Every vault call extends instance TTL
  ([`storage::extend_instance`](contracts/vault/src/storage.rs);
  permissionless [`extend_ttl`](contracts/vault/src/lib.rs)).
  No Soroban test expires TTL. Keeper alerting for a short TTL window is
  covered by
  [`frontend/src/server/keeper-health.test.ts`](frontend/src/server/keeper-health.test.ts).

`cd contracts && cargo test` runs the contract tests (51 on the commit
named in `docs/audit-scope.md`).

## Honest notes for the demo

- USDT0 is mainnet-only, so testnet uses **mock USDT0**. XOXNO's testnet addresses were not available, so **MockLending** implements the same controller interface and the real `strategy-xoxno` adapter runs unchanged. Its rate mirrors XOXNO's live mainnet USDT0 rate (0.76%).
- The landing page's numbers (trustlines, funded accounts, yields) are **live mainnet data**.
- Realistic vault APY today is ~0.4–0.8%. When `strategyAquarius` is present in the deployment record, Aquarius appears as a live allocation; otherwise the UI still marks it as "next".
- Contracts are unaudited.

## Mainnet reference addresses

See `NEMA_BRIEF.md` §4 (USDT0 SAC, XOXNO controller, Aquarius pool), verified on StellarExpert.

### Vault alerts

Apply `supabase/migrations/20261222091000_vault_alerts.sql` before enabling
alerts. Set `ALERTS_ORIGIN` to the canonical HTTPS frontend origin and set
`ALERTS_FROM_EMAIL` and `RESEND_API_KEY` to a verified email sender. The
existing maintenance cron detects pause/unpause, peg guard changes, newly
impaired strategies and share-price drops. `ALERTS_SHARE_DROP_BPS` defaults
to 100 (1%). A depositor signs a five-minute SEP-53 challenge, then confirms
their email. Alerts can be turned off from the unsubscribe link in any message.

## Select a Stellar network

Set `NEMA_NETWORK=testnet` (the default) or `NEMA_NETWORK=mainnet` at runtime.
`make dev` sets `NEMA_NETWORK=local` and `NEMA_LOCAL_DEPLOYMENT_JSON` for you; only a
local record may use plain HTTP, and only on this machine.
The Next.js server (canonical) ships a default testnet record and reads
`NEMA_TESTNET_DEPLOYMENT_JSON` or `NEMA_MAINNET_DEPLOYMENT_JSON` from its
runtime environment. The Node entry loads `deployments/<network>.json`; set
`DEPLOYMENT_FILE` to override that path. Pass the contents of the
corresponding deployment file. A mainnet deployment requires a real
record. Use `deployments/mainnet.example.json` to assemble it after deployment.

The deployment, network passphrase and asset contract IDs must agree. Mainnet
startup also checks the RPC network and that the listed contract instances exist.
The browser receives only the public deployment record. Mainnet keeps the
trustline controls and disables the faucet, Friendbot and mock keeper actions.

Run `cd backend && npx tsx --test test/network-config.test.mts` to test config
validation with local fixtures, without an RPC connection.

## Supabase migrations

The ordered files in `supabase/migrations` create the application schema and register the
keeper and housekeeping schedules. For a fresh local project with Docker and the
[Supabase CLI](https://supabase.com/docs/reference/cli/introduction), run:

```sh
supabase start
supabase migration up --local
psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1 -f supabase/tests/access.test.sql
```

For a hosted project, run `supabase link --project-ref YOUR_PROJECT_REF`, review
`supabase db push --dry-run`, then run `supabase db push`. A database previously
initialized by the SQL editor can apply these same migrations. The first preserves
existing tables and rows. The second updates the two jobs by name.

In the hosted Supabase Vault, add secrets named `nema_app_url` and
`nema_cron_secret`. Use your deployment's HTTPS origin and the value configured
as its `CRON_SECRET`. The tick job stays idle until both values exist and reads
them at call time. Use Vault to rotate the values. Housekeeping runs independently.

Review the jobs in the Supabase Cron dashboard under `nema-tick` and
`nema-housekeeping`. The access check uses a transaction that rolls back its test rows.
