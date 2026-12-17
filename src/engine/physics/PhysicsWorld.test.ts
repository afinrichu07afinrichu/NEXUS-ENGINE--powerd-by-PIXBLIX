import { describe, expect, it } from "vitest";
import { Scene } from "../core/Scene";
import { Entity } from "../core/Entity";
import { PhysicsBody } from "./PhysicsBody";
import { BoxCollider } from "./BoxCollider";
import { PhysicsWorld } from "./PhysicsWorld";

function addBody(scene: Scene, name: string, position: [number, number, number], options: { isStatic?: boolean; size?: [number, number, number] } = {}) {
  const entity = scene.addEntity(new Entity(name));
  entity.transform.position.set(...position);
  const body = entity.addComponent(new PhysicsBody());
  body.isStatic = options.isStatic ?? false;
  const collider = entity.addComponent(new BoxCollider());
  collider.size.set(...(options.size ?? [1, 1, 1]));
  return { entity, body, collider };
}

describe("PhysicsWorld", () => {
  it("integrates gravity and resolves a body against the ground", () => {
    const scene = new Scene();
    const actor = addBody(scene, "actor", [0, 3, 0]);
    const world = new PhysicsWorld();
    for (let i = 0; i < 180; i += 1) world.step(scene, 1 / 60);
    expect(actor.entity.transform.position.y).toBeCloseTo(0.5, 2);
    expect(actor.body.velocity.y).toBe(0);
  });

  it("resolves overlap against a static wall and removes inward velocity", () => {
    const scene = new Scene();
    addBody(scene, "wall", [1, 1, 0], { isStatic: true, size: [0.5, 2, 2] });
    const actor = addBody(scene, "actor", [0, 1, 0]);
    actor.body.useGravity = false;
    actor.body.velocity.x = 5;
    const world = new PhysicsWorld();
    for (let i = 0; i < 20; i += 1) world.step(scene, 1 / 60);
    expect(actor.entity.transform.position.x).toBeCloseTo(0.25, 2);
    expect(actor.body.velocity.x).toBeCloseTo(0, 5);
  });

  it("does not move static bodies", () => {
    const scene = new Scene();
    const fixed = addBody(scene, "fixed", [2, 4, 1], { isStatic: true });
    const world = new PhysicsWorld();
    world.step(scene, 1 / 60);
    expect(fixed.entity.transform.position.toArray()).toEqual([2, 4, 1]);
  });

  it("rejects invalid delta values", () => {
    const world = new PhysicsWorld();
    expect(() => world.step(new Scene(), Number.NaN)).toThrow();
    expect(() => world.step(new Scene(), -1)).toThrow();
  });
});
