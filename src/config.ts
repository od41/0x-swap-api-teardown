import type { Address } from "viem";
export type Config = {
  apiKey: string;
  chainId: number;
  taker: Address;
  rpcUrl: string;
  outDir: string;
};
export function loadConfig(): Config {
  const apiKey = process.env.ZEROX_API_KEY;
  if (!apiKey)
    throw new Error(
      "ZEROX_API_KEY is required; create one at https://dashboard.0x.org",
    );
  const chainId = Number(process.env.ZEROX_CHAIN_ID ?? 8453);
  const rpcUrl =
    process.env.RPC_URL ??
    (chainId === 1 ? "https://eth.llamarpc.com" : "https://mainnet.base.org");
  return {
    apiKey,
    chainId,
    taker: (process.env.TAKER_ADDRESS ??
      "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef") as Address,
    rpcUrl,
    outDir: process.env.OUT_DIR ?? "results",
  };
}
