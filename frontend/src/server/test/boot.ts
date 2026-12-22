import testnet from "../../config/testnet.json";
import { createSupabaseStore } from "./memory-db";
import { initConfig, isConfigReady } from "../runtime";
import { initStore, isStoreReady } from "../store";

if (!isConfigReady()) {
  initConfig({
    deployment: testnet,
    KEEPER_SECRET: process.env.KEEPER_SECRET,
    FAUCET_ISSUER_SECRET: process.env.FAUCET_ISSUER_SECRET,
    FAUCET_AMOUNT: Number(process.env.FAUCET_AMOUNT ?? 1000),
    KEEPER_ENABLED: true,
    KEEPER_ALERT_FAIL_THRESHOLD: 3,
    KEEPER_TTL_ALERT_LEDGERS: 17_280,
    KEEPER_ALERT_COOLDOWN_MS: 6 * 60 * 60_000,
  });
}
if (!isStoreReady()) initStore(createSupabaseStore());
