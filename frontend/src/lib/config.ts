import testnet from "@/config/testnet.json";
import { parseNetwork, type Deployment } from "@/config/network.mts";

let browserDeployment: Deployment | undefined;

const profile = (): Deployment => {
  if (typeof document !== "undefined") {
    if (browserDeployment) return browserDeployment;
    const node = document.getElementById("nema-deployment");
    if (!node?.textContent) throw new Error("The server did not publish a deployment configuration.");
    browserDeployment = JSON.parse(node.textContent) as Deployment;
    return browserDeployment;
  }
  // Client components pre-render with the same server-selected settings.
  const override = {
    mainnet: process.env.NEMA_MAINNET_DEPLOYMENT_JSON,
    testnet: process.env.NEMA_TESTNET_DEPLOYMENT_JSON,
    local: process.env.NEMA_LOCAL_DEPLOYMENT_JSON,
  }[parseNetwork(process.env.NEMA_NETWORK)];
  return override ? JSON.parse(override) as Deployment : testnet;
};

export const config = {
  /** Same origin by default: the API lives in this Next.js app under /api. */
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
  get network() { return profile().network; },
  get networkPassphrase() { return profile().networkPassphrase; },
  get horizonUrl() { return profile().horizonUrl; },
  get admin() { return profile().admin; },
  get vault() { return profile().vault; },
  get rpcUrl() { return profile().rpcUrl; },
  get assets() { return profile().assets; },
  get contracts() { return profile().contracts; },
};

export const DECIMALS = 7;
export const ONE = 10n ** BigInt(DECIMALS);

/** Slippage tolerance applied to deposit/withdraw previews (0.5%). */
export const SLIPPAGE_BPS = 50n;

const expert = (path: string) =>
  `https://stellar.expert/explorer/${config.network === "mainnet" ? "public" : "testnet"}/${path}`;

/** StellarExpert cannot see a local network, so those links open the container's own Horizon and Lab. */
const local = (path: string) => new URL(path, config.horizonUrl).href;

export const explorer = {
  contract: (id: string) =>
    config.network === "local" ? local("/lab/smart-contracts/contract-explorer") : expert(`contract/${id}`),
  account: (id: string) => (config.network === "local" ? local(`/accounts/${id}`) : expert(`account/${id}`)),
  tx: (hash: string) => (config.network === "local" ? local(`/transactions/${hash}`) : expert(`tx/${hash}`)),
};
