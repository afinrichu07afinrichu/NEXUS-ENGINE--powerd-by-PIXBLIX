import { Component } from "../core/Component";

export type GameEventPayload = Record<string, unknown>;
export type GameEventHandler = (payload: GameEventPayload) => void;

/** Small event-driven game logic component for gameplay state and triggers. */
export class GameLogic extends Component {
  private readonly handlers = new Map<string, Set<GameEventHandler>>();
  private readonly state = new Map<string, unknown>();

  setState<T>(key: string, value: T): void { this.state.set(key, value); }
  getState<T>(key: string, fallback?: T): T | undefined {
    return (this.state.has(key) ? this.state.get(key) : fallback) as T | undefined;
  }
  on(eventName: string, handler: GameEventHandler): () => void {
    if (!eventName.trim()) throw new Error("Event name is required");
    const listeners = this.handlers.get(eventName) ?? new Set<GameEventHandler>();
    listeners.add(handler);
    this.handlers.set(eventName, listeners);
    return () => {
      listeners.delete(handler);
      if (listeners.size === 0) this.handlers.delete(eventName);
    };
  }
  emit(eventName: string, payload: GameEventPayload = {}): void {
    for (const handler of [...(this.handlers.get(eventName) ?? [])]) handler(payload);
  }
  clearEvents(): void { this.handlers.clear(); }
  onDetach(): void { this.clearEvents(); }
}
