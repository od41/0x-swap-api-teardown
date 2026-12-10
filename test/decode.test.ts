import { describe, expect, it } from "vitest";
import {
  encodeFunctionData,
  encodeAbiParameters,
  toFunctionSelector,
  type Hex,
} from "viem";
import { decodeSwapCalldata, quoteSlippageGap } from "../src/decode.js";
import {
  adviceFor,
  adviceForIssues,
  adviceForStatus,
  decodeRevert,
  ERROR_ADVICE,
  LIQUIDITY_UNAVAILABLE_ADVICE,
} from "../src/errors.js";
const address = "0x0000000000000000000000000000000000000001" as const;
const abi = (name: string, inputs: any[]) =>
  [
    {
      type: "function",
      name,
      stateMutability: "nonpayable",
      inputs,
      outputs: [],
    },
  ] as const;
const slip = {
  type: "tuple",
  name: "slippage",
  components: [
    { type: "address", name: "recipient" },
    { type: "address", name: "buyToken" },
    { type: "uint256", name: "minAmountOut" },
  ],
} as const;
describe("calldata decoder", () => {
  for (const [name, args] of [
    ["execute", [slip, { type: "bytes[]" }, { type: "bytes32" }]],
    [
      "executeWithPermit",
      [slip, { type: "bytes[]" }, { type: "bytes32" }, { type: "bytes" }],
    ],
    [
      "executeMetaTxn",
      [
        slip,
        { type: "bytes[]" },
        { type: "bytes32" },
        { type: "address" },
        { type: "bytes" },
      ],
    ],
    [
      "exec",
      [
        { type: "address" },
        { type: "address" },
        { type: "uint256" },
        { type: "address" },
        { type: "bytes" },
      ],
    ],
  ] as const)
    it(`decodes ${name}`, () => {
      const data = encodeFunctionData({
        abi: abi(name, args as any),
        functionName: name,
        args:
          name === "exec"
            ? [address, address, 1n, address, "0x"]
            : [
                { recipient: address, buyToken: address, minAmountOut: 1n },
                [],
                `0x${"11".repeat(32)}`,
                ...(name === "executeWithPermit"
                  ? ["0x"]
                  : name === "executeMetaTxn"
                    ? [address, "0x"]
                    : []),
              ],
      } as any);
      expect(decodeSwapCalldata(data).entrypoint).toBe(
        name === "exec" ? "allowanceHolderExec" : name,
      );
    });
});
it("handles unknown selector", () =>
  expect(decodeSwapCalldata("0x12345678" as Hex).entrypoint).toBeNull());
it("decodes WETH9 deposit calldata", () => {
  const data = encodeFunctionData({
    abi: abi("deposit", []),
    functionName: "deposit",
    args: [],
  });
  expect(decodeSwapCalldata(data)).toMatchObject({
    entrypoint: "weth9Deposit",
    note: "Native-to-WETH swap: this is a WETH9 deposit call, not Settler calldata.",
  });
});
it("decodes errors", () => {
  const error = encodeAbiParameters([{ type: "string" }], ["bad"]);
  expect(decodeRevert(`0x08c379a0${error.slice(2)}` as Hex).name).toBe("Error");
  const panic = encodeAbiParameters([{ type: "uint256" }], [0x11n]);
  expect(decodeRevert(`0x4e487b71${panic.slice(2)}` as Hex).name).toBe(
    "Panic(0x11)",
  );
  const too = encodeAbiParameters(
    [{ type: "address" }, { type: "uint256" }, { type: "uint256" }],
    [address, 2n, 1n],
  );
  const sel = toFunctionSelector("TooMuchSlippage(address,uint256,uint256)");
  expect(decodeRevert(`${sel}${too.slice(2)}` as Hex).name).toBe(
    "TooMuchSlippage",
  );
  for (const name of ["InvalidSignatureLength()", "InvalidSigner()"])
    expect(decodeRevert(toFunctionSelector(name)).kind).toBe("Permit2Error");
});
it("calculates gaps including exact out", () => {
  expect(
    quoteSlippageGap({ buyAmount: "1000", minBuyAmount: "900" } as any).gapPpm,
  ).toBe(100000);
  expect(
    quoteSlippageGap({
      mode: "exact-out",
      maxSellAmount: "1000",
      sellAmount: "900",
    } as any).semantics,
  ).toBe("maxSellAmount");
});
it("has advice for every listed error", () => {
  for (const name of Object.keys(ERROR_ADVICE))
    expect(adviceFor(name)!.length).toBeGreaterThan(0);
});
it("only advises for present issues", () => {
  const advice = adviceForIssues({
    allowance: {
      actual: "0",
      spender: "0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
    },
    balance: null,
    invalidSourcesPassed: [],
  });
  expect(advice).toBe(
    "Approve the reported spender for at least the quoted sell amount before submitting.",
  );
  expect(advice).not.toContain("sources");
});
it("advises on unnamed status responses", () => {
  expect(adviceForStatus(401, "No API key found in request.")).toContain(
    "0x-api-key",
  );
  expect(
    adviceForStatus(400, "Unrecognized version header. Try adding ..."),
  ).toContain("0x-version");
});
it("explains unavailable liquidity", () => {
  expect(LIQUIDITY_UNAVAILABLE_ADVICE).toContain("liquidityAvailable");
});
