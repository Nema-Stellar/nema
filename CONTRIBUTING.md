# Contributing to Nema

You can run the whole app on your own machine: contracts, API and web app on a
private Stellar network in a container. You need no testnet account, no funds
and no hosted services.

## Set up

Install these first:

| Tool | Version | Used for |
|---|---|---|
| [Docker](https://docs.docker.com/get-docker/) | any recent, running | the local Stellar network |
| [Rust](https://rustup.rs) | stable, plus `rustup target add wasm32v1-none` | contracts |
| [Stellar CLI](https://developers.stellar.org/docs/tools/cli/install-cli) | 27 or newer | building and deploying contracts |
| [Node.js](https://nodejs.org) | 22 or newer | web app, API, SDK |

The commands below also use `make`, `bash` and `curl`. On Windows, use WSL.

Then:

```bash
git clone https://github.com/<you>/nema.git   # your fork
cd nema
make dev
```

`make dev` does the following, and skips what is already done when you run it again:

1. Starts [Stellar Quickstart](https://github.com/stellar/quickstart) as the
   container `nema-local`, on port 8000.
2. Builds the contracts and deploys them with mock assets, a mock lending market
   and a mock Aquarius pool.
3. Seeds the vault: 100 USDT0 from the admin, then a demo depositor who puts in
   1,000 USDT0 and returns 200 nUSDT0.
4. Installs the web app's dependencies and serves the UI and `/api` on
   <http://localhost:3000>.

The first run downloads the container image and compiles the contracts, so it
takes a few minutes. Open <http://localhost:3000/app> when it says `Ready`.

To check that everything works, run the scripted user journey in a second
terminal. It creates an account, takes mock USDT0 from the faucet, deposits and
withdraws:

```bash
make e2e
```

### Commands

| Command | What it does |
|---|---|
| `make dev` | Everything above |
| `make network` | Starts the network only |
| `make deploy` | Rebuilds the contracts and deploys a fresh, seeded set. Restart `make dev` afterwards. |
| `make e2e` | The scripted journey, against a running `make dev` |
| `make down` | Deletes the network, its data and the local deployment record |
| `make test` | The checks listed under [Tests](#tests) |

`PORT=3001 make dev` moves the web app. `QUICKSTART_IMAGE=stellar/quickstart:<tag> make dev`
uses another network image. If a local network already answers on port 8000,
`make dev` uses it and does not start a container.

### Use the app with a wallet

Add the local network in Freighter, under Settings → Network → Add custom network:

| Field | Value |
|---|---|
| Name | Local |
| Horizon RPC URL | `http://localhost:8000` |
| Soroban RPC URL | `http://localhost:8000/rpc` |
| Passphrase | `Standalone Network ; February 2017` |
| Friendbot URL | `http://localhost:8000/friendbot` |
| Allow HTTP connection | on |

Connect on `/app` and follow the onboarding steps: it funds your account, adds
the trustlines and sends you mock USDT0. To start with a position instead,
import the demo depositor. `stellar keys show nema-local-demo` prints its secret
key. Only use keys like this one on the local network.

### Where local settings live

The deploy script writes `deployments/local.json` (public addresses) and
`deployments/local.env` (the settings `make dev` exports, including the keeper
and faucet keys). Git ignores both. Your `backend/.env` and
`frontend/.env.local` are left alone, so testnet settings survive.

To run the optional standalone Node API against the same network:

```bash
cd backend && npm ci
set -a && . ../deployments/local.env && set +a
npm run dev        # http://localhost:8787
```

To work against testnet, see [Run it on testnet](README.md#run-it-on-testnet).

### What needs more than the local stack

- The history on `/transparency` and email alerts read from Supabase. Without it
  the page says history is unavailable; everything on `/app` works.
- The mainnet figures on the landing page come from public APIs, so they need an
  internet connection.

### If something goes wrong

- **Port 8000 is in use.** Stop the other program. The network's port is part of
  the deployment record, so it cannot be moved.
- **The network was not ready after 3 minutes.** Read `docker logs nema-local`,
  then try `make down && make dev`.
- **You restarted Docker or your computer.** The local ledger is not kept.
  `make dev` notices, starts a new network and deploys again.
- **Transactions fail after a deploy.** The web app still has the old addresses.
  Restart `make dev`.

## Repository layout

The [table in the README](README.md#repository) lists every directory. In short:
`contracts` is the Soroban workspace; `frontend` is the web app and, in
`frontend/src/server`, the only copy of the server code; `backend` is a thin
Node entry that imports that code; `sdk` is the package wallets embed.

## Tests

Run the checks for the part you changed. CI runs them again on your pull request.

| Area | Commands |
|---|---|
| Contracts | `cd contracts`<br>`cargo fmt --check`<br>`cargo clippy --locked --all-targets -- -D warnings`<br>`cargo test --locked`<br>`stellar contract build --locked` |
| Web app and API | `cd frontend`<br>`npm run lint`<br>`npm test`<br>`npm run build` |
| Browser tests (mocked wallet and API) | `cd frontend`<br>`npx playwright install chromium`<br>`npm run e2e:browser` |
| Node entry | `cd backend`<br>`npm run typecheck`<br>`npx tsx --test test/network-config.test.mts` |
| SDK | `cd sdk`<br>`npm run typecheck`<br>`npm test`<br>`npm run build` |
| Whole stack | `make dev`, then `make e2e` in another terminal |

Run `npm ci` in a package before its first check. `backend` type-checks the
shared server code, so it needs `npm ci` in `frontend` too.

A contract change needs a test that fails without it. Unit tests sit beside each
contract in `src/test.rs`; flows across contracts, with real wallet authorization,
sit in `contracts/integration-tests/tests`.

## Branches and pull requests

1. Pick an open issue and say on it that you are working on it.
2. Branch from `main`. Name the branch after the change, `feat/position-history`
   or `docs/threat-model`, or after the issue, `issue-23-network-config`.
3. Keep one topic per pull request. Leave unrelated cleanups for another one.
4. Title it like the commits on `main`: `feat(frontend): add error boundaries`.
   The types in use are `feat`, `fix`, `refactor`, `test`, `docs` and `ci`; the
   scope is the area, such as `contracts`, `frontend`, `server`, `keeper` or `sdk`.
5. In the description, write what changed and why, `Closes #<issue>`, and the
   commands you ran with their output. Add screenshots for visible changes.
6. Say what you did not test.

Never commit secrets. `.env` files and `deployments/local.*` are ignored; keep
it that way.

If you change who can move funds, a cap, a timelock or an oracle rule, update
[`docs/threat-model.md`](docs/threat-model.md) in the same pull request.

## Add a strategy

A strategy is a contract that puts the vault's USDT0 to work in one protocol.
`contracts/strategy-xoxno` (lending) and `contracts/strategy-aquarius`
(liquidity pool) are the two to copy from.

### 1. Write the contract

Create `contracts/strategy-<name>` and add it to `members` in
`contracts/Cargo.toml`. Implement the `Strategy` trait from
[`contracts/interfaces/src/strategy.rs`](contracts/interfaces/src/strategy.rs):

| Function | Must |
|---|---|
| `asset`, `vault` | Return the values fixed in the constructor. The vault rejects a strategy bound to another vault or asset. |
| `balance` | Return what the vault could get back now, in USDT0 units. Round down and subtract exit costs: share price depends on it. |
| `deposit(amount)` | Call `vault.require_auth()`, then invest. The vault has already transferred `amount` to the strategy. |
| `withdraw(amount, to)` | Call `vault.require_auth()`, pay `to`, and return what was paid. A request above the balance withdraws everything. |

Do not add any other way for assets to leave the contract. Put client traits for
the external protocol in `contracts/interfaces`.

### 2. Give it something to talk to

Local and testnet deployments cannot reach mainnet protocols. If the protocol has
no testnet version, add a `contracts/mock-<protocol>` with the same interface, as
`mock-lending` and `mock-aquarius` do. The strategy itself must run unchanged on
mainnet.

### 3. Test it

- Unit tests in the strategy: only the vault can call `deposit` and `withdraw`,
  `balance` never overstates, a request above the balance pays out everything.
- An integration test in `contracts/integration-tests/tests` that runs deposit,
  rebalance, harvest and withdraw through the real vault. `aquarius.rs` is an example.

### 4. Deploy it

In [`scripts/deploy-testnet.sh`](scripts/deploy-testnet.sh), which serves both
testnet and the local network:

1. Deploy the mock and the strategy.
2. Call `propose_strategy` with a cap, wait for the timelock, then call
   `activate_strategy` and `set_allocation`. All targets plus the idle buffer must
   fit in 10,000 basis points, so lower an existing target to make room.
3. Add the new addresses to the JSON record at the end.

The vault holds at most four strategies (`MAX_STRATEGIES`). A cap can be lowered
later but not raised.

### 5. Show it

| File | Add |
|---|---|
| `frontend/src/config/network.mts` | The address, in the `Deployment` type |
| `frontend/src/config/server-deployment.ts`, `backend/src/config.ts` | The same field in both schemas, optional so existing records still load |
| `frontend/src/server/vault.ts` | Its display name |
| `frontend/src/server/keepalive.ts` | Its address, so the keeper extends its storage TTL |
| `frontend/src/components/vault/Allocation.tsx` | Its row in the allocation card |
| `frontend/src/app/transparency/page.tsx` | Its contract link |

Then describe its risks in `docs/threat-model.md` and list it in
`docs/audit-scope.md`. Run `make deploy`, restart `make dev`, and check that
`make e2e` passes and that the new strategy appears on `/app`.
