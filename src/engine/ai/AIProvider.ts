export interface AIMessage { role: "system" | "user" | "assistant"; content: string; }
export interface AIRequest { messages: AIMessage[]; projectContext?: string; }
export interface AIResponse { content: string; model?: string; }
export interface AIProvider {
  readonly id: string;
  readonly label: string;
  generate(request: AIRequest, signal?: AbortSignal): Promise<AIResponse>;
}

/**
 * Provider-neutral bridge. A real provider must be explicitly supplied by the
 * host application; no API key, network endpoint, or third-party AI is assumed.
 */
export class AIBridge {
  private provider: AIProvider | null = null;
  connect(provider: AIProvider): void {
    if (!provider.id.trim()) throw new Error("AI provider id is required");
    this.provider = provider;
  }
  disconnect(): void { this.provider = null; }
  get connected(): boolean { return this.provider !== null; }
  get providerName(): string | null { return this.provider?.label ?? null; }
  async generate(request: AIRequest, signal?: AbortSignal): Promise<AIResponse> {
    if (!this.provider) throw new Error("AI Bridge is not connected. Configure an AIProvider in the host app first.");
    if (!request.messages.length) throw new Error("At least one message is required");
    return this.provider.generate(request, signal);
  }
}
