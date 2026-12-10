import { decodeAbiParameters, toFunctionSelector, type Hex } from "viem";
import type { RevertResult } from "./types.js";
// From 0xProject/0x-settler src/core/SettlerErrors.sol
const SETTLER_ERROR_SIGNATURES = [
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
// From Uniswap/permit2 src/libraries/SignatureVerification.sol
const PERMIT2_ERROR_SIGNATURES = [
  "InvalidSignatureLength()",
  "InvalidSignature()",
  "InvalidSigner()",
  "InvalidContractSignature()",
];
const typesFor = (sig: string) =>
  sig
    .slice(sig.indexOf("(") + 1, -1)
    .split(",")
    .filter(Boolean);
// Build the Settler error table once so selectors map to names and ABI argument types.
const selectors = new Map(
  [
    ...SETTLER_ERROR_SIGNATURES.map((sig) => [sig, "SettlerError"] as const),
    ...PERMIT2_ERROR_SIGNATURES.map((sig) => [sig, "Permit2Error"] as const),
  ].map(([sig, kind]) => [
    toFunctionSelector(sig).toLowerCase(),
    { name: sig.slice(0, sig.indexOf("(")), types: typesFor(sig), kind },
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
  "InvalidSignatureLength()":
    "Quote calldata is not submittable as returned: append the taker's Permit2 signature before sending.",
  "InvalidSignature()":
    "The appended permit signature does not recover to the taker; re-sign the permit2 payload.",
  "InvalidSigner()": "The permit was signed by an address other than the taker.",
  "InvalidContractSignature()":
    "Smart-contract takers must return the EIP-1271 magic value from isValidSignature.",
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
export const LIQUIDITY_UNAVAILABLE_ADVICE =
  "No route exists for this pair on this chain: treat liquidityAvailable=false as 'cannot trade', not as a successful quote.";
for (const sig of [...SETTLER_ERROR_SIGNATURES, ...PERMIT2_ERROR_SIGNATURES])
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
      kind: item.kind,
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
  const signature = [...SETTLER_ERROR_SIGNATURES, ...PERMIT2_ERROR_SIGNATURES].find(
    (sig) => sig.startsWith(`${name}(`),
  );
  return ((signature && ERROR_ADVICE[signature]) ??
    ERROR_ADVICE[name.includes("Panic") ? `Panic(${name})` : "UNCATEGORIZED"])!;
}
const isPresentIssue = (value: unknown) => {
  if (value == null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object")
    return Object.values(value).some((property) => property != null);
  return true;
};
export function hasPresentIssues(issues: Record<string, unknown>): boolean {
  return Object.entries(issues).some(
    ([key, value]) => Boolean(ISSUE_ADVICE[key]) && isPresentIssue(value),
  );
}
export function adviceForIssues(issues: Record<string, unknown>): string {
  const advice = [
    ...new Set(
      Object.keys(issues)
        .filter((key) => isPresentIssue(issues[key]))
        .map((key) => ISSUE_ADVICE[key])
        .filter((item): item is string => Boolean(item)),
    ),
  ];
  if (!advice.length) return ERROR_ADVICE.UNCATEGORIZED!;
  // Each sentence ends with a period, so join on the sentence boundary rather
  // than producing ".; " in the generated table.
  return advice.map((item) => item.replace(/\.\s*$/, "")).join("; ") + ".";
}
export function adviceForStatus(status: number, message: string | null): string {
  if (status === 401)
    return "Send the 0x-api-key header; keys are created in the 0x dashboard.";
  if (status === 400)
    return /version/i.test(message ?? "")
      ? "Send 0x-version: v2 with every request."
      : ERROR_ADVICE.INPUT_INVALID!;
  if (status === 403)
    return "The key or taker is not authorized for this trade; check dashboard access.";
  if (status === 422) return "This token pair is not authorized for your tier.";
  if (status === 429)
    return "Back off and retry: the free tier rate-limits quotes.";
  if (status >= 500 && status < 600)
    return "Retry with backoff; a 5xx is 0x-side, not your request.";
  return ERROR_ADVICE.UNCATEGORIZED!;
}
