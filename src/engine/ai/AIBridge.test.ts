import { describe, expect, it } from "vitest";
import { AIBridge } from "./AIProvider";

describe("AIBridge", () => {
  it("requires a configured provider before generation", async () => {
    await expect(new AIBridge().generate({ messages: [{ role: "user", content: "hello" }] }))
      .rejects.toThrow("not connected");
  });
});
