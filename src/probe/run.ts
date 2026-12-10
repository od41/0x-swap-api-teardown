import { mkdir, writeFile } from "node:fs/promises";
import { createPublicClient, http, type Address } from "viem";
import { fetchQuote, redactParams } from "../client.js";
import {
  adviceFor,
  adviceForIssues,
  adviceForStatus,
  hasPresentIssues,
  LIQUIDITY_UNAVAILABLE_ADVICE,
} from "../errors.js";
import {
  decodePermit2,
  decodeSwapCalldata,
  quoteSlippageGap,
} from "../decode.js";
import { addresses } from "./cases.js";
import { simulateTransaction } from "./simulate.js";
import type { CaseResult, MatrixResult, ProbeCase } from "../types.js";
import type { Config } from "../config.js";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const short = (value: unknown) => String(value ?? "").slice(0, 160);
export async function runOne(
  c: ProbeCase,
  config: Config,
  publicClient = createPublicClient({ transport: http(config.rpcUrl) }),
): Promise<CaseResult> {
  const a = addresses(config.chainId);
  const built = c.build({
    chainId: config.chainId,
    taker: config.taker,
    usdc: a.usdc!,
    weth: a.weth!,
  });
  const result: CaseResult = {
    id: c.id,
    title: c.title,
    what: c.what,
    expected: c.expected,
    request: redactParams(built.params),
    api: null,
    apiRaw: "",
    simulation: null,
    decoded: null,
    permit: null,
    slippage: null,
    verdict: "Probe failed before a result was available: not started.",
    advice: adviceFor("UNCATEGORIZED")!,
    notes: [],
  };
  try {
    const response = await fetchQuote(built.params, {
      apiKey:
        built.clientOpts?.apiKey === undefined
          ? config.apiKey
          : built.clientOpts.apiKey,
      version:
        built.clientOpts?.version === null
          ? null
          : (built.clientOpts?.version ?? "v2"),
    });
    result.apiRaw = response.rawBody.slice(0, 4000);
    const body = response.body as any;
    // Some 0x error paths return plain text rather than the {name,message,data}
    // shape — the version-header rejection is one of them.
    const plainText =
      typeof response.body === "string" ? response.body.trim() : null;
    // INPUT_INVALID carries per-field reasons in data.details; they name the
    // exact parameter that failed, which is the useful half of the response.
    const details = Array.isArray(body?.data?.details)
      ? body.data.details.map((d: any) => ({
          field: typeof d?.field === "string" ? d.field : null,
          reason: typeof d?.reason === "string" ? d.reason : null,
        }))
      : null;
    result.api = {
      status: response.status,
      errorName: typeof body?.name === "string" ? body.name : null,
      message:
        typeof body?.message === "string"
          ? body.message
          : plainText
            ? plainText.slice(0, 200)
            : null,
      liquidityAvailable:
        typeof body?.liquidityAvailable === "boolean"
          ? body.liquidityAvailable
          : null,
      issues:
        body?.issues && typeof body.issues === "object" ? body.issues : null,
      details,
      minBuyAmount:
        body?.minBuyAmount == null ? null : String(body.minBuyAmount),
      buyAmount: body?.buyAmount == null ? null : String(body.buyAmount),
      blockNumber: body?.blockNumber == null ? null : body.blockNumber,
    };
    if (response.ok && body?.liquidityAvailable === false)
      result.notes.push(
        "The API answers 200 with liquidityAvailable=false rather than an error name; treat that as 'no route' in the integration, not as success.",
      );
    result.advice =
      result.api.issues && hasPresentIssues(result.api.issues)
        ? adviceForIssues(result.api.issues)
        : result.api.errorName
          ? adviceFor(result.api.errorName)
          : result.api.liquidityAvailable === false
            ? LIQUIDITY_UNAVAILABLE_ADVICE
            : adviceForStatus(result.api.status, result.api.message);
    if (response.ok && body?.transaction) {
      result.decoded = decodeSwapCalldata(body.transaction.data);
      if (result.decoded.note) result.notes.push(result.decoded.note);
      result.permit = decodePermit2(body.permit2);
      try {
        result.slippage = quoteSlippageGap(body);
      } catch {
        result.slippage = null;
      }
      if (c.simulate)
        result.simulation = await simulateTransaction(
          publicClient,
          body.transaction,
          config.taker,
        );
    } else if (c.simulate)
      result.simulation = {
        attempted: false,
        ok: false,
        reason: "API did not return a transaction",
        revert: null,
        targetCode: "unknown",
      };
    const rev = result.simulation?.revert?.name;
    if (rev === "InvalidSignatureLength()")
      result.notes.push(
        "Expected on an unsigned quote: the permit signature is missing, so the call reverts before balances are checked. The allowance/balance facts in `issues` are the useful signal here.",
      );
    const apiDescription =
      result.api.errorName ??
      (result.api.issues ? "issues present" : "a quote");
    // A chain revert is most specific, followed by an API rejection, then success states.
    if (result.simulation?.revert) {
      result.verdict =
        `API returned ${response.status} with ${apiDescription}; the chain ` +
        `reverted with ${short(rev)}.`;
    } else if (!response.ok) {
      const errorName = short(result.api.errorName ?? "unnamed error");
      const message = short(result.api.message ?? "no message");
      result.verdict = `API rejected at ${response.status} with ${errorName}: ${message}.`;
    } else if (result.simulation?.attempted && result.simulation.ok) {
      result.verdict =
        "API returned a quote and the simulated call succeeded; no client-side failure to report.";
    } else {
      result.verdict =
        "API returned a quote; not simulated (no transaction or simulation disabled).";
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    result.notes.push(message);
    result.verdict = `Probe failed before a result was available: ${short(message)}.`;
  }
  return result;
}
export async function runMatrix(caseList: ProbeCase[], config: Config) {
  const out: CaseResult[] = [];
  const publicClient = createPublicClient({ transport: http(config.rpcUrl) });
  for (let i = 0; i < caseList.length; i++) {
    const c = caseList[i];
    if (!c) continue;
    out.push(await runOne(c, config, publicClient));
    if (i < caseList.length - 1) await sleep(1200);
  }
  const matrix: MatrixResult = {
    generatedAt: new Date().toISOString(),
    chainId: config.chainId,
    taker: config.taker,
    zeroxVersion: "v2",
    results: out,
  };
  await mkdir(config.outDir, { recursive: true });
  await writeFile(
    `${config.outDir}/latest.json`,
    JSON.stringify(matrix, null, 2),
  );
  await writeFile(`${config.outDir}/latest.md`, table(out));
  return matrix;
}
const esc = (x: unknown) => String(x ?? "").replaceAll("|", "\\|");
function apiStatus(result: CaseResult) {
  if (!result.api) return "not reached";
  if (result.api.errorName) return `${result.api.status} + ${result.api.errorName}`;
  if (result.api.issues) return `${result.api.status} + issues`;
  return String(result.api.status);
}
export function table(results: CaseResult[]) {
  return (
    [
      "| Failure mode | API says | Chain says | What to do |",
      "|---|---|---|---|",
      ...results.map((r) => {
        const chain =
          r.simulation?.revert?.name ??
          (r.simulation
            ? r.simulation.attempted
              ? "no revert"
              : "not reached"
            : "n/a (not simulated)");
        const gap = r.slippage !== null ? ` (gap ${r.slippage.gapPpm} ppm)` : "";
        return `| ${esc(r.title)} | ${esc(apiStatus(r) + gap)} | ${esc(chain)} | ${esc(r.advice)} |`;
      }),
    ].join("\n") + "\n"
  );
}
