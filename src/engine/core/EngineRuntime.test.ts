import { describe, expect, it } from "vitest";
import { EngineRuntime } from "./EngineRuntime";
import { Scene } from "./Scene";

describe("EngineRuntime", () => {
  it("registers and loads scenes while rejecting duplicate names", () => {
    const engine = new EngineRuntime();
    const first = new Scene("Main");
    engine.addScene(first);
    expect(engine.activeScene).toBe(first);
    expect(() => engine.addScene(new Scene("Main"))).toThrow("Scene already registered");
    const second = new Scene("Menu");
    engine.addScene(second);
    expect(engine.loadScene("Menu")).toBe(second);
    expect(engine.activeScene).toBe(second);
    expect(engine.elapsedTime).toBe(0);
  });

  it("does not advance until started and caps each frame delta", () => {
    const engine = new EngineRuntime();
    const scene = new Scene("Main");
    engine.addScene(scene);
    engine.update(0.05);
    expect(engine.elapsedTime).toBe(0);
    engine.start();
    engine.update(0.5);
    expect(engine.elapsedTime).toBeCloseTo(0.1);
    engine.stop();
    engine.update(0.05);
    expect(engine.elapsedTime).toBeCloseTo(0.1);
  });

  it("rejects invalid frame deltas while running", () => {
    const engine = new EngineRuntime();
    engine.addScene(new Scene());
    engine.start();
    expect(() => engine.update(Number.NaN)).toThrow("deltaSeconds");
    expect(() => engine.update(-0.1)).toThrow("deltaSeconds");
  });

  it("resets elapsed time when switching scenes", () => {
    const engine = new EngineRuntime();
    engine.addScene(new Scene("A"));
    engine.addScene(new Scene("B"));
    engine.start();
    engine.update(0.05);
    expect(engine.elapsedTime).toBeCloseTo(0.05);
    engine.loadScene("B");
    expect(engine.elapsedTime).toBe(0);
  });
});
