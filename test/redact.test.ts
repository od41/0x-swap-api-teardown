import { describe, expect, it } from "vitest";
import { redactParams } from "../src/client.js";

describe("request redaction", () => {
  it("keeps documented params and drops unknown keys", () => {
    const params = redactParams({
      chainId: 8453,
      sellAmount: "1",
      apiKey: "fake-key",
      secret: "fake-key",
    });
    expect(params).toEqual({ chainId: 8453, sellAmount: "1" });
    expect(JSON.stringify({ request: params })).not.toContain("fake-key");
  });
});
