import {
  decodeAbiParameters,
  decodeFunctionData,
  toFunctionSelector,
  type Hex,
} from "viem";
import type { QuoteResponse } from "./types.js";
const slippage = {
  type: "tuple",
  name: "slippage",
  components: [
    { type: "address", name: "recipient" },
    { type: "address", name: "buyToken" },
    { type: "uint256", name: "minAmountOut" },
  ],
} as const;
// Match known selectors before decoding so unsupported entrypoints remain explicit.
const candidates = [
  ["execute", `execute((address,address,uint256),bytes[],bytes32)`],
  [
    "executeWithPermit",
    `executeWithPermit((address,address,uint256),bytes[],bytes32,bytes)`,
  ],
  [
    "executeMetaTxn",
    `executeMetaTxn((address,address,uint256),bytes[],bytes32,address,bytes)`,
  ],
  ["allowanceHolderExec", `exec(address,address,uint256,address,bytes)`],
] as const;

function abiInputs(entrypoint: (typeof candidates)[number][0]) {
  if (entrypoint === "allowanceHolderExec") {
    return [
      { type: "address" },
      { type: "address" },
      { type: "uint256" },
      { type: "address" },
      { type: "bytes" },
    ];
  }
  if (entrypoint === "execute") {
    return [slippage, { type: "bytes[]" }, { type: "bytes32" }];
  }
  if (entrypoint === "executeWithPermit") {
    return [
      slippage,
      { type: "bytes[]" },
      { type: "bytes32" },
      { type: "bytes" },
    ];
  }
  return [
    slippage,
    { type: "bytes[]" },
    { type: "bytes32" },
    { type: "address" },
    { type: "bytes" },
  ];
}

export function decodeSwapCalldata(hex: Hex) {
  const selector = hex.slice(0, 10).toLowerCase();
  if (selector === toFunctionSelector("deposit()").toLowerCase())
    return {
      selector,
      entrypoint: "weth9Deposit" as const,
      note: "Native-to-WETH swap: this is a WETH9 deposit call, not Settler calldata.",
    };
  if (selector === toFunctionSelector("withdraw(uint256)").toLowerCase())
    return {
      selector,
      entrypoint: "weth9Withdraw" as const,
      note: "WETH-to-native swap: this is a WETH9 withdrawal call, not Settler calldata.",
    };
  const found = candidates.find(
    ([, sig]) => toFunctionSelector(sig).toLowerCase() === selector,
  );
  if (!found) return { selector, entrypoint: null };
  const [entrypoint, signature] = found;
  try {
    const abi = [
      {
        type: "function",
        name:
          entrypoint === "allowanceHolderExec" ? "exec" : entrypoint,
        stateMutability: "nonpayable",
        inputs: abiInputs(entrypoint),
        outputs: [],
      },
    ] as const;
    const decoded = decodeFunctionData({ abi, data: hex });
    const args = decoded.args as readonly unknown[];
    if (entrypoint === "allowanceHolderExec")
      return {
        selector,
        entrypoint,
        actionBytes: String((args[4] as Hex).length / 2 - 1),
      };
    const s = args[0] as readonly unknown[];
    const actions = args[1] as readonly Hex[];
    let permitLength: number | undefined;
    if (entrypoint === "executeWithPermit") {
      permitLength = (args[3] as Hex).length / 2 - 1;
    } else if (entrypoint === "executeMetaTxn") {
      permitLength = (args[4] as Hex).length / 2 - 1;
    }
    return {
      selector,
      entrypoint,
      slippage: { recipient: s[0], buyToken: s[1], minAmountOut: s[2] },
      zid: args[2],
      actionCount: actions.length,
      actionBytes: actions.reduce((n, a) => n + a.length / 2 - 1, 0),
      ...(permitLength === undefined ? {} : { permitLength }),
    };
  } catch {
    return { selector, entrypoint };
  }
}
export function decodePermit2(permit2: any) {
  if (!permit2 || typeof permit2 !== "object") return null;
  const domain = permit2.eip712?.domain ?? permit2.domain ?? {};
  const message = permit2.eip712?.message ?? permit2.message ?? {};
  return {
    domain: {
      name: domain.name,
      chainId: domain.chainId,
      verifyingContract: domain.verifyingContract,
    },
    permitted: {
      token: message.permitted?.token,
      amount: message.permitted?.amount,
    },
    nonce: message.nonce,
    deadline: message.deadline,
    hasWitness: Object.keys(
      permit2.eip712?.types ?? permit2.types ?? {},
    ).includes("PermitWitnessTransferFrom"),
  };
}
export function quoteSlippageGap(res: QuoteResponse) {
  const exactOut = res.mode === "exact-out";
  const quotedValue = exactOut ? res.maxSellAmount : res.buyAmount;
  const floorValue = exactOut ? res.sellAmount : res.minBuyAmount;
  const quoted = BigInt(String(quotedValue));
  const floor = BigInt(String(floorValue));
  const gapPpm =
    quoted === 0n ? 0 : Number(((quoted - floor) * 1_000_000n) / quoted);
  return {
    quoted: String(quoted),
    floor: String(floor),
    gapPpm,
    ...(exactOut ? { semantics: "maxSellAmount" } : {}),
  };
}
