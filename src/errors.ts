import { decodeAbiParameters, toFunctionSelector, type Hex } from "viem";
import type { RevertResult } from "./types.js";
const signatures = [
  "InvalidOffset()",
  "Shortfall(uint256)",
  "ConfusedDeputy()",
  "InvalidTarget()",
  "ReceivePolicyBlocked(address)",
  "HyperCoreSystemAddress(address)",
  "InvalidSender()",
  "ForwarderNotAllowed()",
  "InvalidSignatureLen()",
  "TooMuchSlippage(address,uint256,uint256)",
  "ExcessiveSellAmount(address,uint256,uint256)",
  "ActionInvalid(uint256,bytes4,bytes)",
  "UnknownForkId(uint8)",
  "SignatureExpired(uint256)",
  "MsgValueMismatch(uint256,uint256)",
  "ReentrantCallback(uint256)",
  "CallbackNotSpent(uint256)",
  "ReentrantMetatransaction(bytes32)",
  "ReentrantPayer(address)",
  "WitnessNotSpent(bytes32)",
  "PayerSpent()",
  "DeltaNotPositive(address)",
  "DeltaNotNegative(address)",
  "ZeroSellAmount(address)",
  "ZeroBuyAmount(address)",
  "BoughtSellToken(address)",
  "TokenHashCollision(address,address)",
  "ZeroToken()",
  "NotConverged()",
  "UnknownPoolManagerId(uint8)",
  "Underpayment(uint256,uint256)",
  "PermitFailed()",
  "InvalidSignature()",
  "PermitExpired()",
  "UnsupportedPermitType()",
  "InvalidFeeToken()",
  "InvalidTokenAmountsLength()",
];
const typesFor = (sig: string) =>
  sig
    .slice(sig.indexOf("(") + 1, -1)
    .split(",")
    .filter(Boolean);
// Build the Settler error table once so selectors map to names and ABI argument types.
const selectors = new Map(
  signatures.map((sig) => [
    toFunctionSelector(sig).toLowerCase(),
    { name: sig.slice(0, sig.indexOf("(")), types: typesFor(sig) },
  ]),
);
export const ERROR_ADVICE: Record<string, string> = {
  INPUT_INVALID:
    "Send exactly one amount and valid, supported token and chain parameters.",
  RECIPIENT_NOT_SUPPORTED:
    "Use a recipient supported by the selected swap route.",
  SWAP_VALIDATION_FAILED:
    "Fix the validation issue returned in the error data before retrying.",
  TOKEN_NOT_SUPPORTED:
    "Replace the token with one supported on the requested chain.",
  USER_NOT_AUTHORIZED: "Use an API identity authorized for this request.",
  PROTECTED_SOURCES_NOT_ALLOWED:
    "Remove protected sources or obtain authorization for them.",
  TAKER_NOT_AUTHORIZED_FOR_TRADE: "Use an authorized taker for this trade.",
  RECIPIENT_NOT_AUTHORIZED_FOR_TRADE:
    "Use an authorized recipient for this trade.",
  XSTOCKS_NOT_AUTHORIZED:
    "Obtain xStocks authorization or choose another asset.",
  BUY_TOKEN_NOT_AUTHORIZED_FOR_TRADE: "Use an authorized buy token.",
  SELL_TOKEN_NOT_AUTHORIZED_FOR_TRADE: "Use an authorized sell token.",
  INTERNAL_SERVER_ERROR:
    "Retry with backoff and contact 0x support if it persists.",
  UNCATEGORIZED:
    "Inspect the raw response and contact 0x support if it persists.",
  TRANSFER_FROM_FAILED:
    "Ensure the token balance and allowance cover the requested transfer.",
  InsufficientAllowance:
    "Approve enough tokens to the reported spender before submitting.",
  InsufficientBalance:
    "Fund the taker with enough sell tokens before submitting.",
  "TooMuchSlippage(address,uint256,uint256)":
    "Refresh the quote and submit before its slippage protection is exceeded.",
  "SignatureExpired(uint256)":
    "Create and submit a fresh signature before the deadline.",
  "PermitExpired()": "Create a permit with a future deadline.",
  InvalidNonce: "Use the current Permit2 nonce and do not replay signatures.",
  AllowanceExpired: "Refresh the allowance before submitting.",
  "Panic(0x11)": "Fix the arithmetic condition causing overflow or underflow.",
  "Panic(0x12)": "Avoid division or modulo by zero in the submitted call.",
};
export const ISSUE_ADVICE: Record<string, string> = {
  allowance:
    "Approve the reported spender for at least the quoted sell amount before submitting.",
  balance:
    "Fund the taker with enough sell tokens and native gas before submitting.",
  invalidSourcesPassed:
    "Remove unsupported sources from the sources parameter and request a fresh quote.",
};
for (const sig of signatures)
  ERROR_ADVICE[sig] ??=
    `Inspect ${sig} arguments and correct the submitted transaction before retrying.`;
export function decodeRevert(data: Hex): RevertResult {
  const selector = data.slice(0, 10).toLowerCase();
  try {
    if (selector === "0x08c379a0")
      return {
        kind: "Error",
        name: "Error",
        args: [
          ...decodeAbiParameters(
            [{ type: "string" }],
            `0x${data.slice(10)}` as Hex,
          ),
        ],
      };
    if (selector === "0x4e487b71") {
      const code = decodeAbiParameters(
        [{ type: "uint256" }],
        `0x${data.slice(10)}` as Hex,
      )[0];
      return {
        kind: "Panic",
        name: `Panic(0x${BigInt(code as bigint).toString(16)})`,
        args: [code],
      };
    }
    const item = selectors.get(selector);
    if (!item) return { kind: "Unknown", name: selector, args: [] };
    return {
      kind: "SettlerError",
      name: item.name,
      args: item.types.length
        ? [
            ...decodeAbiParameters(
              item.types.map((type) => ({ type })) as any,
              `0x${data.slice(10)}` as Hex,
            ),
          ]
        : [],
    };
  } catch {
    return { kind: "Unknown", name: selector, args: [] };
  }
}
export function adviceFor(name: string): string {
  if (ERROR_ADVICE[name]) return ERROR_ADVICE[name];
  const signature = signatures.find((sig) => sig.startsWith(`${name}(`));
  return ((signature && ERROR_ADVICE[signature]) ??
    ERROR_ADVICE[name.includes("Panic") ? `Panic(${name})` : "UNCATEGORIZED"])!;
}
export function adviceForIssues(issues: Record<string, unknown>): string {
  const advice = [
    ...new Set(
      Object.keys(issues)
        .map((key) => ISSUE_ADVICE[key])
        .filter((item): item is string => Boolean(item)),
    ),
  ];
  return advice.length ? advice.join("; ") : ERROR_ADVICE.UNCATEGORIZED!;
}
