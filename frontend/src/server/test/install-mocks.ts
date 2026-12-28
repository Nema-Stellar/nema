import { mock } from "node:test";
import { lendingClient, oracleClient, strategyClient, unwrap, vaultClient } from "./clients";
import { createSupabaseStore, kv, memoryDb, must, VAULT } from "./memory-db";
import { invoke, read, sendVault, serialize, server } from "./rpc";

mock.module("../db.ts", { namedExports: { db: memoryDb, must, VAULT, kv, createSupabaseStore } });
mock.module("../soroban.ts", { namedExports: { read, invoke, sendVault, getRpc: () => server, server, serialize } });
mock.module("../../contracts/clients.ts", {
  namedExports: { unwrap, vaultClient, strategyClient, lendingClient, oracleClient },
});
mock.module("next/server", {
  namedExports: {
    after: (_fn: () => unknown) => {},
  },
});
