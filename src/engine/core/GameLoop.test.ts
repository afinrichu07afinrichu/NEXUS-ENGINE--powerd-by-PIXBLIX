import { describe, expect, it } from "vitest";
import { EngineRuntime } from "./EngineRuntime";
import { GameLoop, type FrameScheduler } from "./GameLoop";
import { Scene } from "./Scene";

class FakeScheduler implements FrameScheduler {
  private nextId = 1;
  callbacks = new Map<number, (timeMs: number) => void>();
  request(callback: (timeMs: number) => void): number { const id = this.nextId++; this.callbacks.set(id, callback); return id; }
  cancel(handle: number): void { this.callbacks.delete(handle); }
  frame(timeMs: number): void { const entry = [...this.callbacks.entries()][0]; if (!entry) throw new Error("No scheduled frame"); this.callbacks.delete(entry[0]); entry[1](timeMs); }
}

describe("GameLoop", () => {
  it("advances the runtime in fixed steps", () => {
    const scheduler = new FakeScheduler(); const runtime = new EngineRuntime();
    const scene = new Scene(); runtime.addScene(scene);
    const loop = new GameLoop(runtime, { scheduler, fixedDeltaSeconds: 0.01 });
    loop.start(); scheduler.frame(0); scheduler.frame(50);
    expect(runtime.elapsedTime).toBeCloseTo(0.05, 8);
    expect(loop.elapsedSeconds).toBeCloseTo(0.05, 8);
    loop.stop(); expect(runtime.isRunning).toBe(false);
  });
  it("caps long frames and limits catch-up work", () => {
    const scheduler = new FakeScheduler(); const runtime = new EngineRuntime();
    runtime.addScene(new Scene());
    const loop = new GameLoop(runtime, { scheduler, fixedDeltaSeconds: 0.01, maxFrameDeltaSeconds: 1, maxSubSteps: 3 });
    loop.start(); scheduler.frame(0); scheduler.frame(500);
    expect(runtime.elapsedTime).toBeCloseTo(0.03, 8);
    loop.stop();
  });
  it("does not schedule duplicate loops when started twice", () => {
    const scheduler = new FakeScheduler(); const runtime = new EngineRuntime();
    const loop = new GameLoop(runtime, { scheduler });
    loop.start(); loop.start(); expect(scheduler.callbacks.size).toBe(1); loop.stop();
    expect(scheduler.callbacks.size).toBe(0);
  });
  it("stops and reports invalid frame timestamps", () => {
    const scheduler = new FakeScheduler(); const runtime = new EngineRuntime();
    const errors: unknown[] = [];
    const loop = new GameLoop(runtime, { scheduler, onError: error => errors.push(error) });
    loop.start(); scheduler.frame(Number.NaN);
    expect(loop.isRunning).toBe(false); expect(errors).toHaveLength(1);
  });
  it("rejects invalid timing configuration", () => {
    expect(() => new GameLoop(new EngineRuntime(), { fixedDeltaSeconds: 0 })).toThrow(RangeError);
  });
});
