import * as THREE from "three";
import { Component } from "../core/Component";

/** Axis-aligned box collider dimensions in local units. */
export class BoxCollider extends Component {
  readonly size = new THREE.Vector3(1, 1, 1);
  readonly offset = new THREE.Vector3();

  getHalfExtents(target = new THREE.Vector3()): THREE.Vector3 {
    return target.copy(this.size).multiplyScalar(0.5);
  }
}
