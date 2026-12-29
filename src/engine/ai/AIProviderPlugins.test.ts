import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultAIProviderRegistry, AIProviderPluginRegistry } from "./AIProviderPlugins";

afterEach(() => vi.unstubAllGlobals());

describe("AI provider plugin registry", () => {
  it("registers OpenAI-compatible, Anthropic, and Gemini adapters", () => {
    const registry = createDefaultAIProviderRegistry();
    expect(registry.list().map(plugin => plugin.id)).toEqual([
      "openai-compatible",
      "anthropic",
      "google-gemini"
    ]);
  });

  it("allows additional provider plugins and rejects duplicate IDs", () => {
    const registry = new AIProviderPluginRegistry();
    const plugin = {
      id: "custom-test",
      label: "Custom test",
      description: "Test provider",
      defaultEndpoint: "https://example.test",
      create: () => ({ id: "custom-test", label: "Custom test", generate: async () => ({ content: "ok" }) })
    };
    registry.register(plugin);
    expect(registry.create("custom-test", { endpoint: "https://example.test", model: "test" }).id).toBe("custom-test");
    expect(() => registry.register(plugin)).toThrow("already registered");
    expect(() => registry.create("missing", { endpoint: "", model: "" })).toThrow("not registered");
  });

  it("sends Anthropic-native messages and extracts text blocks", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      model: "claude-test",
      content: [{ type: "text", text: "Hello from Claude" }]
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = createDefaultAIProviderRegistry().create("anthropic", {
      endpoint: "https://api.anthropic.com/v1/messages",
      model: "claude-test",
      apiKey: "test-key"
    });
    await expect(provider.generate({
      messages: [
        { role: "system", content: "Be helpful" },
        { role: "user", content: "hello" }
      ]
    })).resolves.toEqual({ content: "Hello from Claude", model: "claude-test" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(init.headers["x-api-key"]).toBe("test-key");
    expect(init.headers["anthropic-version"]).toBe("2023-06-01");
    expect(JSON.parse(init.body).system).toBe("Be helpful");
  });

  it("sends Gemini-native generateContent requests and extracts text", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: "Hello from Gemini" }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = createDefaultAIProviderRegistry().create("google-gemini", {
      endpoint: "https://generativelanguage.googleapis.com/v1beta",
      model: "gemini-test",
      apiKey: "test-key"
    });
    await expect(provider.generate({
      messages: [
        { role: "system", content: "Be helpful" },
        { role: "user", content: "hello" }
      ]
    })).resolves.toEqual({ content: "Hello from Gemini", model: "gemini-test" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent");
    expect(init.headers["x-goog-api-key"]).toBe("test-key");
    expect(JSON.parse(init.body).systemInstruction.parts[0].text).toBe("Be helpful");
  });

  it("requires API keys for native hosted providers and rejects insecure remote URLs", () => {
    const registry = createDefaultAIProviderRegistry();
    expect(() => registry.create("anthropic", {
      endpoint: "https://api.anthropic.com/v1/messages",
      model: "claude-test"
    })).toThrow("API key is required");
    expect(() => registry.create("google-gemini", {
      endpoint: "http://example.test/v1beta",
      model: "gemini-test",
      apiKey: "key"
    })).toThrow("HTTPS");
  });
});
