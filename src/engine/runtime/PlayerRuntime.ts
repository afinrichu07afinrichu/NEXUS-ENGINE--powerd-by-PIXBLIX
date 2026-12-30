import * as THREE from "three";
import type { NexusProject } from "../../scene";
import { FixedStepClock, GameRuntime, createRuntimeBody } from "./GameRuntime";
import { createPlayerProjectDefinition } from "./PlayerProject";
import { executeProjectScripts } from "../scripting/ProjectScriptRunner";

export interface PlayerRuntimeOptions {
  onExit?: () => void;
  pixelRatioLimit?: number;
}

/** Standalone Three.js player used by exported game builds (not the editor viewport). */
export class PlayerRuntime {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly physics = new GameRuntime();
  private readonly clock = new FixedStepClock();
  private readonly controls = new Set<string>();
  private readonly meshes = new Map<string, THREE.Mesh>();
  private readonly playerId: string | null;
  private readonly onExit?: () => void;
  private frame = 0;
  private previousTime = 0;
  private jumpQueued = false;
  private disposed = false;

  constructor(private readonly host: HTMLElement, project: NexusProject, options: PlayerRuntimeOptions = {}) {
    const definition = createPlayerProjectDefinition(project);
    this.playerId = definition.playerId;
    this.onExit = options.onExit;
    this.scene.background = new THREE.Color("#101827");
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);
    this.camera.position.set(6, 6, 9);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.pixelRatioLimit ?? 1.5));
    this.host.replaceChildren(this.renderer.domElement);
    this.scene.add(new THREE.HemisphereLight(0xd9e8ff, 0x344055, 2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(8, 14, 7);
    this.scene.add(sun);

    const groundY = Math.max(0, ...definition.objects.filter(item => item.kind === "plane").map(item => item.position[1] + item.halfExtents[1]));
    const runtime = new GameRuntime({ groundY });
    (this as { physics: GameRuntime }).physics = runtime;
    for (const item of definition.objects) {
      const geometry = item.kind === "sphere"
        ? new THREE.SphereGeometry(0.65, 24, 16)
        : item.kind === "plane"
          ? new THREE.BoxGeometry(1, 0.08, 1)
          : new THREE.BoxGeometry(1, 1, 1);
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.7 }));
      mesh.position.set(...item.position);
      const source = project.scene.objects.find(object => object.id === item.id)!;
      mesh.rotation.set(...source.rotation);
      mesh.scale.set(...source.scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.meshes.set(item.id, mesh);
      this.physics.addBody(createRuntimeBody(item.id, [...item.position], [...item.halfExtents], item.id !== this.playerId));
    }
    executeProjectScripts(project, this.physics);
    this.resize();
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
    this.frame = requestAnimationFrame(this.render);
  }

  private resize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private keyDown = (event: KeyboardEvent): void => {
    const key = event.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (key === " " && !this.controls.has(key)) this.jumpQueued = true;
    if (key === "escape") this.onExit?.();
    this.controls.add(key);
  };

  private keyUp = (event: KeyboardEvent): void => { this.controls.delete(event.key.toLowerCase()); };

  private render = (time: number): void => {
    if (this.disposed) return;
    if (this.previousTime && this.playerId) {
      const delta = Math.min(100, time - this.previousTime) / 1000;
      const moveX = Number(this.controls.has("d") || this.controls.has("arrowright")) - Number(this.controls.has("a") || this.controls.has("arrowleft"));
      const moveZ = Number(this.controls.has("s") || this.controls.has("arrowdown")) - Number(this.controls.has("w") || this.controls.has("arrowup"));
      this.clock.advance(delta, step => {
        this.physics.step(step, { moveX, moveZ, jump: this.jumpQueued });
        this.jumpQueued = false;
      });
      const body = this.physics.getBody(this.playerId);
      const mesh = this.meshes.get(this.playerId);
      if (body && mesh) {
        mesh.position.set(...body.position);
        this.camera.position.lerp(new THREE.Vector3(body.position[0] + 6, body.position[1] + 5, body.position[2] + 8), 0.06);
        this.camera.lookAt(...body.position);
      }
    }
    this.previousTime = time;
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.render);
  };

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("keydown", this.keyDown);
    window.removeEventListener("keyup", this.keyUp);
    this.scene.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => material.dispose());
      }
    });
    this.renderer.dispose();
    this.host.replaceChildren();
  }
}
