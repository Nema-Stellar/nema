.PHONY: help dev network deploy e2e down test

help: ## List the commands
	@grep -E '^[a-z0-9]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{ printf "  make %-9s %s\n", $$1, $$2 }'

dev: ## Local network, contracts, seeded data, web app and API
	@./scripts/dev.sh up

network: ## Start the local Stellar network only
	@./scripts/dev.sh network

deploy: ## Rebuild the contracts and deploy them to the local network
	@./scripts/deploy-local.sh

e2e: ## Scripted user journey, against a running `make dev`
	@./scripts/dev.sh e2e

down: ## Delete the local network and its data
	@./scripts/dev.sh down

test: ## Contract, backend and frontend checks
	cd contracts && cargo fmt --check && cargo clippy --locked --all-targets -- -D warnings && cargo test --locked
	cd frontend && npm ci
	cd backend && npm ci && npm run typecheck && npx tsx --test test/network-config.test.mts
	cd frontend && npm run lint && npm test
