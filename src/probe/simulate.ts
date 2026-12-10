import { createPublicClient, http, type Address, type Hex } from "viem";
import { decodeRevert } from "../errors.js";
import type { RevertResult } from "../types.js";
const hexData = (value: unknown): Hex | null =>
  typeof value === "string" &&
  /^0x[0-9a-fA-F]{8,}$/.test(value) &&
  value.length >= 10
    ? (value as Hex)
    : null;
function structuredRevert(error: unknown): {
  data: Hex | null;
  revert: RevertResult | null;
} {
  const e = error as any;
  // RPC clients place revert data in several structured locations depending on the transport.
  for (const value of [
    e?.data,
    e?.cause?.data,
    e?.cause?.cause?.data,
    e?.raw,
    e?.cause?.data?.data,
  ]) {
    const data = hexData(value);
    if (data) return { data, revert: null };
  }
  const name = e?.errorName ?? e?.cause?.errorName ?? e?.cause?.data?.errorName;
  const args = e?.args ?? e?.cause?.args ?? e?.cause?.data?.args;
  return typeof name === "string"
    ? {
        data: null,
        revert: {
          kind: name.startsWith("Panic") ? "Panic" : "SettlerError",
          name,
          args: Array.isArray(args) ? args : [],
        },
      }
    : { data: null, revert: null };
}
export async function simulateTransaction(
  client: ReturnType<typeof createPublicClient>,
  tx: { to: Address; data: Hex; value?: string },
  from: Address,
) {
  let targetCode: "has-code" | "no-code" | "unknown" = "unknown";
  try {
    targetCode = (await client.getCode({ address: tx.to }))
      ? "has-code"
      : "no-code";
  } catch {
    /* unknown */
  }
  try {
    await client.call({
      to: tx.to,
      data: tx.data,
      value: tx.value ? BigInt(tx.value) : undefined,
      account: from,
    });
    return {
      attempted: true,
      ok: true,
      reason: null,
      revert: null,
      targetCode,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const structured = structuredRevert(error);
    const match = structured.data ? null : message.match(/0x[0-9a-fA-F]{8,}/);
    const data = structured.data ?? (match && hexData(match[0]));
    const revert = structured.revert ?? (data ? decodeRevert(data) : null);
    return {
      attempted: true,
      ok: false,
      reason: revert ? null : message,
      revert,
      targetCode,
    };
  }
}
export { http };
