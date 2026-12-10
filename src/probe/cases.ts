import type { Address } from "viem";
import type { ProbeCase } from "../types.js";
const native = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE";
const baseUsdc = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as Address,
  baseWeth = "0x4200000000000000000000000000000000000006" as Address;
const ethUsdc = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48" as Address,
  ethWeth = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2" as Address;
export const cases: ProbeCase[] = [
  {
    id: "auth-missing-key",
    title: "Missing API key",
    what: "Omit the API key header.",
    expected: "api-rejects",
    build: (ctx) => ({
      params: {
        chainId: ctx.chainId,
        buyToken: ctx.weth,
        sellToken: ctx.usdc,
        sellAmount: "1000000",
        taker: ctx.taker,
      },
      clientOpts: { apiKey: null },
    }),
  },
  {
    id: "auth-missing-version",
    title: "Missing API version",
    what: "Omit the version header.",
    expected: "unclear",
    build: (ctx) => ({
      params: {
        chainId: ctx.chainId,
        buyToken: ctx.weth,
        sellToken: ctx.usdc,
        sellAmount: "1000000",
        taker: ctx.taker,
      },
      clientOpts: { version: null },
    }),
  },
  {
    id: "both-amounts",
    title: "Both amounts",
    what: "Send sellAmount and buyAmount.",
    expected: "api-rejects",
    build: (ctx) => ({
      params: {
        chainId: ctx.chainId,
        buyToken: ctx.weth,
        sellToken: ctx.usdc,
        sellAmount: "1000000",
        buyAmount: "1",
        taker: ctx.taker,
      },
    }),
  },
  {
    id: "no-amount",
    title: "No amount",
    what: "Send neither amount.",
    expected: "api-rejects",
    build: (ctx) => ({
      params: {
        chainId: ctx.chainId,
        buyToken: ctx.weth,
        sellToken: ctx.usdc,
        taker: ctx.taker,
      },
    }),
  },
  {
    id: "unsupported-chain",
    title: "Unsupported chain",
    what: "Use chain ID 999999.",
    expected: "api-rejects",
    build: (ctx) => ({
      params: {
        chainId: 999999,
        buyToken: ctx.weth,
        sellToken: ctx.usdc,
        sellAmount: "1",
        taker: ctx.taker,
      },
    }),
  },
  {
    id: "unknown-token",
    title: "Unknown token",
    what: "Use an unknown buy token.",
    expected: "api-rejects",
    build: (ctx) => ({
      params: {
        chainId: ctx.chainId,
        buyToken: "0x1111111111111111111111111111111111111111",
        sellToken: ctx.usdc,
        sellAmount: "1",
        taker: ctx.taker,
      },
    }),
  },
  {
    id: "same-token",
    title: "Same token",
    what: "Use USDC as both sides.",
    expected: "unclear",
    build: (ctx) => ({
      params: {
        chainId: ctx.chainId,
        buyToken: ctx.usdc,
        sellToken: ctx.usdc,
        sellAmount: "1",
        taker: ctx.taker,
      },
    }),
  },
  {
    id: "dust-amount",
    title: "Dust amount",
    what: "Quote one base unit.",
    expected: "unclear",
    build: (ctx) => ({
      params: {
        chainId: ctx.chainId,
        buyToken: ctx.weth,
        sellToken: ctx.usdc,
        sellAmount: "1",
        taker: ctx.taker,
      },
    }),
  },
  {
    id: "no-balance-taker",
    title: "Taker has no balance",
    what: "Quote USDC to WETH from an unfunded taker.",
    expected: "chain-rejects",
    simulate: true,
    build: (ctx) => ({
      params: {
        chainId: ctx.chainId,
        buyToken: ctx.weth,
        sellToken: ctx.usdc,
        sellAmount: "1000000",
        taker: ctx.taker,
      },
    }),
  },
  {
    id: "native-sell",
    title: "Native sell",
    what: "Sell native currency.",
    expected: "unclear",
    build: (ctx) => ({
      params: {
        chainId: ctx.chainId,
        buyToken: ctx.weth,
        sellToken: native,
        sellAmount: "1000000000000000",
        taker: ctx.taker,
      },
    }),
  },
];
export function addresses(chainId: number) {
  return chainId === 1
    ? { usdc: ethUsdc, weth: ethWeth }
    : { usdc: baseUsdc, weth: baseWeth };
}
