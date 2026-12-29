import { describe, expect, it } from "vitest";
import { AI_PROVIDER_PRESETS, getAIProviderPreset } from "./AIProviderCatalog";

describe("AI provider catalog", () => {
  it("contains unique provider IDs and labels", () => {
    expect(new Set(AI_PROVIDER_PRESETS.map(item => item.id)).size).toBe(AI_PROVIDER_PRESETS.length);
    expect(new Set(AI_PROVIDER_PRESETS.map(item => item.label)).size).toBe(AI_PROVIDER_PRESETS.length);
  });

  it("uses secure remote endpoints and permits HTTP only for local providers", () => {
    for (const preset of AI_PROVIDER_PRESETS) {
      const endpoint = new URL(preset.endpoint);
      const local = endpoint.hostname === "localhost" || endpoint.hostname === "127.0.0.1";
      expect(endpoint.protocol === "https:" || (local && endpoint.protocol === "http:")).toBe(true);
    }
  });

  it("marks local providers as not requiring a hosted API key", () => {
    expect(getAIProviderPreset("ollama")?.apiKeyRequired).toBe(false);
    expect(getAIProviderPreset("lm-studio")?.apiKeyRequired).toBe(false);
    expect(getAIProviderPreset("openai")?.apiKeyRequired).toBe(true);
  });

  it("returns undefined for an unknown provider", () => {
    expect(getAIProviderPreset("not-a-provider")).toBeUndefined();
  });
});
