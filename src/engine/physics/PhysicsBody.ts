import * as THREE from "three";
import { Component } from "../core/Component";

/** Lightweight rigid-body state. PhysicsWorld owns integration and collision response. */
export class PhysicsBody extends Component {
  readonly velocity = new THREE.Vector3();
  readonly acceleration = new THREE.Vector3();
  mass = 1;
  useGravity = true;
  isStatic = false;
  restitution = 0;
  linearDamping = 0;

  applyForce(force: THREE.Vector3): void {
    if (this.isStatic) return;
    if (!Number.isFinite(this.mass) || this.mass <= 0) {
      throw new RangeError("PhysicsBody mass must be greater than zero");
    }
    this.acceleration.addScaledVector(force, 1 / this.mass);
  }

  clearMotion(): void {
    this.velocity.set(0, 0, 0);
    this.acceleration.set(0, 0, 0);
  }
}
