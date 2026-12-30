import * as THREE from "three";
import { validateProject, type NexusProject, type SceneObject } from "../../scene";
import { createRuntimeBody, FixedStepClock, GameRuntime, type RuntimeBody } from "./GameRuntime";
import { executeProjectScripts } from "../scripting/ProjectScriptRunner";

export interface PlayerWorld {
  scene: THREE.Scene;
  physics: GameRuntime;
  meshes: Map<string, THREE.Mesh>;
  bodies: Map<string, RuntimeBody>;
  playerId: string;
}

function makeGeometry(object: SceneObject): THREE.BufferGeometry {
  if (object.kind === "sphere") return new THREE.SphereGeometry(0.65, 24, 18);
  return new THREE.BoxGeometry(1, object.kind === "plane" ? 0.08 : 1, 1);
}

/** Convert a validated editor project into a self-contained playable 3D world. */
export function createPlayerWorld(project: NexusProject): PlayerWorld {
  if (!validateProject(project)) throw new Error("Cannot run an invalid NEXUS project.");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#101827");
  scene.add(new THREE.HemisphereLight(0xc8ddff, 0x263044, 1.8));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(7, 12, 6);
  sun.castShadow = true;
  scene.add(sun);

  const meshes = new Map<string, THREE.Mesh>();
  const bodies = new Map<string, RuntimeBody>();
  const playerObject = project.scene.objects.find(item => item.kind !== "plane");
  if (!playerObject) throw new Error("Add at least one Cube or Sphere to the scene to act as the player.");

  const floorTop = project.scene.objects
    .filter(item => item.kind === "plane")
    .reduce((top, item) => Math.max(top, item.position[1] + 0.04 * Math.abs(item.scale[1])), 0);
  const physics = new GameRuntime({ groundY: floorTop });

  for (const object of project.scene.objects) {
    const geometry = makeGeometry(object);
    const material = new THREE.MeshStandardMaterial({ color: object.color, roughness: 0.62, metalness: 0.08 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = object.name;
    mesh.position.set(...object.position);
    mesh.rotation.set(...object.rotation);
    mesh.scale.set(...object.scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    meshes.set(object.id, mesh);

    const radius = object.kind === "sphere" ? 0.65 : 0.5;
    const halfExtents: [number, number, number] = object.kind === "plane"
      ? [Math.max(0.05, Math.abs(object.scale[0]) / 2), Math.max(0.02, 0.04 * Math.abs(object.scale[1])), Math.max(0.05, Math.abs(object.scale[2]) / 2)]
      : [radius * Math.abs(object.scale[0]), radius * Math.abs(object.scale[1]), radius * Math.abs(object.scale[2])];
    const body = createRuntimeBody(object.id, [...object.position], halfExtents, object.id !== playerObject.id);
    physics.addBody(body);
    bodies.set(object.id, body);
  }

  return { scene, physics, meshes, bodies, playerId: playerObject.id };
}

export interface PlayerRuntimeOptions {
  onError?: (message: string) => void;
  pixelRatioLimit?: number;
}

/** Browser player with keyboard and touch controls. Physics remains the engine's documented AABB foundation. */
export class PlayerRuntime {
  private readonly world: PlayerWorld;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly clock = new FixedStepClock();
  private readonly held = new Set<string>();
  private readonly controls: HTMLDivElement;
  private readonly player: THREE.Mesh;
  private readonly playerBody: RuntimeBody;
  private frame = 0;
  private previousTime = 0;
  private jumpQueued = false;
  private running = false;
  private readonly resizeObserver: ResizeObserver;
  private readonly onKeyDown = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (key === " " && !this.held.has(key)) this.jumpQueued = true;
    this.held.add(key);
  };
  private readonly onKeyUp = (event: KeyboardEvent) => this.held.delete(event.key.toLowerCase());

  constructor(private readonly host: HTMLElement, project: NexusProject, private readonly options: PlayerRuntimeOptions = {}) {
    this.world = createPlayerWorld(project);
    this.player = this.world.meshes.get(this.world.playerId)!;
    this.playerBody = this.world.bodies.get(this.world.playerId)!;
    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1200);
    this.camera.position.set(5, 5, 7);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.pixelRatioLimit ?? 1.5));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.replaceChildren(this.renderer.domElement);
    this.controls = this.makeTouchControls();
    host.append(this.controls);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    window.addEventListener("keydown", this.onKeyDown, { passive: false });
    window.addEventListener("keyup", this.onKeyUp);
    const scriptResults = executeProjectScripts(project, this.world.physics);
    const failures = scriptResults.filter(result => !result.ok);
    if (failures.length) options.onError?.(failures.map(item => item.error ?? "Script failed").join("; "));
    this.start();
  }

  private makeTouchControls(): HTMLDivElement {
    const panel = document.createElement("div");
    panel.className = "nexus-touch-controls";
    panel.setAttribute("aria-label", "Game touch controls");
    Object.assign(panel.style, { position: "absolute", inset: "auto 16px 18px 16px", display: "flex", justifyContent: "space-between", pointerEvents: "none", zIndex: "5" });
    const directions = document.createElement("div");
    Object.assign(directions.style, { display: "grid", gridTemplateColumns: "repeat(3, 42px)", gap: "5px", pointerEvents: "auto" });
    const addDirection = (label: string, key: string, column: number, row: number) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-label", key);
      Object.assign(button.style, { gridColumn: String(column), gridRow: String(row), width: "42px", height: "42px", border: "1px solid #9db4d4", borderRadius: "10px", background: "#14243ddd", color: "white", fontSize: "18px", touchAction: "none" });
      button.addEventListener("pointerdown", event => { event.preventDefault(); button.setPointerCapture(event.pointerId); this.held.add(key); });
      const release = () => this.held.delete(key);
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", release);
      directions.append(button);
    };
    addDirection("↑", "w", 2, 1); addDirection("←", "a", 1, 2); addDirection("↓", "s", 2, 2); addDirection("→", "d", 3, 2);
    const jump = document.createElement("button");
    jump.type = "button"; jump.textContent = "JUMP"; jump.setAttribute("aria-label", "Jump");
    Object.assign(jump.style, { alignSelf: "end", width: "68px", height: "48px", border: "1px solid #9db4d4", borderRadius: "24px", background: "#315b91dd", color: "white", fontWeight: "700", touchAction: "none", pointerEvents: "auto" });
    jump.addEventListener("pointerdown", event => { event.preventDefault(); this.jumpQueued = true; });
    panel.append(directions, jump);
    return panel;
  }

  private resize(): void {
    const width = Math.max(this.host.clientWidth, 1);
    const height = Math.max(this.host.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.frame = requestAnimationFrame(this.render);
  }

  private readonly render = (time: number): void => {
    if (!this.running) return;
    if (this.previousTime) {
      const delta = Math.min(time - this.previousTime, 100) / 1000;
      const moveX = (this.held.has("d") || this.held.has("arrowright") ? 1 : 0) - (this.held.has("a") || this.held.has("arrowleft") ? 1 : 0);
      const moveZ = (this.held.has("s") || this.held.has("arrowdown") ? 1 : 0) - (this.held.has("w") || this.held.has("arrowup") ? 1 : 0);
      this.clock.advance(delta, step => { this.world.physics.step(step, { moveX, moveZ, jump: this.jumpQueued }); this.jumpQueued = false; });
      this.player.position.set(...this.playerBody.position);
      const target = this.player.position.clone().add(new THREE.Vector3(0, 1, 0));
      const desiredCamera = target.clone().add(new THREE.Vector3(5, 4, 7));
      this.camera.position.lerp(desiredCamera, 0.08);
      this.camera.lookAt(target);
    }
    this.previousTime = time;
    this.renderer.render(this.world.scene, this.camera);
    this.frame = requestAnimationFrame(this.render);
  };

  stop(): void {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.previousTime = 0;
    this.held.clear();
  }

  dispose(): void {
    this.stop();
    this.resizeObserver.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.controls.remove();
    this.world.meshes.forEach(mesh => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); });
    this.renderer.dispose();
    this.host.replaceChildren();
  }
}
