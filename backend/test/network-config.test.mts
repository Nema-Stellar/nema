import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Asset, Networks, StrKey } from "@stellar/stellar-sdk";
import { allowsMockControls, clientOptions, friendbotUrl, parseNetwork, verifyDeployment, verifyMainnetLedger, type Deployment } from "../../frontend/src/config/network.mts";

const testnet = JSON.parse(readFileSync(new URL("../../deployments/testnet.json", import.meta.url), "utf8")) as Deployment;
const stellar = {
  isValidContract: StrKey.isValidContract,
  isValidAccount: StrKey.isValidEd25519PublicKey,
  assetContract: (code: string, issuer: string, passphrase: string) => new Asset(code, issuer).contractId(passphrase),
};

function mainnetFixture() {
  const record = structuredClone(testnet);
  record.network = "mainnet";
  record.networkPassphrase = Networks.PUBLIC;
  record.assets.usdt0.mock = false;
  record.lending.mock = false;
  for (const asset of Object.values(record.assets)) {
    asset.contract = stellar.assetContract(asset.code, asset.issuer, Networks.PUBLIC);
  }
  return record;
}

function localFixture() {
  const record = structuredClone(testnet);
  record.network = "local";
  record.networkPassphrase = Networks.STANDALONE;
  record.horizonUrl = "http://localhost:8000";
  record.rpcUrl = "http://localhost:8000/rpc";
  for (const asset of Object.values(record.assets)) {
    asset.contract = stellar.assetContract(asset.code, asset.issuer, Networks.STANDALONE);
  }
  return record;
}

test("a local deployment may use plain HTTP, on this machine only", () => {
  const local = localFixture();
  assert.equal(verifyDeployment(local, parseNetwork("local"), stellar), local);
  assert.equal(allowsMockControls(local), true);
  assert.deepEqual(clientOptions(local.rpcUrl), { allowHttp: true });
  assert.throws(() => verifyDeployment({ ...local, rpcUrl: "http://192.0.2.1:8000/rpc" }, "local", stellar), /HTTPS/);
  assert.throws(() => verifyDeployment(local, "testnet", stellar), /passphrase/);
  assert.throws(() => verifyDeployment({ ...testnet, rpcUrl: local.rpcUrl }, "testnet", stellar), /HTTPS/);
});

test("each test network funds accounts from its own Friendbot, and mainnet from none", () => {
  assert.equal(friendbotUrl(localFixture(), "GA"), "http://localhost:8000/friendbot?addr=GA");
  assert.equal(friendbotUrl(testnet, "GA"), "https://friendbot.stellar.org/?addr=GA");
  assert.throws(() => friendbotUrl(mainnetFixture(), "GA"), /test networks only/);
});

test("defaults to testnet and checks passphrases and every asset contract ID", () => {
  assert.equal(parseNetwork(undefined), "testnet");
  assert.throws(() => parseNetwork("wrong"));
  assert.equal(verifyDeployment(testnet, "testnet", stellar), testnet);
  assert.throws(() => verifyDeployment(testnet, "mainnet", stellar), /passphrase/);
  const mainnet = mainnetFixture();
  assert.equal(verifyDeployment(mainnet, "mainnet", stellar), mainnet);
  mainnet.assets.usdt0.contract = testnet.assets.usdt0.contract;
  assert.throws(() => verifyDeployment(mainnet, "mainnet", stellar), /contract ID/);
});

test("mainnet blocks testnet controls even if mock flags are supplied", () => {
  const mainnet = mainnetFixture();
  assert.equal(allowsMockControls(testnet), true);
  assert.equal(allowsMockControls(mainnet), false);
  mainnet.assets.usdt0.mock = true;
  assert.equal(allowsMockControls(mainnet), false);
  assert.throws(() => verifyDeployment(mainnet, "mainnet", stellar), /requires live/);
});

test("mainnet startup checks the selected ledger and deployed contracts", async () => {
  const mainnet = mainnetFixture();
  const seen: string[] = [];
  const read = async (id: string) => { seen.push(id); };
  await assert.rejects(verifyMainnetLedger(mainnet, async () => Networks.TESTNET, read), /different network/);
  assert.deepEqual(seen, []);
  await verifyMainnetLedger(mainnet, async () => Networks.PUBLIC, read);
  assert.equal(seen.length, 6);
  await assert.rejects(verifyMainnetLedger(mainnet, async () => Networks.PUBLIC, async id => {
    if (id === mainnet.contracts.vault) throw new Error("not found");
  }), /verify vault contract/);
});
