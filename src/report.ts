import { readFile, writeFile } from "node:fs/promises";
import { table } from "./probe/run.js";
import type { MatrixResult } from "./types.js";
const esc = (s: unknown) => String(s ?? "").replaceAll("|", "\\|");
const redact = (text: string) => {
  const key = process.env.ZEROX_API_KEY;
  return key ? text.replaceAll(key, "[REDACTED]") : text;
};
export async function report() {
  const matrix = JSON.parse(
    await readFile("results/latest.json", "utf8"),
  ) as MatrixResult;
  const readme = await readFile("README.md", "utf8");
  const start = "<!-- BEGIN:RESULTS -->",
    end = "<!-- END:RESULTS -->";
  const a = readme.indexOf(start),
    b = readme.indexOf(end);
  if (a < 0 || b < 0 || b < a)
    throw new Error("README.md is missing valid results markers");
  const nextReadme =
    readme.slice(0, a + start.length) +
    "\n" +
    table(matrix.results) +
    readme.slice(b);
  await writeFile("README.md", redact(nextReadme));
  let doc = "# Failure modes\n\n";
  for (const r of matrix.results) {
    const decoded = {
      decoded: r.decoded,
      permit: r.permit,
      slippage: r.slippage,
    };
    doc += [
      `## ${r.title}\n\n${r.what}\n\n**Request**\n\n\`\`\`json\n`,
      `${JSON.stringify(r.request, null, 2)}\n\`\`\`\n\n**Decoded calldata**\n\n`,
      `\`\`\`json\n${JSON.stringify(decoded, null, 2)}\n`,
      `\`\`\`\n\n**Raw API body**\n\n\`\`\`\n${r.apiRaw}\n\`\`\`\n\n`,
      `**Simulation**\n\n${JSON.stringify(r.simulation, null, 2)}\n\n`,
      `**Advice** ${r.advice}\n\n**Verdict** ${r.verdict}\n\n`,
      ...(r.notes.length
        ? [
            `**Why it happened**\n\n${r.notes.map((note) => `- ${note}`).join("\n")}\n\n`,
          ]
        : []),
    ].join("");
  }
  await writeFile("docs/failure-modes.md", redact(doc));
}
if (import.meta.url === `file://${process.argv[1]}`)
  report().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
