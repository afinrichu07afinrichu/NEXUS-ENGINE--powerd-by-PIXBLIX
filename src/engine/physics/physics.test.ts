import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Scene } from "../core/Scene";
import { PhysicsBody } from "./PhysicsBody";
import { BoxCollider } from "./BoxCollider";
import { PhysicsWorld } from "./PhysicsWorld";

describe("NEXUS PhysicsWorld", () => {
  it("integrates gravity into a dynamic entity", () => {
    const scene = new Scene(); const entity = scene.createEntity("Falling box");
    const body = entity.addComponent(new PhysicsBody()); body.useGravity = true;
    new PhysicsWorld({ maxDeltaSeconds: 1 }).step(scene, 0.1);
    expect(entity.transform.position.y).toBeCloseTo(-0.0981, 4);
    expect(body.velocity.y).toBeCloseTo(-0.981, 4);
  });
  it("keeps static entities in place", () => {
    const scene = new Scene(); const entity = scene.createEntity("Static platform");
    const body = entity.addComponent(new PhysicsBody()); body.isStatic = true;
    new PhysicsWorld({ maxDeltaSeconds: 1 }).step(scene, 0.1);
    expect(entity.transform.position.toArray()).toEqual([0, 0, 0]);
  });
  it("resolves a box against the ground plane", () => {
    const scene = new Scene(); const entity = scene.createEntity("Grounded box");
    entity.transform.position.y = 0.2; const body = entity.addComponent(new PhysicsBody());
    entity.addComponent(new BoxCollider());
    new PhysicsWorld({ maxDeltaSeconds: 1 }).step(scene, 0.1);
    expect(entity.transform.position.y).toBeCloseTo(0.5, 6); expect(body.velocity.y).toBe(0);
  });
  it("resolves overlapping dynamic and static box colliders", () => {
    const scene = new Scene();
    const dynamic = scene.createEntity("Dynamic"); dynamic.transform.position.x = 0;
    dynamic.addComponent(new PhysicsBody()); dynamic.addComponent(new BoxCollider());
    const fixed = scene.createEntity("Static"); fixed.transform.position.x = 0.75;
    const fixedBody = fixed.addComponent(new PhysicsBody()); fixedBody.isStatic = true; fixed.addComponent(new BoxCollider());
    new PhysicsWorld({ gravity: new THREE.Vector3(), maxDeltaSeconds: 1 }).step(scene, 0.01);
    expect(dynamic.transform.position.x).toBeLessThan(0);
    expect(fixed.transform.position.x).toBe(0.75);
  });
  it("applies force according to mass", () => {
    const body = new PhysicsBody(); body.mass = 2; body.applyForce(new THREE.Vector3(4, 0, 0));
    expect(body.acceleration.x).toBe(2);
  });
  it("rejects invalid time steps", () => {
    expect(() => new PhysicsWorld().step(new Scene(), Number.NaN)).toThrow(RangeError);
  });
});
