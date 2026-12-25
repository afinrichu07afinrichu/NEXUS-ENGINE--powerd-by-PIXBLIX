import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenAICompatibleProvider } from "./OpenAICompatibleProvider";

afterEach(() => vi.unstubAllGlobals());

describe("OpenAICompatibleProvider", () => {
  it("sends a bounded chat-completions request and returns the assistant response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      model: "test-model",
      choices: [{ message: { content: "Hello from AI" } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new OpenAICompatibleProvider({
      endpoint: "https://example.test/v1/chat/completions",
      apiKey: "test-secret",
      model: "test-model"
    });

    await expect(provider.generate({ messages: [{ role: "user", content: "hello" }] }))
      .resolves.toEqual({ content: "Hello from AI", model: "test-model" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://example.test/v1/chat/completions");
    expect(init.headers.Authorization).toBe("Bearer test-secret");
    expect(JSON.parse(init.body).messages).toEqual([{ role: "user", content: "hello" }]);
  });

  it("includes bounded project context in a standard system message", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: "Context received" } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new OpenAICompatibleProvider({ endpoint: "https://example.test/chat", model: "m" });
    await provider.generate({
      messages: [{ role: "user", content: "What is in this scene?" }],
      projectContext: "Scene: Main; Objects: Player, Ground"
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.projectContext).toBeUndefined();
    expect(body.messages[0].role).toBe("system");
    expect(body.messages[0].content).toContain("Scene: Main; Objects: Player, Ground");
  });
  it("rejects insecure remote endpoints and accepts local development endpoints", () => {
    expect(() => new OpenAICompatibleProvider({ endpoint: "http://example.test/chat", model: "m" })).toThrow("HTTPS");
    expect(() => new OpenAICompatibleProvider({ endpoint: "http://localhost:3000/chat", model: "m" })).not.toThrow();
  });

  it("rejects invalid messages and excessive request sizes before networking", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const provider = new OpenAICompatibleProvider({ endpoint: "https://example.test/chat", model: "m" });
    await expect(provider.generate({ messages: [] })).rejects.toThrow("At least one");
    await expect(provider.generate({ messages: [{ role: "user", content: "x".repeat(100_001) }] }))
      .rejects.toThrow("100 KB");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects malformed provider responses and HTTP failures", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [] }), { status: 200 }))
      .mockResolvedValueOnce(new Response("unavailable", { status: 503, statusText: "Service Unavailable" })));
    const provider = new OpenAICompatibleProvider({ endpoint: "https://example.test/chat", model: "m" });
    await expect(provider.generate({ messages: [{ role: "user", content: "hello" }] }))
      .rejects.toThrow("did not contain a completion");
    await expect(provider.generate({ messages: [{ role: "user", content: "hello" }] }))
      .rejects.toThrow("HTTP 503");
  });

  it("honours caller cancellation", async () => {
    vi.stubGlobal("fetch", vi.fn((_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    })));
    const provider = new OpenAICompatibleProvider({ endpoint: "https://example.test/chat", model: "m" });
    const controller = new AbortController();
    const pending = provider.generate({ messages: [{ role: "user", content: "hello" }] }, controller.signal);
    controller.abort();
    await expect(pending).rejects.toThrow("cancelled");
  });
});
