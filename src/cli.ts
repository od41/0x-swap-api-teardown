const [command, id] = process.argv.slice(2);
try {
  if (command !== "report" && !process.env.ZEROX_API_KEY)
    throw new Error(
      "ZEROX_API_KEY is required; create one at https://dashboard.0x.org",
    );
  const [{ cases }, { loadConfig }, { runMatrix, runOne }, { report }] =
    await Promise.all([
      import("./probe/cases.js"),
      import("./config.js"),
      import("./probe/run.js"),
      import("./report.js"),
    ]);
  if (command === "report") await report();
  else {
    const config = loadConfig();
    if (command === "probe") {
      const c = cases.find((x) => x.id === id);
      if (!c) throw new Error(`Unknown case: ${id}`);
      console.log(JSON.stringify(await runOne(c, config), null, 2));
    } else if (command === "matrix") await runMatrix(cases, config);
    else
      throw new Error("Usage: node src/cli.ts <probe <case-id>|matrix|report>");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
export {};
