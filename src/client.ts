import type { QuoteParams } from "./types.js";
const endpoint = "https://api.0x.org/swap/permit2/quote";
const documentedParams = new Set<keyof QuoteParams>([
  "chainId",
  "buyToken",
  "sellToken",
  "taker",
  "sellAmount",
  "buyAmount",
  "txOrigin",
  "recipient",
  "slippagePpm",
  "slippageBps",
  "gasPrice",
  "swapFeeRecipient",
  "swapFeeBps",
  "swapFeePpm",
  "swapFeeToken",
  "excludedSources",
  "sources",
]);
export function redactParams(params: Record<string, unknown>): QuoteParams {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([key, value]) =>
        documentedParams.has(key as keyof QuoteParams) && value !== undefined,
    ),
  ) as QuoteParams;
}
export async function fetchQuote(
  params: QuoteParams,
  opts: { apiKey?: string | null; version?: string | null } = {},
) {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== undefined) query.set(k, String(v));
  const url = `${endpoint}?${query}`;
  const headers: Record<string, string> = {};
  if (opts.apiKey !== null)
    headers["0x-api-key"] = opts.apiKey ?? process.env.ZEROX_API_KEY ?? "";
  if (opts.version !== null) headers["0x-version"] = opts.version ?? "v2";
  let response: Response;
  try {
    response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    throw new Error(
      `0x quote request failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const rawBody = await response.text();
  let body: unknown = rawBody;
  try {
    body = JSON.parse(rawBody);
  } catch {
    /* preserve raw */
  }
  return {
    status: response.status,
    ok: response.ok,
    body,
    rawBody,
    url: url.replace(/(0x-api-key=)[^&]*/g, "$1[REDACTED]"),
  };
}
