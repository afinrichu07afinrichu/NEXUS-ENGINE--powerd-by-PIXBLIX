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
});
