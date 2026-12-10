import type { Address, Hex } from "viem";
import type { decodePermit2 } from "./decode.js";

export type QuoteParams = {
  chainId: number;
  buyToken: string;
  sellToken: string;
  taker: string;
  sellAmount?: string;
  buyAmount?: string;
  txOrigin?: string;
  recipient?: string;
  slippagePpm?: number;
  slippageBps?: number;
  gasPrice?: string;
  swapFeeRecipient?: string;
  swapFeeBps?: number;
  swapFeePpm?: number;
  swapFeeToken?: string;
  excludedSources?: string;
  sources?: string;
};
export type QuoteResponse = Record<string, unknown> & {
  liquidityAvailable?: boolean;
  mode?: "exact-in" | "exact-out";
  buyAmount?: string;
  minBuyAmount?: string;
  sellAmount?: string;
  maxSellAmount?: string;
  transaction?: {
    to: Address;
    data: Hex;
    value?: string;
    gas?: string;
    gasPrice?: string;
  };
  permit2?: unknown;
  issues?: Record<string, unknown>;
  blockNumber?: number | string;
};
export type ApiErrorBody = {
  name?: string;
  message?: string;
  data?: Record<string, unknown>;
} & Record<string, unknown>;
export type ProbeContext = {
  chainId: number;
  taker: string;
  usdc: Address;
  weth: Address;
};
export type ProbeCase = {
  id: string;
  title: string;
  what: string;
  expected: "api-rejects" | "chain-rejects" | "both" | "unclear";
  simulate?: boolean;
  build: (ctx: ProbeContext) => {
    params: QuoteParams;
    clientOpts?: { apiKey?: string | null; version?: string | null };
  };
};
export type RevertResult = {
  kind: "Error" | "Panic" | "SettlerError" | "Permit2Error" | "Unknown";
  name: string;
  args: unknown[];
};
export type SimulationResult = {
  attempted: boolean;
  ok: boolean;
  reason: string | null;
  revert: RevertResult | null;
  targetCode: "has-code" | "no-code" | "unknown";
};
export type CaseResult = {
  id: string;
  title: string;
  what: string;
  expected: ProbeCase["expected"];
  request: QuoteParams;
  api: {
    status: number;
    errorName: string | null;
    message: string | null;
    liquidityAvailable: boolean | null;
    issues: Record<string, unknown> | null;
    details: { field: string | null; reason: string | null }[] | null;
    minBuyAmount: string | null;
    buyAmount: string | null;
    blockNumber: number | string | null;
  } | null;
  apiRaw: string;
  simulation: SimulationResult | null;
  decoded: {
    selector: string;
    entrypoint:
      | "execute"
      | "executeWithPermit"
      | "executeMetaTxn"
      | "allowanceHolderExec"
      | "weth9Deposit"
      | "weth9Withdraw"
      | null;
    note?: string;
    slippage?: unknown;
    zid?: unknown;
    actionCount?: number;
    actionBytes?: number | string;
  } | null;
  permit: ReturnType<typeof decodePermit2>;
  slippage: {
    quoted: string;
    floor: string;
    gapPpm: number;
    semantics?: string;
  } | null;
  verdict: string;
  advice: string;
  notes: string[];
};
export type MatrixResult = {
  generatedAt: string;
  chainId: number;
  taker: string;
  zeroxVersion: string;
  results: CaseResult[];
};
