import type { AIProvider, AIRequest, AIResponse } from "./AIProvider";

export interface ChatGPTDesktopBridge {
  connect(): Promise<{ connected: boolean; sharing: boolean; email: string; models: Array<{ slug: string; displayName: string }> }>;
  status(): Promise<{ connected: boolean; sharing: boolean; email: string; models: Array<{ slug: string; displayName: string }> }>;
  generate(input: { messages: AIRequest["messages"]; projectContext?: string; model: string; requestId: string }): Promise<AIResponse>;
  cancel(requestId: string): Promise<boolean>;
  disconnect(): Promise<{ disconnected: boolean; remoteRevocationConfirmed: boolean }>;
  openUsage(): Promise<void>;
}

declare global {
  interface Window {
    nexusChatGPT?: ChatGPTDesktopBridge;
  }
}

export class ChatGPTPlanProvider implements AIProvider {
  readonly id = "chatgpt-plan";
  readonly label = "ChatGPT plan";
  constructor(private readonly model: string) {}

  async generate(request: AIRequest, signal?: AbortSignal): Promise<AIResponse> {
    if (signal?.aborted) throw new Error("ChatGPT request was cancelled.");
    if (!window.nexusChatGPT) {
      throw new Error("Connect ChatGPT from the installed NEXUS desktop app. The hosted web editor uses API-key providers.");
    }
    const requestId = crypto.randomUUID();
    const cancel = () => { void window.nexusChatGPT?.cancel(requestId); };
    signal?.addEventListener("abort", cancel, { once: true });
    try {
      const result = await window.nexusChatGPT.generate({
        messages: request.messages,
        projectContext: request.projectContext,
        model: this.model,
        requestId
      });
      if (signal?.aborted) throw new Error("ChatGPT request was cancelled.");
      return result;
    } finally {
      signal?.removeEventListener("abort", cancel);
    }
  }
}
