import * as THREE from "three";
import { Scene } from "../core/Scene";
import { PhysicsBody } from "./PhysicsBody";
import { BoxCollider } from "./BoxCollider";

export interface PhysicsWorldOptions {
  gravity?: THREE.Vector3;
  groundY?: number;
  maxDeltaSeconds?: number;
}

/** Deterministic AABB physics: gravity, forces, damping, ground and box-pair contacts. */
export class PhysicsWorld {
  readonly gravity: THREE.Vector3;
  readonly groundY: number;
  readonly maxDeltaSeconds: number;

  constructor(options: PhysicsWorldOptions = {}) {
    this.gravity = options.gravity?.clone() ?? new THREE.Vector3(0, -9.81, 0);
    this.groundY = options.groundY ?? 0;
    this.maxDeltaSeconds = options.maxDeltaSeconds ?? 1 / 30;
    if (!Number.isFinite(this.groundY) || !Number.isFinite(this.maxDeltaSeconds) || this.maxDeltaSeconds <= 0) {
      throw new RangeError("Invalid PhysicsWorld configuration");
    }
  }

  step(scene: Scene, deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) throw new RangeError("deltaSeconds must be finite and non-negative");
    const dt = Math.min(deltaSeconds, this.maxDeltaSeconds);
    if (dt === 0) return;
    const entities = scene.getEntities().filter(entity => entity.active);
    for (const entity of entities) {
      const body = entity.getComponent(PhysicsBody);
      if (!body || body.isStatic || !body.enabled) continue;
      if (!Number.isFinite(body.mass) || body.mass <= 0) throw new RangeError(`Invalid mass on entity "${entity.name}"`);
      if (body.useGravity) body.acceleration.add(this.gravity);
      body.velocity.addScaledVector(body.acceleration, dt);
      if (body.linearDamping > 0) body.velocity.multiplyScalar(Math.max(0, 1 - body.linearDamping * dt));
      entity.transform.position.addScaledVector(body.velocity, dt);
      body.acceleration.set(0, 0, 0);
      const collider = entity.getComponent(BoxCollider);
      if (collider?.enabled) {
        const halfY = Math.abs(collider.size.y * entity.transform.scale.y) * 0.5;
        const bottom = entity.transform.position.y + collider.offset.y - halfY;
        if (bottom < this.groundY) {
          entity.transform.position.y += this.groundY - bottom;
          if (body.velocity.y < 0) body.velocity.y = -body.velocity.y * Math.max(0, Math.min(body.restitution, 1));
          if (Math.abs(body.velocity.y) < 0.05) body.velocity.y = 0;
        }
      }
    }
    this.solveBoxPairs(entities);
  }

  private solveBoxPairs(entities: ReturnType<Scene["getEntities"]>): void {
    const collidables = entities.map(entity => ({
      entity,
      body: entity.getComponent(PhysicsBody),
      collider: entity.getComponent(BoxCollider)
    })).filter(item => item.collider?.enabled && item.body?.enabled);
    for (let i = 0; i < collidables.length; i += 1) {
      for (let j = i + 1; j < collidables.length; j += 1) {
        const a = collidables[i], b = collidables[j];
        const invA = a.body!.isStatic ? 0 : 1 / a.body!.mass;
        const invB = b.body!.isStatic ? 0 : 1 / b.body!.mass;
        const invTotal = invA + invB;
        if (invTotal === 0) continue;
        const halfA = a.collider!.size.clone().multiply(a.entity.transform.scale); halfA.set(Math.abs(halfA.x), Math.abs(halfA.y), Math.abs(halfA.z)).multiplyScalar(0.5);
        const halfB = b.collider!.size.clone().multiply(b.entity.transform.scale); halfB.set(Math.abs(halfB.x), Math.abs(halfB.y), Math.abs(halfB.z)).multiplyScalar(0.5);
        const centerA = a.entity.transform.position.clone().add(a.collider!.offset);
        const centerB = b.entity.transform.position.clone().add(b.collider!.offset);
        const delta = centerB.clone().sub(centerA);
        const overlap = new THREE.Vector3(
          halfA.x + halfB.x - Math.abs(delta.x),
          halfA.y + halfB.y - Math.abs(delta.y),
          halfA.z + halfB.z - Math.abs(delta.z)
        );
        if (overlap.x <= 0 || overlap.y <= 0 || overlap.z <= 0) continue;
        let axis: "x" | "y" | "z" = "x";
        if (overlap.y < overlap.x && overlap.y <= overlap.z) axis = "y";
        else if (overlap.z < overlap.x && overlap.z < overlap.y) axis = "z";
        const sign = delta[axis] >= 0 ? 1 : -1;
        const correction = overlap[axis] / invTotal;
        a.entity.transform.position[axis] -= sign * correction * invA;
        b.entity.transform.position[axis] += sign * correction * invB;
        const relativeVelocity = (b.body!.velocity[axis] - a.body!.velocity[axis]) * sign;
        if (relativeVelocity < 0) {
          const restitution = Math.min(a.body!.restitution, b.body!.restitution);
          const impulse = -(1 + Math.max(0, Math.min(restitution, 1))) * relativeVelocity / invTotal;
          a.body!.velocity[axis] -= sign * impulse * invA;
          b.body!.velocity[axis] += sign * impulse * invB;
        }
      }
    }
  }
}
