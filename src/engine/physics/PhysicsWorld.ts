import * as THREE from "three";
import { Scene } from "../core/Scene";
import { PhysicsBody } from "./PhysicsBody";
import { BoxCollider } from "./BoxCollider";

export interface PhysicsWorldOptions {
  gravity?: THREE.Vector3;
  groundY?: number;
  maxDeltaSeconds?: number;
}

/**
 * Initial deterministic physics system.
 * Supports gravity, force integration, linear damping and a horizontal ground plane.
 * Pairwise rigid-body collision solving is a later milestone.
 */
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
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError("deltaSeconds must be finite and non-negative");
    }
    const dt = Math.min(deltaSeconds, this.maxDeltaSeconds);
    if (dt === 0) return;

    for (const entity of scene.getEntities()) {
      if (!entity.active) continue;
      const body = entity.getComponent(PhysicsBody);
      if (!body || body.isStatic || !body.enabled) continue;

      if (!Number.isFinite(body.mass) || body.mass <= 0) {
        throw new RangeError(`Invalid mass on entity "${entity.name}"`);
      }

      if (body.useGravity) body.acceleration.add(this.gravity);
      body.velocity.addScaledVector(body.acceleration, dt);
      if (body.linearDamping > 0) {
        body.velocity.multiplyScalar(Math.max(0, 1 - body.linearDamping * dt));
      }
      entity.transform.position.addScaledVector(body.velocity, dt);
      body.acceleration.set(0, 0, 0);

      const collider = entity.getComponent(BoxCollider);
      if (collider && collider.enabled) {
        const halfHeight = Math.abs(collider.size.y * entity.transform.scale.y) * 0.5;
        const centerY = entity.transform.position.y + collider.offset.y;
        const bottom = centerY - halfHeight;
        if (bottom < this.groundY) {
          entity.transform.position.y += this.groundY - bottom;
          if (body.velocity.y < 0) {
            body.velocity.y = -body.velocity.y * Math.max(0, Math.min(body.restitution, 1));
            if (Math.abs(body.velocity.y) < 0.05) body.velocity.y = 0;
          }
        }
      } else if (entity.transform.position.y < this.groundY) {
        entity.transform.position.y = this.groundY;
        if (body.velocity.y < 0) body.velocity.y = 0;
      }
    }
  }
}
