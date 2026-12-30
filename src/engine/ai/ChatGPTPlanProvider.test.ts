import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatGPTPlanProvider } from "./ChatGPTPlanProvider";

afterEach(() => vi.unstubAllGlobals());

describe("ChatGPT desktop plan provider", () => {
  it("forwards the selected model, conversation and project context through the protected desktop bridge", async () => {
    const generate = vi.fn().mockResolvedValue({ content: "Connected through ChatGPT", model: "test-model" });
    vi.stubGlobal("window", { nexusChatGPT: { generate, cancel: vi.fn() } });
    const provider = new ChatGPTPlanProvider("test-model");
    const request = {
      messages: [
        { role: "system" as const, content: "Follow project rules" },
        { role: "user" as const, content: "Create a platform" }
      ],
      projectContext: "{project}"
    };
    await expect(provider.generate(request)).resolves.toEqual({
      content: "Connected through ChatGPT",
      model: "test-model"
    });
    expect(generate).toHaveBeenCalledWith(expect.objectContaining({
      messages: request.messages,
      projectContext: "{project}",
      model: "test-model",
      requestId: expect.any(String)
    }));
  });

  it("rejects ChatGPT plan requests when the installed desktop bridge is unavailable", async () => {
    vi.stubGlobal("window", {});
    const provider = new ChatGPTPlanProvider("test-model");
    await expect(provider.generate({
      messages: [{ role: "user", content: "hello" }]
    })).rejects.toThrow("installed NEXUS desktop app");
  });

  it("does not start a request after cancellation", async () => {
    const generate = vi.fn();
    vi.stubGlobal("window", { nexusChatGPT: { generate, cancel: vi.fn() } });
    const controller = new AbortController();
    controller.abort();
    const provider = new ChatGPTPlanProvider("test-model");
    await expect(provider.generate({
      messages: [{ role: "user", content: "hello" }]
    }, controller.signal)).rejects.toThrow("cancelled");
    expect(generate).not.toHaveBeenCalled();
  });
  it("forwards in-flight cancellation to the Electron main process", async () => {
    let finishRequest: ((value: { content: string; model: string }) => void) | undefined;
    const generate = vi.fn(() => new Promise<{ content: string; model: string }>(resolve => {
      finishRequest = resolve;
    }));
    const cancel = vi.fn().mockResolvedValue(true);
    vi.stubGlobal("window", { nexusChatGPT: { generate, cancel } });
    const controller = new AbortController();
    const provider = new ChatGPTPlanProvider("test-model");
    const pending = provider.generate({
      messages: [{ role: "user", content: "hello" }]
    }, controller.signal);
    await Promise.resolve();
    controller.abort();
    finishRequest?.({ content: "late response", model: "test-model" });
    await expect(pending).rejects.toThrow("cancelled");
    expect(cancel).toHaveBeenCalledWith(expect.any(String));
  });

});
