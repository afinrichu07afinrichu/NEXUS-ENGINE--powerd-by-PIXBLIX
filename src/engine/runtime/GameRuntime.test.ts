import { describe, expect, it } from "vitest";
import { createRuntimeBody, FixedStepClock, GameRuntime } from "./GameRuntime";

describe("FixedStepClock", () => {
  it("runs deterministic fixed steps and caps catch-up work", () => {
    const clock = new FixedStepClock(1 / 60, 3);
    let steps = 0;
    expect(clock.advance(1, () => { steps += 1; })).toBe(3);
    expect(steps).toBe(3);
  });
});

describe("GameRuntime", () => {
  it("applies gravity and settles a body on the ground", () => {
    const world = new GameRuntime();
    const actor = createRuntimeBody("player", [0, 3, 0]);
    world.addBody(actor);
    for (let index = 0; index < 120; index += 1) world.step(1 / 60);
    expect(actor.position[1]).toBeCloseTo(0.5);
    expect(actor.grounded).toBe(true);
    expect(actor.velocity[1]).toBe(0);
  });

  it("uses sampled terrain height for ground collision", () => {
    const world = new GameRuntime({ groundHeightAt: (x, z) => 2 + x * 0.1 + z * 0.05 });
    const actor = createRuntimeBody("terrain-walker", [10, 8, 5]);
    world.addBody(actor);
    for (let index = 0; index < 120; index += 1) world.step(1 / 60);
    expect(actor.position[1]).toBeCloseTo(3.75);
    expect(actor.grounded).toBe(true);
  });

  it("rejects non-finite sampled terrain heights", () => {
    const world = new GameRuntime({ groundHeightAt: () => Number.NaN });
    world.addBody(createRuntimeBody("actor", [0, 1, 0]));
    expect(() => world.step(1 / 60)).toThrow(/Terrain collision height/);
  });

  it("supports directional movement and grounded jump", () => {
    const world = new GameRuntime();
    const actor = createRuntimeBody("player", [0, 0.5, 0]);
    actor.grounded = true;
    world.addBody(actor);
    world.step(1 / 60, { moveX: 1, jump: true });
    expect(actor.position[0]).toBeGreaterThan(0);
    expect(actor.velocity[1]).toBeGreaterThan(0);
    expect(actor.grounded).toBe(false);
  });

  it("rejects duplicate bodies and unsafe delta values", () => {
    const world = new GameRuntime();
    world.addBody(createRuntimeBody("same", [0, 1, 0]));
    expect(() => world.addBody(createRuntimeBody("same", [0, 1, 0]))).toThrow();
    expect(() => world.step(1)).toThrow();
  });

  it("rejects invalid runtime configuration", () => {
    expect(() => new GameRuntime({ gravity: Number.NaN })).toThrow();
    expect(() => new GameRuntime({ fixedDelta: 0 })).toThrow();
    expect(() => new GameRuntime({ maxSubSteps: 1.5 })).toThrow();
  });

  it("lands on a static AABB platform", () => {
    const world = new GameRuntime({ groundY: -100 });
    const platform = createRuntimeBody("platform", [0, 0, 0], [2, 0.25, 2], true);
    const actor = createRuntimeBody("actor", [0, 2, 0]);
    world.addBody(platform);
    world.addBody(actor);
    for (let index = 0; index < 120; index += 1) world.step(1 / 60);
    expect(actor.position[1]).toBeCloseTo(0.75);
    expect(actor.grounded).toBe(true);
  });

  it("stops horizontal movement at a static wall", () => {
    const world = new GameRuntime({ groundY: -100 });
    const wall = createRuntimeBody("wall", [1, 1, 0], [0.25, 2, 2], true);
    const actor = createRuntimeBody("actor", [0, 1, 0], [0.5, 0.5, 0.5]);
    world.addBody(wall);
    world.addBody(actor);
    for (let index = 0; index < 30; index += 1) world.step(1 / 60, { moveX: 1 });
    expect(actor.position[0]).toBeCloseTo(0.25);
    expect(actor.velocity[0]).toBe(0);
  });

  it("stops upward movement when the actor hits a ceiling", () => {
    const world = new GameRuntime({ groundY: -100, gravity: 0 });
    const ceiling = createRuntimeBody("ceiling", [0, 2, 0], [2, 0.25, 2], true);
    const actor = createRuntimeBody("actor", [0, 0.5, 0]);
    actor.velocity[1] = 50;
    world.addBody(ceiling);
    world.addBody(actor);
    world.step(1 / 60);
    expect(actor.position[1]).toBeCloseTo(1.25);
    expect(actor.velocity[1]).toBe(0);
  });

  it("ignores non-finite movement input safely", () => {
    const world = new GameRuntime();
    const actor = createRuntimeBody("actor", [0, 0.5, 0]);
    world.addBody(actor);
    world.step(1 / 60, { moveX: Number.NaN });
    expect(actor.position.every(Number.isFinite)).toBe(true);
  });
});
