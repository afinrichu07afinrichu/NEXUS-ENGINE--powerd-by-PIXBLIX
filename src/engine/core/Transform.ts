import * as THREE from "three";
import { Component } from "./Component";

/** Local transform data shared by render, physics and editor systems. */
export class Transform extends Component {
  readonly position = new THREE.Vector3();
  readonly rotation = new THREE.Euler(0, 0, 0, "XYZ");
  readonly scale = new THREE.Vector3(1, 1, 1);

  get matrix(): THREE.Matrix4 {
    return new THREE.Matrix4().compose(
      this.position,
      new THREE.Quaternion().setFromEuler(this.rotation),
      this.scale
    );
  }

  reset(): void {
    this.position.set(0, 0, 0);
    this.rotation.set(0, 0, 0);
    this.scale.set(1, 1, 1);
  }
}
